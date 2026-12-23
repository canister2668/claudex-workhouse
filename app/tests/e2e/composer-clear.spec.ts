import {expect,test,type Locator,type Page} from "@playwright/test";

// A request the server accepted leaves its input, whatever arrives first: the
// slow answer, or the live notice that already shows the new task.
const now="2026-12-23T00:00:00.000Z",TEXT="배너 간격을 줄여 주세요",NEXT="글자 크기도 봐 주세요";
type Provider="claude"|"codex";
const thread=(n:number)=>`${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`;
const row=(provider:Provider,name:string,change:Record<string,unknown>={})=>({id:`${provider}:${name}`,nativeId:name,provider,threadId:thread(3),projectId:"p",workspaceId:"w",title:`세션 ${name}`,prompt:"처음 부탁",status:"completed",createdAt:now,updatedAt:now,result:"done",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",requestedModel:null,metadata:{} as Record<string,unknown>,...change});
const collaboration={id:"abababab-abab-4bab-8bab-abababababab",projectId:"p",title:"대화 세션",mode:"debate",status:"waiting-user",outcome:"awaiting-user",maxCalls:4,currentCallCount:0,currentStep:"waiting-user",timeoutAt:now,controllerGeneration:1,createdAt:now,updatedAt:now,completedAt:null,archivedAt:null,maxTurnsPerParticipant:5,metadata:{topLevel:true,conversationFlow:"guided",conversationKind:"casual",waitingForUser:true,enabledProviders:["codex","claude"],participantOrder:["codex","claude"]}};
const detail={session:collaboration,participants:[],runs:[],messages:[],avatarStates:[],runOutputs:{},runEvents:{},tasks:{},continuation:{available:true,canAddRounds:true,canAutoContinue:true,canSubmitUserInput:true,canRetryFailedTurn:false}};
type Sent={path:string;prompt:string;answer:(value:unknown,status?:number)=>Promise<void>};

async function open(page:Page,url:string,tasks:any[]){
  const state={tasks,sent:[] as Sent[],outcome:{state:"missing"} as Record<string,unknown>,eventsHeld:false};
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");localStorage.setItem("deck-global-settings",JSON.stringify({enterToSend:true}));
    const streams:any[]=[];
    class ManualEventSource{
      onerror:null|(()=>void)=null;handlers=new Map<string,Array<(event:unknown)=>void>>();closed=false;
      constructor(public url:string){streams.push(this);}
      addEventListener(name:string,handler:(event:unknown)=>void){this.handlers.set(name,[...(this.handlers.get(name)??[]),handler]);}
      close(){this.closed=true;}
    }
    Object.defineProperty(globalThis,"EventSource",{value:ManualEventSource,configurable:true});
    (globalThis as any).pushLive=(topic:string,value:unknown)=>{
      const open=streams.filter(item=>!item.closed&&new URL(item.url,location.origin).searchParams.getAll("watch").includes(topic));
      for(const item of open)for(const handler of item.handlers.get("state")??[])handler({data:JSON.stringify({topic,value})});
      return open.length;
    };
  });
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=decodeURIComponent(new URL(request.url()).pathname),json=(value:unknown,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(value)});
    if(request.method()==="POST"&&(/\/(messages|message-queue)$/.test(path)||["/api/tasks","/api/collaborations"].includes(path))){
      // The answer waits until the test gives it.
      state.sent.push({path,prompt:request.postDataJSON().prompt,answer:(value,status=200)=>json(value,status).catch(()=>{})});return;
    }
    if(path.startsWith("/api/request-outcomes/"))return json(state.outcome);
    if(path==="/api/uploads")return json({files:[{path:"/uploads/a.png",name:"a.png",size:3}]});
    if(path==="/api/collaborations")return json({collaborations:[collaboration]});
    if(path===`/api/collaborations/${collaboration.id}`)return json(detail);
    if(path==="/api/tasks")return json({tasks:state.tasks,partial:false,warnings:[]});
    if(path.endsWith("/events")){if(state.eventsHeld)return;return json({events:[],latestSequence:0});}
    if(path.endsWith("/message-queue"))return json({items:[],activeTask:null});
    if(path.endsWith("/turns"))return json({turns:[],nextCursor:null});
    const task=state.tasks.find(item=>path===`/api/tasks/${item.provider}/${item.id}`||path===`/api/tasks/${item.provider}/${item.id}/snapshot`);if(task)return json({task});
    if(path==="/api/codex/threads")return json({sessions:[],nextCursor:null});
    if(path==="/api/workspaces"||path==="/api/location-options")return json({projects:[{id:"p",name:"P",enabled:true}],workspaces:[{id:"w",projectId:"p",hostId:"local",displayName:"작업 폴더",canonicalPath:"/w",createdAt:now,updatedAt:now,archivedAt:null}]});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",type:"local",displayName:"Local",platform:"linux",status:"online"}]});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:["claude","codex"].map(provider=>({provider,state:"connected",checkedAt:now})),attempts:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path==="/api/system-settings/ui-locale")return json({locale:"ko"});
    if(path.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    if(path==="/api/approvals")return json({approvals:[]});
    return json({});
  });
  await page.goto(url,{waitUntil:"domcontentloaded"});
  return state;
}
const input=(page:Page)=>page.locator(".composer-input textarea:visible").first();
const sendButton=(page:Page)=>page.locator(".detail-composer:visible .composer-split button").first();
/** A finger on the phone and tablet projects, a mouse on the desktop. */
const press=(target:Locator)=>test.info().project.use.hasTouch?target.tap():target.click();
const drafts=(page:Page)=>page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem("deck-drafts")??"{}")).map((item:any)=>item.text));
/** Longer than the delay with which typed text is stored. */
const settled=(page:Page)=>page.waitForTimeout(500);
async function notice(page:Page,watching:any,active:any){
  await expect.poll(()=>page.evaluate(([topic,value])=>(globalThis as any).pushLive(topic,value),[`queue:${watching.provider}:${watching.id}`,{items:[],activeTask:active}] as const)).toBeGreaterThan(0);
}
const session=(task:any)=>`/?provider=${task.provider}&task=${encodeURIComponent(task.id)}`;
async function tab(page:Page,name:"홈"|"대화"){
  const target=page.getByRole("button",{name,exact:true}).locator("visible=true").first(),back=page.getByRole("button",{name:"뒤로",exact:true}).locator("visible=true").first();
  if(!await target.isVisible())await back.click();
  await target.click();
}
async function visit(page:Page,task:any){await tab(page,"홈");await page.locator(".home-list-row:visible").filter({hasText:task.title}).first().click();await expect(input(page)).toBeVisible();}

for(const provider of ["claude","codex"] as const){
  const old=row(provider,"old"),started=row(provider,"new",{status:"running",prompt:TEXT,updatedAt:"2026-12-23T00:01:00.000Z"});
  const start=async(page:Page,change:Record<string,unknown>={},others:any[]=[])=>{
    const first={...old,...change},state=await open(page,session(first),[first,...others]);
    await expect(input(page)).toBeVisible({timeout:20_000});return state;
  };
  /** Sends the text and lets the live notice show the new task before the answer. */
  const sendThenNotice=async(page:Page,state:Awaited<ReturnType<typeof open>>)=>{
    await press(sendButton(page));await expect.poll(()=>state.sent.length).toBe(1);
    state.tasks=[started,old];await notice(page,old,started);await expect(page.locator(".composer-stop:visible")).toBeVisible();
  };

  test(`${provider}: the input empties when the live notice beats a slow answer`,async({page})=>{
    const state=await start(page);
    await page.locator(".detail-composer:visible input[type=file]").first().setInputFiles({name:"a.png",mimeType:"image/png",buffer:Buffer.from("png")});
    await expect(page.locator(".detail-composer:visible")).toContainText("a.png");
    await input(page).fill(TEXT);await sendThenNotice(page,state);
    // Not accepted yet as far as this page knows.
    await expect(input(page)).toHaveValue(TEXT);
    await state.sent[0]!.answer({task:started});
    await expect(input(page)).toHaveValue("");await expect(page.locator(".detail-composer:visible")).not.toContainText("a.png");
    await settled(page);expect(await drafts(page)).toEqual([]);expect(state.sent).toHaveLength(1);
    await page.goto(session(started));await expect(input(page)).toBeVisible({timeout:20_000});await expect(input(page)).toHaveValue("");
  });

  test(`${provider}: the input empties when the answer comes first`,async({page})=>{
    const state=await start(page);await input(page).fill(TEXT);await input(page).press("Enter");await expect.poll(()=>state.sent.length).toBe(1);
    state.tasks=[started,old];await state.sent[0]!.answer({task:started});await expect(input(page)).toHaveValue("");
    await notice(page,started,started);await settled(page);await expect(input(page)).toHaveValue("");expect(await drafts(page)).toEqual([]);
  });

  test(`${provider}: text typed while sending stays, without the part that was sent`,async({page})=>{
    const state=await start(page);await input(page).fill(TEXT);await sendThenNotice(page,state);
    await input(page).fill(`${TEXT}\n${NEXT}`);await state.sent[0]!.answer({task:started});
    await expect(input(page)).toHaveValue(NEXT);await settled(page);expect(await drafts(page)).toEqual([NEXT]);
  });

  test(`${provider}: a failed send keeps text and file and says so`,async({page})=>{
    const state=await start(page);
    await page.locator(".detail-composer:visible input[type=file]").first().setInputFiles({name:"a.png",mimeType:"image/png",buffer:Buffer.from("png")});
    await expect(page.locator(".detail-composer:visible")).toContainText("a.png");
    await input(page).fill(TEXT);await press(sendButton(page));await expect.poll(()=>state.sent.length).toBe(1);
    await state.sent[0]!.answer({error:"작업 폴더가 없어요"},409);
    await expect(page.getByText("작업 폴더가 없어요").locator("visible=true").first()).toBeVisible();
    await expect(input(page)).toHaveValue(TEXT);await expect(page.locator(".detail-composer:visible")).toContainText("a.png");await settled(page);expect(await drafts(page)).toEqual([TEXT]);
    await press(sendButton(page));await expect.poll(()=>state.sent.length).toBe(2);await state.sent[1]!.answer({task:started});await expect(input(page)).toHaveValue("");
  });

  test(`${provider}: repeated taps and Enter deliver one request`,async({page})=>{
    const state=await start(page);await input(page).fill(TEXT);
    await sendButton(page).evaluate((button:HTMLButtonElement)=>{for(let i=0;i<4;i++)button.click();});
    for(let i=0;i<3;i++)await input(page).press("Enter");
    await expect.poll(()=>state.sent.length).toBe(1);state.tasks=[started,old];await notice(page,old,started);
    await expect(page.locator(".composer-stop:visible")).toBeVisible();await input(page).press("Enter");
    await state.sent[0]!.answer({task:started});await expect(input(page)).toHaveValue("");await input(page).press("Enter");
    await settled(page);expect(state.sent).toHaveLength(1);
  });

  test(`${provider}: leaving the session and coming back while sending`,async({page})=>{
    const other=row(provider,"other",{threadId:thread(5)}),state=await start(page,{},[other]);
    await input(page).fill(TEXT);await press(sendButton(page));await expect.poll(()=>state.sent.length).toBe(1);
    await visit(page,other);await expect(input(page)).toHaveValue("");await input(page).fill(NEXT);
    // The server has not registered the request yet.
    await visit(page,old);await expect(input(page)).toHaveValue(TEXT);await settled(page);
    state.tasks=[started,old,other];await state.sent[0]!.answer({task:started});
    await expect(input(page)).toHaveValue("");await settled(page);expect(await drafts(page)).toEqual([NEXT]);
    await visit(page,other);await expect(input(page)).toHaveValue(NEXT);
  });

  test(`${provider}: a reload while sending asks the server what happened`,async({page})=>{
    const state=await start(page);await input(page).fill(TEXT);await press(sendButton(page));await expect.poll(()=>state.sent.length).toBe(1);
    await input(page).fill(`${TEXT} ${NEXT}`);await settled(page);
    state.outcome={state:"completed",response:{}};state.tasks=[started,old];await page.goto(session(started));
    await expect(input(page)).toHaveValue(NEXT,{timeout:20_000});await settled(page);expect(await drafts(page)).toEqual([NEXT]);
  });

  test(`${provider}: a queued request leaves the input when its answer is slow`,async({page})=>{
    const state=await start(page,{status:"running"});await input(page).fill(TEXT);await input(page).press("Enter");await expect.poll(()=>state.sent.length).toBe(1);
    expect(state.sent[0]!.path).toMatch(/message-queue$/);
    state.tasks=[started,old];await notice(page,old,started);await input(page).fill(`${TEXT}\n${NEXT}`);
    await state.sent[0]!.answer({item:{id:"q1",prompt:TEXT,status:"queued",createdAt:now}});
    await expect(input(page)).toHaveValue(NEXT);await settled(page);expect(await drafts(page)).toEqual([NEXT]);
  });

  test(`${provider}: Korean text still being composed is sent whole and leaves`,async({page})=>{
    const state=await start(page),keyboard=await page.context().newCDPSession(page);await input(page).focus();
    await keyboard.send("Input.insertText",{text:"간격을 줄여 "});await keyboard.send("Input.imeSetComposition",{text:"줘",selectionStart:1,selectionEnd:1});
    // Enter belongs to the keyboard while it is composing.
    await input(page).evaluate(node=>node.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",isComposing:true,bubbles:true,cancelable:true})));expect(state.sent).toHaveLength(0);
    await press(sendButton(page));await expect.poll(()=>state.sent.map(item=>item.prompt)).toEqual(["간격을 줄여 줘"]);
    state.tasks=[started,old];await notice(page,old,started);await state.sent[0]!.answer({task:started});await expect(input(page)).toHaveValue("");await settled(page);await expect(input(page)).toHaveValue("");expect(await drafts(page)).toEqual([]);
  });
}

const fresh=row("claude","fresh",{threadId:null,status:"running",prompt:TEXT});
test("the home input is empty after its task started, also when the page reloads early",async({page})=>{
  const state=await open(page,"/",[]);state.eventsHeld=true;
  const ask=page.locator(".home-ask-box textarea");await expect(page.locator(".home-ask-start")).toBeVisible({timeout:20_000});await ask.fill(TEXT);await expect(page.locator(".home-ask-start")).toBeEnabled();
  await press(page.locator(".home-ask-start"));await expect.poll(()=>state.sent.length).toBe(1);await settled(page);
  state.tasks=[fresh];await state.sent[0]!.answer({task:fresh});await expect(ask).toBeHidden();await settled(page);
  // The history of the new task is still loading.
  expect(await drafts(page)).toEqual([]);await page.goto("/");await expect(ask).toHaveValue("",{timeout:20_000});expect(state.sent).toHaveLength(1);
});
test("text typed in the new task window while it starts is kept",async({page})=>{
  const state=await open(page,"/",[]);
  await page.getByRole("button",{name:"작업 생성",exact:true}).locator("visible=true").first().click({timeout:20_000});
  const dialog=page.getByRole("dialog"),request=dialog.getByRole("textbox",{name:"요청",exact:true}),go=dialog.getByRole("button",{name:"작업 시작",exact:true});
  await request.fill(TEXT);await expect(go).toBeEnabled();await go.evaluate((button:HTMLButtonElement)=>{button.click();button.click();});await expect.poll(()=>state.sent.length).toBe(1);
  await request.fill(`${TEXT}\n${NEXT}`);state.tasks=[fresh];await state.sent[0]!.answer({task:fresh});
  await expect(dialog).toHaveCount(0);await settled(page);expect(await drafts(page)).toEqual([NEXT]);expect(state.sent).toHaveLength(1);
});
test("a new task that failed keeps its text and says so",async({page})=>{
  const state=await open(page,"/",[]);await expect(page.locator(".home-ask-start")).toBeVisible({timeout:20_000});await page.locator(".home-ask-box textarea").fill(TEXT);
  await press(page.locator(".home-ask-start"));await expect.poll(()=>state.sent.length).toBe(1);await state.sent[0]!.answer({error:"시작하지 못했어요"},409);
  const dialog=page.getByRole("dialog");await expect(dialog).toContainText("시작하지 못했어요");await expect(dialog.getByRole("textbox",{name:"요청",exact:true})).toHaveValue(TEXT);
});
test("the conversation input empties after leaving and coming back while sending",async({page})=>{
  const state=await open(page,"/",[]);
  const next=page.locator("#conversation-next"),card=page.locator(".collaboration-card:visible").first();
  await tab(page,"대화");await card.click();
  await next.fill(TEXT);await next.press("Enter");await expect.poll(()=>state.sent.length).toBe(1);
  await tab(page,"홈");await expect(next).toHaveCount(0);
  await tab(page,"대화");await card.click();await expect(next).toHaveValue(TEXT);await settled(page);
  await state.sent[0]!.answer(detail);await expect(next).toHaveValue("");await settled(page);expect(await drafts(page)).toEqual([]);expect(state.sent).toHaveLength(1);
});
