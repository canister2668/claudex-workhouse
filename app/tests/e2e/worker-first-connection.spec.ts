import {expect,test,type Page} from "@playwright/test";

// What a first remote Worker ran into: its workspaces in the task dialog, and
// the connection screen when a release has no Windows package.
const now=new Date().toISOString();
const workspace=(id:string,hostId:string,displayName:string)=>({id,projectId:"p",hostId,rootId:`root-${hostId}`,relativePath:id,displayName,canonicalPath:`/srv/${hostId}/${id}`,workspaceType:"existing",createdAt:now,updatedAt:now});

async function open(page:Page,packages:unknown=null){
  const state={workspaces:[workspace("nas","local","NAS 작업"),workspace("pc-one","pc","PC 작업")],instructions:[] as any[]};
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const hosts=[{id:"local",type:"local",displayName:"NAS",platform:"linux",architecture:"x64",status:"online"},{id:"pc",type:"worker",displayName:"PC",platform:"linux",architecture:"x64",status:"online"}];
  await page.route("**/api/**",route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname,json=(value:unknown,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(value)});
    if(path==="/api/workspaces/register"){state.workspaces=[...state.workspaces,workspace("pc-two","pc","새 PC 작업")];return json({workspace:state.workspaces.at(-1)});}
    if(path==="/api/workspaces")return json({workspaces:state.workspaces});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/location-options")return json({projects:[{id:"p",name:"P",enabled:true}],workspaces:state.workspaces});
    if(path==="/api/hosts")return json({hosts});
    if(path==="/api/infrastructure/overview")return json({server:{id:"local",displayName:"NAS",roles:["main-server","worker"]},executionHosts:hosts});
    if(path==="/api/hosts/pairings"&&request.method()==="POST")return json({pairing:{id:"11111111-1111-4111-8111-111111111111",code:"ABCD-EFGH",status:"waiting"}});
    if(path.startsWith("/api/hosts/pairings/"))return json({pairing:{id:"11111111-1111-4111-8111-111111111111",status:"waiting"}});
    if(path==="/api/deployment/worker-packages")return json({packages});
    if(path==="/api/deployment/worker-instructions"){
      const body=request.postDataJSON();state.instructions.push(body);
      if(body.platform==="windows")return json({ok:false,code:"WORKER_UNSUPPORTED",error:"This release ships no Worker package for windows/x64.",errorParams:{platform:"Windows",architecture:"x64"}},409);
      return json({instructions:{},installScript:"sh install-worker.sh"});
    }
    if(path==="/api/workspace-roots"){const hostId=url.searchParams.get("hostId");return json({roots:[{id:`root-${hostId}`,hostId,displayName:"루트",canonicalPath:`/srv/${hostId}`,allowCreate:true,allowRegister:true,allowClone:true}]});}
    if(/\/browse$/.test(path))return json({current:{id:"entry",relativePath:"pc-two"},entries:[]});
    if(path==="/api/tasks")return json({tasks:[],partial:false,warnings:[]});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:now}],attempts:[]});
    if(path==="/api/provider-connections/attempts")return json({attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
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
  return state;
}
const select=(page:Page)=>page.locator("#create-workspace");
const chosenLabel=(page:Page)=>select(page).evaluate(node=>(node as HTMLSelectElement).selectedOptions[0]?.textContent??"");
const newTaskIn=(page:Page,name:string)=>page.getByRole("button",{name:new RegExp(`^${name}, `)}).first();
async function settings(page:Page,tab:string){
  await page.goto("/",{waitUntil:"domcontentloaded"});
  await expect(newTaskIn(page,"PC 작업")).toBeVisible({timeout:20_000});
  const more=page.getByRole("button",{name:"추가 작업"});
  if(await more.isVisible())await more.click();
  await page.getByRole("button",{name:"설정 열기"}).click();
  const region=page.getByRole("region",{name:"설정"});
  await region.getByRole("button",{name:tab}).locator("visible=true").first().click();
}
async function shot(page:Page,project:string,name:string){if(process.env.WORKER_SHOTS)await page.screenshot({path:`${process.env.WORKER_SHOTS}/${project}-${name}.png`});}

test("+ on a remote workspace opens the dialog with that workspace chosen",async({page},info)=>{
  await open(page);
  await page.goto("/",{waitUntil:"domcontentloaded"});
  await newTaskIn(page,"PC 작업").click({timeout:20_000});
  await expect(select(page)).toHaveValue("pc-one");
  await expect.poll(()=>chosenLabel(page)).toBe("PC 작업");
  await expect(page.locator(".composer-path")).toContainText("/srv/pc/pc-one");
  await expect(select(page).locator('optgroup[label="PC"] option')).toHaveText(["PC 작업"]);
  await select(page).scrollIntoViewIfNeeded();
  await shot(page,info.project.name,"create");
});

test("a workspace registered in settings is usable without a page refresh",async({page})=>{
  await open(page);
  await settings(page,"작업공간·프로젝트");
  const form=page.locator(".host-settings");
  await form.locator(".host-selector select").selectOption("pc");
  await form.getByRole("button",{name:"새 Workspace"}).click();
  await form.locator(".workspace-form select").nth(2).selectOption("existing");
  await expect(form.locator(".current-dir")).toBeVisible();
  await form.locator(".workspace-form button.primary").click();
  await expect(form.locator(".workspace-list article").filter({hasText:"새 PC 작업"})).toBeVisible();
  await page.getByRole("navigation",{name:"주요 화면"}).getByRole("button",{name:"홈"}).or(page.locator(".app-topbar .brand")).locator("visible=true").first().click();
  // No reload happened: the home list and the dialog both know the new one.
  await newTaskIn(page,"새 PC 작업").click();
  await expect(select(page).locator('optgroup[label="PC"] option')).toHaveText(["PC 작업","새 PC 작업"]);
  await expect.poll(()=>chosenLabel(page)).toBe("새 PC 작업");
});

test("the Worker screen starts on the platform that has a package and warns in Korean",async({page},info)=>{
  const state=await open(page,[{platform:"linux",architecture:"x64"},{platform:"linux",architecture:"arm64"}]);
  await settings(page,"호스트·Worker");
  await page.getByRole("button",{name:"장치 추가"}).click({timeout:20_000});
  const flow=page.locator(".worker-flow"),windows=flow.getByRole("button",{name:/^Windows/}),linux=flow.getByRole("button",{name:/^Linux/});
  await expect(linux).toHaveClass(/active/);
  await expect(windows).toContainText("패키지 없음");
  await expect(flow.getByRole("alert")).toHaveCount(0);
  await flow.getByRole("button",{name:/pairing code/}).click();
  await expect(flow.locator(".install-command")).toBeVisible();
  expect(state.instructions.map(item=>item.platform)).toEqual(["linux"]);
  await windows.click();
  await expect(flow.getByRole("alert")).toContainText("이 버전에는 Windows x64용 Worker 패키지가 없습니다.");
  await expect(flow.getByRole("alert")).toContainText("Linux x64, Linux arm64");
  await expect(page.getByText(/This release ships/)).toHaveCount(0);
  expect(state.instructions).toHaveLength(1);
  await flow.scrollIntoViewIfNeeded();
  await shot(page,info.project.name,"worker");
  await linux.click();
  await expect(flow.getByRole("alert")).toHaveCount(0);
});
