import path from "node:path";
import {HTML_PREVIEW_FILE_BYTES,localHtmlPreviewFiles,type HtmlPreviewFiles} from "./html-preview-files.js";
import {workspaceImageMime} from "./workspace-image-preview.js";

// Only raster files inside the selected Workspace may enter the sandbox.
export function readHtmlPreviewImages(root:string,htmlPath:string,references:string[]){return readPreviewImages(localHtmlPreviewFiles(root),path.dirname(htmlPath),references);}

export function readPreviewImages(files:HtmlPreviewFiles,directory:string,references:string[]){
  const images:Record<string,string>=Object.create(null);
  let remaining=64*1024*1024;
  for(const ref of [...new Set(references)].slice(0,200)){
    try{
      if(!ref||ref.length>4096||/^(?:[a-z][a-z\d+.-]*:|[/\\#])/i.test(ref)||ref.includes("\\"))continue;
      const requested=decodeURIComponent(ref.split(/[?#]/,1)[0]!);
      if(path.isAbsolute(requested)||requested.includes("\\"))continue;
      const target=files.locate(directory,requested);
      if(!target||!/\.(png|jpe?g|gif|webp|avif)$/i.test(target.relative)||target.size>HTML_PREVIEW_FILE_BYTES||target.size>remaining)continue;
      const value=target.read(),mime=workspaceImageMime(value.subarray(0,32));
      if(!mime||value.length>HTML_PREVIEW_FILE_BYTES||value.length>remaining)continue;
      remaining-=value.length;
      images[ref]=`data:${mime};base64,${value.toString("base64")}`;
    }catch{/* Missing or forbidden resources remain blocked by the preview sanitizer. */}
  }
  return images;
}
