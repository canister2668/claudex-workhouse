// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Claudex Workhouse.

// What an HTML preview may read. The builder that embeds a page's files works on
// this interface, so a page on this host and one on a PC Worker are put together
// by the same code and under the same limits.
import fs from "node:fs";
import path from "node:path";
import {formatByteLimit,MAX_HTML_PREVIEW_BYTES} from "./workspace-limits.js";
import {resolveWorkspaceTextPath} from "./workspace-file-edit.js";

export const HTML_PREVIEW_TOTAL_BYTES=48*1024*1024,HTML_PREVIEW_FILE_BYTES=20*1024*1024;
export type HtmlPreviewFile={id:string;relative:string;directory:string;size:number;read():Buffer};
export type HtmlPreviewFiles={
  /** A regular file inside the workspace, or null. Never follows a link. */
  locate(directory:string,requested:string):HtmlPreviewFile|null;
  /** The names in a folder inside the workspace, or none. */
  list(directory:string,folder:string):string[];
};

export function localHtmlPreviewFiles(root:string):HtmlPreviewFiles{
  return{
    locate(directory,requested){
      try{const target=resolveWorkspaceTextPath(root,directory,requested);return{id:target.real,relative:target.relative,directory:path.dirname(target.real),size:target.stat.size,read:()=>fs.readFileSync(target.real)};}
      catch{return null;}
    },
    list(directory,folder){
      try{const target=path.resolve(directory,folder),inside=path.relative(root,target);return inside.startsWith("..")||path.isAbsolute(inside)?[]:fs.readdirSync(target);}
      catch{return[];}
    }
  };
}

export function isSensitiveWorkspaceFile(relative:string){return/(^|[\\/])(?:\.env(?:\..*)?|credentials?(?:\..*)?|secrets?(?:\..*)?|id_(?:rsa|ed25519)|[^/\\]+\.(?:pem|key|p12|pfx)|\.npmrc|\.netrc)$/i.test(relative);}

const failure=(message:string,statusCode:number,code:string,errorParams?:Record<string,string>)=>Object.assign(new Error(message),{statusCode,code,...(errorParams?{errorParams}:{})});

export function assertHtmlPreviewFile(relative:string,size:number,confirmSensitive:boolean){
  if(!/\.html?$/i.test(relative))throw failure("HTML preview supports only .html and .htm files.",415,"HTML_PREVIEW_EXTENSION_REQUIRED");
  if(size>MAX_HTML_PREVIEW_BYTES)throw failure(`HTML preview exceeds the ${formatByteLimit(MAX_HTML_PREVIEW_BYTES)} limit.`,413,"HTML_PREVIEW_TOO_LARGE",{limit:formatByteLimit(MAX_HTML_PREVIEW_BYTES)});
  if(isSensitiveWorkspaceFile(relative)&&!confirmSensitive)throw failure("Sensitive HTML preview requires explicit confirmation.",403,"HTML_PREVIEW_SENSITIVE_CONFIRMATION_REQUIRED");
}

export function decodeHtmlPreview(value:Buffer){
  let content:string;
  try{content=new TextDecoder("utf-8",{fatal:true}).decode(value.length>=3&&value[0]===0xef&&value[1]===0xbb&&value[2]===0xbf?value.subarray(3):value);}
  catch{throw failure("HTML preview requires valid UTF-8 text.",415,"HTML_PREVIEW_INVALID_UTF8");}
  if(content.includes("\0"))throw failure("Binary files cannot be previewed as HTML.",415,"HTML_PREVIEW_BINARY");
  return content;
}
