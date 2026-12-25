import {expect,test,type Page} from "@playwright/test";

// The switch only asks the server; what happens on the way is pushed or polled back.
const now="2026-12-22T00:00:00.000Z";
const workspace=(id:string,hostId:string)=>({id,projectId:"p",hostId,rootId:`r-${hostId}`,relativePath:id,displayName:`${id} folder`,canonicalPath:`/srv/${hostId}/${id}`,workspaceType:"existing",lastGitStatus:{repository:true,branch:"main"},createdAt:now,updatedAt:now,archivedAt:null});
const old={id:"claude:old",provider:"claude",nativeId:"old",threadId:"dddddddd-dddd-4ddd-8ddd-dddddddddddd",projectId:"p",title:"옮길 세션",prompt:"처음",status:"completed",createdAt:now,updatedAt:now,result:"done",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"nas",metadata:{} as Record<string,unknown>};
const moved={...old,id:"claude:remote:new",nativeId:"new",threadId:"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",executionHostId:"pc",workspaceId:"pc-nas",prompt:"이어서",metadata:{movedFrom:{taskId:old.id,conversationId:"x"}}};
const run=(change:Record<string,unknown>={})=>({id:"11111111-1111-4111-8111-111111111111",kind:"create",state:"running",step:"waking",code:null,detail:null,files:[],provider:"claude",title:"새 일",from:{hostId:"local",workspaceId:"nas"},to:{hostId:"pc",workspaceId:"pc-nas"},sourceTaskId:null,taskId:null,copied:0,excluded:[],truncated:false,linkId:"22222222-2222-4222-8222-222222222222",progress:null,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),queued:false,prompt:null,...change});
const reading=(name:string)=>({name,uptimeSec:9000,cpu:{name:"CPU",cores:8,ghz:4,percent:37,temperature:null},memory:{totalGb:16,usedGb:6,percent:35,speed:null},gpu:null,drives:[{name:"C",sizeGb:2000,freeGb:150}],network:null});
const link=(change:Record<string,unknown>={})=>({id:"22222222-2222-4222-8222-222222222222",serverWorkspaceId:"nas",path:"샘플 앱",deviceWorkspaceId:"pc-nas",name:"nas folder - 샘플 앱",devicePath:"/home/me/workhouse/nas folder - 샘플 앱",onDevice:false,released:false,lastSyncedAt:now,lastReturnedAt:now,problem:null,progress:null,left:null,secrets:[],history:[],...change});
const file=(size:number)=>({size,mtimeMs:Date.parse(now)});
const conflict={code:"CONFLICT",files:["설명.md","그림/표지.png"],conflicts:[{path:"설명.md",server:file(1200),device:file(1350)},{path:"그림/표지.png",server:null,device:file(2_400_000)}],conflictCount:2,deleted:null,at:now};
type State={folders:any[];runs:any[];device:any;taskDevice:any;posts:Array<{path:string;body:any}>;tasks:any[];chip:boolean;hold:Promise<void>|null;refuse:null|{code:string;error:string;errorParams?:object};stopsLater:boolean;suggest:any};

async function open(page:Page,change:Partial<State>={},url="/"){
  const state:State={folders:[],runs:[],device:{hostId:"pc",name:"Studio PC",online:false,canWake:true,canSync:true},taskDevice:{reason:null,here:false,onDevice:false,folder:"",workspaceId:"nas",movedTo:null},posts:[],tasks:[old],chip:false,hold:null,refuse:null,stopsLater:false,suggest:{folder:"",candidates:[{folder:"",reason:"session"}]},...change};
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=decodeURIComponent(new URL(request.url()).pathname),method=request.method(),json=(value:unknown,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(value)});
    if(method!=="GET"&&/run-on-pc|\/device$|\/messages$|^\/api\/tasks$/.test(path))state.posts.push({path,body:request.postDataJSON()});
    if(state.chip&&path==="/api/server-status")return json({enabled:true,card:false,chip:true,status:{state:"online",reading:reading("Server"),readAt:now,checkedAt:now,history:[]}});
    if(state.chip&&path==="/api/device-status")return json({enabled:true,chip:true,hostId:"pc",missingGpu:"",power:{ready:true,run:null,targets:[]},status:{state:"online",reading:reading("STUDIO"),readAt:now,checkedAt:now,history:[]}});
    if(path==="/api/run-on-pc")return json({device:state.device,folders:state.folders,runs:state.runs});
    if(path==="/api/run-on-pc/suggest")return json(typeof state.suggest==="function"?state.suggest(request.postDataJSON()):state.suggest);
    if(path==="/api/run-on-pc/preview")return json({files:12_480,bytes:3_400_000_000,held:{files:42,bytes:2_900_000_000,names:["영상/원본.mp4"]},secrets:{count:2,names:[".env","서명/release.keystore"]},service:{count:0,names:[]},folders:{count:1,names:["node_modules"]},links:{count:0,names:[]},lastSyncedAt:null});
    if(/run-on-pc\/folders\//.test(path)){const action=path.split("/").at(-1);state.folders=state.folders.map(item=>action==="release"?{...item,released:true}:action==="undo"?{...item,history:item.history.map((row:any)=>({...row,undone:true}))}:{...item,problem:null});return json({folders:state.folders,...(action==="undo"?{undo:{restored:3,left:["설명.md"]}}:{})});}
    if(path==="/api/run-on-pc/general")return json({workspace:{...workspace("general","pc"),canonicalPath:"/home/me/workhouse/PC 작업"}});
    if(path==="/api/workspaces/nas/files")return json({current:{id:"x",relativePath:"."},entries:new URL(request.url()).searchParams.get("entryId")?[]:["샘플 앱","다른 앱",".git"].map(name=>({id:`id-${name}`,name,type:"directory",relativePath:name}))});
    if((path==="/api/run-on-pc/tasks"||path.endsWith("/messages"))&&method==="POST"){await state.hold;if(state.refuse)return json({ok:false,...state.refuse},409);}
    if(path==="/api/run-on-pc/tasks"){state.runs=[run()];return json({run:state.runs[0]});}
    if(path.endsWith("/answer")){const answer=request.postDataJSON().answer;
      // A running copy is only told to stop; it ends a moment later.
      if(answer==="cancel"&&state.stopsLater&&state.runs[0].state==="running")return json({run:state.runs[0]});
      state.runs=[{...state.runs[0],state:answer==="retry"?"running":answer==="stay"?"stayed":"cancelled",step:answer==="retry"?"checking":null,taskId:answer==="stay"?old.id:null,code:null}];return json({run:state.runs[0]});}
    if(path.endsWith("/device")){if(method==="PUT")state.taskDevice={...state.taskDevice,onDevice:request.postDataJSON().onDevice,folder:request.postDataJSON().folder};return json({device:state.device,...state.taskDevice});}
    if(path.endsWith("/messages")&&method==="POST"){state.runs=[run({kind:"move",sourceTaskId:old.id,prompt:request.postDataJSON().prompt})];return json({task:old,run:state.runs[0]});}
    if(path.endsWith("/earlier"))return json({parts:[{fromHostId:"local",toHostId:"pc",movedAt:now,lines:[{role:"user",content:"처음 부탁",timestamp:now},{role:"assistant",content:"처음 답변",timestamp:now}]}],truncated:false});
    if(path===`/api/tasks/claude/${old.id}/snapshot`)return json({task:old,...(state.tasks.includes(moved)?{continuesIn:moved}:{})});
    if(path===`/api/tasks/claude/${moved.id}/snapshot`||path===`/api/tasks/claude/${moved.id}`)return json({task:moved});
    if(path===`/api/tasks/claude/${old.id}`)return json({task:old});
    if(path.endsWith("/events"))return json({events:path.includes("remote:new")?[{type:"message",content:"[CLAUDEX EARLIER CONVERSATION — x]\n처음 부탁\n[END CLAUDEX EARLIER CONVERSATION]\n\n[CURRENT USER REQUEST]\n이어서 부탁",timestamp:now,metadata:{role:"user",section:"request"}},{type:"message_completed",content:"이어진 답변",timestamp:now,metadata:{role:"agent",phase:"final_answer"}}]:[],latestSequence:0});
    if(path==="/api/tasks")return json({tasks:state.tasks,partial:false,warnings:[]});
    if(path.endsWith("/message-queue"))return json({items:[],activeTask:null});
    if(path==="/api/workspaces"||path==="/api/location-options")return json({projects:[{id:"p",name:"P",enabled:true}],workspaces:[workspace("nas","local"),workspace("pc-nas","pc")]});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",type:"local",displayName:"Home NAS",platform:"linux",status:"online"},{id:"pc",type:"worker",displayName:"Studio PC",platform:"linux",status:"offline"}]});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:now}],attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    if(path==="/api/approvals")return json({approvals:[]});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/codex/threads")return json({threads:[]});
    return json({});
  });
  await page.goto(url,{waitUntil:"domcontentloaded"});
  return state;
}
const toggle=(page:Page)=>page.getByRole("switch",{name:"PC에서 작업"});
const shoot=async(page:Page,project:string,name:string)=>{if(process.env.DEVICE_SHOTS)for(const theme of ["dark","light"]){await page.evaluate(value=>{document.documentElement.dataset.theme=value;},theme);await page.waitForTimeout(250);await page.screenshot({path:`${process.env.DEVICE_SHOTS}/${project}-${name}-${theme}.png`});}};
const window_=(page:Page)=>page.locator(".device-run");
const create=async(page:Page)=>{
  await page.getByRole("button",{name:"작업 생성",exact:true}).locator("visible=true").first().click({timeout:20_000});
  await page.locator("#create-workspace").selectOption("nas");
};
const composer=(page:Page)=>page.locator(".composer-input textarea:visible").first();

test("a new session can start on a sleeping PC, and nothing starts elsewhere by itself",async({page},info)=>{
  const state=await open(page);await create(page);
  await expect(toggle(page)).toBeEnabled();await toggle(page).click();
  await expect(page.locator(".pc-folder")).toContainText("파일 12,480개");await expect(page.locator(".pc-folder")).toContainText(".env, 서명/release.keystore");await expect(page.locator(".create-target")).toHaveText("Studio PC · nas folder");
  await page.getByRole("button",{name:"폴더 고르기"}).click();await expect(page.locator(".pc-folder-list button")).toHaveCount(2);await page.locator(".pc-folder-list").getByRole("button",{name:"샘플 앱"}).click();
  await expect(page.locator(".pc-folder-now")).toContainText("샘플 앱");await expect(page.locator(".create-target")).toHaveText("Studio PC · nas folder - 샘플 앱");await expect(page.locator(".pc-folder")).toContainText("파일 12,480개");await page.locator(".pc-folder").scrollIntoViewIfNeeded();await shoot(page,info.project.name,"pc-create");
  await page.getByRole("dialog").getByRole("textbox",{name:"요청",exact:true}).fill("새 일");
  await page.getByRole("dialog").getByRole("button",{name:"작업 시작",exact:true}).click();
  await expect(window_(page)).toContainText("PC 깨우기");
  const sent=()=>state.posts.filter(item=>!/\/(?:preview|suggest)$/.test(item.path));expect(sent().map(item=>item.path)).toEqual(["/api/run-on-pc/tasks"]);expect(sent()[0]!.body).toMatchObject({workspaceId:"nas",folder:"샘플 앱",prompt:"새 일"});
  state.runs=[run({step:"copying",progress:{phase:"copying",files:5_310,totalFiles:12_480,bytes:1_450_000_000,totalBytes:3_400_000_000,to:"device"}})];
  await expect(window_(page).getByRole("progressbar")).toHaveAttribute("aria-valuenow","42",{timeout:10_000});await expect(window_(page)).toContainText("5,310/12,480개");await shoot(page,info.project.name,"pc-progress");
  state.runs=[run({state:"asking",step:null,code:"WAKE_FAILED"})];
  await expect(window_(page)).toContainText("PC를 깨우지 못했어요.",{timeout:10_000});
  await expect(window_(page).getByRole("button",{name:"Home NAS에서 하기"})).toBeVisible();
  await page.keyboard.press("Escape");await expect(window_(page)).toBeVisible();
  expect(sent()).toHaveLength(1);
  await window_(page).getByRole("button",{name:"다시 시도"}).click();
  await expect(window_(page)).toContainText("두 폴더 비교");expect(state.posts.at(-1)!.body).toEqual({answer:"retry"});
  state.runs=[run({state:"asking",step:null,code:"WORKER_OFFLINE",prompt:"새 일"})];
  await expect(window_(page)).toContainText("PC Worker가 접속하지 않았어요.",{timeout:10_000});
  await window_(page).getByRole("button",{name:"취소"}).click();
  await expect(page.getByRole("dialog").getByRole("textbox",{name:"요청",exact:true})).toHaveValue("새 일");
});

test("the folder is found from the request, and asked for when it is not clear",async({page},info)=>{
  const state=await open(page,{suggest:(body:any)=>body.prompt.includes("상점")?{folder:"상점",candidates:[{folder:"상점",reason:"request"}]}:{folder:null,candidates:[{folder:"앱/샘플 앱",reason:"recent"}]}});await create(page);await toggle(page).click();
  const chooser=page.locator(".pc-folder"),start=page.getByRole("dialog").getByRole("button",{name:"작업 시작",exact:true}),prompt=page.getByRole("dialog").getByRole("textbox",{name:"요청",exact:true});
  await expect(chooser).toContainText("아직 고르지 않음");await prompt.fill("버그를 고쳐 줘");await expect(chooser.getByRole("group",{name:"어느 폴더에서 할까요?"}).getByRole("button")).toHaveCount(2);await page.waitForTimeout(900);await expect(start).toBeDisabled();
  await chooser.scrollIntoViewIfNeeded();await shoot(page,info.project.name,"pc-ask");const box=await chooser.boundingBox();expect(box!.x+box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await prompt.fill("상점 버그를 고쳐 줘");await expect(chooser.locator(".pc-folder-now")).toContainText("상점요청에 나온 폴더예요");await expect(chooser).toContainText("큰 파일 42개");await expect(start).toBeEnabled();await chooser.scrollIntoViewIfNeeded();await shoot(page,info.project.name,"pc-found");
  await prompt.fill("버그를 고쳐 줘");await chooser.getByRole("button",{name:/샘플 앱/}).click();await prompt.fill("상점 버그를 고쳐 줘");await page.waitForTimeout(900);await expect(chooser.locator(".pc-folder-now")).toContainText("앱/샘플 앱");
  await start.click();await expect(window_(page)).toBeVisible();expect(state.posts.find(item=>item.path==="/api/run-on-pc/tasks")!.body).toMatchObject({folder:"앱/샘플 앱"});
});

test("an open session waits with the switch until its folder is chosen",async({page})=>{
  const state=await open(page,{suggest:{folder:null,candidates:[{folder:"앱/샘플 앱",reason:"session"},{folder:"상점",reason:"session"}]}},`/?provider=claude&task=${encodeURIComponent(old.id)}`);
  await expect(composer(page)).toBeVisible({timeout:20_000});await page.getByRole("button",{name:"모델 및 권한 설정"}).locator("visible=true").first().click();
  await toggle(page).click();await expect(page.getByText("옮길 폴더를 먼저 골라 주세요.")).toBeVisible();const sent=()=>state.posts.filter(item=>item.path.endsWith("/device"));expect(sent()).toEqual([]);
  await page.locator(".pc-folder").getByRole("button",{name:/상점/}).click();await expect(page.getByText("다음 요청부터 PC에서 이어 갑니다.")).toBeVisible();expect(sent().map(item=>item.body)).toEqual([{onDevice:true,folder:"상점"}]);
});

test("a folder of a container is refused with the reason before anything starts",async({page},info)=>{
  await open(page);await page.route("**/api/run-on-pc/preview",route=>route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({ok:false,error:"A container keeps its data here.",code:"FOLDER_CONTAINER",errorParams:{name:"game",path:"/srv/nas/save"}})}));
  await create(page);await toggle(page).click();await expect(page.locator(".pc-folder").getByRole("alert")).toHaveText("컨테이너(game)가 /srv/nas/save에 데이터를 쓰고 있어 옮길 수 없어요. 다른 폴더를 골라 주세요.");await page.locator(".pc-folder").scrollIntoViewIfNeeded();await shoot(page,info.project.name,"pc-container");
});

test("the switch is off with its reason when it cannot be used",async({page})=>{
  const state=await open(page,{device:{hostId:"pc",name:"Studio PC",online:true,canWake:true,canSync:false}});await create(page);
  await expect(toggle(page)).toBeDisabled();await expect(page.locator(".create-on-pc")).toContainText("PC Worker를 업데이트하면");
  state.device={...state.device,online:false,canSync:true,canWake:false};
  await page.reload();await create(page);
  await expect(toggle(page)).toBeDisabled();await expect(page.locator(".create-on-pc")).toContainText("깨우기 설정이 없어요");
});

test("an open session changes its computer with the next request and gives the text back on cancel",async({page})=>{
  const state=await open(page,{},`/?provider=claude&task=${encodeURIComponent(old.id)}`);
  await expect(composer(page)).toBeVisible({timeout:20_000});
  await page.getByRole("button",{name:"모델 및 권한 설정"}).locator("visible=true").first().click();
  await toggle(page).click();await expect(page.getByText("다음 요청부터 PC에서 이어 갑니다.")).toBeVisible();
  expect(state.posts.filter(item=>!/\/(?:preview|suggest)$/.test(item.path))).toEqual([{path:`/api/tasks/claude/${old.id}/device`,body:{onDevice:true,folder:""}}]);
  await expect(page.locator(".run-on-pc .pc-folder")).toContainText("파일 12,480개");
  await page.keyboard.press("Escape");
  await composer(page).fill("PC에서 이어 줘");await page.getByRole("button",{name:"보내기",exact:true}).locator("visible=true").first().click();
  await expect(window_(page)).toBeVisible();await expect(composer(page)).toHaveValue("");
  state.runs=[{...state.runs[0],state:"asking",step:null,code:"BLOCKED",files:["mine.txt"]}];
  await expect(window_(page)).toContainText("mine.txt",{timeout:10_000});
  await window_(page).getByRole("button",{name:"취소"}).click();
  await expect(window_(page)).toHaveCount(0);await expect(composer(page)).toHaveValue("PC에서 이어 줘");
});

test("an old link opens the moved session as one conversation",async({page})=>{
  await open(page,{tasks:[moved]},`/?provider=claude&task=${encodeURIComponent(old.id)}`);
  await expect(page.getByText("처음 답변")).toBeVisible({timeout:20_000});
  await expect(page.getByText("여기부터 Studio PC에서 이어짐")).toBeVisible();
  await expect(page.getByText("이어진 답변")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("CLAUDEX EARLIER");
});

test("another device shows one line for a waiting run, and its window only on request",async({page},info)=>{
  const state=await open(page),line=page.locator(".waiting-run:visible");await expect(page.getByRole("button",{name:"작업 생성",exact:true}).locator("visible=true").first()).toBeVisible({timeout:20_000});
  state.runs=[run({state:"done",step:null,taskId:moved.id})];await page.evaluate(()=>window.dispatchEvent(new Event("online")));
  await page.waitForTimeout(1_500);await expect(window_(page)).toHaveCount(0);await expect(line).toHaveCount(0);
  state.runs=[run({state:"asking",step:null,code:"PROVIDER_SIGNED_OUT",title:"다른 기기의 긴 제목 ".repeat(12)})];await page.reload();
  await expect(line).toContainText("답을 기다리는 PC 작업",{timeout:20_000});await expect(window_(page)).toHaveCount(0);
  const box=(await line.boundingBox())!;expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize()!.width);expect(box.height).toBeLessThan(60);await shoot(page,info.project.name,"pc-waiting");
  await line.click();await expect(window_(page)).toContainText("로그인되어 있지 않아요");await expect(line).toHaveCount(0);
  // From here on this device answers for it, also after a reload.
  await page.reload();await expect(window_(page)).toContainText("로그인되어 있지 않아요",{timeout:20_000});
});

test("the screen that started a run still has its window after a reload",async({page})=>{
  const state=await open(page);await create(page);await expect(toggle(page)).toBeEnabled();await toggle(page).click();
  await page.getByRole("dialog").getByRole("textbox",{name:"요청",exact:true}).fill("새 일");await page.getByRole("dialog").getByRole("button",{name:"작업 시작",exact:true}).click();await expect(window_(page)).toBeVisible();
  state.runs=[run({state:"asking",step:null,code:"WORKER_OFFLINE",prompt:"새 일"})];await page.reload();
  await expect(window_(page)).toContainText("PC Worker가 접속하지 않았어요.",{timeout:20_000});await expect(page.locator(".waiting-run")).toHaveCount(0);
});

test("a long request and long computer names stay inside the window at every width",async({page},info)=>{
  test.setTimeout(90_000);
  const NAME="거실-책상-아래에-둔-아주-긴-이름의-데스크톱-WORKSTATION_2026_DEVELOPMENT_MACHINE",title="시작 결과 창이 좁은 화면에서 잘리는 문제를 확인하고 고쳐 줘. ".repeat(12)+"unbroken".repeat(20);
  const state=await open(page);
  await page.route("**/api/hosts",route=>route.fulfill({json:{hosts:[{id:"local",type:"local",displayName:`NAS-${NAME}`,platform:"linux",status:"online"},{id:"pc",type:"worker",displayName:`PC-${NAME}`,platform:"linux",status:"online"}]}}));
  const start=run({kind:"move",sourceTaskId:old.id,title}),shapes={
    running:{...start,step:"copying",progress:{phase:"copying",files:5_310,totalFiles:12_480,bytes:1_450_000_000,totalBytes:3_400_000_000,to:"device"}},
    failed:{...start,state:"asking",step:null,code:"FAILED",detail:"x".repeat(200),files:[`${"p".repeat(120)}.txt`]},
    done:{...start,state:"done",step:null,taskId:moved.id,copied:4,excluded:[".env"]}
  };
  for(const [name,shape] of Object.entries(shapes)){
    // Running first, so the end belongs to a run this page has followed.
    state.runs=[shapes.running];await page.goto(`/?provider=claude&task=${encodeURIComponent(old.id)}`);
    await expect(window_(page).getByRole("progressbar")).toBeVisible({timeout:20_000});
    state.runs=[shape];await expect(window_(page).getByRole("button",{name:{running:"닫고 기다리기",failed:"다시 시도",done:"세션 열기"}[name]!})).toBeVisible({timeout:10_000});
    for(const width of [360,412,614,800,1280]){
      await page.setViewportSize({width,height:900});await expect(window_(page).locator("h2")).toContainText(`PC-${NAME}`);
      const out=await window_(page).evaluate(node=>{
        const box=node.getBoundingClientRect(),request=node.querySelector("header small") as HTMLElement;
        return{scrolls:node.scrollWidth>node.clientWidth,screen:box.left>=0&&box.right<=innerWidth,cut:[...node.querySelectorAll("h2,button,p,li,strong,small,svg")].filter(item=>{const at=item.getBoundingClientRect();return at.left<box.left||at.right>box.right;}).map(item=>item.outerHTML.slice(0,80)),oneLine:request.scrollWidth>request.clientWidth&&getComputedStyle(request).textOverflow==="ellipsis"};
      });
      expect(out,`${name} at ${width}`).toEqual({scrolls:false,screen:true,cut:[],oneLine:true});
      await shoot(page,info.project.name,`pc-long-${name}-${width}`);
    }
  }
});

test("the status chip stays clear of an open session and under the windows of a move",async({page},info)=>{
  const state=await open(page,{chip:true},`/?provider=claude&task=${encodeURIComponent(old.id)}`),chip=page.locator(".device-chip");
  const shot=async(name:string)=>{if(process.env.DEVICE_SHOTS)await page.screenshot({path:`${process.env.DEVICE_SHOTS}/${info.project.name}-${name}.png`});};
  const onTop=()=>chip.evaluate(node=>{const box=node.getBoundingClientRect(),at=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);return Boolean(at&&node.contains(at));});
  await expect(composer(page)).toBeVisible({timeout:20_000});await expect(chip).toContainText("37%");
  expect(await onTop()).toBe(true);await shot("chip-session");
  // Neither covers the other: a click on the chip opens it, and the switch still answers.
  await chip.click();await expect(page.getByRole("dialog",{name:"서버와 PC 상태"})).toBeVisible();await shot("chip-open");await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"모델 및 권한 설정"}).locator("visible=true").first().click();
  await shot("chip-switch");await toggle(page).click();await expect(page.getByText("다음 요청부터 PC에서 이어 갑니다.")).toBeVisible();
  await page.keyboard.press("Escape");
  await composer(page).fill("PC에서 이어 줘");await page.getByRole("button",{name:"보내기",exact:true}).locator("visible=true").first().click();
  await expect(window_(page)).toBeVisible();expect(await onTop()).toBe(false);await shot("chip-run");
  state.runs=[run({state:"done",step:null,kind:"move",sourceTaskId:old.id,taskId:moved.id})];
});

test("files that changed on both computers are chosen one by one before the run goes on",async({page},info)=>{
  const state=await open(page,{folders:[link({problem:conflict})],runs:[run({state:"asking",step:null,code:"CONFLICT",files:conflict.files})]});await page.locator(".waiting-run:visible").click({timeout:20_000});
  await expect(window_(page)).toContainText("아무것도 덮어쓰지 않았어요",{timeout:20_000});await expect(window_(page).getByRole("button",{name:"다시 시도"})).toHaveCount(0);
  const apply=window_(page).getByRole("button",{name:"고른 대로 맞추기"});await expect(apply).toBeDisabled();await expect(window_(page).getByRole("radio",{checked:true})).toHaveCount(0);
  await window_(page).getByRole("radiogroup",{name:"설명.md"}).getByRole("radio",{name:/PC/}).click();await expect(apply).toBeDisabled();
  await window_(page).getByRole("radiogroup",{name:"그림/표지.png"}).getByRole("radio",{name:/서버/}).click();await shoot(page,info.project.name,"pc-conflict");await apply.click();
  await expect.poll(()=>state.posts.map(item=>item.path.split("/").at(-1))).toEqual(["resolve","answer"]);
  expect(state.posts[0]!.body).toMatchObject({choices:[{path:"설명.md",use:"device"},{path:"그림/표지.png",use:"server"}]});expect(state.posts[1]!.body).toEqual({answer:"retry"});
});

test("work that returns from the PC asks about many deletions, and can wait",async({page})=>{
  const problem={code:"MANY_DELETED",files:["a.txt","b.txt"],conflicts:[],conflictCount:0,deleted:{side:"device",count:42},at:now},state=await open(page,{folders:[link({onDevice:true,problem})]});
  const dialog=page.getByRole("dialog",{name:"PC에서 돌아온 파일을 확인해 주세요"});await expect(dialog).toContainText("PC에서 파일 42개가 지워졌어요",{timeout:20_000});
  await page.keyboard.press("Escape");await expect(dialog).toHaveCount(0);expect(state.posts).toEqual([]);
  await page.reload();await dialog.getByRole("button",{name:"파일 되살리기"}).click();await expect(dialog).toHaveCount(0);expect(state.posts[0]!.body).toEqual({deleted:"restore"});
});

test("settings show where each folder stands, and undo and opening work there",async({page},info)=>{
  const state=await open(page,{device:{hostId:"pc",name:"Studio PC",online:false,canWake:true,canSync:true},folders:[
    link({onDevice:true,left:{files:7,bytes:1},secrets:[".env"],problem:{code:"FOLDER_CONTAINER",files:["game: /srv/nas/샘플 앱/save"],conflicts:[],conflictCount:0,deleted:null,at:now}}),
    link({id:"33333333-3333-4333-8333-333333333333",path:"다른 앱",name:"nas folder - 다른 앱",devicePath:"/home/me/workhouse/nas folder - 다른 앱",unread:{server:[],device:["그림/표지.png","메모.txt"]},history:[{runId:"r1",at:now,toServer:{copied:3,removed:1},toDevice:{copied:0,removed:0},undone:false}]})
  ]});
  const section=page.locator(".settings-section").filter({hasText:"PC로 옮긴 폴더"});
  await expect(page.getByRole("button",{name:"작업 생성",exact:true}).locator("visible=true").first()).toBeVisible({timeout:20_000});
  const more=page.getByRole("banner").getByRole("button",{name:"추가 작업",exact:true});if(await more.isVisible())await more.click();
  await page.getByRole("button",{name:"설정 열기",exact:true}).click();await page.locator(".global-settings").getByRole("button",{name:"일반·화면",exact:true}).click();
  await expect(section).toContainText("아직 가져오지 못한 파일 7개",{timeout:20_000});await section.scrollIntoViewIfNeeded();
  await expect(section).toContainText("컨테이너가 이 폴더에 데이터를 쓰고 있어 옮길 수 없어요");await expect(section).toContainText("game: /srv/nas/샘플 앱/save");await expect(section).toContainText("PC에서 읽지 못해 양쪽 모두 그대로 둔 것: 그림/표지.png, 메모.txt");
  await section.locator("summary").click();await shoot(page,info.project.name,"pc-settings");
  await section.getByRole("button",{name:"되돌리기"}).click();await expect(section).toContainText("파일 3개를 되돌렸어요. 그 뒤에 또 바뀌어 그대로 둔 파일: 설명.md");
  await section.getByRole("button",{name:"서버에서 작업 허용"}).click();await expect(section).toContainText("서버에서 작업할 수 있어요");expect(state.posts.map(item=>item.path.split("/").at(-1))).toEqual(["undo","release"]);
  for(const button of await section.getByRole("button").all())expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(36);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

// What was typed stays the user's: it leaves the input once the request was
// accepted, and comes back when the way to the PC ends without a session.
const TEXT="샘플 앱 설명을 고쳐 줘",NEXT="그다음 표지도 봐 줘";
const gate=()=>{let release=()=>{};const hold=new Promise<void>(resolve=>{release=resolve;});return{hold,release};};
const copying=(change:Record<string,unknown>={})=>run({step:"copying",prompt:TEXT,progress:{phase:"copying",files:5_310,totalFiles:12_480,bytes:1_450_000_000,totalBytes:3_400_000_000,to:"device"},...change});
const request=(page:Page)=>page.getByRole("dialog").getByRole("textbox",{name:"요청",exact:true});
const starts=(state:State)=>state.posts.filter(item=>/run-on-pc\/tasks$|\/messages$/.test(item.path));
const texts=(page:Page)=>page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem("deck-drafts")??"{}")).map((item:any)=>item.text));
const stored=(page:Page,value:string[])=>expect.poll(()=>texts(page)).toEqual(value);
const createOnPc=async(page:Page)=>{await create(page);await toggle(page).click();await expect(page.locator(".pc-folder")).toContainText("파일 12,480개");await request(page).fill(TEXT);};
const openSession=async(page:Page,change:Partial<State>={})=>{const state=await open(page,change,`/?provider=claude&task=${encodeURIComponent(old.id)}`);await expect(composer(page)).toBeVisible({timeout:20_000});return state;};
const sendIt=(page:Page)=>page.getByRole("button",{name:"보내기",exact:true}).locator("visible=true").first();

test("a new task for the PC leaves its window once, and text typed meanwhile stays during a long copy",async({page})=>{
  const {hold,release}=gate(),state=await open(page,{hold});await createOnPc(page);
  await expect(page.getByRole("dialog").getByRole("button",{name:"작업 시작",exact:true})).toBeEnabled();
  await page.getByRole("dialog").getByRole("button",{name:"작업 시작",exact:true}).evaluate((button:HTMLButtonElement)=>{for(let i=0;i<4;i++)button.click();});
  await expect.poll(()=>starts(state).length).toBe(1);await expect(request(page)).toHaveValue(TEXT);await request(page).fill(`${TEXT}\n${NEXT}`);
  release();await expect(window_(page)).toBeVisible();await stored(page,[NEXT]);
  state.runs=[copying()];await expect(window_(page).getByRole("progressbar")).toHaveAttribute("aria-valuenow","42",{timeout:10_000});
  await window_(page).getByRole("button",{name:"닫고 기다리기"}).click();await expect(window_(page)).toHaveCount(0);
  await create(page);await expect(request(page)).toHaveValue(NEXT);
  expect(starts(state)).toHaveLength(1);expect(starts(state)[0]!.body).toMatchObject({prompt:TEXT,workspaceId:"nas",folder:""});
});

test("a new task for the PC that is refused keeps its text and says why",async({page})=>{
  const state=await open(page,{refuse:{code:"FOLDER_CONTAINER",error:"A container keeps its data here.",errorParams:{name:"game",path:"/srv/nas/save"}}});await createOnPc(page);
  await page.getByRole("dialog").getByRole("button",{name:"작업 시작",exact:true}).click();
  await expect(page.getByRole("dialog")).toContainText("컨테이너(game)");await expect(request(page)).toHaveValue(TEXT);await stored(page,[TEXT]);
  state.refuse=null;await page.getByRole("dialog").getByRole("button",{name:"작업 시작",exact:true}).click();await expect(window_(page)).toBeVisible();await stored(page,[]);expect(starts(state)).toHaveLength(2);
});

test("a copy for a new task that fails goes on without a second request, and gives the text back on cancel",async({page})=>{
  const state=await open(page);await createOnPc(page);await page.getByRole("dialog").getByRole("button",{name:"작업 시작",exact:true}).click();await expect(window_(page)).toBeVisible();await stored(page,[]);
  state.runs=[copying({state:"asking",step:null,progress:null,code:"WORKER_OFFLINE"})];await expect(window_(page)).toContainText("PC Worker가 접속하지 않았어요.",{timeout:10_000});
  await window_(page).getByRole("button",{name:"다시 시도"}).click();await expect(window_(page)).toContainText("두 폴더 비교");expect(starts(state)).toHaveLength(1);
  // Also after a reload: the server keeps the text of the run.
  state.runs=[copying({state:"asking",step:null,progress:null,code:"WORKER_OFFLINE"})];await page.reload();await expect(window_(page)).toContainText("PC Worker가 접속하지 않았어요.",{timeout:20_000});
  await window_(page).getByRole("button",{name:"취소"}).click();await expect(request(page)).toHaveValue(TEXT);await stored(page,[TEXT]);expect(starts(state)).toHaveLength(1);
});

test("a session on its way to the PC keeps new text through a long copy, a refused send and a cancel",async({page})=>{
  const {hold,release}=gate(),state=await openSession(page,{hold});
  await composer(page).fill(TEXT);await sendIt(page).evaluate((button:HTMLButtonElement)=>{for(let i=0;i<4;i++)button.click();});await expect.poll(()=>starts(state).length).toBe(1);
  await composer(page).fill(`${TEXT}\n${NEXT}`);release();await expect(window_(page)).toBeVisible();await expect(composer(page)).toHaveValue(NEXT);
  const move=(change:Record<string,unknown>={})=>copying({kind:"move",sourceTaskId:old.id,threadId:old.threadId,...change});
  state.runs=[move()];await expect(window_(page).getByRole("progressbar")).toBeVisible({timeout:10_000});await window_(page).getByRole("button",{name:"닫고 기다리기"}).click();
  // The server refuses a second request while the session is on its way.
  state.refuse={code:"SESSION_MOVING",error:"This session is being moved to another computer."};await sendIt(page).click();await expect.poll(()=>starts(state).length).toBe(2);
  await expect(page.getByText(/다른 기기로 옮기는 중이에요/).locator("visible=true").first()).toBeVisible();await expect(composer(page)).toHaveValue(NEXT);await stored(page,[NEXT]);
  state.runs=[move({state:"asking",step:null,progress:null,code:"WORKER_OFFLINE"})];await expect(window_(page)).toContainText("PC Worker가 접속하지 않았어요.",{timeout:10_000});
  await window_(page).getByRole("button",{name:"취소"}).click();await expect(composer(page)).toHaveValue(`${TEXT}\n\n${NEXT}`);await stored(page,[`${TEXT}\n\n${NEXT}`]);
});

test("cancelling a running copy twice gives the text back once",async({page})=>{
  const state=await openSession(page,{stopsLater:true});await composer(page).fill(TEXT);await sendIt(page).click();await expect(window_(page)).toBeVisible();await expect(composer(page)).toHaveValue("");
  await composer(page).fill(NEXT);state.runs=[copying({kind:"move",sourceTaskId:old.id,threadId:old.threadId})];await expect(window_(page).getByRole("progressbar")).toBeVisible({timeout:10_000});
  for(let i=0;i<2;i++){await window_(page).getByRole("button",{name:"취소"}).click();await expect.poll(()=>state.posts.filter(item=>item.path.endsWith("/answer")).length).toBe(i+1);await expect(composer(page)).toHaveValue(`${TEXT}\n\n${NEXT}`);}
  state.runs=[{...state.runs[0],state:"cancelled",step:null}];await expect(window_(page)).toHaveCount(0,{timeout:10_000});await page.waitForTimeout(500);
  await expect(composer(page)).toHaveValue(`${TEXT}\n\n${NEXT}`);expect(starts(state)).toHaveLength(1);
});
