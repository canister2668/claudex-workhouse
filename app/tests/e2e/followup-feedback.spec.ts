import {expect,test,type Page} from "@playwright/test";

// A follow-up to a session that runs on the PC: the server answers only after the files are equal.
const ago=(minutes:number)=>new Date(Date.now()-minutes*60_000).toISOString();
const pcFolder=(change:Record<string,unknown>={})=>({id:"22222222-2222-4222-8222-222222222222",serverWorkspaceId:"nas",path:"앱",deviceWorkspaceId:"pc-nas",name:"nas folder - 앱",devicePath:"/home/me/앱",onDevice:true,released:false,lastSyncedAt:ago(60),lastReturnedAt:null,problem:null,progress:null,left:null,secrets:[],unread:{server:[],device:[]},history:[],...change});
type Net={posts:string[];queued:string[];hold:Promise<void>|null;answer:"start"|"refuse"|"drop";reachable:boolean;outcome:unknown;folders:any[];status:string;answered:boolean};
const task=(id:string,title:string,host:string,change:Record<string,unknown>={})=>({id,provider:"claude",nativeId:id,threadId:id.replace("claude:remote:","thread-"),projectId:"p",title,prompt:"앞 요청",status:"completed",createdAt:ago(120),updatedAt:ago(31),result:"앞 답",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:host,workspaceId:host==="pc"?"pc-nas":"nas",metadata:{turnStartedAt:ago(57)},...change});

async function open(page:Page,change:Partial<Net>={}):Promise<Net>{
  const net:Net={posts:[],queued:[],hold:null,answer:"start",reachable:true,outcome:{state:"missing"},folders:[pcFolder()],status:"completed",answered:false,...change};
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const one=()=>task("claude:remote:one","PC 세션","pc",net.answered?{status:"running",updatedAt:new Date().toISOString(),metadata:{turnStartedAt:new Date().toISOString()}}:{status:net.status}),two=task("claude:remote:two","다른 세션","pc"),started=ago(57);
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=decodeURIComponent(new URL(request.url()).pathname),json=(value:unknown,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(value)});
    if(request.method()==="POST"&&path.endsWith("/messages")){
      net.posts.push(request.postDataJSON().prompt);await net.hold;
      if(net.answer==="drop"||!net.reachable)return route.abort("connectionreset");
      if(net.answer==="refuse")return json({ok:false,code:"FOLDER_ON_PC",error:"This folder is being worked on on the PC.",errorParams:{name:"앱"}},409);
      if(path.includes("one"))net.answered=true;return json({task:path.includes("one")?one():two});
    }
    if(!net.reachable)return route.abort("connectionfailed");
    if(request.method()==="POST"&&path.endsWith("/message-queue")){net.queued.push(request.postDataJSON().prompt);return json({ok:false,code:"QUEUE_FULL",error:"The queue is full."},409);}
    if(path.startsWith("/api/request-outcomes/"))return json(net.outcome);
    if(path==="/api/health/live")return json({ok:true});
    if(path==="/api/run-on-pc")return json({device:{hostId:"pc",name:"Studio PC",online:true,canWake:true,canSync:true},folders:net.folders,runs:[]});
    if(path==="/api/tasks")return json({tasks:[one(),two],partial:false,warnings:[]});
    if(path.endsWith("/events"))return json({events:path.includes("one")?[{type:"message",content:"앞 요청",timestamp:started,metadata:{role:"user",section:"request"}},...Array.from({length:40},(_v,index)=>({type:"message_completed",content:`앞 답변 ${index} `+"긴 글 ".repeat(20),timestamp:ago(31),metadata:{role:"agent",phase:"final_answer"}}))]:[],latestSequence:0});
    if(path.endsWith("/message-queue"))return json({items:[],activeTask:null});
    if(path.endsWith("/snapshot")||/^\/api\/tasks\/claude\/[^/]+$/.test(path))return json({task:path.includes("two")?two:one()});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:ago(1)}],attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"},{id:"pc",type:"worker",displayName:"Studio PC",status:"online"}]});
    if(path==="/api/workspaces"||path==="/api/location-options")return json({projects:[{id:"p",name:"P",enabled:true}],workspaces:[["nas","local"],["pc-nas","pc"]].map(([id,hostId])=>({id,projectId:"p",hostId,displayName:id,canonicalPath:`/srv/${id}`}))});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:ago(1)});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    if(path==="/api/approvals")return json({approvals:[]});
    return json({});
  });
  await show(page);return net;
}
const show=async(page:Page,id="one")=>{await page.goto(`/?provider=claude&task=${encodeURIComponent(`claude:remote:${id}`)}`,{waitUntil:"domcontentloaded"});await expect(composer(page)).toBeVisible({timeout:20_000});};
const composer=(page:Page)=>page.locator(".composer-input textarea:visible").first();
const send=(page:Page)=>page.locator(".composer-main:visible").first();
const note=(page:Page)=>page.locator(".composer-note:visible");
const status=(page:Page)=>page.locator(".work-status-drawer:visible");
const gate=()=>{let release=()=>{};return{hold:new Promise<void>(resolve=>{release=resolve;}),release:()=>release()};};
const shoot=async(page:Page,project:string,name:string)=>{if(process.env.DEVICE_SHOTS)await page.screenshot({path:`${process.env.DEVICE_SHOTS}/${project}-${name}.png`});};
const press=async(page:Page,touch:boolean)=>{const box=(await send(page).boundingBox())!,x=box.x+box.width/2,y=box.y+box.height/2;if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);};

test("a press shows at once that it is sending, only once, and without the time of the turn before",async({page},info)=>{
  const wait=gate(),net=await open(page,{hold:wait.hold}),touch=Boolean(info.project.use.hasTouch);
  await composer(page).fill("이어서 해 줘");
  await page.evaluate(()=>{const button=[...document.querySelectorAll<HTMLElement>(".composer-main")].find(item=>item.offsetParent)!;addEventListener("click",()=>{const from=performance.now(),look=()=>{if(button.getAttribute("aria-busy")==="true"&&document.querySelector(".composer-note"))requestAnimationFrame(()=>{(window as any).shownAfter=performance.now()-from;});else requestAnimationFrame(look);};look();},{capture:true,once:true});});
  await press(page,touch);await press(page,touch);
  await expect(send(page)).toBeDisabled();await expect(send(page)).toHaveText("보내는 중");await expect(note(page)).toContainText("PC로 보내는 중이에요");
  expect(await page.evaluate(()=>(window as any).shownAfter)).toBeLessThan(200);
  await expect(composer(page)).toHaveValue("이어서 해 줘");expect(net.posts).toEqual(["이어서 해 줘"]);
  await expect(status(page)).toContainText("보내는 중");await expect(status(page)).not.toContainText(/5\d분|31분|응답 없음|마지막 활동/);
  net.folders=[pcFolder({progress:{phase:"copying",files:120,totalFiles:3000,bytes:1,totalBytes:2,to:"device"}})];
  await expect(note(page)).toContainText("파일을 맞추는 중이에요",{timeout:35_000});await expect(note(page)).toContainText("120/3,000개");await shoot(page,info.project.name,"sending");
  await expect(status(page)).not.toContainText(/5\d분|31분|응답 없음|마지막 활동/);
  wait.release();await expect(composer(page)).toHaveValue("",{timeout:10_000});await expect(note(page)).toHaveCount(0);
  await expect(status(page)).not.toContainText(/5\d분|31분|응답 없음/);expect(net.posts).toHaveLength(1);
});

test("a refused request keeps the text and its reason beside the input, also after a reload",async({page},info)=>{
  const net=await open(page,{answer:"refuse"});await composer(page).fill("잠긴 폴더에 보내기");await press(page,Boolean(info.project.use.hasTouch));
  await expect(note(page)).toContainText("보내지 못했어요. PC에서 작업 중인 폴더예요: 앱.");await expect(composer(page)).toHaveValue("잠긴 폴더에 보내기");
  await page.waitForTimeout(6000);await expect(note(page)).toBeInViewport({ratio:1});await shoot(page,info.project.name,"refused");
  const box=(await note(page).boundingBox())!,input=(await composer(page).boundingBox())!;expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize()!.width);expect(input.y-(box.y+box.height)).toBeLessThan(24);
  await show(page);await expect(composer(page)).toHaveValue("잠긴 폴더에 보내기");await expect(note(page)).toContainText("PC에서 작업 중인 폴더예요");
  net.answer="start";await press(page,Boolean(info.project.use.hasTouch));await expect(composer(page)).toHaveValue("");await expect(note(page)).toHaveCount(0);
});

test("a phone without a connection says so for as long as it lasts",async({page},info)=>{
  const net=await open(page);await composer(page).fill("지하철에서 보낸 글");net.reachable=false;await press(page,Boolean(info.project.use.hasTouch));
  await expect(note(page)).toContainText("연결이 끊겨서 도착했는지 확인하는 중");await expect(send(page)).toBeDisabled();await page.waitForTimeout(3000);await expect(note(page)).toBeInViewport({ratio:1});await shoot(page,info.project.name,"offline");
  net.reachable=true;await expect(note(page)).toContainText("서버에 들어가지 않았어요",{timeout:15_000});await expect(composer(page)).toHaveValue("지하철에서 보낸 글");await expect(send(page)).toBeEnabled();expect(net.posts).toHaveLength(1);
});

test("a send that a reload cut off is reported, and the button is not silently dead meanwhile",async({page})=>{
  const wait=gate(),net=await open(page,{hold:wait.hold,outcome:{state:"pending"}});await composer(page).fill("보내다 새로고침");await send(page).click();await expect.poll(()=>net.posts.length).toBe(1);
  await show(page);await expect(composer(page)).toHaveValue("보내다 새로고침");
  await expect(send(page)).toBeDisabled();await expect(note(page)).toContainText("앞서 보낸 글이 도착했는지 확인하는 중");
  net.outcome={state:"failed",statusCode:409,error:{code:"FOLDER_SYNCING",error:"x"}};
  await expect(note(page)).toContainText("보내지 못했어요. 파일을 아직 맞추는 중이에요.",{timeout:10_000});await expect(send(page)).toBeEnabled();wait.release();
});

test("another session can be used while one waits for the PC",async({page},info)=>{
  const wait=gate(),net=await open(page,{hold:wait.hold});await composer(page).fill("첫 글");await send(page).click();await expect(note(page)).toBeVisible();
  if(info.project.use.hasTouch)await page.getByRole("button",{name:"뒤로",exact:true}).locator("visible=true").first().click();
  await page.getByText("다른 세션",{exact:true}).locator("visible=true").first().click({timeout:20_000});
  await expect(composer(page)).toHaveValue("");await expect(note(page)).toHaveCount(0);await composer(page).fill("둘째 글");await expect(send(page)).toBeEnabled();await expect(status(page).filter({hasText:"보내는 중"})).toHaveCount(0);
  await send(page).click();await expect.poll(()=>net.posts).toEqual(["첫 글","둘째 글"]);wait.release();
});

test("a message for the queue that is refused says why beside the input",async({page})=>{
  const net=await open(page,{status:"running"});await composer(page).fill("줄에 넣기");await send(page).click();
  await expect(note(page)).toContainText("보내지 못했어요. The queue is full.");await expect(composer(page)).toHaveValue("줄에 넣기");expect(net.queued).toEqual(["줄에 넣기"]);
});

// The keyboard of a phone: a smaller visual viewport while the input has the focus, gone when it loses it.
for(const closesFirst of [false,true])test(`a touch on send works with the on-screen keyboard ${closesFirst?"just closed":"open"}`,async({page},info)=>{
  test.skip(!info.project.use.hasTouch,"touch only");
  await page.addInitScript(()=>{
    const view=new EventTarget() as any,full=()=>window.innerHeight;let open=false;
    Object.defineProperties(view,{height:{get:()=>full()-(open?320:0)},width:{get:()=>window.innerWidth},offsetTop:{get:()=>0},offsetLeft:{get:()=>0},scale:{get:()=>1}});
    Object.defineProperty(window,"visualViewport",{value:view,configurable:true});
    const set=(value:boolean)=>{if(open===value)return;open=value;view.dispatchEvent(new Event("resize"));};
    addEventListener("focusin",event=>{if((event.target as HTMLElement).tagName==="TEXTAREA")set(true);});
    addEventListener("focusout",event=>{if((event.target as HTMLElement).tagName==="TEXTAREA")setTimeout(()=>set(false),30);});
    (window as any).closeKeyboard=()=>set(false);
  });
  const wait=gate(),net=await open(page,{hold:wait.hold});
  // Reading in the middle of the log, where the bottom bar hides without a keyboard.
  await page.touchscreen.tap((await composer(page).boundingBox())!.x+40,(await composer(page).boundingBox())!.y+12);await composer(page).fill("키보드가 열린 채로");
  if(info.project.name!=="tablet-800")await expect(page.locator("html")).toHaveAttribute("data-keyboard-open","");
  if(closesFirst){await page.evaluate(()=>(window as any).closeKeyboard());await page.waitForTimeout(100);}
  const button=(await send(page).boundingBox())!;expect(button.y+button.height).toBeLessThanOrEqual(await page.evaluate(()=>window.visualViewport!.height));
  await press(page,true);await expect.poll(()=>net.posts).toEqual(["키보드가 열린 채로"]);await expect(note(page)).toBeInViewport({ratio:1});if(!closesFirst)await shoot(page,info.project.name,"keyboard");wait.release();
});
