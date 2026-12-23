import {expect,test,type Page} from "@playwright/test";

// The work location is one choice: the device, path, branch and title follow it.
const now="2026-12-22T00:00:00.000Z";
const workspace=(id:string,hostId:string,displayName:string,branch:string)=>({id,projectId:"p",hostId,rootId:`root-${hostId}`,relativePath:id,displayName,canonicalPath:`/srv/${hostId}/${id}`,workspaceType:"existing",lastGitStatus:{repository:true,branch},createdAt:now,updatedAt:now});
const nas=workspace("nas","local","첫 작업","main"),nasTwo=workspace("nas-two","local","둘째 작업","dev"),pc=workspace("pc-one","pc","빌드 (PC)","feature"),pcTwo=workspace("pc-two","pc","게임","play");
const task=(id:string,item:typeof nas,updatedAt:string)=>({id,provider:"claude",nativeId:id,threadId:null,projectId:"p",title:id,status:"completed",createdAt:updatedAt,updatedAt,owned:true,ownership:"claudex-workhouse",executionHostId:item.hostId,workspaceId:item.id,metadata:{}});

async function open(page:Page,options:{pcStatus?:string;tasks?:unknown[];slowMs?:number;url?:string}={}){
  const posted:any[]=[];
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const hosts=[{id:"local",type:"local",displayName:"Home NAS",platform:"linux",architecture:"x64",status:"online"},{id:"pc",type:"worker",displayName:"Studio PC",platform:"linux",architecture:"x64",status:options.pcStatus??"online"}];
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,json=(value:unknown,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(value)});
    if(path==="/api/tasks"&&request.method()==="POST"){posted.push(request.postDataJSON());return json({ok:false,code:"WORKSPACE_HOST_MISMATCH",error:"Workspace does not belong to the selected host."},409);}
    if(path==="/api/workspaces")return json({workspaces:[nas,nasTwo,pc,pcTwo]});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/location-options"){if(options.slowMs)await new Promise(resolve=>setTimeout(resolve,options.slowMs));return json({projects:[{id:"p",name:"P",enabled:true}],workspaces:[nas,nasTwo,pc,pcTwo]});}
    if(path==="/api/hosts")return json({hosts});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:now}],attempts:[]});
    if(path==="/api/provider-connections/attempts")return json({attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/conversation-documents")return json({documents:[]});
    if(path==="/api/tasks")return json({tasks:options.tasks??[],partial:false,warnings:[]});
    if(path==="/api/codex/threads")return json({threads:[]});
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
    return json({});
  });
  await page.goto(options.url??"/",{waitUntil:"domcontentloaded"});
  return posted;
}
const dialog=(page:Page)=>page.getByRole("dialog");
const select=(page:Page)=>page.locator("#create-workspace");
const prompt=(page:Page)=>page.getByRole("dialog").getByRole("textbox",{name:"요청",exact:true});
const chosen=(page:Page)=>select(page).evaluate(node=>(node as HTMLSelectElement).selectedOptions[0]?.textContent??"");
const start=(page:Page)=>dialog(page).getByRole("button",{name:"작업 시작",exact:true});
const create=(page:Page)=>page.getByRole("button",{name:"작업 생성",exact:true}).locator("visible=true").first().click({timeout:20_000});
async function shows(page:Page,item:typeof nas,device:string){
  await expect(select(page)).toHaveValue(item.id);
  await expect.poll(()=>chosen(page)).toBe(item.displayName);
  await expect(page.locator(".composer-path")).toContainText(item.canonicalPath);
  await expect(page.locator(".create-head-title small")).toHaveText(`${device} · ${item.displayName} · ${item.lastGitStatus.branch}`);
  await expect(page.locator(".create-target")).toHaveText(`${device} · ${item.displayName}`);
}

test("devices are grouped by real name and everything follows the chosen workspace",async({page},info)=>{
  const posted=await open(page,{tasks:[task("old",nas,"2026-12-20T00:00:00.000Z"),task("new",nasTwo,"2026-12-21T00:00:00.000Z")]});
  await create(page);
  await shows(page,nasTwo,"Home NAS");
  await expect(select(page).locator("optgroup")).toHaveCount(2);
  expect(await select(page).locator("optgroup").evaluateAll(nodes=>nodes.map(node=>[(node as HTMLOptGroupElement).label,...[...node.querySelectorAll("option")].map(item=>item.textContent)]))).toEqual([["Home NAS","첫 작업","둘째 작업"],["Studio PC","빌드 (PC)","게임"]]);
  await expect(dialog(page).getByText("이 PC",{exact:true})).toHaveCount(0);
  await prompt(page).fill("쓰던 글");
  for(const id of ["pc-one","nas","pc-two","nas-two","pc-one"])await select(page).selectOption(id);
  await shows(page,pc,"Studio PC");
  await expect(prompt(page)).toHaveValue("쓰던 글");
  if(process.env.LOCATION_SHOTS)await page.screenshot({path:`${process.env.LOCATION_SHOTS}/${info.project.name}-chosen.png`});
  await start(page).click();
  await expect.poll(()=>posted.length).toBe(1);
  expect(posted[0]).toMatchObject({executionHostId:"pc",workspaceId:"pc-one",projectId:"p"});
  // The server's refusal is readable and the text is still there.
  await expect(dialog(page).getByRole("alert")).toContainText("이 장치에 없습니다");
  await expect(prompt(page)).toHaveValue("쓰던 글");
});

test("a device without history stays open until a workspace is chosen",async({page},info)=>{
  const posted=await open(page,{tasks:[task("nas-task",nas,"2026-12-21T00:00:00.000Z")],url:"/?new=1&provider=claude&host=pc"});
  await expect(dialog(page)).toBeVisible({timeout:20_000});
  await expect.poll(()=>chosen(page),{timeout:15_000}).toBe("작업공간을 골라주세요");
  await expect(page.locator(".create-target")).toHaveText("작업공간을 골라주세요");
  await prompt(page).fill("시작하면 안 됨");
  await expect(start(page)).toBeDisabled();
  await prompt(page).press("Control+Enter");
  if(process.env.LOCATION_SHOTS)await page.screenshot({path:`${process.env.LOCATION_SHOTS}/${info.project.name}-empty.png`});
  expect(posted).toHaveLength(0);
  await select(page).selectOption("pc-two");
  await shows(page,pcTwo,"Studio PC");
  await expect(start(page)).toBeEnabled();
});

test("a choice made while the dialog is still loading is kept",async({page})=>{
  await open(page,{slowMs:2500});
  await page.getByRole("button",{name:/^빌드 \(PC\), /}).first().click({timeout:20_000});
  await expect(select(page)).toHaveValue("pc-one");
  await select(page).selectOption("nas-two");
  await expect(page.locator(".create-location-loading")).toHaveCount(0,{timeout:10_000});
  await expect(start(page)).toBeVisible();
  await prompt(page).fill("끝까지 유지");
  await expect(start(page)).toBeEnabled();
  await shows(page,nasTwo,"Home NAS");
});

test("a workspace on a device that is away cannot start and is not swapped",async({page},info)=>{
  const posted=await open(page,{pcStatus:"offline"});
  await page.getByRole("button",{name:/^빌드 \(PC\), /}).first().click({timeout:20_000});
  await prompt(page).fill("꺼진 장치");
  await expect(dialog(page).getByRole("alert")).toContainText("Studio PC");
  await expect(select(page)).toHaveValue("pc-one");
  await expect(page.locator(".create-target")).toHaveText("Studio PC · 빌드 (PC) · 오프라인");
  await expect(start(page)).toBeDisabled();
  await prompt(page).press("Control+Enter");
  if(process.env.LOCATION_SHOTS)await page.screenshot({path:`${process.env.LOCATION_SHOTS}/${info.project.name}-offline.png`});
  expect(posted).toHaveLength(0);
  await expect(select(page).locator('optgroup[label="Studio PC · 오프라인"] option').first()).toHaveJSProperty("disabled",true);
});
