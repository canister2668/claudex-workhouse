import {expect,test} from "@playwright/test";

test("Git actions fit the panel and preserve selection and remote confirmations",async({page},testInfo)=>{
  const mobile=(testInfo.project.use.viewport?.width??0)<=760;
  if(mobile)await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>localStorage.setItem("claudex-ui-locale","ko"));
  const now=new Date().toISOString();
  const entry={id:"f",name:"app.ts",type:"file",relativePath:"app.ts",modifiedAt:now,size:4,sensitive:false};
  const status={
    repository:true,branch:"main",upstream:"origin/main",dirty:true,ahead:0,behind:2,conflicts:0,
    staged:1,untracked:1,remotes:[{name:"origin"}],changedFiles:["app.ts","readme.txt"],
    changes:[
      {path:"app.ts",index:"M",worktree:" ",staged:true,unstaged:false,untracked:false},
      {path:"readme.txt",index:"?",worktree:"?",staged:false,unstaged:true,untracked:true}
    ]
  };
  const operations:unknown[]=[];
  await page.route("**/api/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    const json=(value:unknown)=>route.fulfill({json:value});
    if(path==="/api/bootstrap/owner-claim/status")return json({required:false});
    if(path==="/api/system-settings/locale")return json({locale:"ko",saved:true,existingInstallation:true});
    if(path==="/api/tasks")return json({tasks:[],partial:false,warnings:[]});
    if(path==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true,error:null}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(path==="/api/workspaces")return json({workspaces:[{id:"workspace",projectId:"project",hostId:"local",displayName:"Workspace",canonicalPath:"/workspace"}]});
    if(path==="/api/workspaces/workspace/files")return json({current:{id:"root",relativePath:"."},entries:[entry]});
    if(path.endsWith("/files/resolve"))return json({entry});
    if(path.endsWith("/files/read"))return json({...entry,content:"test",binary:false,requiresConfirmation:false,offset:0,nextOffset:null});
    if(path.endsWith("/git-status"))return json({status});
    if(path.endsWith("/git/operation")){
      operations.push(route.request().postDataJSON());
      return json({status});
    }
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/quota")return json({codex:{},claude:{},fetchedAt:now});
    if(path==="/api/provider-connections"||path==="/api/provider-connections/attempts")return json({accounts:[],attempts:[]});
    return json({});
  });
  await page.goto("/?view=file&workspace=workspace&path=app.ts");
  const viewer=page.locator(".viewer-dialog .viewer");
  await viewer.getByRole("button",{name:"Git",exact:true}).click();
  const panel=viewer.locator(".git-panel");
  const push=panel.getByRole("button",{name:"Push",exact:true});
  await expect(panel.locator(".sync-stat")).toHaveText("↓2");
  await expect(panel.locator(".branch-line .err")).toHaveCount(0);
  await expect(panel.getByRole("button",{name:"Pull",exact:true})).toBeDisabled();
  await expect(panel.locator(".dirty-hint span")).toHaveCSS("white-space","normal");
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  const actions=await push.boundingBox(),branch=await panel.locator(".branch-line").boundingBox();
  expect(actions!.width).toBeLessThan((await panel.boundingBox())!.width/2);
  if(mobile)expect(actions!.y).toBeGreaterThanOrEqual(branch!.y+branch!.height);
  // No AI task changed readme.txt, so it waits in the folded list and "all" leaves it out.
  await panel.getByRole("button",{name:"전체",exact:true}).click();
  await expect(panel.locator(".stage-actions")).toContainText("1개 선택");
  await panel.getByText("기존 파일 1개",{exact:true}).click();
  await panel.getByRole("button",{name:"전체",exact:true}).click();
  await expect(panel.locator(".stage-actions")).toContainText("2개 선택");
  await panel.getByRole("button",{name:"Stage",exact:true}).click();
  await expect.poll(()=>operations).toEqual([{type:"stage",paths:["app.ts","readme.txt"]}]);
  const more=panel.locator(".more summary");
  await more.click();
  await page.keyboard.press("Escape");
  await expect(panel).toBeVisible();
  await expect(panel.locator(".more")).not.toHaveAttribute("open","");
  await more.click();
  await panel.getByRole("combobox",{name:"Pull 방식"}).selectOption("rebase");
  expect(await page.evaluate(()=>localStorage.getItem("claudex-workhouse-git-pull-strategy"))).toBe("rebase");
  const force=panel.getByRole("button",{name:"Force with lease"});
  page.once("dialog",dialog=>dialog.dismiss());
  await force.click();
  expect(operations).toHaveLength(1);
  await more.click();
  page.once("dialog",dialog=>dialog.accept());
  await force.click();
  await expect.poll(()=>operations.at(-1)).toEqual({type:"push",force:"force-with-lease",confirmDanger:true});
});
