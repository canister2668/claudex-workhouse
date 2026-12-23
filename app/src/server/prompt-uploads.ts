import fs from "node:fs";
import path from "node:path";

/** Every upload is stored as "<8 hex>-<name>" directly inside one directory. */
export const UPLOAD_NAME_PATTERN=/^[0-9a-f]{8}-[^/\\]+$/;
export type PromptUpload={reference:string;name:string};

/**
 * Upload files a prompt names by absolute path. Names may hold spaces and
 * brackets, so the end of a path cannot be read from the text; the files that
 * really exist decide it, and the longest match wins.
 */
export function promptUploads(prompt:string,directory:string):PromptUpload[]{
  const prefix=path.resolve(directory)+path.sep;
  if(!prompt.includes(prefix))return[];
  let names:string[];
  try{names=fs.readdirSync(directory,{withFileTypes:true}).filter(entry=>entry.isFile()&&UPLOAD_NAME_PATTERN.test(entry.name)).map(entry=>entry.name).sort((a,b)=>b.length-a.length);}catch{return[];}
  const found=new Map<string,PromptUpload>();
  for(let at=prompt.indexOf(prefix);at>=0;at=prompt.indexOf(prefix,at+prefix.length)){
    const name=names.find(item=>prompt.startsWith(item,at+prefix.length));
    if(name)found.set(name,{reference:prefix+name,name});
  }
  return[...found.values()];
}
