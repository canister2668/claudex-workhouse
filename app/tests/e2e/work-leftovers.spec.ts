import { expect, test, type Page } from "@playwright/test";

const now=new Date().toISOString(),GB=1024**3;
const existing=Array.from({length:12},(_value,index)=>`dist/old-${index}.apk`);
const status={repository:true,branch:"main",dirty:true,ahead:0,behind:0,conflicts:0,staged:0,untracked:998,remotes:[],changedTotal:1000,changedFiles:["src/mod.ts","src/ui.ts",...existing],
  changes:[...["src/mod.ts","src/ui.ts"].map(path=>({path,index:" ",worktree:"M",staged:false,unstaged:true,untracked:false})),...existing.map(path=>({path,index:"?",worktree:"?",staged:false,unstaged:true,untracked:true}))]};
const report={workspaceId:"apk",state:"ready",reclaimableBytes:2.4*GB,reclaimableCount:2,keptCount:2,existing:{basis:"git",files:998,sizeBytes:31*GB,partial:false,groups:[{path:"dist/",files:12,sizeBytes:21*GB},{path:"backup/2026-11/",files:986,sizeBytes:10*GB}]},items:[
  {kind:"release",name:"releases/game/1.0.3",taskTitle:"릴리스 빌드",action:"clean",reason:null,sizeBytes:1.6*GB,removed:false},
  {kind:"work",name:"work/claude_11111111-2222-3333-4444-555555555555",taskTitle:"아이콘 바꾸기",action:"clean",reason:null,sizeBytes:0.8*GB,removed:false},
  {kind:"release",name:"releases/game/1.0.5",taskTitle:"릴리스 빌드",action:"keep",reason:"kept-version",sizeBytes:0,removed:false},
  {kind:"work",name:"work/memo",taskTitle:null,action:"keep",reason:"unknown-source",sizeBytes:0,removed:false}]};

async function open(page:Page,saved:unknown[]=[]){
  await page.addInitScript(()=>{localStorage.setItem("claudex-ui-locale","ko");class SilentEventSource{constructor(public url:string){}addEventListener(){}close(){}}Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});});
  await page.route("**/api/**",async route=>{
    const pathname=new URL(route.request().url()).pathname,json=(value:unknown)=>route.fulfill({json:value});
    const workspaces=[{id:"apk",projectId:"p",hostId:"local",displayName:"Project A",canonicalPath:"/apk",lastGitStatus:status},{id:"project-b",projectId:"p",hostId:"local",displayName:"Project B",canonicalPath:"/project-b",lastGitStatus:{...status,changedTotal:355,changedFiles:existing,changes:[]}}];
    if(pathname==="/api/bootstrap/owner-claim/status")return json({required:false});
    if(pathname==="/api/system-settings/locale")return json({locale:"ko",saved:true,existingInstallation:true});
    if(pathname==="/api/tasks")return json({tasks:[{id:"claude:a",provider:"claude",nativeId:"a",threadId:"t",projectId:"p",title:"모드 고치기",status:"completed",createdAt:now,updatedAt:now,owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"apk",metadata:{gitAttribution:{version:2,capturedAt:now,observedFiles:["src/mod.ts","src/ui.ts","dist/old-1.apk"]}}}],partial:false,warnings:[]});
    if(pathname==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(pathname==="/api/hosts")return json({hosts:[{id:"local",displayName:"NAS",status:"online"}]});
    if(pathname==="/api/workspaces")return json({workspaces});
    if(pathname==="/api/location-options")return json({projects:[{id:"p",name:"P",enabled:true}],workspaces});
    if(pathname==="/api/work-leftovers")return json({autoClean:false,workspaces:[{...report,items:undefined}]});
    if(pathname==="/api/work-leftovers/settings"){saved.push(route.request().postDataJSON());return json(route.request().postDataJSON());}
    if(pathname==="/api/workspaces/apk/leftovers")return json({report});
    if(pathname==="/api/workspaces/apk/git-status")return json({status});
    if(pathname==="/api/workspaces/apk/files")return json({current:{id:"root",relativePath:"."},entries:[]});
    if(pathname==="/api/infrastructure/artifacts")return json({generatedAt:now,summary:{total:0,present:0,missing:0,changed:0},entries:[]});
    if(pathname==="/api/infrastructure/temp-storage")return json({state:"idle",overview:null,policy:null});
    if(pathname==="/api/collaborations")return json({collaborations:[]});
    if(pathname==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(pathname==="/api/providers/claude/permissions")return json({models:[],permissions:[],efforts:[],catalog:{models:[],stale:false}});
    if(pathname==="/api/provider-connections"||pathname==="/api/provider-connections/attempts")return json({accounts:[],attempts:[]});
    if(pathname==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(pathname==="/api/emotion")return json({state:{},codexState:{},outfits:[],assets:[],mode:"catch"});
    if(pathname==="/api/push")return json({preferences:{},publicKey:""});
    if(pathname.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    return json({});
  });
  await page.goto("/");
}
const shot=(page:Page,project:string,name:string)=>page.screenshot({path:`test-results/${project}-work-leftovers-${name}.png`});

test("the workspace number counts code that AI changed and shows what a cleanup frees",async({page},testInfo)=>{
  await open(page);
  const rows=page.locator(".home-workspace-row");
  await expect(rows.nth(0)).toContainText("코드 변경 2개");
  await expect(rows.nth(0)).toContainText("정리하면 2.4 GB");
  await expect(rows.nth(1)).toContainText("기존 파일 355개");
  await rows.nth(0).scrollIntoViewIfNeeded();
  await shot(page,testInfo.project.name,"home");
  await rows.nth(0).locator(".home-workspace-open").click();
  await page.getByRole("button",{name:"Git",exact:true}).click();
  const panel=page.locator(".git-panel");
  await expect(panel.locator(".file-row")).toHaveCount(2);
  await expect(panel.locator(".existing-files summary")).toHaveText("기존 파일 998개");
  await shot(page,testInfo.project.name,"git");
  await panel.locator(".existing-files summary").click();
  await expect(panel.locator(".file-row")).toHaveCount(14);
});

test("the cleanup list explains itself and removal stays off until it is confirmed",async({page},testInfo)=>{
  const saved:unknown[]=[];
  await open(page,saved);
  const more=page.getByRole("button",{name:"추가 작업",exact:true});
  if(await more.isVisible())await more.click();
  await page.getByRole("button",{name:"설정 열기",exact:true}).click();
  const settings=page.locator(".global-settings");
  await settings.getByRole("button",{name:"저장소·Proton Drive",exact:true}).click();
  const panel=settings.locator(".leftovers"),toggle=panel.getByRole("checkbox");
  await expect(panel).toContainText("정리하면 비는 용량 2.4 GB");
  await expect(panel).toContainText("목록만 만들고 아무것도 지우지 않습니다.");
  await expect(toggle).not.toBeChecked();
  await panel.getByText("Project A",{exact:true}).click();
  await expect(panel).toContainText("정리 대상 2개");
  await panel.getByText("남겨 두는 폴더 2개",{exact:true}).click();
  await expect(panel).toContainText("지금 또는 바로 전 버전");await expect(panel).toContainText("출처를 모름");
  await panel.getByText("기존 파일 998개 · 31 GB",{exact:true}).click();
  await expect(panel).toContainText("옮기거나 지우지 않습니다");
  expect(await panel.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  await shot(page,testInfo.project.name,"list");
  await panel.getByText("정리 대상 2개",{exact:true}).scrollIntoViewIfNeeded();
  await shot(page,testInfo.project.name,"detail");
  page.once("dialog",dialog=>dialog.dismiss());await toggle.click();
  await expect(toggle).not.toBeChecked();expect(saved).toEqual([]);
  page.once("dialog",dialog=>dialog.accept());await toggle.click();
  await expect(toggle).toBeChecked();expect(saved).toEqual([{autoClean:true}]);
});
