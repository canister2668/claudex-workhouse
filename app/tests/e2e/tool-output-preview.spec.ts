import {expect,test} from "@playwright/test";

test("loads the full tool output only when the preview card asks for it",async({page})=>{
  await page.addInitScript(()=>localStorage.setItem("claudex-ui-locale","ko"));
  const now=new Date().toISOString();
  const task={id:"done",provider:"claude",nativeId:"done",threadId:"done",projectId:"project",title:"Session done",prompt:"Read the log",status:"completed",createdAt:now,updatedAt:now,result:"Done",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"workspace",metadata:{}};
  const full=`HEAD-OF-OUTPUT\n${"middle line\n".repeat(800)}FULL-ONLY-MARKER\nTAIL-OF-OUTPUT`;
  const outputRequests:string[]=[];
  await page.route("**/api/**",async route=>{
    const url=new URL(route.request().url()),p=url.pathname,json=(value:unknown)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
    if(p==="/api/tasks")return json({tasks:[task],partial:false,warnings:[]});
    if(p==="/api/tasks/claude/done/events/output"){outputRequests.push(url.searchParams.get("outputRef")??"");return json({outputRef:"toolu_log",content:full,truncatedBytes:0});}
    if(p==="/api/tasks/claude/done/events")return json({status:"completed",latestSequence:0,events:[
      {type:"message",content:"Read the log",metadata:{role:"user"}},
      {type:"tool_completed",content:"HEAD-OF-OUTPUT\n…\nTAIL-OF-OUTPUT",metadata:{isError:false,outputRef:"toolu_log",outputPreview:true,outputBytes:full.length}},
      {type:"message_completed",content:"Done",metadata:{role:"assistant"},threadId:"done"}
    ]});
    if(p.startsWith("/api/tasks/claude/done"))return json({task,messages:[]});
    if(p==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true}]});
    if(p==="/api/workspaces")return json({workspaces:[{id:"workspace",projectId:"project",hostId:"local",displayName:"Workspace",canonicalPath:"/workspace"}]});
    if(p==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(p==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(p==="/api/codex/threads")return json({sessions:[],nextCursor:null});
    if(p.startsWith("/api/system-settings/"))return json({settings:null,candidates:{claude:[],codex:[]}});
    if(p==="/api/emotion")return json({state:{},codexState:{},outfits:[],assets:[],mode:"catch"});
    return json({});
  });
  await page.goto("/?task=done");
  await expect(page.locator(".conversation")).toContainText("Done");
  const drawer=page.locator(".work-status-drawer"),badge=drawer.locator(".work-status-badge");
  if(await badge.getAttribute("aria-expanded")!=="true")await badge.click();
  await drawer.locator(".work-event-details>summary").click();
  await drawer.locator(".event-group>summary").click();
  const card=drawer.locator(".event-group-items");
  await expect(card).toContainText("TAIL-OF-OUTPUT");
  await expect(card).not.toContainText("FULL-ONLY-MARKER");
  expect(outputRequests).toEqual([]);
  await card.getByRole("button",{name:/전체 출력 보기/}).click();
  await expect(card).toContainText("FULL-ONLY-MARKER");
  await expect(card.getByRole("button",{name:/전체 출력 보기/})).toHaveCount(0);
  expect(outputRequests).toEqual(["toolu_log"]);
});
