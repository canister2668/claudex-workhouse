import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Tells a task at its start what this computer has. Only names, found the same
// way the task itself would find them; nothing is started or installed.
export type Programs={present:string[];missing:string[]};
const COMMANDS:Array<[string,string[]]>=[["Node.js",["node"]],["npm",["npm"]],["pnpm",["pnpm"]],["Python",["python3","python"]],["pip",["pip3","pip"]],["git",["git"]],["zip",["zip"]],["unzip",["unzip"]],["ffmpeg",["ffmpeg"]],["ImageMagick",["magick","convert"]],["sqlite3",["sqlite3"]],["Java",["java"]],["C compiler",["cc","gcc","clang","cl"]],["Docker",["docker"]]];
const KEEP_MS=10*60_000;

function found(name:string,environment:NodeJS.ProcessEnv,platform:NodeJS.Platform){
  const endings=platform==="win32"?[".exe",".cmd",".bat"]:[""];
  for(const folder of (environment.PATH??environment.Path??"").split(path.delimiter)){
    if(!path.isAbsolute(folder))continue;
    // WSL shows Windows programs; for a Linux task they are not the same.
    if(platform==="linux"&&/^\/mnt\/[a-z]\//i.test(`${folder}/`))continue;
    // Without these two Windows answers with a page of its store.
    if(platform==="win32"&&/\\WindowsApps\\?$/i.test(folder))continue;
    for(const ending of endings)try{const file=path.join(folder,name+ending);if(fs.statSync(file).isFile()){if(platform!=="win32")fs.accessSync(file,fs.constants.X_OK);return true;}}catch{/* not here */}
  }
  return false;
}
function browsers(environment:NodeJS.ProcessEnv,platform:NodeJS.Platform,home:string){
  const folder=environment.PLAYWRIGHT_BROWSERS_PATH&&path.isAbsolute(environment.PLAYWRIGHT_BROWSERS_PATH)?environment.PLAYWRIGHT_BROWSERS_PATH:platform==="win32"?path.join(environment.LOCALAPPDATA??path.join(home,"AppData","Local"),"ms-playwright"):platform==="darwin"?path.join(home,"Library","Caches","ms-playwright"):path.join(home,".cache","ms-playwright");
  try{return fs.readdirSync(folder).some(name=>/^(?:chromium|firefox|webkit)/.test(name));}catch{return false;}
}
/** Null when the computer cannot say. */
const koreanFont=(platform:NodeJS.Platform)=>platform==="darwin"?Promise.resolve(true):platform==="win32"?Promise.resolve(fs.existsSync(path.join(process.env.WINDIR??"C:\\Windows","Fonts","malgun.ttf"))):new Promise<boolean|null>(resolve=>execFile("fc-list",[":lang=ko","family"],{timeout:5_000,windowsHide:true},(error,stdout)=>resolve(error?null:Boolean(stdout.trim()))));

export async function readPrograms(environment:NodeJS.ProcessEnv=process.env,platform:NodeJS.Platform=process.platform,home=os.homedir(),font:(platform:NodeJS.Platform)=>Promise<boolean|null>=koreanFont):Promise<Programs>{
  const value:Programs={present:[],missing:[]},note=(name:string,there:boolean|null)=>{if(there!==null)value[there?"present":"missing"].push(name);};
  for(const[name,commands]of COMMANDS)note(name,commands.some(command=>found(command,environment,platform)));
  note("Playwright browser",browsers(environment,platform,home));note("Korean font",await font(platform));
  return value;
}
let kept:{at:number;value:Promise<Programs>}|null=null;
export function programs(now=Date.now()){if(!kept||now-kept.at>KEEP_MS)kept={at:now,value:readPrograms()};return kept.value;}
