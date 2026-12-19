import {describe,it,expect,vi} from "vitest";
import {ManagedProviderBridge} from "../../src/server/managed-provider-mcp.js";
import {MANAGED_SCHEDULE_SETTING_KEY,validateStartAt} from "../../src/server/managed-provider-schedule.js";

const source:any={id:"source",provider:"claude",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",workspaceId:"workspace",executionHostId:"local",projectId:"project",status:"running",title:"Source",metadata:{automationLevel:"full"}};
const KEY="11111111-1111-4111-8111-111111111111";

function fixture(){
  const settings=new Map<string,{value:any;updatedAt:string}>(),claims=new Map<string,any>();
  const db:any={
    getWorkspace:vi.fn(async()=>({id:"workspace",hostId:"local",displayName:"Workspace"})),
    getSystemSetting:vi.fn(async(key:string)=>settings.get(key)??null),
    putSystemSettingIfUpdated:vi.fn(async(key:string,value:any,updatedAt:string,expected:string|null)=>{const current=settings.get(key)??null;if((current?.updatedAt??null)!==expected)return{updated:false,current};settings.set(key,{value:JSON.parse(JSON.stringify(value)),updatedAt});return{updated:true,current:null};}),
    claimIdempotency:vi.fn(async(input:any)=>{const id=`${input.action}|${input.key}`,prior=claims.get(id);if(prior)return{claimed:false,...prior};claims.set(id,{requestHash:input.requestHash,state:"pending"});return{claimed:true};}),
    finishIdempotency:vi.fn(async(input:any)=>{const id=`${input.action}|${input.key}`;claims.set(id,{...claims.get(id),state:input.state,response:input.response});}),
    appendAudit:vi.fn(async()=>{}),
    getTask:vi.fn(async(id:string)=>id===source.id?source:null),
  };
  const bridge=new ManagedProviderBridge(db,{} as any,async task=>task,async task=>task);
  const launch=vi.fn(async()=>({detail:true}));
  // The real launch path (Assist creation) is covered elsewhere; here it is
  // replaced at the collaboration boundary.
  (bridge as any).collaboration={createAssist:vi.fn(async()=>({session:{id:"collab"}}))};
  vi.spyOn(bridge as any,"collaborationSnapshot").mockImplementation(async()=>{launch();return{provider:"antigravity",taskId:"target",threadId:"thread",status:"running",collaborationId:"collab"};});
  vi.spyOn(bridge,"get");
  return{db,bridge,settings,launch};
}
const future=(ms:number)=>new Date(Date.now()+ms).toISOString();
const items=(f:ReturnType<typeof fixture>)=>f.settings.get(MANAGED_SCHEDULE_SETTING_KEY)?.value.items as any[];

describe("managed provider scheduled start",()=>{
  it("rejects start times that are too soon, too late, or unparsable",()=>{
    expect(()=>validateStartAt(future(10_000))).toThrow(/one minute/);
    expect(()=>validateStartAt(future(8*24*60*60_000))).toThrow(/seven days/);
    expect(()=>validateStartAt("tomorrow")).toThrow(/ISO 8601/);
    expect(validateStartAt(future(5*60_000))).toMatch(/Z$/);
  });

  it("persists a schedule without launching, then launches it once when due",async()=>{
    const f=fixture(),startAt=future(5*60_000);
    const scheduled:any=await f.bridge.create(source,{provider:"antigravity",prompt:"Batch",startAt,idempotencyKey:KEY});
    expect(scheduled).toMatchObject({status:"scheduled",scheduleStatus:"scheduled",startAt});
    expect(scheduled.taskId).toMatch(/^schedule:/);
    expect(f.launch).not.toHaveBeenCalled();
    expect(items(f)).toHaveLength(1);
    expect(items(f)[0].input).toMatchObject({provider:"antigravity",prompt:"Batch",automationLevel:"full"});

    await f.bridge.runDueSchedules();
    expect(f.launch).not.toHaveBeenCalled();

    items(f)[0].startAt=new Date(Date.now()-1000).toISOString();
    await f.bridge.runDueSchedules();
    await f.bridge.runDueSchedules();
    expect(f.launch).toHaveBeenCalledTimes(1);
    expect(items(f)[0]).toMatchObject({status:"started",taskId:"target",collaborationId:"collab",attempts:1});
  });

  it("returns the stored response for a repeated idempotency key instead of scheduling twice",async()=>{
    const f=fixture(),startAt=future(5*60_000);
    const first:any=await f.bridge.create(source,{provider:"antigravity",prompt:"Batch",startAt,idempotencyKey:KEY});
    const second:any=await f.bridge.create(source,{provider:"antigravity",prompt:"Batch",startAt,idempotencyKey:KEY});
    expect(second.scheduleId).toBe(first.scheduleId);
    expect(items(f)).toHaveLength(1);
  });

  it("lists, gets, and cancels a pending schedule; a cancelled schedule never launches",async()=>{
    const f=fixture(),scheduled:any=await f.bridge.create(source,{provider:"antigravity",prompt:"Batch",startAt:future(5*60_000),idempotencyKey:KEY});
    expect((await f.bridge.listSchedules(source)).schedules).toHaveLength(1);
    expect(await f.bridge.get(source,{taskId:scheduled.scheduleId})).toMatchObject({status:"scheduled"});
    expect(await f.bridge.wait(source,{taskId:scheduled.scheduleId,timeoutMs:5000})).toMatchObject({status:"scheduled"});
    const cancelled:any=await f.bridge.cancelSchedule(source,{scheduleId:scheduled.scheduleId});
    expect(cancelled.status).toBe("cancelled");
    items(f)[0].startAt=new Date(Date.now()-1000).toISOString();
    await f.bridge.runDueSchedules();
    expect(f.launch).not.toHaveBeenCalled();
    expect((await f.bridge.listSchedules(source)).schedules).toHaveLength(0);
    await expect(f.bridge.cancelSchedule(source,{scheduleId:scheduled.scheduleId})).rejects.toThrow(/cannot be cancelled/);
  });

  it("hides schedules from another workspace",async()=>{
    const f=fixture(),scheduled:any=await f.bridge.create(source,{provider:"antigravity",prompt:"Batch",startAt:future(5*60_000),idempotencyKey:KEY});
    const other={...source,id:"other",workspaceId:"elsewhere"};
    expect((await f.bridge.listSchedules(other)).schedules).toHaveLength(0);
    await expect(f.bridge.get(other,{taskId:scheduled.scheduleId})).rejects.toThrow(/not found/);
    await expect(f.bridge.cancelSchedule(other,{scheduleId:scheduled.scheduleId})).rejects.toThrow(/not found/);
  });

  it("lets the owner start a schedule now, retry a failure with a fresh key, and dismiss it",async()=>{
    const f=fixture();
    const scheduled:any=await f.bridge.create(source,{provider:"antigravity",prompt:"Batch",startAt:future(5*60_000),idempotencyKey:KEY});
    const id=scheduled.scheduleId.slice("schedule:".length);
    expect((await f.bridge.ownerSchedules())[0]).toMatchObject({id,status:"scheduled",sourceTitle:"Source",promptPreview:"Batch"});
    const started:any=await f.bridge.ownerStartSchedule(id,"owner");
    expect(started).toMatchObject({status:"started",taskId:"target"});
    expect(f.launch).toHaveBeenCalledTimes(1);
    await expect(f.bridge.ownerCancelSchedule(id,"owner")).rejects.toThrow(/cannot be cancelled/);

    const second:any=await f.bridge.create(source,{provider:"antigravity",prompt:"Again",startAt:future(5*60_000),idempotencyKey:"22222222-2222-4222-8222-222222222222"});
    const secondId=second.scheduleId.slice("schedule:".length);
    f.db.getTask=vi.fn(async()=>null);
    expect(await f.bridge.ownerStartSchedule(secondId,"owner")).toMatchObject({status:"failed"});
    const failedKey=items(f).find((item:any)=>item.id===secondId).launchKey;
    f.db.getTask=vi.fn(async(taskId:string)=>taskId===source.id?source:null);
    expect(await f.bridge.ownerStartSchedule(secondId,"owner")).toMatchObject({status:"started"});
    expect(items(f).find((item:any)=>item.id===secondId).launchKey).not.toBe(failedKey);

    const third:any=await f.bridge.create(source,{provider:"antigravity",prompt:"Later",startAt:future(5*60_000),idempotencyKey:"33333333-3333-4333-8333-333333333333"});
    expect(await f.bridge.ownerCancelSchedule(third.scheduleId.slice("schedule:".length),"owner")).toMatchObject({status:"cancelled"});
    expect((await f.bridge.ownerSchedules()).map((item:any)=>item.status)).toEqual([]);
  });

  it("records a failed launch when the source task is gone",async()=>{
    const f=fixture();
    await f.bridge.create(source,{provider:"antigravity",prompt:"Batch",startAt:future(5*60_000),idempotencyKey:KEY});
    f.db.getTask=vi.fn(async()=>null);
    items(f)[0].startAt=new Date(Date.now()-1000).toISOString();
    await f.bridge.runDueSchedules();
    expect(items(f)[0]).toMatchObject({status:"failed"});
    expect(items(f)[0].error).toMatch(/source task/);
  });
});
