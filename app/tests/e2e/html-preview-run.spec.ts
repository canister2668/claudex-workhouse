import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {buildHtmlRunDocument,htmlRunCsp} from "../../src/server/html-preview-run";

// HTML_RUN_SAMPLE=/dir/page.html shows a real page instead and saves a picture.
const sample=process.env.HTML_RUN_SAMPLE;
const PNG="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const PAGE=`<!doctype html><html lang="ko"><meta charset="utf-8"><title>mock</title><div data-r></div><p id="probe"></p><script>
const face=name=>\`img/face_\${name}.png\`;let on=0;
function draw(){document.querySelector("[data-r]").innerHTML=\`<button>화면 \${on}</button><img src="\${face("a")}" alt="" width="20">\`;}
document.addEventListener("click",event=>{if(event.target.closest("button")){on++;localStorage.setItem("on",on);draw();}});draw();
(async()=>{const seen=[];try{parent.document.title;seen.push("parent");}catch{}try{document.cookie;seen.push("cookie");}catch{}try{await fetch("/api/tasks");seen.push("api");}catch{}document.querySelector("#probe").textContent="reached:"+seen.join();})();
</script></html>`;

async function open(page:Page,root:string,file:string){
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const content=fs.readFileSync(path.join(root,file),"utf8"),now=new Date().toISOString(),entry={id:"html",name:file,type:"file",size:content.length,modifiedAt:now,sensitive:false,relativePath:file};
  await page.route("**/api/**",async route=>{
    const url=new URL(route.request().url()),pathname=url.pathname,json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    if(pathname.endsWith("/files/html-run"))return route.fulfill({contentType:"text/html; charset=utf-8",headers:{"Content-Security-Policy":htmlRunCsp(url.searchParams.get("external")==="1")},body:buildHtmlRunDocument(root,path.join(root,file),content)});
    if(pathname.endsWith("/files/html-preview"))return json({fileId:"html",relativePath:file,content,byteLength:content.length,modifiedAt:now,revision:"r1"});
    if(pathname==="/api/tasks")return json({tasks:[],partial:false,warnings:[]});
    if(pathname==="/api/projects")return json({projects:[{id:"project",name:"Project",enabled:true,error:null}]});
    if(pathname==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(pathname==="/api/workspaces")return json({workspaces:[{id:"workspace-local",projectId:"project",hostId:"local",rootId:"root",displayName:"Workspace",canonicalPath:"/workspace",workspaceType:"existing"}]});
    if(pathname==="/api/workspaces/workspace-local/files")return json({current:{id:"root",name:"Workspace",type:"directory",relativePath:"."},entries:[entry]});
    if(pathname==="/api/workspaces/workspace-local/files/resolve")return json({entry});
    if(pathname==="/api/workspaces/workspace-local/files/read")return json({relativePath:file,size:content.length,modifiedAt:now,sensitive:false,requiresConfirmation:false,binary:false,content,offset:0,nextOffset:null});
    if(pathname==="/api/collaborations")return json({collaborations:[]});
    if(pathname==="/api/provider-connections"||pathname==="/api/provider-connections/attempts")return json({accounts:[],attempts:[]});
    if(pathname==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(pathname==="/api/emotion")return json({state:{},codexState:{},outfits:[],assets:[],mode:"catch"});
    if(pathname==="/api/push")return json({preferences:{},publicKey:""});
    return json({});
  });
  await page.goto(`/?view=file&workspace=workspace-local&path=${encodeURIComponent(file)}`,{waitUntil:"domcontentloaded"});
  await expect(page.locator(".preview-viewport iframe")).toBeVisible({timeout:20000});
}

test("a page that draws itself with scripts shows, reacts and stays isolated",async({page})=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"html-run-e2e-"));fs.mkdirSync(path.join(root,"img"));fs.writeFileSync(path.join(root,"img/face_a.png"),Buffer.from(PNG,"base64"));fs.writeFileSync(path.join(root,"mock.html"),PAGE);
  await open(page,root,"mock.html");
  const frame=page.frameLocator(".preview-viewport iframe");
  await expect(frame.getByRole("button")).toHaveText("화면 0");
  await frame.getByRole("button").click();await expect(frame.getByRole("button")).toHaveText("화면 1");
  expect(await frame.locator("img").evaluate(async(image:HTMLImageElement)=>{await image.decode();return image.naturalWidth;})).toBe(1);
  await expect(frame.locator("#probe")).toHaveText("reached:");
  if(!await page.getByRole("button",{name:"안전 브라우저"}).isVisible())await page.locator(".preview-more>summary").click();
  await page.getByRole("button",{name:"안전 브라우저"}).click();
  await expect(page.locator(".preview-viewport iframe")).toHaveAttribute("sandbox","");
  await expect(frame.getByRole("button")).toHaveCount(0);
});

test("a real sample page",async({page},info)=>{
  test.skip(!sample,"set HTML_RUN_SAMPLE");
  await open(page,path.dirname(sample!),path.basename(sample!));await page.waitForTimeout(1500);
  const frame=page.frameLocator(".preview-viewport iframe"),images=await frame.locator("img").evaluateAll(rows=>rows.map(row=>(row as HTMLImageElement).naturalWidth));
  console.log(`IMAGES ${images.length} broken ${images.filter(width=>!width).length}`);
  await page.screenshot({path:`/shots/${info.project.name}.png`});
});
