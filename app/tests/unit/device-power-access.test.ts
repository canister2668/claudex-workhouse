import {spawn,type ChildProcess} from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {DeckDatabase} from "../../src/server/db/client.js";

// Starts the built server, so that its real sign-in and origin checks answer.
const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../.."),root=fs.mkdtempSync(path.join(os.tmpdir(),"device-power-"));
let server:ChildProcess,origin="",log="";
const post=(action:string,headers:Record<string,string>,body:unknown={})=>fetch(`${origin}/api/device-power/${action}`,{method:"POST",headers:{"content-type":"application/json","idempotency-key":crypto.randomUUID(),"x-claudex-workhouse-request":"1",origin,...headers},body:JSON.stringify(body)});
const owner={"x-claudex-workhouse-test-user":"admin@example.com"};
beforeAll(async()=>{
  const port=await new Promise<number>(resolve=>{const probe=net.createServer().listen(0,"127.0.0.1",()=>{const{port}=probe.address() as net.AddressInfo;probe.close(()=>resolve(port));});});
  origin=`http://127.0.0.1:${port}`;fs.mkdirSync(path.join(root,"config"));
  // A data folder that already has a database belongs to an owner; a new one answers 428 to everything.
  fs.mkdirSync(path.join(root,"data"));const db=new DeckDatabase(path.join(app,"src/server/db/sqlite-worker.py"),path.join(root,"data","claudex-workhouse.sqlite"));await db.ping(60_000);await db.close();
  fs.writeFileSync(path.join(root,"config","claudex-workhouse.json"),JSON.stringify({host:"127.0.0.1",port,externalOrigin:origin,allowedEmail:"admin@example.com",teamDomain:"",audience:"",authMode:"test",promptMaxLength:20000,commandTimeoutMs:15000,commandOutputLimit:2097152,claudeBinary:"runtime/claude-bin/claude"}));
  fs.writeFileSync(path.join(root,"config","projects.json"),JSON.stringify({projects:[{id:"p",name:"P",path:root}]}));
  const inherited=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith("CLAUDEX_")&&key!=="VITEST"&&key!=="NODE_ENV"));
  server=spawn(process.execPath,["dist-server/index.js"],{cwd:app,env:{...inherited,HOME:root,CLAUDEX_WORKHOUSE_APP_ROOT:path.dirname(app),CLAUDEX_WORKHOUSE_DATA_ROOT:root,CLAUDEX_WORKHOUSE_AUTH_MODE:"test",CLAUDEX_WORKHOUSE_TEST_MODE:"1",CLAUDEX_WORKHOUSE_ALLOWED_EMAIL:"admin@example.com",CLAUDEX_WORKHOUSE_HOST:"127.0.0.1",CLAUDEX_WORKHOUSE_PORT:String(port),CLAUDEX_WORKHOUSE_EXTERNAL_ORIGIN:origin},stdio:["ignore","pipe","pipe"]});
  for(const stream of [server.stdout!,server.stderr!])stream.on("data",data=>{log=(log+data).slice(-4000);});
  for(const end=Date.now()+110_000;;){
    if(await fetch(`${origin}/api/health/live`).then(answer=>answer.ok,()=>false))return;
    if(server.exitCode!==null||Date.now()>end)throw new Error(`The server did not start: ${log}`);
    await new Promise(resolve=>setTimeout(resolve,300));
  }
},120_000);
afterAll(async()=>{if(server?.exitCode===null){const gone=new Promise(resolve=>server.once("exit",resolve));server.kill("SIGTERM");const timer=setTimeout(()=>server.kill("SIGKILL"),8_000);await gone;clearTimeout(timer);}fs.rmSync(root,{recursive:true,force:true});},20_000);

describe.each(["wake","sleep"])("the %s request",action=>{
  const body=action==="sleep"?{confirm:true}:{};
  it("is refused without a signed-in user",async()=>{for(const headers of [{},{"x-claudex-workhouse-test-user":"other@example.com"}] as Array<Record<string,string>>)expect([401,403]).toContain((await post(action,headers,body)).status);});
  it("is refused from another site",async()=>{for(const headers of [{origin:"https://evil.example"},{"sec-fetch-site":"cross-site"},{"x-claudex-workhouse-request":""}] as Array<Record<string,string>>)expect((await post(action,{...owner,...headers},body)).status).toBe(403);});
  it("takes no address or command, and needs saved settings",async()=>{
    expect((await post(action,owner,{...body,mac:"02:00:00:00:00:01"})).status).toBe(400);
    const answer=await post(action,owner,body);expect(answer.status).toBe(409);expect(await answer.json()).toMatchObject({code:"DEVICE_POWER_UNCONFIGURED"});
  });
});
