import {expect,test,type Page} from "@playwright/test";

const now="2026-12-22T00:00:00.000Z",thread="11111111-1111-4111-8111-111111111111",codexThread="22222222-2222-4222-8222-222222222222";
const workspace=(id:string,hostId:string,displayName:string)=>({id,projectId:"p",hostId,rootId:`root-${hostId}`,relativePath:id,displayName,canonicalPath:`/srv/${hostId}/${id}`,workspaceType:"existing",lastGitStatus:{repository:true,branch:"main"},createdAt:now,updatedAt:now});
const nas=workspace("nas","local","첫 작업"),pc=workspace("pc-one","pc","빌드 (PC)");
const task=(id:string,extra:Record<string,unknown>={})=>({id,provider:"claude",nativeId:id,threadId:null,projectId:"p",title:id,prompt:`${id} 요청`,status:"completed",createdAt:now,updatedAt:now,owned:true,ownership:"claudex-workhouse",executionHostId:"local",workspaceId:"nas",log:"",result:null,error:null,metadata:{},...extra});
const failed=task("PC 실패 세션",{status:"failed",error:"CLI를 찾지 못함",executionHostId:"pc",workspaceId:"pc-one"});
const busy=task("PC 실행 세션",{status:"running",threadId:thread,executionHostId:"pc",workspaceId:"pc-one"});
const local=task("NAS 세션",{threadId:"33333333-3333-4333-8333-333333333333"});
const codex=task("코덱스 세션",{provider:"codex",threadId:codexThread});

async function open(page:Page,options:{pcStatus?:string;refuse?:boolean}={}){
  const calls:Array<{path:string;body:any}>=[],created:any[]=[];
  let rows:any[]=[failed,busy,local,codex],removed:any[]=[];
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const hosts=[{id:"local",type:"local",displayName:"Home NAS",platform:"linux",architecture:"x64",status:"online"},{id:"pc",type:"worker",displayName:"Studio PC",platform:"linux",architecture:"x64",status:options.pcStatus??"online"}];
  const thread=(item:any)=>({threadId:item.threadId,taskId:item.id,title:item.title,preview:item.prompt,status:item.status,updatedAt:now,createdAt:now,projectId:"p",workspaceId:"nas",executionHostId:"local",ownership:"claudex-workhouse",source:"claudex-workhouse",archived:false,canMutate:true,canStop:false,metadata:{}});
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,method=request.method(),json=(value:unknown,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(value)});
    if(path==="/api/sessions/delete"){
      const body=request.postDataJSON();calls.push({path,body});
      if(options.refuse&&!body.stop)return json({ok:false,code:"SESSION_RUNNING",error:"running"},409);
      removed=rows.filter(item=>body.threadId?item.threadId===body.threadId:item.id===body.taskId);rows=rows.filter(item=>!removed.includes(item));
      return json({deletion:{id:"44444444-4444-4444-8444-444444444444",provider:body.provider,threadId:body.threadId,taskIds:removed.map(item=>item.id),title:removed[0]?.title,undoMs:8000,waitingForDevice:options.pcStatus==="offline"}});
    }
    if(path.startsWith("/api/sessions/delete/")){calls.push({path,body:null});rows=[...rows,...removed];return json({restored:{id:"x"}});}
    if(path==="/api/tasks"&&method==="POST"){created.push(request.postDataJSON());return json({ok:false,code:"X",error:"stop here"},409);}
    if(path==="/api/tasks")return json({tasks:rows,partial:false,warnings:[]});
    if(method==="DELETE"){calls.push({path,body:null});return json({deleted:true});}
    const single=path.match(/^\/api\/tasks\/[a-z]+\/([^/]+)$/);if(single)return json({task:[failed,busy,local,codex].find(item=>item.id===decodeURIComponent(single[1]))});
    if(path==="/api/workspaces")return json({workspaces:[nas,pc]});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/location-options")return json({projects:[{id:"p",name:"P",enabled:true}],workspaces:[nas,pc]});
    if(path==="/api/hosts")return json({hosts});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:now},{provider:"codex",state:"connected",checkedAt:now}],attempts:[]});
    if(path==="/api/provider-connections/attempts")return json({attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/conversation-documents")return json({documents:[]});
    if(path==="/api/codex/threads")return json({sessions:rows.filter(item=>item.provider==="codex").map(thread),nextCursor:null,capabilities:{delete:true,search:true,turns:true,settings:true}});
    if(path.endsWith("/turns"))return json({turns:[],nextCursor:null});
    if(path===`/api/codex/threads/${codexThread}`)return json({thread:thread(codex)});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/quota-reservations")return json({reservations:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    if(path==="/api/approvals")return json({approvals:[]});
    return json({events:[],messages:[],items:[]});
  });
  await page.goto("/",{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:/^세션(\s*\d+)?$/}).locator("visible=true").first().click({timeout:20_000});
  await expect(card(page,"NAS 세션")).toBeVisible({timeout:15_000});
  return{calls,created};
}
const card=(page:Page,title:string)=>page.locator(".session-card-row,.panel-entry").filter({hasText:title}).locator("visible=true").first();
const menu=(page:Page)=>page.getByRole("menu",{name:"작업 메뉴"}).locator("visible=true");
const item=(page:Page,name:string)=>menu(page).getByRole("menuitem",{name,exact:true});
const ask=(page:Page)=>page.getByRole("alertdialog");
const shot=async(page:Page,info:any,name:string)=>{if(process.env.DELETE_SHOTS)await page.screenshot({path:`${process.env.DELETE_SHOTS}/${info.project.name}-${name}.png`});};
async function onlyLastIsDelete(page:Page){
  const sheet=menu(page);await expect(sheet).toHaveCount(1);
  const last=sheet.locator(":scope > *").last();
  await expect(last).toHaveText("삭제");
  expect(await last.evaluate(node=>node.previousElementSibling?.tagName)).toBe("HR");
  expect(await last.evaluate(node=>getComputedStyle(node).color)).not.toBe(await sheet.getByRole("menuitem").first().evaluate(node=>getComputedStyle(node).color));
}

test("the menu of an open PC session deletes it and undo brings it back",async({page},info)=>{
  const {calls}=await open(page);
  await card(page,"PC 실패 세션").getByRole("button").first().click();
  await page.locator(".task-heading-menu").click();
  await onlyLastIsDelete(page);
  await shot(page,info,"header-menu");
  await item(page,"삭제").click();
  await expect(ask(page)).toContainText("이 세션을 삭제할까요?");
  await expect(ask(page)).toContainText("작업 폴더의 파일과 결과물은 그대로");
  await shot(page,info,"confirm");
  expect(calls).toEqual([]);
  await ask(page).getByRole("button",{name:"삭제",exact:true}).click();
  await expect(card(page,"NAS 세션")).toBeVisible();
  await expect(card(page,"PC 실패 세션")).toHaveCount(0);
  expect(calls).toEqual([{path:"/api/sessions/delete",body:{provider:"claude",taskId:"PC 실패 세션",threadId:null,stop:false}}]);
  await shot(page,info,"undo");
  await page.locator(".session-undo").getByRole("button",{name:"되돌리기"}).click();
  await expect(card(page,"PC 실패 세션")).toBeVisible();
  await expect(page.locator(".session-undo")).toHaveCount(0);
});

test("list rows open the same menu by button, right click and long press",async({page},info)=>{
  const {calls}=await open(page),row=card(page,"NAS 세션");
  await row.getByRole("button",{name:"세션 메뉴"}).click();
  await onlyLastIsDelete(page);
  await expect(item(page,"다른 위치에서 다시 시작")).toBeVisible();
  await shot(page,info,"row-menu");
  await page.keyboard.press("Escape");await expect(menu(page)).toHaveCount(0);
  await row.click({button:"right",position:{x:60,y:20}});
  await onlyLastIsDelete(page);
  await page.keyboard.press("Escape");await expect(menu(page)).toHaveCount(0);
  const box=(await row.boundingBox())!,point={clientX:box.x+60,clientY:box.y+20,pointerType:"touch",isPrimary:true,bubbles:true};
  const button=row.getByRole("button").first();
  // A finger that moves is scrolling.
  await button.dispatchEvent("pointerdown",point);await button.dispatchEvent("pointermove",{...point,clientY:point.clientY+40});await page.waitForTimeout(700);
  await expect(menu(page)).toHaveCount(0);
  await button.dispatchEvent("pointerdown",point);
  await onlyLastIsDelete(page);
  await button.dispatchEvent("pointerup",point);await button.dispatchEvent("click",{bubbles:true});
  // Lifting the finger neither closes the menu nor opens the session.
  await expect(menu(page)).toHaveCount(1);await expect(page.locator(".task-heading-menu")).toHaveCount(0);
  await item(page,"삭제").click();
  await ask(page).getByRole("button",{name:"취소"}).click();
  await expect(ask(page)).toHaveCount(0);expect(calls).toEqual([]);
});

test("the side list deletes another session without leaving the open one",async({page},info)=>{
  test.skip(info.project.name!=="desktop-1280","The side list is a wide-screen layout.");
  const {calls}=await open(page);
  await card(page,"NAS 세션").getByRole("button").first().click();
  const row=(title:string)=>page.locator(".panel-entry").filter({hasText:title});
  await expect(row("PC 실패 세션")).toBeVisible();
  await row("PC 실패 세션").hover();
  await row("PC 실패 세션").getByRole("button",{name:"세션 메뉴"}).click();
  await onlyLastIsDelete(page);
  await page.keyboard.press("Escape");await expect(menu(page)).toHaveCount(0);
  await row("PC 실패 세션").click({button:"right"});
  await onlyLastIsDelete(page);
  await shot(page,info,"side-list");
  await item(page,"삭제").click();
  await ask(page).getByRole("button",{name:"삭제",exact:true}).click();
  await expect(row("PC 실패 세션")).toHaveCount(0);
  await expect(page.locator(".task-heading-menu")).toBeVisible();
  await shot(page,info,"side-undo");
  expect(calls).toHaveLength(1);
});

test("a running session asks to stop first, also when it started meanwhile",async({page},info)=>{
  const {calls}=await open(page,{refuse:true});
  await card(page,"PC 실행 세션").getByRole("button",{name:"세션 메뉴"}).click();
  await item(page,"삭제").click();
  await expect(ask(page)).toContainText("중지하고 삭제할까요?");
  await shot(page,info,"running");
  await ask(page).getByRole("button",{name:"중지하고 삭제"}).click();
  await expect(card(page,"PC 실행 세션")).toHaveCount(0);
  expect(calls.at(-1)?.body).toMatchObject({threadId:thread,stop:true});
  await card(page,"NAS 세션").getByRole("button",{name:"세션 메뉴"}).click();
  await item(page,"삭제").click();
  await ask(page).getByRole("button",{name:"삭제",exact:true}).click();
  await expect(ask(page)).toContainText("중지하고 삭제할까요?");
  await expect(card(page,"NAS 세션")).toBeVisible();
});

test("a PC that is away is explained and the session still leaves the list",async({page},info)=>{
  await open(page,{pcStatus:"offline"});
  await card(page,"PC 실패 세션").getByRole("button",{name:"세션 메뉴"}).click();
  await item(page,"삭제").click();
  await expect(ask(page)).toContainText("Studio PC에 연결되어 있지 않아요");
  await shot(page,info,"away");
  await ask(page).getByRole("button",{name:"삭제",exact:true}).click();
  await expect(card(page,"PC 실패 세션")).toHaveCount(0);
});

test("a Codex session uses the same question and undo",async({page})=>{
  const {calls}=await open(page);
  await card(page,"코덱스 세션").getByRole("button").first().click();
  await page.getByRole("button",{name:"더 보기"}).locator("visible=true").first().click();
  await page.locator(".action-menu").getByRole("button",{name:"삭제",exact:true}).click();
  await ask(page).getByRole("button",{name:"삭제",exact:true}).click();
  expect(calls[0].body).toEqual({provider:"codex",taskId:"코덱스 세션",threadId:codexThread,stop:false});
  await expect(card(page,"코덱스 세션")).toHaveCount(0);
  await page.locator(".session-undo").getByRole("button",{name:"되돌리기"}).click();
  await expect(card(page,"코덱스 세션")).toBeVisible();
});

test("restarting elsewhere keeps the request and asks for the place",async({page},info)=>{
  const {created,calls}=await open(page);
  await card(page,"PC 실패 세션").getByRole("button",{name:"세션 메뉴"}).click();
  await item(page,"다른 위치에서 다시 시작").click();
  const dialog=page.getByRole("dialog"),select=page.locator("#create-workspace"),start=dialog.getByRole("button",{name:"작업 시작",exact:true});
  await expect(dialog.getByRole("textbox",{name:"요청",exact:true})).toHaveValue("PC 실패 세션 요청");
  await expect(dialog).toContainText("원래 위치: Studio PC · 빌드 (PC)");
  await expect(start).toBeDisabled();
  await shot(page,info,"restart");
  await select.selectOption("nas");
  await expect(dialog.locator(".create-restart-from")).toHaveCount(0);
  await start.click();
  await expect.poll(()=>created.length).toBe(1);
  expect(created[0]).toMatchObject({provider:"claude",executionHostId:"local",workspaceId:"nas",prompt:"PC 실패 세션 요청"});
  expect(calls).toEqual([]);
});
