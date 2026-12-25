import fs from "node:fs";
import path from "node:path";
import { leftFolder, secretFolder, SYNC_CONTAINER } from "./folder-sync-rules.js";

// Which folder of a workspace a session is about, so that the owner does not
// have to look for it. It is called certain only when everything known points
// to one project; otherwise the owner picks from the candidates.
export type FolderReason="session"|"request"|"recent";
export type FolderCandidate={folder:string;reason:FolderReason};
/** `folder` is null while the owner has to choose. "" is the whole workspace. */
export type FolderSuggestion={folder:string|null;candidates:FolderCandidate[]};
export type SuggestInput={
  /** The real folder of the workspace. */
  root:string;
  /** Files this session has changed, relative to the workspace. */
  files:readonly string[];
  prompt:string;
  /** Folders worked on before, the latest first. */
  recent:readonly string[];
  /** Folders the owner has chosen for the PC before. */
  chosen:readonly string[];
};
const PROJECT=new Set([".git","package.json","pyproject.toml","requirements.txt","setup.py","Cargo.toml","go.mod","pom.xml","build.gradle","build.gradle.kts","settings.gradle","settings.gradle.kts","composer.json","Gemfile","CMakeLists.txt","pubspec.yaml","ProjectSettings"]);
/** They also stand in folders that only hold projects, so they do not make a whole workspace one project. */
const GUIDES=new Set(["AGENTS.md","CLAUDE.md","GEMINI.md","README.md"]);
/** Words of ordinary requests. As a folder name alone they say nothing. */
const COMMON=new Set(["app","apps","src","lib","libs","docs","doc","test","tests","data","web","api","server","client","public","assets","images","image","scripts","script","tools","tool","common","shared","main","new","old","backup","temp","tmp","config","configs","build","bot","bots","game","games","project","projects","봇","게임","이미지","그림","문서","자료","백업","설정","테스트","프로젝트","파일","폴더","사진","서버","화면","앱"]);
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
/** Folders the request names. A name inside a longer one that also fits does not count. */
export function namedFolders(prompt:string,folders:readonly string[]){
  const text=prompt.normalize("NFC").toLowerCase(),hits:Array<{folder:string;from:number;to:number}>=[];
  for(const folder of folders){
    const whole=folder.normalize("NFC").toLowerCase(),name=whole.split("/").at(-1)!;
    for(const word of new Set([whole,name])){
      if(!word.includes("/")&&([...word].length<2||COMMON.has(word)))continue;
      for(let at=text.indexOf(word);at>=0;at=text.indexOf(word,at+1)){
        const before=text[at-1]??" ",after=text[at+word.length]??" ";
        // A Korean ending may follow the name directly.
        if(/[\p{L}\p{N}_-]/u.test(before)||/[a-z0-9_-]/.test(after)||/[가-힣]/.test(word.at(-1)!)&&/[가-힣]/.test(after)&&!/^(?:을|를|이|가|은|는|의|에|로|으|와|과|도|만|폴|안|쪽|부|랑|하)/.test(after))continue;
        hits.push({folder,from:at,to:at+word.length});
      }
    }
  }
  const longest=hits.filter(hit=>!hits.some(other=>other!==hit&&other.from<=hit.from&&other.to>=hit.to&&other.to-other.from>hit.to-hit.from));
  return[...new Set(longest.map(hit=>hit.folder))];
}

export async function suggestFolder(input:SuggestInput):Promise<FolderSuggestion>{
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
  const session=weigh(input.files.map(clean).filter((file):file is string=>Boolean(file)));offer(session.offered,"session");
  const named=input.prompt.trim()?namedFolders(input.prompt,await folderNames(root)):[],request=weigh(named.map(folder=>`${folder}/.`));offer(named,"request");offer(request.offered,"request");
  offer(input.recent,"recent");
  // The request can lead away from what the session did until now. Then nobody but the owner knows.
  const answers=[...new Set([session.folder,request.folder].filter(folder=>folder!==null))],open=session.offered.length&&session.folder===null||named.length&&request.folder===null;
  const folder=answers.length===1&&!open?answers[0]!:null;
  if(folder!==null)candidates.sort((left,right)=>Number(right.folder===folder)-Number(left.folder===folder));
  return{folder,candidates:candidates.slice(0,MAX_CANDIDATES)};
}
