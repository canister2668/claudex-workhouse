import {expect,test,type Page} from "@playwright/test";

/** The page talks to a hand-driven EventSource, so the test decides what the server pushes. */
async function open(page:Page){
  const reads:string[]=[],polled={items:[] as unknown[]},status="running",now=new Date().toISOString();
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");localStorage.setItem("ui.messageQueueCollapsed","false");
    class Driven{
      static live:Driven|null=null;static refuse=false;onerror:null|((event:unknown)=>void)=null;closed=false;on=new Map<string,Array<(event:unknown)=>void>>();
      constructor(public url:string){if(url.startsWith("/api/live-updates/")){if(Driven.refuse)setTimeout(()=>this.onerror?.({}),0);else{Driven.live=this;setTimeout(()=>this.emit("open",{}),0);}}}
      addEventListener(name:string,listener:(event:unknown)=>void){this.on.set(name,[...(this.on.get(name)??[]),listener]);}
      emit(name:string,data:unknown){if(!this.closed)for(const listener of this.on.get(name)??[])listener({data:JSON.stringify(data)});}
      close(){this.closed=true;}
    }
    Object.defineProperty(globalThis,"EventSource",{value:Driven,configurable:true});
  });
  const task={id:"live-task",provider:"claude",nativeId:"live-task",threadId:"dddddddd-dddd-4ddd-8ddd-dddddddddddd",projectId:"p",title:"live session",prompt:"fixture",status,createdAt:now,updatedAt:now,result:"done",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"w",metadata:{}};
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    if(request.method()==="GET")reads.push(path);
    if(path==="/api/tasks")return json({tasks:[task],partial:false,warnings:[]});
    if(path.endsWith("/events"))return json({events:[],latestSequence:0});
    if(path.endsWith("/snapshot")||path==="/api/tasks/claude/live-task")return json({task});
    if(path.endsWith("/message-queue"))return json({items:polled.items,activeTask:null});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:now}],attempts:[]});
    if(path==="/api/emotion")return json({state:{},codexState:{},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(path==="/api/workspaces")return json({workspaces:[{id:"w",projectId:"p",hostId:"local",displayName:"P",canonicalPath:"/srv/p"}]});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/build-progress")return json({builds:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    return json({});
  });
  await page.goto("/?task=live-task",{waitUntil:"domcontentloaded"});
  await expect(page.locator(".composer-input textarea:visible").first()).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>new URL((globalThis as any).EventSource.live?.url??"/","http://x").searchParams.getAll("watch").sort())).toEqual(["activity:claude:live-task","builds","input:claude:live-task","queue:claude:live-task","runs"]);
  return{reads,polled};
}
const push=(page:Page,topic:string,value:unknown)=>page.evaluate(data=>(globalThis as any).EventSource.live.emit("state",data),{topic,value});
const drop=(page:Page,refuse:boolean)=>page.evaluate(value=>{const type=(globalThis as any).EventSource;type.refuse=value;type.live.onerror?.({});},refuse);
const queued=(prompt:string)=>({id:"11111111-1111-4111-8111-111111111111",prompt,status:"queued",createdAt:new Date().toISOString()});
const question={id:"22222222-2222-4222-8222-222222222222",expiresAt:new Date(Date.now()+600_000).toISOString(),questions:[{id:"q",header:"색",question:"어떤 색으로 할까요?",options:[{label:"파랑",description:""},{label:"초록",description:""}],isOther:false,isSecret:false}]};
const liveReads=(reads:string[])=>reads.filter(path=>/\/(?:message-queue|activity|user-input|build-progress)$/.test(path));

test("pushed changes appear without asking, polling takes over a lost connection and stops again",async({page})=>{
  test.setTimeout(60_000);
  const {reads,polled}=await open(page);
  await push(page,"queue:claude:live-task",{items:[],activeTask:null});await push(page,"input:claude:live-task",{requests:[]});
  await push(page,"activity:claude:live-task",{taskId:"live-task",status:"running",active:true,processAlive:true,abnormalExit:false,lastActivityAt:null,checkedAt:""});await push(page,"builds",{builds:[]});
  await page.waitForTimeout(1_000);reads.length=0;
  await push(page,"queue:claude:live-task",{items:[queued("밀어 준 대기 글")],activeTask:null});
  await expect(page.getByText("밀어 준 대기 글")).toBeVisible();
  await push(page,"input:claude:live-task",{requests:[question]});
  await expect(page.getByText("어떤 색으로 할까요?").first()).toBeVisible();
  await page.waitForTimeout(7_000);expect(liveReads(reads)).toEqual([]);

  polled.items=[queued("폴링으로 받은 글")];await drop(page,true);
  await expect(page.getByText("폴링으로 받은 글")).toBeVisible({timeout:12_000});
  await expect(page.locator(".error-band")).toHaveCount(0);

  await page.evaluate(()=>{(globalThis as any).EventSource.live=null;(globalThis as any).EventSource.refuse=false;window.dispatchEvent(new Event("online"));});
  await expect.poll(()=>page.evaluate(()=>Boolean((globalThis as any).EventSource.live))).toBe(true);
  for(const [topic,value] of [["queue:claude:live-task",{items:[queued("다시 연결된 글")],activeTask:null}],["input:claude:live-task",{requests:[]}],["activity:claude:live-task",{taskId:"live-task",status:"running",active:true,processAlive:true,abnormalExit:false,lastActivityAt:null,checkedAt:""}],["builds",{builds:[]}]] as const)await push(page,topic,value);
  await expect(page.getByText("다시 연결된 글")).toBeVisible();await expect(page.getByText("어떤 색으로 할까요?")).toHaveCount(0);
  await page.waitForTimeout(1_000);reads.length=0;await page.waitForTimeout(6_000);expect(liveReads(reads)).toEqual([]);
});
