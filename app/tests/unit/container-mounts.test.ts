import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { containerMounts, dockerPlace, mountsAt, type DockerPlace } from "../../src/server/container-mounts.js";

// A small stand-in for Docker answers on a real socket.
let root:string,socket:string,server:http.Server|null,answers:Record<string,unknown>,asked:string[];
const place=(patch:Partial<DockerPlace>={}):DockerPlace=>({sockets:[socket],traces:[],platform:"linux",inContainer:false,...patch});
const bind=(Source:string,RW:unknown=true)=>({Type:"bind",Source,Destination:"/x",RW}),box=(name:string,Mounts:unknown,State="running")=>({Id:"1",Names:[`/${name}`],State,Mounts});
const listen=(handler?:http.RequestListener)=>new Promise<void>(resolve=>{server=http.createServer(handler??((request,response)=>{asked.push(`${request.method} ${request.url}`);const value=answers[request.url!];response.statusCode=value===undefined?500:200;response.end(typeof value==="string"?value:JSON.stringify(value??{}));}));server.listen(socket,resolve);});
beforeEach(()=>{root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),"mounts-")));socket=path.join(root,"d.sock");server=null;asked=[];answers={"/containers/json?all=1":[],"/volumes":{Volumes:null,Warnings:null},"/info":{Containers:0,DockerRootDir:"/var/lib/docker"}};});
afterEach(async()=>{vi.restoreAllMocks();server?.closeAllConnections();await new Promise<void>(resolve=>server?server.close(()=>resolve()):resolve());fs.rmSync(root,{recursive:true,force:true});});
const refused=(promise:Promise<unknown>,code="FOLDER_DOCKER_UNKNOWN")=>expect(promise).rejects.toMatchObject({code,statusCode:409});

describe("the folders of containers",()=>{
  it("come from running and stopped containers, volumes elsewhere and Docker's own folder, only by reading",async()=>{
    answers["/containers/json?all=1"]=[box("save",[bind("/srv/save"),bind("/srv/conf",false),bind("/srv/odd",undefined)]),box("old",[bind("/srv/old")],"exited"),box("db",[{Type:"volume",Name:"v",Source:"/data/docker/volumes/v/_data",RW:true},{Type:"tmpfs",Source:""}])];
    answers["/volumes"]={Volumes:[{Name:"far",Mountpoint:"/data/docker/volumes/far/_data",Options:{type:"none",o:"bind",device:"/srv/far"}},{Name:"net",Mountpoint:"/data/docker/volumes/net/_data",Options:{type:"nfs",device:":/share"}}],Warnings:null};answers["/info"]={Containers:3,DockerRootDir:"/data/docker"};await listen();
    const mounts=await containerMounts(place());expect(mounts).toEqual(expect.arrayContaining([{path:"/srv/save",name:"save",writable:true},{path:"/srv/conf",name:"save",writable:false},{path:"/srv/odd",name:"save",writable:true},{path:"/srv/old",name:"old",writable:true},{path:"/srv/far",name:"far",writable:true},{path:"/data/docker",name:"docker",writable:true}]));
    expect(asked.every(line=>line.startsWith("GET "))).toBe(true);
  });
  it("are not known when Docker refuses, fails or answers only in part",async()=>{
    for(const change of [()=>{answers["/containers/json?all=1"]=undefined;},()=>{answers["/containers/json?all=1"]="[{";},()=>{answers["/containers/json?all=1"]={message:"x"};},()=>{answers["/containers/json?all=1"]=[{Names:["/a"]}];},()=>{answers["/containers/json?all=1"]=[box("a",[{Type:"bind",RW:true}])];},()=>{answers["/info"]={Containers:2};},()=>{answers["/volumes"]={Volumes:[],Warnings:["driver is away"]};},()=>{answers["/containers/json?all=1"]=[box("a",[bind("/run/desktop/mnt/host/wsl/x")])];}]){
      const kept={...answers};change();if(!server)await listen();await refused(containerMounts(place()));answers=kept;
    }
    expect(await containerMounts(place())).toHaveLength(1);
  });
  it("are not known without permission, without an answer, or from inside a container",async()=>{
    await listen((_request,response)=>{response.statusCode=403;response.end("{}");});await refused(containerMounts(place()),"FOLDER_DOCKER_DENIED");
    const real=fs.realpathSync;vi.spyOn(fs,"realpathSync").mockImplementation(((file:any)=>{if(file===socket)throw Object.assign(new Error("no"),{code:"EACCES"});return real(file);}) as any);await refused(containerMounts(place()),"FOLDER_DOCKER_DENIED");vi.restoreAllMocks();
    await refused(containerMounts(place({inContainer:true})));await refused(containerMounts(place({sockets:["tcp://10.0.0.2:2375"]})));
    // A socket nobody listens on any more.
    fs.writeFileSync(path.join(root,"dead.sock"),"");await refused(containerMounts(place({sockets:[path.join(root,"dead.sock")]})));
  });
  it("are none only where Docker is not installed at all",async()=>{
    expect(await containerMounts(place())).toEqual([]);fs.writeFileSync(path.join(root,"docker"),"");await refused(containerMounts(place({traces:[path.join(root,"none"),path.join(root,"docker")]})));
    expect(dockerPlace({DOCKER_HOST:`unix://${socket}`,PATH:root},"linux")).toMatchObject({sockets:expect.arrayContaining([socket,"/var/run/docker.sock"]),traces:expect.arrayContaining([path.join(root,"docker"),"/var/lib/docker"])});
  });
  it("of Docker Desktop are translated to this computer",async()=>{
    answers["/containers/json?all=1"]=[box("a",[bind("/host_mnt/Users/me/data"),{Type:"volume",Name:"v",Source:"/var/lib/docker/volumes/v/_data",RW:true}])];await listen();expect(await containerMounts(place({platform:"darwin"}))).toEqual([{path:"/Users/me/data",name:"a",writable:true}]);
  });
  it("match a folder that is reached by a second path without a link",()=>{
    fs.mkdirSync(path.join(root,"one/data"),{recursive:true});fs.mkdirSync(path.join(root,"two/data"),{recursive:true});const real=fs.statSync,mounts=[{path:path.join(root,"one"),name:"a",writable:true}];expect(mountsAt(path.join(root,"two/data"),mounts)).toEqual([]);
    // As if "two" were the same folder, mounted a second time.
    vi.spyOn(fs,"statSync").mockImplementation(((file:any,...rest:any[])=>(real as any)(String(file).replace(`${root}/two`,`${root}/one`),...rest)) as any);expect(mountsAt(path.join(root,"two/data"),mounts)).toHaveLength(1);expect(mountsAt(path.join(root,"two"),[{...mounts[0]!,path:path.join(root,"one/data")}])).toHaveLength(1);
  });
});
