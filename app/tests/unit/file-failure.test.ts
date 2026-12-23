// @vitest-environment happy-dom
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {downloadProblem,explainFailedImage} from "../../src/web/file-failure";
import {requestJson} from "../../src/web/api-client";
import {pollingPaused,resetPollingPause} from "../../src/web/polling";
import {setLocale} from "../../src/web/i18n";

const src="/api/workspaces/pc/files/preview?path=a.jpg&pathBase=workspace";
const answer=(status:number,body:unknown)=>vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}})));
const figure=()=>{document.body.innerHTML=`<figure class="markdown-image"><a href="${src}"><img src="${src}"></a></figure>`;return document.querySelector("img")!;};
beforeEach(()=>setLocale("ko"));afterEach(()=>vi.unstubAllGlobals());

it.each([[503,"HOST_OFFLINE","PC가 꺼져"],[404,"WORKSPACE_FILE_NOT_FOUND","파일이 없습니다"],[413,"WORKSPACE_IMAGE_PREVIEW_TOO_LARGE","20 MiB"],[403,"WORKSPACE_FILE_PATH_ESCAPE","작업공간 밖"],[409,"WORKER_FILES_UNSUPPORTED","Worker를 업데이트"]])("replaces a failed image with the reason (%i %s)",async(status,code,text)=>{
  answer(status,{ok:false,code,error:"x"});const image=figure();await explainFailedImage(image);
  expect(document.querySelector(".image-failure")?.textContent).toContain(text);expect(image.closest("a")!.hidden).toBe(true);
  document.querySelector<HTMLButtonElement>(".image-failure button")!.click();
  expect(document.querySelector(".image-failure")).toBeNull();expect(image.closest("a")!.hidden).toBe(false);
});
it("leaves pictures from elsewhere alone",async()=>{
  answer(404,{});document.body.innerHTML='<img src="https://example.com/a.png">';await explainFailedImage(document.querySelector("img")!);
  expect(fetch).not.toHaveBeenCalled();expect(document.querySelector(".image-failure")).toBeNull();
});
it("checks a download first, but only stops it when the file cannot be there",async()=>{
  const href="/api/workspaces/pc/files/download?path=a.zip";
  answer(503,{code:"HOST_OFFLINE",error:"x"});expect(await downloadProblem(href)).toContain("PC가 꺼져");
  answer(403,{code:"SYMLINK_EDIT_BLOCKED",error:"x"});expect(await downloadProblem(href)).toBeNull();
  answer(200,{entry:{}});expect(await downloadProblem(href)).toBeNull();
});
it("keeps the reason when a workspace file request fails because the PC does not answer",async()=>{
  answer(504,{code:"WORKER_TIMEOUT",error:"x"});
  await expect(requestJson("/api/workspaces/pc/files/resolve",{method:"POST",body:"{}"})).rejects.toMatchObject({code:"WORKER_TIMEOUT"});
  await expect(requestJson("/api/tasks/claude/x/stop",{method:"POST",body:"{}"})).rejects.toMatchObject({code:"TRANSIENT_GATEWAY_ERROR"});
});
it("does not keep asking a PC that did not answer about its files",async()=>{
  answer(504,{code:"WORKER_TIMEOUT",error:"x"});
  await expect(requestJson("/api/workspaces/pc/files?entryId=a")).rejects.toMatchObject({code:"WORKER_TIMEOUT",status:504});
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("keeps the wait of a refused file request, and leaves the shared polling alone",async()=>{
  resetPollingPause();answer(429,{code:"RATE_LIMITED",error:"x",errorParams:{seconds:12,scope:"route"}});
  await expect(requestJson("/api/workspaces/pc/files?entryId=a")).rejects.toMatchObject({code:"RATE_LIMITED",retryAfterMs:12_000,message:expect.stringContaining("12")});
  expect(pollingPaused()).toBe(false);
  answer(429,{code:"RATE_LIMITED",error:"x",errorParams:{seconds:12,scope:"account"}});
  await expect(requestJson("/api/workspaces/pc/files?entryId=a")).rejects.toMatchObject({code:"RATE_LIMITED"});
  expect(pollingPaused()).toBe(true);resetPollingPause();
});
