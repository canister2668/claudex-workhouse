import fs from "node:fs";
import path from "node:path";
import { GIT_UNTRUSTED_CONFIG_ENV } from "./git-core.js";
import { leftoverInPlainFolder, WORK_CONTAINER } from "./leftover-names.js";
import { runCommand } from "./process.js";

// Every workspace gets the same places for files that are not source code:
//   .workhouse/work/<task>/                   backups, extracted files, logs
//   .workhouse/releases/<product>/<version>/  finished files and their scripts
// The folder ignores itself, so no tracked file and nothing in .git changes, and
// it works the same in a folder that is not a Git repository.

export const WORK_DIR_ENV="CLAUDEX_WORKHOUSE_WORK_DIR";
export const RELEASE_DIR_ENV="CLAUDEX_WORKHOUSE_RELEASE_DIR";
/** Names the work folder of the task that made a version. Without it the origin is unknown. */
export const SOURCE_FILE=".workhouse-source";
const IGNORE_TEXT="# Made by Claudex Workhouse. Keeps this folder out of Git.\n*\n";
const MAX_ENTRIES=1_000;
const TASK_ID=/^[A-Za-z0-9:-]{1,160}$/;
const FOLDER_NAME=/^[A-Za-z0-9_-]{1,160}$/;

export const workRoot=(workspace:string)=>path.join(workspace,WORK_CONTAINER,"work");
export const releaseRoot=(workspace:string)=>path.join(workspace,WORK_CONTAINER,"releases");

/** Reversible, so the owner of a folder is looked up instead of guessed. */
export const workFolderName=(taskId:string)=>TASK_ID.test(taskId)?taskId.replaceAll(":","_"):null;
export const taskIdFromFolder=(name:string)=>FOLDER_NAME.test(name)?name.replaceAll("_",":"):null;

const realDirectory=(target:string)=>{const stat=fs.lstatSync(target,{throwIfNoEntry:false});return stat?stat.isDirectory()&&!stat.isSymbolicLink():null;};

/** Returns null when the place cannot be used safely; a task must still start then. */
export function ensureWorkContainer(workspace:string){
  try{
    const container=path.join(workspace,WORK_CONTAINER),ignore=path.join(container,".gitignore"),present=realDirectory(container);
    if(present===false)return null;
    if(present===null){
      // Cloning into a new workspace needs an empty folder.
      if(!fs.readdirSync(workspace).length)return null;
      fs.mkdirSync(container);
    }else if(!fs.lstatSync(ignore,{throwIfNoEntry:false})&&fs.readdirSync(container).some(name=>!["work","releases","trash"].includes(name)))return null;
    try{fs.writeFileSync(ignore,IGNORE_TEXT,{flag:"wx"});}
    catch(error){if((error as NodeJS.ErrnoException).code!=="EEXIST")throw error;if(fs.readFileSync(ignore,"utf8")!==IGNORE_TEXT)return null;}
    for(const folder of[workRoot(workspace),releaseRoot(workspace)]){
      if(realDirectory(folder)===false)return null;
      fs.mkdirSync(folder,{recursive:true});
    }
    return container;
  }catch{return null;}
}

/** The same two variables for every provider, on the server and on a Worker. */
export function workFolderEnvironment(input:{workspace:string;taskId:string;permissionProfile?:string|null;workMode?:string|null;runtimeProfile?:string|null}):Record<string,string>{
  const name=workFolderName(input.taskId);
  if(!name||!input.permissionProfile||input.permissionProfile===":read-only"||input.workMode==="plan"||(input.runtimeProfile??"default")!=="default")return{};
  if(!ensureWorkContainer(input.workspace))return{};
  return{[WORK_DIR_ENV]:path.join(workRoot(input.workspace),name),[RELEASE_DIR_ENV]:releaseRoot(input.workspace)};
}

export const WORK_FOLDER_GUIDE=`[WORK FOLDERS]
The workspace folder is for source code and scripts. When the variables below are set, keep other files out of it:
- $${WORK_DIR_ENV}: backups, extracted files, logs, and other intermediate files. Create the folder before the first use.
- $${RELEASE_DIR_ENV}/<product>/<version>/: finished files such as an APK, with the scripts that made them in a scripts/ folder inside. Use a new version folder each time, never overwrite one, and write the last path part of $${WORK_DIR_ENV} to a file named ${SOURCE_FILE} in it.
Files there that nobody has used for 7 days may be cleaned up; the current and the previous version stay. Do not move or delete files that are already in the workspace because of this. The project's own rules about output folders come first.
[END WORK FOLDERS]`;

export type WorkEntry={kind:"work"|"release";name:string;path:string;realPath:string|null;deviceId:string;inodeId:string;source:string|null};

function entry(workspace:string,kind:WorkEntry["kind"],target:string,source:string|null):WorkEntry|null{
  const stat=fs.lstatSync(target,{throwIfNoEntry:false});
  if(!stat||(!stat.isDirectory()&&!stat.isSymbolicLink()&&!stat.isFile()))return null;
  let realPath:string|null=null;
  try{realPath=fs.realpathSync(target);}catch{/* dangling link */}
  return{kind,name:path.relative(path.join(workspace,WORK_CONTAINER),target).split(path.sep).join("/"),path:target,realPath,deviceId:String(stat.dev),inodeId:String(stat.ino),source};
}

/** Reads the small file that names the task; anything unusual counts as no answer. */
export function releaseSource(folder:string){
  try{
    const file=path.join(folder,SOURCE_FILE),stat=fs.lstatSync(file);
    if(!stat.isFile()||stat.size>400)return null;
    const name=fs.readFileSync(file,"utf8").trim();
    return FOLDER_NAME.test(name)?name:null;
  }catch{return null;}
}

export function listWorkEntries(workspace:string):{available:boolean;entries:WorkEntry[]}{
  const roots=[path.join(workspace,WORK_CONTAINER),workRoot(workspace),releaseRoot(workspace)];
  if(!roots.every(root=>realDirectory(root)))return{available:false,entries:[]};
  const entries:WorkEntry[]=[],add=(item:WorkEntry|null)=>{if(item&&entries.length<MAX_ENTRIES)entries.push(item);};
  for(const name of fs.readdirSync(workRoot(workspace)))add(entry(workspace,"work",path.join(workRoot(workspace),name),name));
  for(const product of fs.readdirSync(releaseRoot(workspace))){
    const folder=path.join(releaseRoot(workspace),product);
    if(!realDirectory(folder)){add(entry(workspace,"release",folder,null));continue;}
    for(const version of fs.readdirSync(folder)){const target=path.join(folder,version);add(entry(workspace,"release",target,realDirectory(target)?releaseSource(target):null));}
  }
  return{available:true,entries};
}

/**
 * The current and the previous version of a product. A later edit, a copy or an odd
 * version name can each make one order wrong, so the newest two of every order stay.
 */
export function keptVersions(productFolder:string){
  const versions=fs.readdirSync(productFolder).flatMap(name=>{
    const target=path.join(productFolder,name),stat=fs.lstatSync(target);
    // A failed build leaves an empty folder; that is not a version to count.
    if(!stat.isDirectory()||!fs.readdirSync(target).some(item=>item!==SOURCE_FILE))return[];
    return[{name,born:stat.birthtimeMs||stat.mtimeMs,changed:stat.mtimeMs}];
  });
  // Folders made in the same moment have no order, so all of them stay.
  const newest=(time:"born"|"changed")=>{const second=versions.map(item=>item[time]).sort((left,right)=>right-left)[1]??-Infinity;return versions.filter(item=>item[time]>=second).map(item=>item.name);};
  const highest=versions.map(item=>item.name).sort((left,right)=>right.localeCompare(left,"en",{numeric:true})).slice(0,2);
  return new Set([...newest("born"),...newest("changed"),...highest]);
}

export type ExistingFiles={basis:"git"|"names";files:number;sizeBytes:number;partial:boolean;groups:Array<{path:string;files:number;sizeBytes:number}>};

/** Files that were already in the workspace. They are only counted here, never cleaned up. */
export async function scanExistingFiles(workspace:string,limits:{files?:number;budgetMs?:number}={}):Promise<ExistingFiles>{
  const maxFiles=limits.files??50_000,deadline=Date.now()+(limits.budgetMs??8_000),groups=new Map<string,{files:number;sizeBytes:number}>();
  let files=0,sizeBytes=0,partial=false;
  const add=async(file:string)=>{
    const stat=await fs.promises.lstat(path.join(workspace,file)).catch(()=>null);
    if(!stat)return;
    const bytes=Number.isFinite(stat.blocks)?stat.blocks*512:stat.size,parts=file.replace(/\/$/,"").split("/"),key=parts.length===1?parts[0]!:`${parts.slice(0,Math.min(2,parts.length-1)).join("/")}/`,group=groups.get(key)??{files:0,sizeBytes:0};
    group.files+=1;group.sizeBytes+=bytes;groups.set(key,group);files+=1;sizeBytes+=bytes;
  };
  const addAll=async(list:string[])=>{
    for(let index=0;index<list.length;index+=64){
      if(files>=maxFiles||Date.now()>deadline){partial=true;return;}
      await Promise.all(list.slice(index,index+64).map(add));
    }
  };
  const listed=await runCommand("git",["ls-files","--others","--exclude-standard","-z"],{cwd:workspace,timeoutMs:20_000,outputLimit:16*1024*1024,env:{...process.env,...GIT_UNTRUSTED_CONFIG_ENV,GIT_OPTIONAL_LOCKS:"0",GIT_CEILING_DIRECTORIES:path.dirname(workspace)}}).catch(()=>null);
  const git=listed?.exitCode===0||listed?.overflow===true;
  if(git){
    const names=listed!.stdout.split("\0");
    if(listed!.overflow){partial=true;names.pop();}
    await addAll(names.filter(name=>name&&!name.startsWith(`${WORK_CONTAINER}/`)));
  }else{
    const pending=[""];
    let visited=0;
    while(pending.length){
      if(Date.now()>deadline||visited>maxFiles*4||files>=maxFiles){partial=true;break;}
      const folder=pending.pop()!,entries=await fs.promises.readdir(path.join(workspace,folder),{withFileTypes:true}).catch(()=>[]);
      visited+=entries.length;
      const found:string[]=[];
      for(const item of entries){
        const file=folder?`${folder}/${item.name}`:item.name;
        if(item.isDirectory()){if(![WORK_CONTAINER,".git","node_modules"].includes(item.name))pending.push(file);}
        else if(item.isFile()&&leftoverInPlainFolder(file))found.push(file);
      }
      await addAll(found);
    }
  }
  return{basis:git?"git":"names",files,sizeBytes,partial,groups:[...groups].map(([name,group])=>({path:name,...group})).sort((left,right)=>right.sizeBytes-left.sizeBytes).slice(0,50)};
}
