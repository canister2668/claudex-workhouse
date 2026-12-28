import fs from "node:fs";
import path from "node:path";
import { nameHits } from "./folder-names.js";
import { namedProjects, staysOnServer, type ProjectMemory } from "./pc-projects.js";
import { leftFolder, secretFolder, SYNC_CONTAINER } from "./folder-sync-rules.js";

// Which folder of a workspace a session is about, so that the owner does not
// have to look for it. It is called certain only when everything known points
// to one project. When a session has clearly worked in one folder, that folder is
// taken too; the owner sees it and can change it. Otherwise the owner picks.
export type FolderReason="session"|"used"|"project"|"request"|"recent"|"workspace";
export type FolderCandidate={folder:string;reason:FolderReason};
/** `folder` is null while the owner has to choose. "" is the whole workspace. */
export type FolderSuggestion={folder:string|null;candidates:FolderCandidate[];
  /** The project the request names. */
  project?:string;
  /** The request asks for something that only works on the server. */
  server?:boolean;
  /** Work of this project can begin with its newest published version in a new folder. */
  fresh?:{project:string;label:string}};
export type SuggestInput={
  /** The real folder of the workspace. */
  root:string;
  /** Files this session has changed, relative to the workspace. */
  files:readonly string[];
  /** Commands the session ran and files it opened, one text for each step. */
  steps?:readonly string[];
  /** The folder relative paths of the steps start from, when it is not the root. */
  cwd?:string;
  prompt:string;
  /** Folders worked on before, the latest first. */
  recent:readonly string[];
  /** Folders the owner has chosen for the PC before. */
  chosen:readonly string[];
  /** What the owner calls the projects of this workspace. */
  memory?:Pick<ProjectMemory,"projects"|"serverWords">;
};
const PROJECT=new Set([".git","package.json","pyproject.toml","requirements.txt","setup.py","Cargo.toml","go.mod","pom.xml","build.gradle","build.gradle.kts","settings.gradle","settings.gradle.kts","composer.json","Gemfile","CMakeLists.txt","pubspec.yaml","ProjectSettings"]);
/** They also stand in folders that only hold projects, so they do not make a whole workspace one project. */
const GUIDES=new Set(["AGENTS.md","CLAUDE.md","GEMINI.md","README.md"]);
/** Words of ordinary requests. As a folder name alone they say nothing. */
const COMMON=new Set(["app","apps","src","lib","libs","docs","doc","test","tests","data","web","api","server","client","public","assets","images","image","scripts","script","tools","tool","common","shared","main","new","old","backup","temp","tmp","config","configs","build","bot","bots","game","games","project","projects","봇","게임","이미지","그림","문서","자료","백업","설정","테스트","프로젝트","파일","폴더","사진","서버","화면","앱"]);
/** Folders that only hold projects: the project is one level further down. */
const HOLDERS=new Set(["work","_work","works","workspace","workspaces","worktrees","packages","apps","games","projects","앱","작업","작업물","프로젝트"]);
/** Of the steps that name a folder, how many must agree, and how many there must be. */
const USED_SHARE=.6,USED_STEPS=3,MAX_STEPS=600,MAX_PATHS=4_000;
const MAX_FOLDERS=3_000,MAX_DEPTH=3,MAX_CANDIDATES=6,SCAN_MS=2_000;

const inside=(folder:string,file:string)=>!folder||file===folder||file.startsWith(`${folder}/`);
const parents=(file:string)=>{const parts=file.split("/").slice(0,-1);return["",...parts.map((_,index)=>parts.slice(0,index+1).join("/"))];};
const names=(folder:string)=>{try{return fs.readdirSync(folder);}catch{return[];}};
const clean=(file:string)=>{const value=file.replaceAll("\\","/").replace(/^\.\//,"");return!value||value.startsWith("/")||value.split("/").some(part=>!part||part===".."||part==="."||part===SYNC_CONTAINER||part===".git"||secretFolder(part))?null:value;};

/** The project folders around one file, the outermost first. Without any, every folder on the way is possible. */
function projectsOf(root:string,file:string,marked:Map<string,boolean>){
  const around=parents(file),is=(folder:string)=>{let known=marked.get(folder);if(known===undefined){known=names(path.join(root,folder)).some(name=>PROJECT.has(name)||folder!==""&&GUIDES.has(name)||/\.(?:sln|csproj)$/i.test(name));marked.set(folder,known);}return known;};
  const projects=around.filter(is);
  if(projects.length)return projects;
  // A single folder below the workspace leaves no doubt; a file beside all folders belongs to the whole.
  return around.length>1?around.slice(1):around;
}

async function folderNames(root:string){
  const found:string[]=[],until=Date.now()+SCAN_MS;let level=[""];
  for(let depth=0;depth<MAX_DEPTH&&level.length;depth++){
    const next:string[]=[];
    for(const folder of level){
      if(found.length>=MAX_FOLDERS||Date.now()>until)return found;
      const entries=await fs.promises.readdir(path.join(root,folder),{withFileTypes:true}).catch(()=>[] as fs.Dirent[]),beside=new Set(entries.map(item=>item.name));
      for(const entry of entries)if(entry.isDirectory()&&!entry.name.startsWith(".")&&!leftFolder(entry.name,beside)&&!secretFolder(entry.name)){const at=folder?`${folder}/${entry.name}`:entry.name;found.push(at);next.push(at);}
    }
    level=next;
  }
  return found;
}
/** Folders written out with their path. They are looked up one by one, without reading the workspace. */
function writtenFolders(root:string,prompt:string){
  const found=new Set<string>();
  for(const [word] of [...prompt.slice(0,20_000).matchAll(/[^\s"'`()[\]<>|,]+\/[^\s"'`()[\]<>|,]*/g)].slice(0,200)){
    const file=clean(word.startsWith(`${root}/`)?word.slice(root.length+1).replace(/\/+$/,""):word.replace(/\/+$/,""));if(!file)continue;
    for(const at of[file,path.posix.dirname(file)])if(at!==".")try{if(fs.lstatSync(path.join(root,at)).isDirectory()){found.add(at);break;}}catch{/* not a path */}
  }
  return[...found];
}
/** Folders the request names. */
export function namedFolders(prompt:string,folders:readonly string[]){
  const names=folders.flatMap(folder=>[...new Set([folder,folder.split("/").at(-1)!])].filter(name=>name.includes("/")||[...name].length>=2&&!COMMON.has(name.normalize("NFC").toLowerCase())).map(name=>({name,value:folder})));
  return[...new Set(nameHits(prompt,names).map(hit=>hit.value))];
}

/** The folders a step names that exist in the workspace, relative to it, with those around them. */
function foldersOfStep(root:string,cwd:string,text:string,known:Map<string,string|null>){
  const found=new Set<string>(),bases=[cwd];
  const words=[...text.slice(0,8_000).matchAll(/"([^"\n]+)"|'([^'\n]+)'|([^\s"'`;|&()<>=,]+)/g)].flatMap(match=>{const quoted=match[1]??match[2];return quoted===undefined?[match[3]!]:[quoted,...quoted.split(/[\s"'`;|&()<>=,]+/)];});
  /** The folder of an existing path, or null. */
  const folderOf=(full:string)=>{
    let at=known.get(full);if(at!==undefined||known.size>=MAX_PATHS)return at??null;
    at=null;
    const relative=path.relative(root,full).split(path.sep).join("/");
    if(relative&&!relative.startsWith("../")&&relative!==".."&&clean(relative))try{const stat=fs.lstatSync(full);at=stat.isDirectory()?relative:stat.isFile()?path.posix.dirname(relative):null;if(at===".")at=null;}catch{/* not a path */}
    known.set(full,at);return at;
  };
  words.forEach((word,index)=>{
    const absolute=word.startsWith("/"),moves=words[index-1]==="cd";
    if(!absolute&&!word.includes("/")&&!moves||word.length>500||word.includes("\0"))return;
    for(const base of absolute?[root]:bases){
      const full=path.resolve(base,word),folder=folderOf(full);
      if(folder===null)continue;
      for(const item of parents(`${folder}/.`))if(item)found.add(item);
      if(moves&&bases.length<6)bases.unshift(full);
      break;
    }
  });
  return found;
}
/** The one folder most steps of the session were about, or null. */
function usedFolder(input:SuggestInput,files:readonly string[],exists:(folder:string)=>boolean){
  const count=new Map<string,number>(),known=new Map<string,string|null>();let steps=0;
  const add=(folders:Iterable<string>)=>{let any=false;for(const folder of folders){any=true;count.set(folder,(count.get(folder)??0)+1);}if(any)steps++;};
  for(const file of files)add(parents(file).filter(folder=>folder&&exists(folder)));
  for(const text of(input.steps??[]).slice(-MAX_STEPS))add(foldersOfStep(input.root,input.cwd??input.root,text,known));
  if(steps<USED_STEPS)return null;
  // A file changed elsewhere would stay behind.
  const holds=(folder:string)=>files.every(file=>inside(folder,file));
  const before=[...new Set(input.chosen)].filter(folder=>folder&&(count.get(folder)??0)>=steps*USED_SHARE&&holds(folder));
  if(before.length===1)return before[0]!;
  for(let at="";;){
    const next=[...count].filter(([folder,hits])=>hits>=steps*USED_SHARE&&(at?folder.startsWith(`${at}/`)&&!folder.slice(at.length+1).includes("/"):!folder.includes("/"))).sort((left,right)=>right[1]-left[1]);
    // Two folders used side by side leave the question open.
    if(!next.length||next.length>1&&next[1]![1]===next[0]![1])return null;
    at=next[0]![0];const name=at.split("/").at(-1)!.normalize("NFC").toLowerCase();
    if(HOLDERS.has(name))continue;
    if(!holds(at))return null;
    return!COMMON.has(name)||names(path.join(input.root,at)).some(item=>PROJECT.has(item))?at:null;
  }
}

/** Adds what the owner calls the projects. Work never begins in a copy by itself. */
export async function suggestFolder(input:SuggestInput):Promise<FolderSuggestion>{
  const projects=input.memory?.projects??[],copies=new Map(projects.flatMap(project=>project.copies.map(folder=>[folder,project.folders[0]??null] as const))),fresh=(folders:readonly string[])=>folders.filter(folder=>!copies.has(folder));
  const all=input.prompt.trim()?namedProjects(input.prompt,projects):[],subjects=all.filter(project=>!project.joins);
  // A request for the pictures of one project is about that project; the other folder goes along by itself.
  const named=subjects.length===1&&all.length===2?subjects:all;
  const plain=await suggestFrom({...input,chosen:fresh(input.chosen),recent:fresh(input.recent)},named.length>0),exists=(folder:string)=>{try{return fs.lstatSync(path.join(input.root,folder)).isDirectory();}catch{return false;}};
  const candidates:FolderCandidate[]=[],offer=(folder:string|null|undefined,reason:FolderReason)=>{if(folder!=null&&!candidates.some(item=>item.folder===folder)&&exists(folder))candidates.push({folder,reason});};
  const one=named.length===1?named[0]!:null,server=staysOnServer(input.prompt,input.memory?.serverWords??[]);
  for(const project of named)for(const folder of one?project.folders:project.folders.slice(0,1))offer(folder,"project");
  // A copy stays a choice only when the session or the request itself points to it.
  for(const item of plain.candidates){if(copies.has(item.folder))offer(copies.get(item.folder),item.reason);offer(item.folder,item.reason);}
  let folder=plain.folder;
  if(folder!==null&&copies.has(folder))folder=null;
  if(named.length){
    const main=one&&!one.ask&&!one.joins&&one.folders[0]!==undefined&&exists(one.folders[0])?one.folders[0]:null;
    // Work this session did elsewhere, or a folder written out with its path, speaks against the name.
    const elsewhere=plain.candidates.some(item=>(item.reason==="session"||item.reason==="used"||item.reason==="request")&&![...one?.folders??[],...one?.reads??[]].some(own=>inside(item.folder,own)||inside(own,item.folder)));
    // A session that is at work in a folder of this project stays there.
    folder=elsewhere?null:folder!==null&&one?.folders.includes(folder)?folder:main;
  }
  // A workspace that is one project itself, where nothing points into it and nothing in it was ever chosen.
  if(folder===null&&!projects.length&&!input.chosen.length&&!candidates.length&&input.prompt.trim()&&names(input.root).some(name=>name!==".git"&&PROJECT.has(name))){folder="";candidates.push({folder,reason:"workspace"});}
  if(server)folder=null;
  if(folder!==null)candidates.sort((left,right)=>Number(right.folder===folder)-Number(left.folder===folder));
  return{folder,candidates:candidates.slice(0,MAX_CANDIDATES),...(one?{project:one.name}:{}),...(server?{server}:{}),...(one?.fresh&&folder===null&&!server?{fresh:{project:one.id,label:one.fresh.label}}:{})};
}
/** `known`: the request names a project, so only written paths can say more. */
async function suggestFrom(input:SuggestInput,known=false):Promise<FolderSuggestion>{
  const{root}=input,marked=new Map<string,boolean>(),exists=(folder:string)=>{try{return fs.lstatSync(path.join(root,folder)).isDirectory();}catch{return false;}};
  /** One folder when all the evidence agrees, and what to offer when it does not. */
  const weigh=(files:readonly string[])=>{
    const sets=files.map(file=>projectsOf(root,file,marked).filter(exists)).filter(set=>set.length),count=new Map<string,number>();
    for(const set of sets)for(const folder of set)count.set(folder,(count.get(folder)??0)+1);
    const only=sets.length&&sets.every(set=>set.length===1&&set[0]===sets[0]![0])?sets[0]![0]!:null;
    // The owner has answered this before: one folder chosen for the PC holds everything.
    const before=[...new Set(input.chosen)].filter(folder=>files.length&&files.every(file=>inside(folder,file))&&count.has(folder));
    return{folder:only??(before.length===1?before[0]!:null),offered:[...count].sort((left,right)=>right[1]-left[1]||right[0].length-left[0].length).map(([folder])=>folder)};
  };
  const candidates:FolderCandidate[]=[],offer=(folders:readonly string[],reason:FolderReason)=>{for(const folder of folders)if(!candidates.some(item=>item.folder===folder)&&exists(folder))candidates.push({folder,reason});};
  const files=input.files.map(clean).filter((file):file is string=>Boolean(file)),session=weigh(files),used=session.folder===null?usedFolder(input,files,exists):null;
  if(used!==null)offer([used],"used");offer(session.offered,"session");
  const named=!input.prompt.trim()?[]:known?writtenFolders(root,input.prompt):namedFolders(input.prompt,await folderNames(root)),asked=weigh(named.map(folder=>`${folder}/.`));
  // A folder the request names is meant itself, not the one around it that only holds projects.
  const meant=named.length===1&&asked.folder===null?asked.offered.filter(folder=>folder===named[0]||!HOLDERS.has(folder.split("/").at(-1)!.normalize("NFC").toLowerCase())):asked.offered;
  const request={folder:meant.length===1&&asked.offered.length>1?meant[0]!:asked.folder,offered:meant};offer(named,"request");offer(request.offered,"request");
  offer(input.recent,"recent");
  // The request can lead away from what the session did until now. Then nobody but the owner knows.
  const answers=[...new Set([session.folder,request.folder].filter(folder=>folder!==null))],open=session.offered.length&&session.folder===null||named.length&&request.folder===null;
  // A request that names a folder is not overruled by what the session did before.
  const folder=answers.length===1&&!open?answers[0]!:!named.length?used:null;
  if(folder!==null)candidates.sort((left,right)=>Number(right.folder===folder)-Number(left.folder===folder));
  return{folder,candidates:candidates.slice(0,MAX_CANDIDATES)};
}
