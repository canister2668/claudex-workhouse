import {expect,test} from "@playwright/test";

test("a confirmed Worker loss exposes one reviewed resume and preserves its session boundary",async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class QuietEventSource{constructor(_url:string){}addEventListener(){}close(){}}
    (globalThis as any).EventSource=QuietEventSource;
  });
  const now=new Date().toISOString(),threadId="11111111-1111-4111-8111-111111111111",workspace={id:"workspace",projectId:"project",hostId:"local",displayName:"Recovery Workspace",canonicalPath:"/workspace"};
  const interrupted:any={id:"claude:lost",provider:"claude",nativeId:"lost",threadId,projectId:"project",title:"Interrupted fixture",prompt:"finish the task",status:"stopped",createdAt:now,updatedAt:now,result:null,error:"Worker process is no longer running.",log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"workspace",requestedModel:"claude-opus-4-8",permissionProfile:":workspace-write",commandMarker:"claudex-workhouse:lost",metadata:{automationLevel:"auto",interruptionCause:"worker-process-lost"}};
  const blocked={...interrupted,id:"claude:blocked",nativeId:"blocked",threadId:"22222222-2222-4222-8222-222222222222",title:"Blocked fixture",executionHostId:"offline-worker"};
  let tasks=[interrupted,blocked],resumeCalls=0,resumeBody:any=null;
  await page.route("**/api/**",async route=>{
    const url=new URL(route.request().url()),pathname=url.pathname,method=route.request().method(),json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    if(pathname==="/api/tasks")return json({tasks,partial:false,warnings:[]});
    if(pathname==="/api/tasks/claude/claude%3Alost/recovery"&&method==="GET")return json({recovery:{eligible:true,cause:"worker-process-lost",reason:"eligible",attempt:null,prompt:"중단 사실을 확인하고 마지막 지점부터 이어서 완료하세요.",provider:"claude",threadId,executionHostId:"local",workspaceId:"workspace",workspaceName:"Recovery Workspace",model:"claude-opus-4-8",reasoningEffort:null,serviceTier:null,originalPermission:":workspace-write",effectivePermission:":workspace-write",effectiveAutomationLevel:"auto",permissionDowngraded:false}});
    if(pathname==="/api/tasks/claude/claude%3Ablocked/recovery"&&method==="GET")return json({recovery:{eligible:false,cause:"worker-process-lost",reason:"host-offline",attempt:null,prompt:"",provider:"claude",threadId:blocked.threadId,executionHostId:"offline-worker",workspaceId:"workspace",workspaceName:null,model:"claude-opus-4-8",originalPermission:":workspace-write",effectivePermission:":workspace-write",effectiveAutomationLevel:"auto",permissionDowngraded:false}});
    if(pathname==="/api/tasks/claude/claude%3Alost/recovery"&&method==="POST"){
      resumeCalls++;resumeBody=route.request().postDataJSON();
      const resumed={...interrupted,id:"claude:resumed",nativeId:"resumed",status:"pending",prompt:resumeBody.prompt,updatedAt:new Date().toISOString(),parentThreadId:threadId,metadata:{automationLevel:"auto",recoveredFromTaskId:interrupted.id,recoveryCause:"worker-process-lost"}};
      tasks=[resumed,interrupted,blocked];return json({task:resumed,replayed:false});
    }
    if(/^\/api\/tasks\/claude\/[^/]+\/events$/.test(pathname))return json({events:[],latestSequence:0,status:tasks[0].status});
    if(pathname==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true,error:null}]});
    if(pathname==="/api/workspaces"||pathname==="/api/location-options")return json({projects:[{id:"project",name:"Project",enabled:true,error:null}],workspaces:[workspace]});
    if(pathname==="/api/hosts")return json({hosts:[{id:"local",type:"local",displayName:"Local",platform:"linux",architecture:"x64",status:"online",capabilities:{}}]});
    if(pathname==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(pathname==="/api/providers/claude/permissions")return json({permissions:[{id:":workspace-write"}],models:[{id:"claude-opus-4-8",displayName:"Opus"}],efforts:[],catalog:{models:[]}});
    if(pathname==="/api/collaborations")return json({collaborations:[]});
    if(pathname==="/api/quota-reservations")return json({reservations:[]});
    if(pathname==="/api/provider-connections"||pathname==="/api/provider-connections/attempts")return json({singleUser:true,accounts:[],attempts:[]});
    if(pathname==="/api/quota")return json({claude:{},codex:{}});
    if(pathname==="/api/emotion")return json({state:null,codexState:null,outfits:[]});
    if(pathname==="/api/approvals")return json({approvals:[],capabilities:{codex:true,claude:false},checkedAt:now});
    if(pathname==="/api/user-input")return json({requests:[],capabilities:{codex:true,claude:false},checkedAt:now});
    if(pathname.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    return json({});
  });

  await page.goto("/");
  await page.getByRole("navigation",{name:"주요 화면"}).getByRole("button",{name:"세션",exact:true}).click();
  await page.getByText("Interrupted fixture").click();
  await expect(page.getByRole("button",{name:"이어서 실행"})).toBeVisible();
  await page.getByRole("button",{name:"이어서 실행"}).click();
  await expect(page.getByRole("dialog")).toContainText(threadId);
  await expect(page.getByRole("dialog")).toContainText("Recovery Workspace");
  await expect(page.getByRole("dialog")).toContainText("claude-opus-4-8");
  await page.getByRole("dialog").getByLabel("재개 요청").fill("저장된 변경을 확인하고 남은 테스트를 완료하세요.");
  await page.getByRole("button",{name:"확인하고 재개"}).click();
  await expect.poll(()=>resumeCalls).toBe(1);
  expect(resumeBody).toEqual({confirm:true,prompt:"저장된 변경을 확인하고 남은 테스트를 완료하세요."});
  await expect(page.locator(".task-heading")).toContainText("Interrupted fixture");
  await page.getByRole("button",{name:"뒤로"}).click();
  await page.getByText("Blocked fixture").click();
  await expect(page.getByText("원래 실행 호스트를 사용할 수 없습니다.")).toBeVisible();
  await expect(page.getByRole("button",{name:"이어서 실행"})).toHaveCount(0);
});

test("retry resends the failed request on its original thread and preserves the follow-up draft",async({page})=>{
  const threadId="33333333-3333-4333-8333-333333333333",now=new Date().toISOString();
  const failed={
    id:"claude:failed",nativeId:"failed",provider:"claude",threadId,projectId:"project",workspaceId:"workspace",
    title:"Retry fixture",prompt:"retry the original request",error:"The upstream connection was interrupted.",
    status:"failed",owned:true,ownership:"claudex-workhouse",executionHostId:"local",createdAt:now,updatedAt:now,metadata:{}
  };
  const running={...failed,id:"claude:retry",nativeId:"retry",status:"running",error:null};
  const calls:unknown[]=[];
  const originalPath="/api/tasks/claude/"+encodeURIComponent(failed.id);
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class QuietEventSource{addEventListener(){} close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:QuietEventSource});
  });
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    const json=(value:unknown)=>route.fulfill({json:value});
    const current=calls.length?running:failed;
    if(path===originalPath+"/messages"&&request.method()==="POST"){
      calls.push(request.postDataJSON());
      return json({task:running});
    }
    if(path==="/api/tasks")return json({tasks:[current],partial:false,warnings:[]});
    if(path===originalPath)return json({task:failed});
    if(path.endsWith(encodeURIComponent(running.id)))return json({task:running});
    if(path.endsWith("/events"))return json({events:[],latestSequence:0,taskId:current.id,status:current.status});
    if(path.endsWith("/message-queue"))return json({items:[],activeTask:calls.length?running:null});
    if(path==="/api/projects")return json({projects:[{id:"project",name:"Recovery project",enabled:true,error:null}]});
    if(path==="/api/workspaces"||path==="/api/location-options")return json({projects:[{id:"project",name:"Recovery project"}],workspaces:[{id:"workspace",projectId:"project",hostId:"local",displayName:"Recovery workspace",canonicalPath:"/workspace"}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online",platform:"linux"}]});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/quota")return json({claude:{},codex:{}});
    if(path.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    return json({});
  });

  await page.goto("/?task="+encodeURIComponent(failed.id));
  const banner=page.locator(".task-failure-banner");
  await expect(banner).toContainText(failed.error);
  const thread=page.locator(".detail-heading-meta").getByRole("button",{name:"스레드 ID 복사"});
  const expectedTitle="스레드 ID 복사 · "+threadId;
  await expect(thread).toHaveAttribute("title",expectedTitle);
  await page.locator(".composer textarea").fill("unsent follow-up");
  await banner.getByRole("button",{name:"다시 시도",exact:true}).click();
  await expect.poll(()=>calls).toEqual([{prompt:failed.prompt}]);
  await expect(banner).toHaveCount(0);
  await expect(thread).toHaveAttribute("title",expectedTitle);
  await expect(page.locator(".composer textarea")).toHaveValue("unsent follow-up");
});

test("a failed Codex deep link keeps the 390px header to two rows and copies the full IDs",async({page})=>{
  const threadId="33333333-3333-4333-8333-333333333333";
  const now=new Date().toISOString();
  const task={id:"codex:long-failed-run",nativeId:"long-failed-run",threadId,provider:"codex",projectId:"p",
    workspaceId:"w",executionHostId:"local",title:"편집패널과 뷰어패널 UI 개선",prompt:"이 작업을 완료하세요.",
    status:"failed",error:"Connection closed",createdAt:now,updatedAt:now,source:"claudex-workhouse",
    requestedModel:"default",effectiveModel:"gpt-5.4",
    owned:true,ownership:"claudex-workhouse",metadata:{contextUsage:{usedTokens:240,windowTokens:1000,percent:24}}};
  const events=[{type:"message",provider:"codex",turnId:"one",itemId:"request",timestamp:now,content:task.prompt,metadata:{role:"user"}}];
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async(value:string)=>{document.documentElement.dataset.copied=value;}}});
  });
  let loadedThreads=false;
  await page.route("**/api/**",async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    const json=(value:unknown)=>route.fulfill({json:value});
    if(path==="/api/codex/threads"){
      if(url.searchParams.get("limit")==="50")loadedThreads=true;
      return json({sessions:[],nextCursor:null,stale:true,syncedAt:now,capabilities:{search:true,turns:true,settings:true}});
    }
    if(path==="/api/tasks")return json({tasks:[task],partial:false,warnings:[]});
    if(path.endsWith("/"+encodeURIComponent(task.id)))return json({task});
    if(path.endsWith("/events"))return json({events,taskId:task.id,status:task.status,latestSequence:1});
    if(path.endsWith("/turns"))return json({turns:[],nextCursor:null});
    if(path==="/api/workspaces"||path==="/api/location-options")return json({workspaces:[{id:"w",projectId:"p",hostId:"local",displayName:"claudex-workhouse",canonicalPath:"/workspace"}]});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"Project",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[{id:"gpt-5.4",displayName:"GPT-5.4"}],permissions:[]}});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    return json({});
  });
  await page.goto("/?task="+encodeURIComponent(task.id));
  await expect.poll(()=>loadedThreads).toBe(true);
  const header=page.locator(".codex-detail .task-heading"),meta=header.locator(".detail-heading-meta");
  const thread=meta.getByRole("button",{name:"스레드 ID 복사"}),id=meta.getByRole("button",{name:"작업 ID 복사"});
  await expect(meta.locator(".detail-project")).toHaveText("claudex-workhouse");
  await expect(thread).toHaveText("스레드");
  await expect(meta.locator(".context-summary")).toHaveText("24%");
  await expect(page.locator(".codex-detail .composer-config-model")).toHaveText("GPT-5.4");
  await thread.click();
  await expect(page.locator("html")).toHaveAttribute("data-copied",threadId);
  await id.click();
  await expect(page.locator("html")).toHaveAttribute("data-copied",task.id);
  const twoRows=await header.evaluate(node=>{
    const boxes=(selectors:string[])=>selectors.map(selector=>node.querySelector(selector)!.getBoundingClientRect());
    const title=boxes(["h1",".session-title-edit",".detail-provider-state",".more",".heading-toggle"]);
    const metadata=boxes([".detail-project",".inline-copy",".inline-copy + .inline-copy",".context-summary"]);
    const shareLine=(row:DOMRect[])=>Math.max(...row.map(box=>box.top))<Math.min(...row.map(box=>box.bottom));
    return shareLine(title)&&shareLine(metadata)&&Math.max(...title.map(box=>box.bottom))<=Math.min(...metadata.map(box=>box.top));
  });
  expect(twoRows).toBe(true);
  const bubble=page.locator(".bubble.user").first();
  await expect(bubble).toBeVisible();
  for(const theme of ["dark","light"]){
    await page.locator("html").evaluate((node,value)=>node.dataset.theme=value,theme);
    const metrics=await bubble.evaluate(node=>{
      const rect=node.getBoundingClientRect(),log=node.closest(".conversation")!;
      const style=getComputedStyle(node),plain=node.querySelector("pre.user-input-content")!;
      const hit=document.elementFromPoint(rect.right-.5,rect.top+rect.height/2);
      return{
        gap:Math.min(innerWidth,log.getBoundingClientRect().right)-rect.right,
        expectedGap:parseFloat(getComputedStyle(log).paddingRight)+parseFloat(style.getPropertyValue("--space-2")),
        borderWidth:parseFloat(style.borderRightWidth),borderStyle:style.borderRightStyle,borderColor:style.borderRightColor,
        edgeVisible:hit?.closest(".bubble")===node,bodyBackground:getComputedStyle(plain).backgroundColor,
        tail:["::before","::after"].map(pseudo=>getComputedStyle(node,pseudo).content)
      };
    });
    await test.info().attach(`request-bubble-390-${theme}`,{body:JSON.stringify(metrics),contentType:"application/json"});
    expect(metrics.gap).toBeGreaterThanOrEqual(metrics.expectedGap);
    expect(metrics.borderWidth).toBeGreaterThan(0);
    expect(metrics.borderStyle).toBe("solid");
    expect(metrics.borderColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(metrics.edgeVisible).toBe(true);
    expect(metrics.bodyBackground).toBe("rgba(0, 0, 0, 0)");
    expect(metrics.tail).toEqual(["none","none"]);
  }
  await expect(page.locator(".session-error")).toHaveCount(0);
  await page.setViewportSize({width:1280,height:900});
  await expect(thread).toContainText("33333333…3333");
});
