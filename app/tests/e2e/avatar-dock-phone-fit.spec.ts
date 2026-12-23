import {expect,test,type Page} from "@playwright/test";

const providers=["codex","claude","antigravity","deepseek","ollama","grok"];

async function mock(page:Page,running:string[]){
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const now=new Date().toISOString();
  const tasks=running.map(provider=>({id:`${provider}:fit`,provider,nativeId:"fit",threadId:`${provider}-thread`,projectId:"p",title:`${provider} task`,prompt:"fixture",status:"running",createdAt:now,updatedAt:now,result:null,error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"w",metadata:{}}));
  await page.route("**/api/**",async route=>{
    const url=new URL(route.request().url()),path=url.pathname,json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    if(path==="/api/tasks"){const provider=url.searchParams.get("provider");return json({tasks:tasks.filter(task=>!provider||task.provider===provider),partial:false,warnings:[]});}
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:providers.map(provider=>({provider,state:"connected",checkedAt:now})),attempts:[]});
    if(path==="/api/provider-connections/attempts")return json({attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(path==="/api/workspaces")return json({workspaces:[{id:"w",projectId:"p",hostId:"local",displayName:"P",canonicalPath:"/srv/p"}]});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/conversation-documents")return json({documents:[]});
    if(path==="/api/quota-reservations")return json({reservations:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    return json({});
  });
}

// The header is the only place a phone shows every agent, so no portrait may
// lose its left edge to the zone boundary or to the "+N" chip beside it.
for(const count of [0,1,2,3,4,5,6])test(`phone header keeps every agent portrait whole with ${count} working`,async({page},testInfo)=>{
  test.skip(!testInfo.project.name.startsWith("mobile-"),"phone header only");
  await mock(page,providers.slice(0,count));
  await page.goto("/",{waitUntil:"domcontentloaded"});
  await expect(page.locator(".agent-zone .agent-avatar-slot").first()).toBeVisible({timeout:15000});
  await expect.poll(()=>page.locator(".agent-active-row .agent-avatar-slot").count()).toBeGreaterThanOrEqual(count?1:0);
  await page.waitForTimeout(500);
  const fit=await page.evaluate(()=>{
    const box=(element:Element)=>{const rect=element.getBoundingClientRect();return{left:rect.left,right:rect.right};};
    const chip=document.querySelector(".agent-overflow-chip");
    return{zone:box(document.querySelector(".agent-zone")!),chip:chip&&{...box(chip),text:chip.textContent},faces:[...document.querySelectorAll(".agent-zone .avatar-mini")].map(box)};
  });
  if(process.env.FIT_SHOTS)await page.screenshot({path:`${process.env.FIT_SHOTS}/${testInfo.project.name}-${count}.png`,clip:{x:0,y:0,width:page.viewportSize()!.width,height:70}});
  expect(fit.faces.length+Number(fit.chip?.text?.slice(1)??0)).toBe(providers.length);
  const items=[...(fit.chip?[fit.chip]:[]),...fit.faces];
  expect(items[0].left).toBeGreaterThanOrEqual(fit.zone.left);
  expect(items.at(-1)!.right).toBeLessThanOrEqual(fit.zone.right+.5);
  if(fit.chip)expect(fit.faces[0].left).toBeGreaterThanOrEqual(fit.chip.right+6);
});
