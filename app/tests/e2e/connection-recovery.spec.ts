import {expect,test,type Page} from "@playwright/test";

type Net={up:boolean;posts:number;taskLists:number;post:"ok"|"drop"|"hang";outcome:unknown};

async function mock(page:Page):Promise<Net>{
  const net:Net={up:true,posts:0,taskLists:0,post:"ok",outcome:{state:"missing"}};
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const now=new Date().toISOString();
  const row=(id:string,thread:string,status="completed")=>({id:`claude:${id}`,provider:"claude",nativeId:id,threadId:thread,projectId:"p",title:`${thread} session`,prompt:"fixture",status,createdAt:now,updatedAt:now,result:"done",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"w",metadata:{}});
  const tasks=[row("one","first"),row("two","second")];
  await page.route("**/api/**",async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname,json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    if(request.method()==="POST"&&path.endsWith("/messages")){
      net.posts++;
      if(net.post==="drop")return route.abort("connectionreset");
      if(net.post==="hang")return;
      return json({task:row("three","first","running")});
    }
    if(!net.up)return route.abort("connectionfailed");
    if(path.startsWith("/api/request-outcomes/"))return json(net.outcome);
    if(path==="/api/health/live")return json({ok:true});
    if(path==="/api/tasks"){net.taskLists++;const provider=url.searchParams.get("provider");return json({tasks:tasks.filter(task=>!provider||task.provider===provider),partial:false,warnings:[]});}
    if(path.endsWith("/events"))return json({events:[],latestSequence:0});
    if(path.endsWith("/snapshot")||/^\/api\/tasks\/claude\/[^/]+$/.test(path))return json({task:tasks.find(task=>path.includes(encodeURIComponent(task.id)))});
    if(path.endsWith("/message-queue"))return json({items:[],activeTask:null});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:now}],attempts:[]});
    if(path==="/api/provider-connections/attempts")return json({attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(path==="/api/workspaces")return json({workspaces:[{id:"w",projectId:"p",hostId:"local",displayName:"P",canonicalPath:"/srv/p"}]});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/conversation-documents")return json({documents:[]});
    if(path==="/api/quota-reservations")return json({reservations:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    if(path==="/api/approvals")return json({approvals:[]});
    return json({});
  });
  return net;
}
const pill=(page:Page)=>page.locator(".connection-pill");
const composer=(page:Page)=>page.locator(".composer-input textarea:visible").first();
const sendButton=(page:Page)=>page.locator(".composer-main").locator("visible=true").first();
async function open(page:Page,title="first session"){
  await page.goto("/",{waitUntil:"domcontentloaded"});
  await page.getByText(title,{exact:true}).locator("visible=true").first().click({timeout:20000});
  await expect(composer(page)).toBeVisible();
}
async function shot(page:Page,project:string,name:string){if(process.env.CONNECTION_SHOTS)await page.screenshot({path:`${process.env.CONNECTION_SHOTS}/${project}-${name}.png`});}

test("a dropped connection shows only the small indicator and refreshes lists when it returns",async({page},info)=>{
  const net=await mock(page);await open(page);
  net.up=false;
  await page.evaluate(()=>{for(let index=0;index<6;index++)void fetch("/api/tasks");});
  await expect(pill(page)).toContainText("연결이 끊겼어요, 다시 연결 중");
  await page.waitForTimeout(700);await shot(page,info.project.name,"lost");
  await expect(page.locator("#fatal-error")).toHaveCount(0);
  await expect(page.locator(".error-band")).toHaveCount(0);
  const before=net.taskLists;net.up=true;
  await expect(pill(page)).toHaveCount(0,{timeout:12000});
  await expect.poll(()=>net.taskLists).toBeGreaterThan(before);
});

test("a send whose answer was lost is checked, not repeated, and clears the input",async({page})=>{
  const net=await mock(page);await open(page);
  net.post="drop";net.outcome={state:"completed",response:{task:{id:"claude:three",provider:"claude",threadId:"first",projectId:"p",title:"first session",prompt:"hello",status:"completed",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),owned:true,ownership:"claudex-workhouse",workspaceId:"w",metadata:{}}}};
  await composer(page).fill("이미 들어간 글");
  await sendButton(page).click();
  await expect(composer(page)).toHaveValue("",{timeout:10000});
  expect(net.posts).toBe(1);await expect(page.locator("#fatal-error")).toHaveCount(0);
});

test("a send that timed out after 60 seconds is checked the same way",async({page})=>{
  await page.clock.install();
  const net=await mock(page);await open(page);
  net.post="hang";net.outcome={state:"completed",response:{task:{id:"claude:three",provider:"claude",threadId:"first",projectId:"p",title:"first session",prompt:"hello",status:"completed",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),owned:true,ownership:"claudex-workhouse",workspaceId:"w",metadata:{}}}};
  await composer(page).fill("늦게 답이 온 글");
  await sendButton(page).click();
  await expect.poll(()=>net.posts).toBe(1);
  await page.clock.fastForward(61_000);
  await expect(composer(page)).toHaveValue("",{timeout:10000});
  expect(net.posts).toBe(1);await expect(page.locator("#fatal-error")).toHaveCount(0);
});

test("a send that never arrived keeps the text, also across a reload and per session",async({page},info)=>{
  const net=await mock(page);await open(page);
  net.post="drop";await composer(page).fill("아직 안 들어간 글");
  await sendButton(page).click();
  await expect(page.locator(".composer-note:visible")).toContainText("서버에 들어가지 않았어요",{timeout:10000});
  await expect(page.locator(".composer-note:visible")).toBeInViewport({ratio:1});
  await shot(page,info.project.name,"not-delivered");
  await expect(composer(page)).toHaveValue("아직 안 들어간 글");
  // The refresh that follows the reconnection must not take the message away.
  await page.waitForTimeout(2500);expect(net.posts).toBe(1);await expect(page.locator(".composer-note:visible")).toBeInViewport({ratio:1});
  await page.reload();await open(page);
  await expect(composer(page)).toHaveValue("아직 안 들어간 글");
  await open(page,"second session");await expect(composer(page)).toHaveValue("");
});

test("a real error opens a panel that can be copied, reloaded and closed",async({page},info)=>{
  await mock(page);await open(page);
  await page.evaluate(()=>{void Promise.reject(new TypeError("Failed to fetch"));void Promise.reject(new DOMException("stop","AbortError"));});
  await page.waitForTimeout(300);await expect(page.locator("#fatal-error")).toHaveCount(0);
  await page.evaluate(()=>{void Promise.reject(new Error("broken widget"));});
  const box=page.locator("#fatal-error");await expect(box).toContainText("broken widget");
  await shot(page,info.project.name,"fatal");
  expect((await box.boundingBox())!.height).toBeLessThan(page.viewportSize()!.height*.4);
  for(const name of ["복사","새로고침"])await expect(box.getByRole("button",{name})).toBeVisible();
  await box.getByRole("button",{name:"복사"}).click();await expect(box.getByRole("button",{name:/복사/})).not.toHaveText("복사");
  await box.getByRole("button",{name:"닫기"}).click();await expect(box).toHaveCount(0);
});
