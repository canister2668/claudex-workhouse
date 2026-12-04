import { expect, test } from "@playwright/test";

// A turn that has only produced provider-common lifecycle rows: no assistant
// sentence exists yet, which is exactly the window that used to read as a
// frozen session once the work detail was folded.
const lifecycleEvents=(startedAt:string,commandAt:string)=>[
  {type:"message",content:"오래 걸리는 작업을 해줘",provider:"claude",turnId:"turn-1",itemId:"user-1",sequence:1,eventId:"stream:1",timestamp:startedAt,metadata:{role:"user"}},
  {type:"turn_started",content:"",provider:"claude",turnId:"turn-1",itemId:"turn-1",sequence:2,eventId:"stream:2",timestamp:startedAt},
  {type:"tool_started",content:"Read",provider:"claude",turnId:"turn-1",itemId:"tool-1",sequence:3,eventId:"stream:3",timestamp:startedAt},
  {type:"tool_completed",content:"Read",provider:"claude",turnId:"turn-1",itemId:"tool-1",sequence:4,eventId:"stream:4",timestamp:startedAt},
  {type:"command_started",content:"pnpm test",provider:"claude",turnId:"turn-1",itemId:"cmd-1",sequence:5,eventId:"stream:5",timestamp:commandAt,metadata:{description:"단위 테스트"}},
  {type:"command_output",content:"running…",provider:"claude",turnId:"turn-1",itemId:"cmd-1",sequence:6,eventId:"stream:6",timestamp:commandAt}
];

const finalAnswer={type:"message_completed",content:"작업을 마쳤습니다.",provider:"claude",turnId:"turn-1",itemId:"answer-1",sequence:7,eventId:"stream:7",metadata:{role:"agent",phase:"final_answer"}};

test.describe("long-turn progress heartbeat",()=>{
  test("keeps a running turn legible before its first assistant message",async({page})=>{
    await page.addInitScript(()=>localStorage.setItem("claudex-ui-locale","ko"));
    const startedAt=new Date(Date.now()-95_000).toISOString(),now=new Date().toISOString();
    // The turn is long, but the command lease is still current.
    const events=lifecycleEvents(startedAt,now);
    let finished=false;
    const queuedPrompts:string[]=[];
    const sentRequests:string[]=[];
    const chosenModes:string[]=[];
    let rejectModeChange=false;
    const model={id:"claude-opus-4-6",displayName:"Opus 4.6 for a very long custom workflow"};
    const task={id:"heartbeat-task",provider:"claude",nativeId:"heartbeat-task",threadId:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",projectId:"project",title:"진행 하트비트",prompt:"오래 걸리는 작업을 해줘",status:"running",createdAt:startedAt,updatedAt:now,result:null,error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"workspace",requestedModel:model.id,requestedReasoningEffort:"high",permissionProfile:":workspace",metadata:{}};

    await page.route("**/api/**",async route=>{
      const pathname=new URL(route.request().url()).pathname,json=(value:unknown)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
      if(pathname.endsWith("/events/stream")){
        const rows=finished?[...events,finalAnswer]:events;
        const body=rows.map(event=>`id: ${event.eventId}\nevent: agent-event\ndata: ${JSON.stringify(event)}\n\n`).join("");
        return route.fulfill({status:200,contentType:"text/event-stream",headers:{"Cache-Control":"no-cache"},body:`retry: 3600000\n${body}`});
      }
      if(pathname==="/api/tasks")return json({tasks:[{...task,status:finished?"completed":"running"}],partial:false,warnings:[]});
      if(pathname==="/api/tasks/claude/heartbeat-task")return json({task:{...task,status:finished?"completed":"running"}});
      if(pathname==="/api/tasks/claude/heartbeat-task/events")
        return json({taskId:task.id,status:finished?"completed":"running",latestSequence:finished?7:6,events:finished?[...events,finalAnswer]:events});
      if(pathname==="/api/tasks/claude/heartbeat-task/settings"&&route.request().method()==="PATCH"){
        const patch=route.request().postDataJSON();
        if(rejectModeChange)return route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({error:"settings rejected"})});
        chosenModes.push(patch.workMode);
        Object.assign(task,{permissionProfile:patch.permissionProfile,metadata:{workMode:patch.workMode,automationLevel:patch.automationLevel}});
        return json({task:{...task,status:finished?"completed":"running"}});
      }
      if(pathname==="/api/tasks/claude/heartbeat-task/messages"&&route.request().method()==="POST"){
        sentRequests.push(route.request().postDataJSON().prompt);
        return json({task:{...task,status:"running"}});
      }
      if(pathname==="/api/tasks/claude/heartbeat-task/message-queue"){
        if(route.request().method()==="POST")queuedPrompts.push(route.request().postDataJSON().prompt);
        return json({items:[],activeTask:null});
      }
      if(pathname==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true,error:null}]});
      if(pathname==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
      if(pathname==="/api/workspaces"||pathname==="/api/location-options")return json({projects:[{id:"project",name:"Project",enabled:true}],workspaces:[{id:"workspace",projectId:"project",hostId:"local",displayName:"Workspace",canonicalPath:"/workspace"}]});
      if(pathname==="/api/collaborations")return json({collaborations:[]});
      if(pathname==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
      if(pathname==="/api/providers/claude/permissions")return json({models:[model],permissions:[],efforts:[],catalog:{models:[model],stale:false}});
      if(pathname==="/api/provider-connections"||pathname==="/api/provider-connections/attempts")return json({accounts:[],attempts:[]});
      if(pathname==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
      if(pathname==="/api/emotion")return json({state:{},codexState:{},outfits:[],assets:[],mode:"catch"});
      if(pathname==="/api/push")return json({preferences:{},publicKey:""});
      if(pathname.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
      return json({});
    });

    const narrow=(page.viewportSize()?.width??0)<=760;
    if(narrow)await page.setViewportSize({width:390,height:844});
    // 1. The running task card names the stage and the elapsed time.
    await page.goto("/");
    await page.getByRole("button",{name:"세션",exact:true}).click();
    const cardProgress=page.locator(".task-card .session-progress-heartbeat").first();
    await expect(cardProgress).toBeVisible({timeout:15_000});
    await expect(cardProgress.locator("strong")).toHaveText("명령 실행 중");
    await expect(cardProgress.locator("b")).toContainText("경과");
    await expect(cardProgress).toHaveAttribute("aria-label",/작업 진행 중/);

    // 2. The conversation shows the same information while the work detail is
    //    folded, and it stays inside the badge rather than the scrolling log.
    await page.goto("/?task=heartbeat-task");
    const badge=page.locator(".work-status-badge"),heartbeat=badge.locator(".work-progress-heartbeat");
    await expect(badge).toBeVisible({timeout:15_000});
    if((await badge.getAttribute("aria-expanded"))==="true")await badge.click();
    await expect(badge).toHaveAttribute("aria-expanded","false");
    await expect(page.locator(".work-status-panel")).toHaveCount(0);
    await expect(heartbeat).toBeVisible();
    await expect(heartbeat).toHaveCount(1);
    await expect(page.locator(".conversation .work-progress-heartbeat")).toHaveCount(0);
    await expect(heartbeat).toHaveAttribute("aria-label",/명령 실행 중/);
    await expect(heartbeat).toHaveAttribute("aria-label",/경과/);
    // A folded badge shows no invented percentage.
    await expect(heartbeat).not.toContainText("%");

    {
      const composer=page.locator(".detail-composer");
      const tools=composer.locator(".detail-composer-tools");
      await expect(tools.locator("button:visible")).toHaveCount(3);
      await expect(composer.getByRole("button",{name:"중지",exact:true})).toBeVisible();
      if(narrow){
      const [card,nav]=await Promise.all([composer.boundingBox(),page.locator(".mobile-tabbar").boundingBox()]);
      expect(Math.abs(card!.x-nav!.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(card!.width-nav!.width)).toBeLessThanOrEqual(1);
      const gap=await page.locator("html").evaluate(el=>parseFloat(getComputedStyle(el).getPropertyValue("--space-2")));
      expect(Math.abs(nav!.y-card!.y-card!.height-gap)).toBeLessThanOrEqual(1);
      }
      const chip=tools.locator(".composer-config-chip");
      const modelName=chip.locator(".composer-config-model");
      const permission=chip.locator(".composer-permission");
      await expect(modelName).toHaveText(model.displayName);
      await expect(modelName).toHaveCSS("text-overflow","ellipsis");
      if(narrow)expect(await modelName.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
      await expect(permission).toBeVisible();
      const attach=tools.getByRole("button",{name:"첨부 메뉴",exact:true});
      await attach.click();
      const fileChooser=page.waitForEvent("filechooser");
      await tools.getByRole("button",{name:"파일 · 스크린샷 첨부"}).click();
      await fileChooser;
      await attach.click();
      await tools.getByRole("button",{name:"클라우드에서 가져오기"}).click();
      await expect(page.locator(".proton-picker")).toBeVisible();
      await page.locator(".proton-picker .icon-button").click();
      await chip.click();
      const settings=page.getByRole("dialog",{name:"다음 요청 설정"});
      await expect(settings).toBeVisible();
      expect(await settings.evaluate(panel=>panel.matches(":modal"))).toBe(narrow);
      expect(await settings.evaluate(panel=>panel.matches(":popover-open"))).toBe(!narrow);
      if(narrow){
        const box=await settings.boundingBox();
        expect(Math.abs(box!.y+box!.height-page.viewportSize()!.height)).toBeLessThanOrEqual(1);
      }
      await expect(settings.getByRole("group",{name:"작업 방식"})).toBeVisible();
      await expect(settings.getByRole("group",{name:"자동화 수준"})).toBeVisible();
      await expect(settings.getByRole("combobox",{name:"모델",exact:true})).toBeVisible();
      await settings.getByRole("button",{name:"대화상자 닫기"}).click();
      await composer.locator("textarea").fill("후속 요청");
      await expect(composer.getByRole("button",{name:"중지",exact:true})).toBeEnabled();
      for(const button of await tools.locator("button:visible").all()){
        const size=await button.boundingBox();
        expect(size!.width).toBeGreaterThanOrEqual(36);
        expect(size!.height).toBeGreaterThanOrEqual(36);
      }
      await tools.locator(".composer-split-toggle").click();
      const actions=page.locator(".composer-send-menu");
      await expect(actions.getByRole("button",{name:/계획 먼저/})).toBeDisabled();
      await actions.getByRole("button",{name:/대기열에 추가/}).click();
      await expect.poll(()=>queuedPrompts).toEqual(["후속 요청"]);
      await expect(composer.locator("textarea")).toHaveValue("");
      await composer.locator("textarea").fill("Enter 후속 요청");
      await composer.locator("textarea").press("Enter");
      await expect.poll(()=>queuedPrompts).toEqual(["후속 요청","Enter 후속 요청"]);
      await expect(composer.locator("textarea")).toHaveValue("");
      await expect(composer.getByRole("button",{name:"중지",exact:true})).toBeEnabled();
    }

    // 3. The clock advances even though the stubbed stream sends nothing more.
    const readElapsed=()=>heartbeat.locator("b").innerText();
    const first=await readElapsed();
    await expect.poll(readElapsed,{timeout:8_000}).not.toBe(first);

    // The expanded panel uses the activity sparkline for the timeline and a
    // compact heartbeat for transport state.
    await badge.click();
    await expect(badge).toHaveAttribute("aria-expanded","true");
    const activity=page.locator(".work-status-panel .work-activity");
    await expect(activity.locator(".heartbeat-bar")).toBeVisible();
    const spark=activity.locator(".work-spark");
    await expect(spark.locator("i").last()).toBeVisible();
    const trackBox=await spark.boundingBox();
    expect(trackBox?.width??0).toBeGreaterThan(100);
    expect(trackBox?.height??0).toBeGreaterThanOrEqual(6);

    // 5. Completion removes the heartbeat and leaves exactly one final answer.
    finished=true;
    const finalOutput=page.locator('.bubble.agent[data-event-type="message_completed"]').filter({hasText:"작업을 마쳤습니다."});
    await expect(finalOutput).toHaveCount(1,{timeout:20_000});
    await expect(finalOutput).toHaveClass(/final-output-reveal/);
    // The terminal status reaches the browser on the next reconciliation poll,
    // so allow a full poll interval before the heartbeat has to be gone.
    await expect(heartbeat).toHaveCount(0,{timeout:20_000});
    await expect(badge).toBeVisible();
    await expect(badge).toContainText("작업을 마쳤어요");

    if(narrow)await expect(page.locator(".detail-composer").getByRole("button",{name:"보내기",exact:true})).toBeVisible();

    // A final output loaded as history on a fresh mount must stay still.
    await page.goto("/?task=heartbeat-task");
    await expect(page.locator('.bubble.agent[data-event-type="message_completed"]').filter({hasText:"작업을 마쳤습니다."})).not.toHaveClass(/final-output-reveal/);

    const idle=page.locator(".detail-composer");
    await idle.locator("textarea").fill("계획을 작성해 주세요");
    rejectModeChange=true;
    await idle.locator(".composer-split-toggle").click();
    const rejected=page.waitForResponse(response=>response.url().endsWith("/heartbeat-task/settings")&&response.status()===409);
    await page.locator(".composer-send-menu").getByRole("button",{name:/계획 먼저/}).click();
    await rejected;
    await expect(idle.locator(".composer-main")).toBeEnabled();
    await expect(idle.locator("textarea")).toHaveValue("계획을 작성해 주세요");
    expect(sentRequests).toEqual([]);
    rejectModeChange=false;
    await idle.locator(".composer-split-toggle").click();
    await page.locator(".composer-send-menu").getByRole("button",{name:/계획 먼저/}).click();
    await expect.poll(()=>chosenModes).toEqual(["plan"]);
    await expect.poll(()=>sentRequests).toEqual(["계획을 작성해 주세요"]);
  });
});
