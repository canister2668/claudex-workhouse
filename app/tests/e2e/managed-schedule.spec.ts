import {expect,test} from "@playwright/test";

// Scheduled managed (agent-delegated) tasks appear as cards on the home view
// with start-now and cancel actions, and a failed launch offers retry/dismiss.
for(const theme of ["dark","light"] as const){
  test(`scheduled delegated tasks render with actions (${theme})`,async({page},testInfo)=>{
    await page.addInitScript(value=>{
      localStorage.setItem("claudex-ui-locale","ko");localStorage.setItem("deck-theme",value);
      class QuietEventSource{constructor(_url:string){}addEventListener(){}close(){}}
      (globalThis as any).EventSource=QuietEventSource;
    },theme);
    const now=new Date().toISOString(),later=new Date(Date.now()+4*60*60_000).toISOString(),workspace={id:"workspace",projectId:"project",hostId:"local",displayName:"Project A",canonicalPath:"/workspace"};
    const sourceTask={id:"claude:source",provider:"claude",title:"예시 그림 다시 만들기",status:"completed",createdAt:now,updatedAt:now,projectId:"project",workspaceId:"workspace",executionHostId:"local",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",metadata:{}};
    let schedules:any[]=[
      {id:"11111111-1111-4111-8111-111111111111",provider:"antigravity",model:"gemini-4-neon-high",title:"Example image queue run",promptPreview:"Read QUEUE.md in full and follow it exactly.",automationLevel:"full",startAt:later,status:"scheduled",error:null,attempts:0,taskId:null,executionHostId:"local",workspaceId:"workspace",sourceTaskId:sourceTask.id,sourceTitle:sourceTask.title,sourceProvider:"claude",createdAt:now,updatedAt:now},
      {id:"22222222-2222-4222-8222-222222222222",provider:"codex",model:"gpt-6.2-sol",title:null,promptPreview:"Run the long regression suite and write the report.",automationLevel:"read",startAt:now,status:"failed",error:"The source task of this schedule no longer exists.",attempts:1,taskId:null,executionHostId:"local",workspaceId:"workspace",sourceTaskId:"gone",sourceTitle:null,sourceProvider:null,createdAt:now,updatedAt:now}
    ];
    const actions:string[]=[];
    page.on("dialog",dialog=>dialog.accept());
    await page.route("**/api/**",async route=>{
      const url=new URL(route.request().url()),pathname=url.pathname,method=route.request().method(),json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
      if(pathname==="/api/managed-schedules")return json({schedules});
      const action=pathname.match(/^\/api\/managed-schedules\/([^/]+)\/(cancel|start-now)$/);
      if(action&&method==="POST"){actions.push(`${action[2]}:${action[1]}`);schedules=schedules.filter(item=>item.id!==action[1]);return json({schedule:{}});}
      if(pathname.startsWith("/api/tasks/claude/"))return json({task:sourceTask,events:[],status:sourceTask.status,latestSequence:0});
      if(pathname==="/api/tasks")return json({tasks:[sourceTask],partial:false,warnings:[]});
      if(pathname==="/api/quota-reservations")return json({reservations:[]});
      if(pathname==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true,error:null}]});
      if(pathname==="/api/workspaces"||pathname==="/api/location-options")return json({projects:[{id:"project",name:"Project",enabled:true,error:null}],workspaces:[workspace]});
      if(pathname==="/api/hosts")return json({hosts:[{id:"local",type:"local",displayName:"Local",platform:"linux",architecture:"x64",status:"online",capabilities:{}}]});
      if(pathname==="/api/collaborations")return json({collaborations:[]});
      if(pathname==="/api/provider-connections")return json({singleUser:true,accounts:[]});
      if(pathname==="/api/provider-connections/attempts")return json({attempts:[]});
      if(pathname==="/api/emotion")return json({state:null,codexState:null,outfits:[]});
      if(pathname==="/api/bootstrap/owner-claim/status")return json({required:false});
      if(pathname.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
      return json({});
    });

    await page.goto("/");
    const list=page.locator('.quota-reservation-list[aria-label="예약된 위임 작업"]');
    await expect(list).toBeVisible();
    const queued=page.locator("#managed-schedule-11111111-1111-4111-8111-111111111111"),failed=page.locator("#managed-schedule-22222222-2222-4222-8222-222222222222");
    const toggle=list.locator("summary");
    await expect(toggle).toContainText("(2)");
    await expect(toggle).toContainText("시작 실패");
    await list.screenshot({path:testInfo.outputPath(`managed-schedule-folded-${theme}.png`)});
    await expect(queued).toBeHidden();
    await toggle.click();
    await expect(queued).toBeVisible();
    await toggle.click();
    await expect(queued).toBeHidden();
    await expect(failed).toBeHidden();
    expect(actions).toEqual([]);
    await toggle.click();
    await expect(queued.getByText("Example image queue run")).toBeVisible();
    await expect(queued.getByText("예약됨")).toBeVisible();
    await expect(queued.getByText("gemini-4-neon-high")).toBeVisible();
    await expect(queued.getByRole("button",{name:/요청 세션: 예시 그림 다시 만들기/})).toBeVisible();
    await expect(failed.getByText("시작 실패")).toBeVisible();
    await expect(failed.getByText("no longer exists")).toBeVisible();
    await expect(failed.getByRole("button",{name:"다시 시도"})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(0);
    await list.screenshot({path:testInfo.outputPath(`managed-schedule-${theme}.png`)});
    await page.screenshot({path:testInfo.outputPath(`managed-schedule-page-${theme}.png`)});

    await page.goto("/?task=claude%3Asource");
    await expect(page.locator(".shell.session-detail-open")).toBeVisible();
    await expect(toggle).toBeInViewport();
    await expect(queued).toBeHidden();
    await page.screenshot({path:testInfo.outputPath(`session-folded-${theme}.png`)});
    await toggle.click();
    await expect(queued).toBeInViewport();
    await toggle.click();
    await expect(queued).toBeHidden();
    await toggle.click();
    await queued.getByRole("button",{name:"예약 취소"}).click();
    await expect(queued).toHaveCount(0);
    await expect(toggle).toContainText("(1)");
    expect(actions).toEqual(["cancel:11111111-1111-4111-8111-111111111111"]);
  });
}
