import {expect,test,type Page} from "@playwright/test";

async function open(page:Page,suggestedFolders?:Array<{alias:string;projectId:string}>){
  await page.addInitScript(()=>localStorage.setItem("claudex-ui-locale","ko"));
  const token=`whp_${"a".repeat(43)}`;
  const sent={grant:null as any,token:""};
  const json=(route:any,value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
  await page.route("**/api/**",async route=>{
    const pathname=new URL(route.request().url()).pathname,method=route.request().method();
    if(pathname==="/api/external-participants/grants"){
      if(method==="POST"){sent.grant=route.request().postDataJSON();return json(route,{grant:{id:"70e9b5b6-d65f-40f1-8f5e-94a0cc9ad27c",...sent.grant,revokedAt:null},token});}
      return json(route,{grants:[],updatedAt:null,suggestedFolders});
    }
    if(pathname==="/api/external-participants/tunnel-token"&&method==="PUT"){
      sent.token=route.request().postDataJSON().participantToken;return json(route,{participantTokenConfigured:true});
    }
    if(pathname==="/api/external-participants/tunnel-status")return json(route,{runtimeKeyConfigured:false,participantTokenConfigured:Boolean(sent.token)});
    if(pathname==="/api/workspaces")return json(route,{workspaces:[
      {id:"wh",projectId:"claudex-workhouse",hostId:"local",displayName:"Workhouse",canonicalPath:"/workhouse"},
      {id:"project-a",projectId:"project-a",hostId:"local",displayName:"Project A",canonicalPath:"/project-a"},
      {id:"project-b",projectId:"project-b",hostId:"local",displayName:"Project B",canonicalPath:"/project-b"}
    ]});
    if(pathname==="/api/infrastructure/overview")return json(route,{server:{id:"local",displayName:"NAS",roles:["main-server"],platform:"linux",architecture:"x64",appVersion:"1.0.3",connectionStatus:"online",healthStatus:"healthy"},executionHosts:[]});
    if(pathname==="/api/tasks")return json(route,{tasks:[],partial:false,warnings:[]});
    if(pathname==="/api/projects")return json(route,{projects:[{id:"claudex-workhouse",name:"Workhouse",enabled:true}]});
    if(pathname==="/api/hosts")return json(route,{hosts:[]});
    if(pathname==="/api/provider-connections")return json(route,{singleUser:true,accounts:[],attempts:[]});
    if(pathname==="/api/provider-connections/attempts")return json(route,{attempts:[]});
    if(pathname==="/api/emotion")return json(route,{state:null,taskStates:{},assets:{},mode:"catch"});
    if(pathname==="/api/collaborations")return json(route,{collaborations:[]});
    if(pathname==="/api/conversation-documents")return json(route,{documents:[]});
    if(pathname==="/api/quota-reservations")return json(route,{reservations:[]});
    if(pathname==="/api/quota")return json(route,{claude:{},codex:{},fetchedAt:new Date().toISOString()});
    if(pathname==="/api/push")return json(route,{preferences:{},publicKey:""});
    if(pathname==="/api/setup")return json(route,{required:false});
    if(pathname==="/api/providers/codex/models")return json(route,{catalog:{models:[],permissions:[]}});
    if(pathname==="/api/providers/claude/permissions"||pathname.includes("/models"))return json(route,{permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(pathname.startsWith("/api/system-settings/"))return json(route,pathname.endsWith("locale")?{locale:"ko",saved:true}:{settings:null});
    return json(route,{});
  });
  await page.goto("/",{waitUntil:"domcontentloaded"});
  const more=page.getByRole("button",{name:"추가 작업",exact:true});if(await more.isVisible())await more.click();
  await page.getByRole("button",{name:"설정 열기",exact:true}).click();
  const settings=page.getByRole("region",{name:"설정"});
  await settings.getByRole("button",{name:"외부 참여자",exact:true}).click();
  const folder=settings.getByRole("region",{name:"외부 모델 협업 폴더"});
  await expect(folder).toBeVisible();
  return{folder,sent,token};
}
const mountsOf=(grant:any)=>grant.mounts.map((mount:any)=>[mount.alias,mount.workspaceId,mount.rootPath,mount.writePaths]);

test("collaboration folder setup suggests the configured projects between Workhouse and one outbox",async({page})=>{
  test.setTimeout(60_000);
  const {folder,sent,token}=await open(page,[{alias:"b",projectId:"project-b"},{alias:"gone",projectId:"not-registered"},{alias:"a",projectId:"project-a"}]);
  await expect(folder.locator("fieldset")).toHaveCount(4);
  await folder.getByRole("button",{name:"협업 권한 만들기"}).click();
  await expect.poll(()=>sent.token).toBe(token);
  expect(sent.grant.workspaceId).toBe("wh");
  expect(sent.grant.execution).toBeUndefined();
  expect(mountsOf(sent.grant)).toEqual([
    ["workhouse","wh","docs",[]],["b","project-b","docs",[]],["a","project-a","docs",[]],["shared","wh","data/collaboration",["outbox"]]
  ]);
  expect(await folder.evaluate(element=>element.scrollWidth-element.clientWidth)).toBeLessThanOrEqual(0);
  await folder.getByRole("checkbox",{name:"dot 등 외부 모델의 실행 작업 제출 허용"}).check();
  await folder.getByRole("checkbox",{name:"Codex",exact:true}).uncheck();
  await folder.getByRole("button",{name:"협업 권한 만들기"}).click();
  await expect.poll(()=>sent.grant?.execution).toEqual({providers:["claude","deepseek","ollama","antigravity","grok"],automationLevel:"auto",maxActiveTasks:1});
  expect(await folder.evaluate(element=>element.scrollWidth-element.clientWidth)).toBeLessThanOrEqual(0);
});

for(const [name,suggested] of [["an empty list",[]],["an older server",undefined]] as const)test(`without configured projects nothing but Workhouse is suggested: ${name}`,async({page})=>{
  test.setTimeout(60_000);
  const {folder,sent,token}=await open(page,suggested as any);
  await expect(folder.locator("fieldset")).toHaveCount(2);
  await expect(folder.getByRole("combobox",{name:"작업 보드 Workspace"}).locator("option")).toHaveText([/^Workhouse/,/^Project A/,/^Project B/]);
  await folder.getByRole("button",{name:"협업 권한 만들기"}).click();
  await expect.poll(()=>sent.token).toBe(token);
  expect(mountsOf(sent.grant)).toEqual([["workhouse","wh","docs",[]],["shared","wh","data/collaboration",["outbox"]]]);
});
