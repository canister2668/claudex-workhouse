import {requestJson} from "./api-client";
import {translate,translateError} from "./i18n";

// An <img> only says that it failed. Ask the same address again to learn why, so
// a computer that is off or a missing file reads as a reason, not an empty box.
export async function imageFailureReason(address:string):Promise<string|null>{
  let response:Response;
  try{response=await fetch(address,{headers:{Accept:"application/json"},cache:"no-store"});}
  catch{return translate("error.NETWORK_UNREACHABLE");}
  if(response.ok){void response.body?.cancel().catch(()=>{});return null;}
  let body:any=null;try{body=await response.json();}catch{/* a gateway page, not our answer */}
  if(response.status===429)return translate("error.FILE_REQUESTS_LIMITED");
  return typeof body?.code==="string"?translateError(body).title:translate("error.TRANSIENT_GATEWAY");
}

const workhouseFile=(address:string|null)=>Boolean(address&&/^\/api\/(?:workspaces\/[^/]+\/files\/preview|task-image-output)\?/.test(address));

export async function explainFailedImage(image:HTMLImageElement){
  const address=image.getAttribute("src");
  if(!workhouseFile(address))return;
  const reason=await imageFailureReason(address!);
  if(!image.isConnected||image.getAttribute("src")!==address||image.complete&&image.naturalWidth>0)return;
  const frame=image.closest<HTMLElement>(".markdown-image a")??image;
  const reload=()=>{note?.remove();frame.hidden=false;image.src=address!;};
  let note=frame.nextElementSibling?.classList.contains("image-failure")?frame.nextElementSibling as HTMLElement:null;
  // It answers now, so the failure was a passing one: load it once more.
  if(!reason&&!image.dataset.reloaded){image.dataset.reloaded="1";reload();return;}
  note?.remove();note=document.createElement("span");note.className="image-failure";note.setAttribute("role","status");
  const text=document.createElement("span");text.textContent=translate("conversation.imageFailed",{reason:reason??translate("error.WORKSPACE_IMAGE_PREVIEW_UNSUPPORTED")});note.append(text);
  // The generated image card is itself a button, and buttons cannot nest.
  if(!image.closest("button")){const retry=document.createElement("button");retry.type="button";retry.textContent=translate("common.retry");retry.addEventListener("click",reload);note.append(retry);}
  frame.hidden=true;frame.after(note);
}

const UNAVAILABLE=new Set(["HOST_OFFLINE","WORKER_TIMEOUT","WORKSPACE_FILE_NOT_FOUND"]);
/** Following a download link to a computer that is off would replace the app with an error page. */
export async function downloadProblem(href:string):Promise<string|null>{
  const url=new URL(href,location.origin),workspaceId=/^\/api\/workspaces\/([^/]+)\/files\/download$/.exec(url.pathname)?.[1],path=url.searchParams.get("path");
  if(!workspaceId||!path)return null;
  try{await requestJson(`/api/workspaces/${workspaceId}/files/resolve`,{method:"POST",body:JSON.stringify({path,pathBase:"workspace"})});return null;}
  catch(error){return UNAVAILABLE.has(String((error as {code?:unknown}|null)?.code))?translateError(error).title:null;}
}
