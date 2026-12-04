import {expect,test} from "@playwright/test";

test("opens history before unrelated startup and detail requests finish, and ignores an abandoned detail",async({page})=>{
  await page.addInitScript(()=>localStorage.setItem("claudex-ui-locale","ko"));
  const now=new Date().toISOString();
  const task=(id:string)=>({id,provider:"claude",nativeId:id,threadId:id,projectId:"project",title:`Session ${id}`,prompt:`Request ${id}`,status:"completed",createdAt:now,updatedAt:now,result:`Answer ${id}`,error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"workspace",metadata:{}});
  const tasks=[task("first"),task("second")];let releaseDetail!:()=>void,releaseStartup!:()=>void;
  const detailGate=new Promise<void>(resolve=>releaseDetail=resolve),startupGate=new Promise<void>(resolve=>releaseStartup=resolve);let eventsLoaded=false,detailRequested=false;
  const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/api/**",async route=>{
    const url=new URL(route.request().url()),p=url.pathname,json=(value:unknown)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
    if(p==="/api/tasks")return json({tasks:tasks.map(({prompt,result,log,...row})=>({...row,listProjection:true})),partial:false,warnings:[]});
    if(p==="/api/collaborations"){await startupGate;return json({collaborations:[]});}
    const found=tasks.find(t=>p.startsWith(`/api/tasks/claude/${t.id}`));
    if(found){
      if(p.endsWith("/snapshot")){if(found.id==="first"){detailRequested=true;await detailGate;}return json({task:found});}
      if(p.endsWith("/events")){eventsLoaded=true;return json({status:"completed",latestSequence:0,events:[{type:"message_completed",content:found.result,metadata:{role:"assistant"},threadId:found.threadId}]});}
      return json({task:found,messages:[]});
    }
    if(p==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true}]});
    if(p==="/api/workspaces")return json({workspaces:[{id:"workspace",projectId:"project",hostId:"local",displayName:"Workspace",canonicalPath:"/workspace"}]});
    if(p==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(p==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(p==="/api/codex/threads")return json({sessions:[],nextCursor:null});
    if(p.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    if(p==="/api/emotion")return json({state:{},codexState:{},outfits:[],assets:[],mode:"catch"});
    return json({});
  });
  try{
    await page.goto("/?task=first");
    await expect(page.locator(".task-heading")).toContainText("Session first");
    await expect(page.locator(".conversation")).toContainText("Answer first");
    expect(eventsLoaded).toBe(true);expect(detailRequested).toBe(true);
    await page.locator(".brand-back").click();
    await page.getByRole("navigation",{name:"주요 화면"}).getByRole("button",{name:"세션",exact:true}).click();
    await page.getByRole("button",{name:/Session second/}).click();
    await expect(page.locator(".conversation")).toContainText("Answer second");
    const oldDetail=page.waitForResponse(response=>response.url().endsWith("/api/tasks/claude/first/snapshot"));
    releaseDetail();releaseStartup();
    await oldDetail;
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await expect(page.locator(".task-heading")).toContainText("Session second");
    await expect(page.locator(".conversation")).not.toContainText("Answer first");
    expect(errors).toEqual([]);
  }finally{releaseDetail();releaseStartup();}
});

test("subscribes an opened running session from the history cursor instead of replaying it",async({page})=>{
  // The avatar dock keeps its own status stream and reconnects it on its own
  // schedule; hide it so only the detail view's subscription is observed.
  await page.addInitScript(()=>{localStorage.setItem("claudex-ui-locale","ko");localStorage.setItem("deck-global-settings",JSON.stringify({showAvatars:false}));});
  const now=new Date().toISOString();
  const running={id:"running",provider:"claude",nativeId:"running",threadId:"running",projectId:"project",title:"Session running",prompt:"Request running",status:"running",createdAt:now,updatedAt:now,result:"",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"workspace",metadata:{}};
  const streams:string[]=[];
  await page.route("**/api/**",async route=>{
    const url=new URL(route.request().url()),p=url.pathname,json=(value:unknown)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
    if(p.endsWith("/events/stream")){streams.push(url.searchParams.get("after")??url.searchParams.toString());return route.fulfill({status:200,contentType:"text/event-stream",body:"retry: 600000\n\n"});}
    if(p==="/api/tasks")return json({tasks:[running],partial:false,warnings:[]});
    if(p==="/api/tasks/claude/running/snapshot")return json({task:running});
    if(p==="/api/tasks/claude/running/events")return json({status:"running",latestSequence:1200,events:[{type:"message_completed",content:"Answer running",metadata:{role:"assistant"},threadId:"running",sequence:1200}]});
    if(p.startsWith("/api/tasks/claude/running"))return json({task:running,messages:[]});
    if(p==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true}]});
    if(p==="/api/workspaces")return json({workspaces:[{id:"workspace",projectId:"project",hostId:"local",displayName:"Workspace",canonicalPath:"/workspace"}]});
    if(p==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(p==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(p==="/api/codex/threads")return json({sessions:[],nextCursor:null});
    if(p.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    if(p==="/api/emotion")return json({state:{},codexState:{},outfits:[],assets:[],mode:"catch"});
    return json({});
  });
  await page.goto("/");
  await page.getByRole("navigation",{name:"주요 화면"}).getByRole("button",{name:"세션",exact:true}).click();
  streams.length=0;
  await page.getByRole("button",{name:/Session running/}).click();
  await expect(page.locator(".conversation")).toContainText("Answer running");
  await expect.poll(()=>streams.length).toBeGreaterThan(0);
  expect(streams).not.toContain("0");
  expect(streams.every(after=>after==="1200")).toBe(true);
});
