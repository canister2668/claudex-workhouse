import { expect, test, type Page } from "@playwright/test";

const at="2026-12-25T02:00:00.000Z",threadId="11111111-1111-4111-8111-111111111111",id="claude:remote:turn";
const whole="첫 문장입니다. 가운데 문장이 여기 있습니다. 끝입니다.";
async function open(page:Page,state:{task:Record<string,unknown>;events:()=>Record<string,unknown>;recovery?:Record<string,unknown>}){
  const task={id,provider:"claude",nativeId:id,threadId,projectId:"p",workspaceId:"w",title:"PC 작업 보기",prompt:"고쳐 줘",createdAt:at,updatedAt:at,result:null,error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"pc",hostTaskId:id,remoteWorkerId:"pc",metadata:{},...state.task},posts:unknown[]=[];
  await page.addInitScript(()=>{localStorage.setItem("claudex-ui-locale","ko");class Quiet{addEventListener(){}close(){}}Object.defineProperty(globalThis,"EventSource",{value:Quiet});});
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,json=(value:unknown)=>route.fulfill({json:value}),own=`/api/tasks/claude/${encodeURIComponent(id)}`;
    if(path==="/api/tasks")return json({tasks:[task],partial:false,warnings:[]});
    if(path===`${own}/recovery`){if(request.method()==="POST"){posts.push(request.postDataJSON());return json({task:{...task,status:"running",metadata:{}}});}return json({recovery:state.recovery??null});}
    if(path===`${own}/events`)return json({taskId:id,status:task.status,latestSequence:9,...state.events()});
    if(path===own||path===`${own}/snapshot`)return json({task});
    if(path==="/api/workspaces"||path==="/api/location-options")return json({projects:[{id:"p",name:"P"}],workspaces:[{id:"w",projectId:"p",hostId:"pc",displayName:"Game",canonicalPath:"/work/game"}]});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"pc",type:"worker",displayName:"Test PC",status:task.status==="unknown"?"offline":"online",platform:"linux",capabilities:{}}]});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/quota")return json({claude:{},codex:{}});
    if(path.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    return json({});
  });
  await page.goto("/?task="+encodeURIComponent(id));
  return{posts,status:page.locator(".work-status-badge"),final:page.locator(".final-output-badge")};
}
const user={type:"message",provider:"claude",content:"고쳐 줘",timestamp:at,metadata:{role:"user"}};
const started={type:"task_started",content:"started",sequence:1,eventId:"e1",taskId:id,timestamp:at};
const said={type:"message_completed",content:"먼저 파일을 봅니다.",itemId:"a",sequence:2,eventId:"e2",taskId:id,timestamp:at};
const shot=(page:Page,name:string)=>page.screenshot({path:test.info().outputPath(`${name}.png`)});

test("a turn that was cut off says so and can be continued",async({page})=>{
  const{posts,status,final}=await open(page,{task:{status:"stopped",metadata:{interruptionCause:"worker-host-restarted",recoveryState:"eligible"}},events:()=>({events:[user,started,said]}),
    recovery:{eligible:true,cause:"worker-host-restarted",reason:"eligible",attempt:null,prompt:"이어서 해 주세요.",provider:"claude",threadId,workspaceId:"w",workspaceName:"Game",model:"claude-opus-5",originalPermission:":workspace-write",effectivePermission:":workspace-write",permissionDowngraded:false}});
  await expect(status).toContainText("연결이 끊겨 멈췄어요");await expect(page.getByText("작업을 마쳤어요")).toHaveCount(0);await expect(final).toHaveCount(0);
  await shot(page,"interrupted");
  await page.getByRole("button",{name:"이어 하기",exact:true}).click();await page.getByRole("button",{name:"확인하고 재개"}).click();
  await expect.poll(()=>posts).toEqual([{confirm:true,prompt:"이어서 해 주세요."}]);
});

test("a turn on an unreachable PC is neither finished nor offered to be started twice",async({page})=>{
  const{status,final}=await open(page,{task:{status:"unknown",metadata:{recoveryState:"awaiting-worker-snapshot"}},events:()=>({events:[user,started,said]})});
  await expect(status).toContainText("PC 연결을 기다리고 있어요");await expect(final).toHaveCount(0);
  await expect(page.getByRole("button",{name:"이어 하기",exact:true})).toHaveCount(0);await shot(page,"disconnected");
});

test("an answer that is still arriving becomes final only when it is whole",async({page})=>{
  let whole_=false;
  const{status,final}=await open(page,{task:{status:"completed",result:null},events:()=>whole_
    ?{events:[user,started,said,{type:"message_completed",content:whole,itemId:"b",sequence:8,eventId:"e8",taskId:id,timestamp:at},{type:"task_completed",content:whole,terminal:true,sequence:9,eventId:"e9",taskId:id,timestamp:at}],outputPending:false}
    :{events:[user,started,said,{type:"message_delta",content:"문장이 여기 ",itemId:"b",sequence:5,eventId:"e5",taskId:id,timestamp:at}],latestSequence:5,outputPending:true}});
  await expect(status).toContainText("남은 답변을 받고 있어요");await expect(final).toHaveCount(0);await shot(page,"receiving");
  whole_=true;
  await expect(final).toHaveCount(1,{timeout:12_000});await expect(status).toContainText("작업을 마쳤어요");
  await expect(page.locator(".final-output-card")).toContainText(whole);await expect(page.locator(".bubble",{hasText:/^\S*\s*문장이 여기\s*$/})).toHaveCount(0);await shot(page,"whole");
});
