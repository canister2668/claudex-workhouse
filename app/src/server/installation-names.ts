import fs from "node:fs";
import path from "node:path";

/**
 * Names that belong to one installation, not to the product: extra prefixes of
 * temporary entries its own tools leave behind, and projects to offer as
 * collaboration folders. They live in `config/installation-names.json`, a file
 * of its own, so that a mistake in it can never keep the server from starting
 * and a version that does not know it never reads it.
 */
export interface InstallationNames{
  tempCleanupPrefixes:string[];
  collaborationFolders:Array<{alias:string;projectId:string}>;
}

export const INSTALLATION_NAMES_FILE="installation-names.json";
const MAX_FILE_BYTES=64*1024;
const MAX_PREFIXES=20;
/** A grant takes eight mounts; Workhouse itself uses two of them. */
const MAX_FOLDERS=6;
/** Short or odd prefixes could select files that nobody meant to clean up. */
const PREFIX=/^[a-z0-9][a-z0-9._-]{2,39}$/i;
const ALIAS=/^[a-z][a-z0-9-]{0,31}$/;
const PROJECT_ID=/^[a-z0-9-]{1,100}$/;
const RESERVED_ALIASES=new Set(["workhouse","shared"]);

const list=(value:unknown):unknown[]=>Array.isArray(value)?value:[];

export function parseInstallationNames(value:unknown):InstallationNames{
  const source=value&&typeof value==="object"?value as Record<string,unknown>:{};
  const prefixes=list(source.tempCleanupPrefixes).filter((item):item is string=>typeof item==="string"&&PREFIX.test(item)).map(item=>item.toLowerCase());
  const folders:InstallationNames["collaborationFolders"]=[];
  for(const item of list(source.collaborationFolders)){
    const {alias,projectId}=(item&&typeof item==="object"?item:{}) as Record<string,unknown>;
    if(typeof alias!=="string"||!ALIAS.test(alias)||RESERVED_ALIASES.has(alias)||typeof projectId!=="string"||!PROJECT_ID.test(projectId))continue;
    if(!folders.some(folder=>folder.alias===alias))folders.push({alias,projectId});
  }
  return{tempCleanupPrefixes:[...new Set(prefixes)].slice(0,MAX_PREFIXES),collaborationFolders:folders.slice(0,MAX_FOLDERS)};
}

/** Never throws: without a readable file there are simply no names. */
export function loadInstallationNames(dataRoot:string,warn:(message:string)=>void=message=>console.warn(message)):InstallationNames{
  const file=path.join(dataRoot,"config",INSTALLATION_NAMES_FILE);
  try{
    const stat=fs.statSync(file);
    if(!stat.isFile()||stat.size>MAX_FILE_BYTES)throw new Error("not a small regular file");
    return parseInstallationNames(JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,"")));
  }catch(error){
    // The parser quotes the file in its message, so the reason stays generic.
    if((error as NodeJS.ErrnoException).code!=="ENOENT")warn(`config/${INSTALLATION_NAMES_FILE} could not be read; continuing without installation names.`);
    return parseInstallationNames(null);
  }
}
