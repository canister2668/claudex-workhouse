import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

// Folders of this computer that a container uses, running or stopped. Asked
// from Docker itself, over its socket and only by reading. Whatever cannot be
// told counts as in use: the callers refuse the folder and show the reason.
export type ContainerMount={path:string;name:string;writable:boolean};
export type DockerPlace={sockets:string[];/** Signs that Docker is installed although no socket answers. */traces:string[];platform:NodeJS.Platform;inContainer:boolean};
const TIMEOUT_MS=10_000,MAX_BYTES=32*1024*1024;
const unknown=(message:string)=>Object.assign(new Error(message),{code:"FOLDER_DOCKER_UNKNOWN",statusCode:409});
const denied=()=>Object.assign(new Error("Docker does not allow this account to list the containers."),{code:"FOLDER_DOCKER_DENIED",statusCode:409});

export function dockerPlace(environment:NodeJS.ProcessEnv=process.env,platform:NodeJS.Platform=process.platform):DockerPlace{
  // The tests bring their own Docker, so the containers of the computer they run on do not matter.
  if(environment.CLAUDEX_WORKHOUSE_TEST_MODE==="1"&&environment.CLAUDEX_WORKHOUSE_TEST_DOCKER_SOCKET)return{sockets:[environment.CLAUDEX_WORKHOUSE_TEST_DOCKER_SOCKET],traces:["/"],platform,inContainer:false};
  const host=environment.DOCKER_HOST?.trim(),home=os.homedir(),sockets=platform==="win32"?["//./pipe/docker_engine"]:["/var/run/docker.sock","/run/docker.sock",`${environment.XDG_RUNTIME_DIR||`/run/user/${process.getuid?.()??0}`}/docker.sock`,path.join(home,".docker/run/docker.sock"),path.join(home,".docker/desktop/docker.sock")];
  if(host)sockets.push(host.startsWith("unix://")?host.slice(7):host.startsWith("npipe://")?host.slice(8):host);
  const programs=platform==="win32"?["docker.exe","dockerd.exe"]:["docker","dockerd"],folders=[...(environment.PATH??"").split(path.delimiter),...(platform==="win32"?[]:["/usr/bin","/usr/sbin","/usr/local/bin","/usr/local/sbin","/snap/bin"])].filter(Boolean);
  const volumes=(()=>{if(platform!=="linux")return[];try{return fs.readdirSync("/").filter(name=>/^volume\d+$/.test(name)).map(name=>`/${name}/@docker`);}catch{return[];}})();
  return{sockets,platform,traces:[...folders.flatMap(folder=>programs.map(name=>path.join(folder,name))),...(platform==="linux"?["/var/lib/docker","/var/packages/ContainerManager","/var/packages/Docker",...volumes]:[])],inContainer:fs.existsSync("/.dockerenv")||fs.existsSync("/run/.containerenv")};
}

function read(socketPath:string,url:string):Promise<any>{
  return new Promise((resolve,reject)=>{
    const request=http.request({socketPath,path:url,method:"GET",headers:{host:"docker"},agent:false},response=>{
      const pieces:Buffer[]=[];let size=0;
      response.on("data",(piece:Buffer)=>{size+=piece.length;if(size>MAX_BYTES)request.destroy(unknown("The answer of Docker is too long."));else pieces.push(piece);});
      response.on("error",reject);response.on("aborted",()=>reject(unknown("The answer of Docker broke off.")));
      response.on("end",()=>{
        if(response.statusCode===401||response.statusCode===403)return reject(denied());
        if(response.statusCode!==200)return reject(unknown(`Docker answered ${response.statusCode}.`));
        try{resolve(JSON.parse(Buffer.concat(pieces).toString("utf8")));}catch{reject(unknown("The answer of Docker cannot be read."));}
      });
    });
    const timer=setTimeout(()=>request.destroy(unknown("Docker did not answer in time.")),TIMEOUT_MS);
    request.on("error",reject);request.on("close",()=>clearTimeout(timer));request.end();
  });
}

/** Docker Desktop names folders of this computer by their place in its own machine. */
function onThisComputer(source:string,platform:NodeJS.Platform){
  if(platform==="win32"){
    if(/^[a-z]:[\\/]/i.test(source))return source;
    const drive=/^\/(?:run\/desktop\/mnt\/host|mnt\/host|host_mnt)\/([a-z])(\/.*)?$/i.exec(source);
    if(drive)return`${drive[1]!.toUpperCase()}:${(drive[2]??"/").replaceAll("/","\\")}`;
  }else{
    const own=platform==="darwin"?source.replace(/^\/host_mnt(?=\/)/,""):source;
    if(own.startsWith("/")&&!/^\/(?:run\/desktop\/|host_mnt\/|mnt\/host\/)/.test(own))return own;
  }
  throw unknown("Docker named a folder that cannot be found on this computer.");
}

/** Every folder that a container or a Docker volume uses. Throws when that is not known completely. */
export async function containerMounts(place:DockerPlace=dockerPlace()):Promise<ContainerMount[]>{
  // From inside a container the folders of the others cannot be told apart.
  if(place.inContainer)throw unknown("This server runs in a container itself.");
  const seen=new Set<string>(),mounts:ContainerMount[]=[];let answered=false;
  for(const socket of place.sockets){
    if(!path.isAbsolute(socket)&&!socket.startsWith("//"))throw unknown("Docker runs at an address whose folders cannot be checked.");
    let real=socket;
    if(place.platform!=="win32")try{real=fs.realpathSync(socket);}catch(error){const code=(error as NodeJS.ErrnoException).code;if(code==="ENOENT")continue;throw code==="EACCES"||code==="EPERM"?denied():unknown("The socket of Docker cannot be read.");}
    if(seen.has(real))continue;seen.add(real);
    let containers:any,volumes:any,info:any;
    try{[containers,volumes,info]=await Promise.all(["/containers/json?all=1","/volumes","/info"].map(url=>read(real,url)));}
    catch(error){const code=(error as NodeJS.ErrnoException).code;if(place.platform==="win32"&&code==="ENOENT")continue;throw code==="EACCES"||code==="EPERM"?denied():code?.startsWith("FOLDER_")?error:unknown("Docker does not answer.");}
    answered=true;
    const add=(source:unknown,name:string,writable:boolean)=>{if(typeof source!=="string"||!source)throw unknown("Docker named no folder.");mounts.push({path:onThisComputer(source,place.platform),name,writable});};
    // Volumes and images of Docker Desktop lie in its own machine, not on this computer.
    const own=(source:unknown,name:string)=>{if(place.platform==="linux")add(source,name,true);};
    if(!Array.isArray(containers)||!volumes||volumes.Volumes!==null&&!Array.isArray(volumes.Volumes)||volumes.Warnings?.length)throw unknown("The answer of Docker is incomplete.");
    if(typeof info?.Containers==="number"&&info.Containers>containers.length)throw unknown("Docker did not list every container.");
    for(const container of containers){
      const name=String(container?.Names?.[0]??container?.Id??"").replace(/^\//,"").slice(0,80)||"?";
      if(!Array.isArray(container?.Mounts))throw unknown("The answer of Docker is incomplete.");
      for(const mount of container.Mounts){
        if(["tmpfs","npipe","image"].includes(mount?.Type))continue;
        if(mount?.Type==="volume"){if(mount.Source)own(mount.Source,name);}
        // Anything that is not said to be read-only may be written.
        else add(mount?.Source,name,mount?.RW!==false);
      }
    }
    for(const volume of volumes.Volumes??[]){
      const name=String(volume?.Name??"?").slice(0,80);if(volume?.Mountpoint)own(volume.Mountpoint,name);
      // A volume can stand for a folder somewhere else.
      const device=volume?.Options?.device;if(typeof device==="string"&&path.isAbsolute(device)&&!device.startsWith("/dev/"))add(device,name,true);
    }
    if(info?.DockerRootDir)own(info.DockerRootDir,"docker");
  }
  if(!answered&&place.traces.some(file=>{try{fs.lstatSync(file);return true;}catch(error){return!["ENOENT","ENOTDIR"].includes(String((error as NodeJS.ErrnoException).code));}}))throw unknown("Docker is installed but not running.");
  return mounts;
}

/** The real place; what does not exist yet is taken from the nearest folder that does. */
export function realPlace(target:string){
  const rest:string[]=[];
  for(let at=path.resolve(target);;at=path.dirname(at)){try{return path.join(fs.realpathSync(at),...rest);}catch{if(path.dirname(at)===at)return path.resolve(target);rest.unshift(path.basename(at));}}
}
export const insideFolder=(folder:string,target:string)=>{const relative=path.relative(folder,target);return relative===""||relative!==".."&&!relative.startsWith(`..${path.sep}`)&&!path.isAbsolute(relative);};
export const foldersOverlap=(left:string,right:string)=>insideFolder(left,right)||insideFolder(right,left);

/** A folder can be reached by a second path without any link in it, so the folders on the way are compared as well. */
function identities(target:string){const ids:string[]=[];for(let at=target;path.dirname(at)!==at;at=path.dirname(at))try{const stat=fs.statSync(at,{bigint:true});ids.push(`${stat.dev}:${stat.ino}`);}catch{ids.push("");}return ids;}
/** True for the folder itself and everything in it, also when it is reached by another path. */
export function liesIn(folder:string,target:string){
  const real=realPlace(folder),at=realPlace(target);if(insideFolder(real,at))return true;
  const own=identities(real)[0];return Boolean(own)&&identities(at).includes(own!);
}
/** Mounts that hold this folder, lie in it, or are the folder itself. */
export function mountsAt(folder:string,mounts:readonly ContainerMount[]){
  const real=realPlace(folder),own=identities(real);
  return mounts.filter(mount=>{const source=realPlace(mount.path);if(foldersOverlap(source,real))return true;const its=identities(source);return Boolean(its[0])&&own.includes(its[0]!)||Boolean(own[0])&&its.includes(own[0]!);});
}
