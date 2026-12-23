import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import fastifyCompress from "@fastify/compress";
import Fastify from "fastify";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {openCheckedFile,requestedRange,sendDownload} from "../../src/server/file-download.js";

const size=3*1024*1024+17,blob=crypto.randomBytes(size);
let root:string,file:string,app:ReturnType<typeof Fastify>,port:number,closed=0,read=0,version="v1",seekable=true;
const checked=(real=file)=>{const stat=fs.statSync(real);return{real,size:stat.size,device:stat.dev,inode:stat.ino};};
const until=async(check:()=>boolean)=>{for(const end=Date.now()+5_000;!check();){if(Date.now()>end)throw new Error("timed out");await new Promise(resolve=>setTimeout(resolve,10));}};
function ask(headers:Record<string,string>={},method="GET"){return new Promise<{status:number;headers:http.IncomingHttpHeaders;body:Buffer}>((resolve,reject)=>{http.request({port,host:"127.0.0.1",path:"/file",method,headers:{"accept-encoding":"gzip, deflate, br",...headers}},answer=>{const parts:Buffer[]=[];answer.on("data",part=>parts.push(part));answer.on("end",()=>resolve({status:answer.statusCode!,headers:answer.headers,body:Buffer.concat(parts)}));answer.on("error",reject);}).on("error",reject).end();});}

beforeAll(async()=>{
  root=fs.mkdtempSync(path.join(os.tmpdir(),"claudex-workhouse-file-download-"));file=path.join(root,"app.apk");fs.writeFileSync(file,blob);
  app=Fastify();await app.register(fastifyCompress,{global:true,threshold:1024,encodings:["gzip"]});
  app.get("/file",{compress:false},async(request,reply)=>{
    const opened=await openCheckedFile(checked());
    return sendDownload(request,reply,{seekable,size,version,close:()=>{closed++;return opened.close();},async*pieces(range){for await(const piece of opened.pieces(range)){read+=piece.length;yield piece;}}},'attachment; filename="app.apk"');
  });
  await app.listen({host:"127.0.0.1",port:0});port=(app.server.address() as {port:number}).port;
});
afterAll(async()=>{await app.close();fs.rmSync(root,{recursive:true,force:true});});

describe("sending a file",()=>{
  it("tells the exact size and does not compress",async()=>{
    closed=0;const answer=await ask();
    expect(answer.status).toBe(200);expect(answer.headers).toMatchObject({"content-length":String(size),"accept-ranges":"bytes",etag:'"v1"',"content-type":"application/octet-stream","cache-control":"no-store"});
    expect(answer.headers["content-encoding"]).toBeUndefined();expect(answer.body.equals(blob)).toBe(true);await until(()=>closed===1);
  });
  it("continues where a download stopped",async()=>{
    const rest=await ask({range:"bytes=1000000-","if-range":'"v1"'});
    expect(rest.status).toBe(206);expect(rest.headers).toMatchObject({"content-range":`bytes 1000000-${size-1}/${size}`,"content-length":String(size-1000000)});expect(rest.body.equals(blob.subarray(1000000))).toBe(true);
    expect((await ask({range:"bytes=5-9"})).body.equals(blob.subarray(5,10))).toBe(true);expect((await ask({range:"bytes=-7"})).body.equals(blob.subarray(-7))).toBe(true);
  });
  it("starts again when the file is another one by now",async()=>{
    version="v2";try{const answer=await ask({range:"bytes=1000000-","if-range":'"v1"'});expect(answer.status).toBe(200);expect(answer.body.length).toBe(size);}finally{version="v1";}
  });
  it("sends nothing for HEAD or for a range behind the end, and closes the file",async()=>{
    closed=0;read=0;const head=await ask({},"HEAD"),behind=await ask({range:`bytes=${size}-`});
    expect(head).toMatchObject({status:200,headers:{"content-length":String(size)}});expect(behind).toMatchObject({status:416,headers:{"content-range":`bytes */${size}`}});expect(behind.body.length).toBe(0);
    expect(read).toBe(0);expect(closed).toBe(2);
  });
  it("does not announce ranges that are expensive, but still answers them",async()=>{
    seekable=false;try{expect((await ask()).headers["accept-ranges"]).toBeUndefined();expect((await ask({range:"bytes=5-9"})).status).toBe(206);}finally{seekable=true;}
  });
  it("closes the file when the receiver goes away",async()=>{
    closed=0;const request=http.get({port,host:"127.0.0.1",path:"/file"},answer=>{answer.once("data",()=>request.destroy());});request.on("error",()=>{});await until(()=>closed===1);
  });
  it("does not send another file that took the place of the checked one",async()=>{
    const target=path.join(root,"swap.bin"),before=(fs.writeFileSync(target,"checked"),checked(target));
    fs.writeFileSync(path.join(root,"other.bin"),"another");fs.renameSync(path.join(root,"other.bin"),target);await expect(openCheckedFile(before)).rejects.toMatchObject({code:"WORKSPACE_FILE_CHANGED"});
    const linked=checked(file);fs.symlinkSync(file,path.join(root,"link"));await expect(openCheckedFile({...linked,real:path.join(root,"link")})).rejects.toMatchObject({code:"WORKSPACE_FILE_CHANGED"});
  });
  it("fails instead of ending early when the file gets shorter",async()=>{
    const target=path.join(root,"short.bin");fs.writeFileSync(target,"0123456789");const opened=await openCheckedFile(checked(target));fs.truncateSync(target,4);
    await expect((async()=>{for await(const piece of opened.pieces({start:0,end:9}))void piece;})()).rejects.toMatchObject({code:"WORKSPACE_FILE_CHANGED"});await opened.close();
  });
});

describe("the requested range",()=>{
  it.each([[undefined,null],["bytes=0-",{start:0,end:99}],["bytes=10-19",{start:10,end:19}],["bytes=90-500",{start:90,end:99}],["bytes=-10",{start:90,end:99}],["bytes=-500",{start:0,end:99}],
    ["bytes=100-","unsatisfiable"],["bytes=-0","unsatisfiable"],["bytes=9-5",null],["bytes=0-1,5-6",null],["bytes=-",null],["items=0-5",null],["bytes=0-5;x",null]])("%s",(header,range)=>{expect(requestedRange(header as string|undefined,100)).toEqual(range);});
  it("has no satisfiable part in an empty file",()=>{expect(requestedRange("bytes=0-",0)).toBe("unsatisfiable");expect(requestedRange("bytes=-5",0)).toBe("unsatisfiable");});
});
