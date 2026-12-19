import {expect, test, type Page} from "@playwright/test";

const permissions = [
  {level:"read", label:"읽기 전용"}, {level:"confirm", label:"확인 후 실행"},
  {level:"auto", label:"자동 실행"}, {level:"full", label:"전체 권한"}
] as const;

async function openThread(page:Page) {
  const now = new Date().toISOString();
  const threadId = "33333333-3333-4333-8333-333333333333";
  const task = {
    id:"codex:composer", nativeId:"composer", provider:"codex", threadId, projectId:"project", workspaceId:"workspace",
    executionHostId:"local", owned:true, ownership:"claudex-workhouse", source:"claudex-workhouse", status:"completed",
    title:"공용 컴포저 검토", prompt:"검토 결과를 정리해 주세요.", createdAt:now, updatedAt:now,
    requestedModel:"gpt-5.4", requestedReasoningEffort:"high", requestedServiceTier:"priority",
    permissionProfile:":workspace", metadata:{workMode:"default", automationLevel:"auto"}
  };
  const model = {id:"gpt-5.4", model:"gpt-5.4", displayName:"GPT-5.4", isDefault:true, defaultReasoningEffort:"medium",
    supportedReasoningEfforts:["low","medium","high","xhigh"].map(reasoningEffort=>({reasoningEffort})), serviceTiers:[{id:"priority"}]};
  const workspace = {id:"workspace", projectId:"project", hostId:"local", displayName:"워크하우스", canonicalPath:"/workspace"};
  const project = {id:"project", name:"워크하우스", enabled:true};
  const writes:{path:string;body:Record<string,unknown>}[] = [];
  let rejectNext = false;
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource {addEventListener(){} close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  await page.route("**/api/**",async route=>{
    const path = new URL(route.request().url()).pathname;
    const json = (value:unknown)=>route.fulfill({json:value});
    if(path.endsWith("/settings") && route.request().method()==="PATCH"){
      const body = route.request().postDataJSON();
      writes.push({path,body});
      if(rejectNext){ rejectNext=false; return route.fulfill({status:409,json:{error:"Workspace unavailable"}}); }
      return json({thread:{...task, requestedModel:body.model,requestedReasoningEffort:body.reasoningEffort,
        permissionProfile:body.permissionProfile,metadata:{workMode:body.workMode,automationLevel:body.automationLevel}}});
    }
    if(path.endsWith("/messages") && route.request().method()==="POST"){
      writes.push({path,body:route.request().postDataJSON()});return json({task:{...task,status:"running"}});
    }
    if(path==="/api/tasks")return json({tasks:[task],partial:false,warnings:[]});
    if(path.endsWith("/"+encodeURIComponent(task.id))||path.endsWith("/"+encodeURIComponent(task.id)+"/snapshot"))return json({task});
    if(path.endsWith("/events"))return json({events:[{type:"message",content:task.prompt,metadata:{role:"user"}}],latestSequence:1});
    if(path==="/api/codex/threads")return json({sessions:[],nextCursor:null});
    if(path.endsWith("/turns"))return json({turns:[],nextCursor:null});
    if(path==="/api/workspaces"||path==="/api/location-options")return json({workspaces:[workspace],projects:[project]});
    if(path==="/api/projects")return json({projects:[project]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[model],permissions:[]}});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    return json({});
  });
  await page.goto("/?provider=codex&task="+encodeURIComponent(task.id));
  await expect(page.locator(".codex-detail .composer-config-model")).toHaveText(model.displayName,{timeout:30_000});
  return {writes,rejectNextSettings(){rejectNext=true;}};
}

test("Codex composer shows the saved permission and requires acknowledgment for full access", async ({page})=>{
  const {writes} = await openThread(page);
  const composer=page.locator(".codex-detail .shared-composer");
  for(const {level,label} of permissions){
    await composer.locator(".composer-config-chip").click();
    const dialog=page.getByRole("dialog",{name:"다음 요청 설정"});
    await dialog.getByRole("group",{name:"자동화 수준"}).getByRole("button",{name:new RegExp("^"+label)}).click();
    const apply=dialog.getByRole("button",{name:"다음 요청부터 적용"});
    if(level==="full"){
      await expect(apply).toBeDisabled();
      await dialog.getByRole("checkbox").check();
    }
    await apply.click();
    const shield=composer.locator(".composer-permission");
    await expect(shield).toHaveAccessibleName(label);
    await expect(shield).toHaveAttribute("title",label);
    await expect(shield).toHaveText(level==="full"?"전체":label);
    expect(writes.at(-1)?.body).toMatchObject({automationLevel:level,model:"gpt-5.4",reasoningEffort:"high",serviceTier:"priority",workspaceId:"workspace"});
  }
});

test("choosing a writable permission leaves Codex plan mode before saving", async ({page})=>{
  const {writes}=await openThread(page);
  const composer=page.locator(".codex-detail .shared-composer");
  await composer.locator(".composer-config-chip").click();
  const dialog=page.getByRole("dialog",{name:"다음 요청 설정"});
  const modes=dialog.getByRole("group",{name:"작업 방식"});
  await modes.getByRole("button",{name:"계획 먼저"}).click();
  const levels=dialog.getByRole("group",{name:"자동화 수준"});
  await expect(levels.getByRole("button",{name:/^읽기 전용/})).toHaveAttribute("aria-pressed","true");
  await levels.getByRole("button",{name:/^자동 실행/}).click();
  await expect(modes.getByRole("button",{name:"바로 실행"})).toHaveAttribute("aria-pressed","true");
  await dialog.getByRole("button",{name:"다음 요청부터 적용"}).click();
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0].body).toMatchObject({workMode:"default",permissionProfile:":workspace",automationLevel:"auto"});
});

test("sending a Codex plan keeps the draft on settings failure and applies the mode before sending", async ({page})=>{
  const {writes,rejectNextSettings} = await openThread(page);
  const composer=page.locator(".codex-detail .shared-composer");
  const draft=composer.locator("textarea");
  await draft.fill("변경 계획을 작성해 주세요.");
  rejectNextSettings();
  for(let attempt=1;attempt<=2;attempt++){
    await composer.locator(".composer-split-toggle").click();
    await composer.locator(".composer-send-menu").getByText("계획 먼저로 보내기",{exact:true}).click();
    await expect.poll(()=>writes.length).toBe(attempt===1?1:3);
    if(attempt===1)await expect(draft).toHaveValue("변경 계획을 작성해 주세요.");
  }
  expect(writes[1].body).toMatchObject({workMode:"plan",permissionProfile:":read-only",automationLevel:"read",model:"gpt-5.4",reasoningEffort:"high",serviceTier:"priority"});
  expect(writes[2].body.prompt).toBe("변경 계획을 작성해 주세요.");
});
