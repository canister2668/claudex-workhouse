import {expect,test,type Page} from "@playwright/test";

// A session that runs on a PC Worker: its pictures and pages open here like the
// ones of a local session, and a problem on the PC reads as a sentence.
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64");
const root="/home/me/my project",now=new Date().toISOString();
const result=[`![대화](${root}/img/01/dialogue.jpg)`,"![책](img/01/book.jpg)",`![없음](${root}/none.jpg)`,`![큼](${root}/large.png)`,"![밖](/home/other/x.png)",`[시안](${root}/m/index.html)`,`[묶음](${root}/out.zip)`,`[메모](${root}/note.md?download=1)`,`[띄운 화면](${root}/새 폴더 (1)/a b.html)`,"[상대 화면](새 폴더/a.html)","[인코딩 화면](%EC%83%88%20%ED%8F%B4%EB%8D%94/a.html)"].join("\n\n");

async function open(page:Page,state:{offline:boolean}){
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const task={id:"claude:remote:pc-task",provider:"claude",nativeId:"claude:remote:pc-task",threadId:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",projectId:"project",title:"PC 시안",prompt:"보여 줘",status:"completed",createdAt:now,updatedAt:now,result,error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"pc",workspaceId:"pc-workspace",cwd:null,metadata:{}};
  const events=[
    {type:"message",content:task.prompt,provider:"claude",threadId:task.threadId,sequence:1,timestamp:now,metadata:{role:"user"}},
    {type:"message_completed",content:result,provider:"claude",threadId:task.threadId,sequence:2,timestamp:now,metadata:{role:"agent",phase:"final_answer"}},
    {type:"task_completed",content:result,provider:"claude",threadId:task.threadId,sequence:3,timestamp:now,metadata:{nativeType:"result",subtype:"success"}}
  ];
  await page.route("**/api/**",async route=>{
    const url=new URL(route.request().url()),pathname=url.pathname,json=(value:unknown,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(value)});
    const files="/api/workspaces/pc-workspace/files";
    if(pathname.startsWith(files)&&state.offline)return json({ok:false,code:"HOST_OFFLINE",error:"Worker is offline."},503);
    if(pathname===`${files}/preview`){
      const name=url.searchParams.get("path");
      if(name==="none.jpg")return json({ok:false,code:"WORKSPACE_FILE_NOT_FOUND",error:"Workspace file not found."},404);
      if(name==="large.png")return json({ok:false,code:"WORKSPACE_IMAGE_PREVIEW_TOO_LARGE",error:"x"},413);
      if(name==="wide.png")return route.fulfill({status:200,contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="4000"><rect width="3000" height="4000" fill="teal"/></svg>'});
      return route.fulfill({status:200,contentType:"image/png",body:png});
    }
    if(pathname===`${files}/resolve`){const name=JSON.parse(route.request().postData()!).path;return json({entry:{id:name,name:name.split("/").at(-1),type:"file",size:40,modifiedAt:now,sensitive:false,relativePath:name}});}
    if(pathname===`${files}/read`)return json({relativePath:"m/index.html",size:40,modifiedAt:now,sensitive:false,requiresConfirmation:false,...(/\.(jpg|png)$/.test(JSON.parse(route.request().postData()!).fileId)?{relativePath:JSON.parse(route.request().postData()!).fileId,binary:true,content:null}:{binary:false,content:"<h1>PC 시안 화면</h1>"}),offset:0,nextOffset:null});
    if(pathname===`${files}/html-preview`)return json({images:{},fileId:"m/index.html",relativePath:"m/index.html",content:"<h1>PC 시안 화면</h1>",byteLength:40,modifiedAt:now,revision:"r1"});
    if(pathname===`${files}/html-run`)return route.fulfill({status:200,contentType:"text/html; charset=utf-8",body:"<h1>PC 시안 화면</h1>"});
    if(pathname===`${files}/download`)return route.fulfill({status:200,contentType:"application/octet-stream",headers:{"Content-Disposition":'attachment; filename="out.zip"'},body:"zip"});
    if(pathname===files)return json({current:{id:"root",relativePath:"."},entries:[]});
    if(pathname==="/api/tasks")return json({tasks:[task],partial:false,warnings:[]});
    if(pathname===`/api/tasks/claude/${encodeURIComponent(task.id)}`)return json({task});
    if(pathname===`/api/tasks/claude/${encodeURIComponent(task.id)}/events`)return json({taskId:task.id,status:"completed",latestSequence:3,events});
    if(pathname.endsWith("/message-queue"))return json({items:[],activeTask:null});
    if(pathname==="/api/codex/threads")return json({sessions:[],nextCursor:null,stale:false,syncedAt:now,capabilities:{search:true,turns:true,settings:true,delete:false}});
    if(pathname==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true,error:null}]});
    if(pathname==="/api/hosts")return json({hosts:[{id:"local",displayName:"NAS",status:"online"},{id:"pc",displayName:"PC",status:state.offline?"offline":"online"}]});
    if(pathname==="/api/workspaces")return json({workspaces:[{id:"pc-workspace",projectId:"project",hostId:"pc",displayName:"Project A (PC)",canonicalPath:root}]});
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
  await page.goto(`/?task=${encodeURIComponent(task.id)}`);
  const answer=page.locator(".bubble.agent").filter({hasText:"시안"}).first();
  await expect(answer).toBeVisible();
  return answer;
}

test("shows pictures of a PC session, enlarges them, and says why one is missing",async({page})=>{
  const answer=await open(page,{offline:false}),images=answer.locator(".markdown-image img");
  await expect(images).toHaveCount(4);
  for(const index of [0,1]){await images.nth(index).scrollIntoViewIfNeeded();await expect.poll(()=>images.nth(index).evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);}
  await expect(images.nth(1)).toHaveAttribute("src","/api/workspaces/pc-workspace/files/preview?path=img%2F01%2Fbook.jpg&pathBase=workspace");
  await answer.locator("code",{hasText:"/home/other/x.png"}).scrollIntoViewIfNeeded();
  await expect(answer.locator(".image-failure")).toHaveCount(2);
  await expect(answer.locator(".image-failure").nth(0)).toContainText("파일이 없습니다");
  await expect(answer.locator(".image-failure").nth(1)).toContainText("20 MiB");
  await images.nth(0).click();
  const panel=page.locator(".image-preview-panel");
  await expect(panel.locator("img")).toHaveAttribute("src",/path=img%2F01%2Fdialogue\.jpg/);
  await page.keyboard.press("Escape");await expect(panel).toHaveCount(0);
});

test("opens an HTML page and a download of a PC session",async({page})=>{
  const answer=await open(page,{offline:false});
  const download=page.waitForEvent("download");await answer.getByRole("link",{name:"묶음"}).click();expect((await download).url()).toContain("/api/workspaces/pc-workspace/files/download?path=out.zip");
  await answer.getByRole("link",{name:"시안"}).click();
  await expect(page.frameLocator(".html-preview iframe").getByRole("heading",{name:"PC 시안 화면"})).toBeVisible();
  await expect(page.locator(".html-preview iframe")).toHaveAttribute("sandbox","allow-scripts allow-forms");
});

for(const name of ["띄운 화면","상대 화면","인코딩 화면"])test(`opens a page behind a link with spaces, Korean or a relative path: ${name}`,async({page})=>{
  const answer=await open(page,{offline:false});await answer.getByRole("link",{name}).click();
  await expect(page.frameLocator(".html-preview iframe").getByRole("heading",{name:"PC 시안 화면"})).toBeVisible();
  expect(new URL(page.url()).pathname).not.toContain("a.html");
});

test("shows a picture opened by its file address, and why it cannot be shown",async({page})=>{
  await open(page,{offline:false});
  await page.goto("/open-file?"+new URLSearchParams({path:"새 폴더/b (1).jpg",workspace:"pc-workspace",view:"file"}));
  const image=page.locator(".image-view img");await expect(image).toBeVisible();
  await expect.poll(()=>image.evaluate((node:HTMLImageElement)=>node.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText("바이너리 파일은")).toHaveCount(0);await page.screenshot({path:test.info().outputPath("picture.png")});
  await page.goto("/open-file?"+new URLSearchParams({path:"wide.png",workspace:"pc-workspace",view:"file"}));
  await expect.poll(()=>image.evaluate((node:HTMLImageElement)=>node.naturalWidth)).toBe(3000);
  const box=(await image.boundingBox())!,frame=(await page.locator(".image-view").boundingBox())!;
  expect(box.width).toBeGreaterThan(100);expect(box.x).toBeGreaterThanOrEqual(frame.x);expect(box.x+box.width).toBeLessThanOrEqual(frame.x+frame.width);expect(frame.x+frame.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.goto("/open-file?"+new URLSearchParams({path:"large.png",workspace:"pc-workspace",view:"file"}));
  await expect(page.locator(".image-failure")).toContainText("20 MiB");
});

test("says that the PC is off, and loads the picture once it is back",async({page})=>{
  const state={offline:true},answer=await open(page,state),failure=answer.locator(".image-failure").first();
  await expect(failure).toContainText("PC가 꺼져 있거나");
  await answer.getByRole("link",{name:"묶음"}).click();
  await expect(answer.locator(".file-failure")).toContainText("PC가 꺼져 있거나");
  await expect(answer).toBeVisible();
  state.offline=false;await failure.getByRole("button",{name:"다시 시도"}).click();
  await expect.poll(()=>answer.locator(".markdown-image img").first().evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
});
