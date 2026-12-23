import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import {afterEach,describe,expect,it,vi} from "vitest";
import {DeckDatabase} from "../../src/server/db/client.js";
import {WorkerHub} from "../../src/server/worker-hub.js";
import {attachmentNotDelivered,HostAttachments} from "../../src/server/host-attachments.js";
import {promptUploads} from "../../src/server/prompt-uploads.js";
import {WorkerAttachments} from "../../src/server/desktop-worker/attachments.js";
import {DesktopWorkerClient,pairWorker} from "../../src/server/desktop-worker/client.js";
import {parseConversationUserContent} from "../../src/web/conversation-attachments.js";

const roots:string[]=[];
afterEach(()=>{vi.unstubAllEnvs();vi.useRealTimers();while(roots.length)fs.rmSync(roots.pop()!,{recursive:true,force:true,maxRetries:10,retryDelay:50});});
function folder(){const root=fs.mkdtempSync(path.join(os.tmpdir(),"host-attachments-"));roots.push(root);const uploads=path.join(root,"server","uploads"),home=path.join(root,"pc");fs.mkdirSync(uploads,{recursive:true});fs.mkdirSync(home);return{root,uploads,home};}
const put=(directory:string,name:string,value:string|Buffer)=>{const file=path.join(directory,name);fs.writeFileSync(file,value);return file;};
const sum=(value:Buffer)=>crypto.createHash("sha256").update(value).digest("hex");
/** The worker's own receiver, called without a socket. */
function direct(home:string){
  const receiver=new WorkerAttachments(home),calls:string[]=[];
  const send=async(_host:string,command:string,payload:any)=>{calls.push(command);return command.endsWith("begin")?receiver.begin(payload):command.endsWith("chunk")?receiver.chunk(payload):receiver.complete(payload);};
  return{receiver,calls,send};
}

describe("attachments for a session on another computer",()=>{
  it("copies the files there and names the copies in the prompt that is sent",async()=>{
    const {uploads,home}=folder(),big=crypto.randomBytes(1_300_000);
    const shot=put(uploads,"0a1b2c3d-화면 캡처 (1).png",big),short=put(uploads,"11111111-log",""),long=put(uploads,"11111111-log.txt","text");
    const {calls,send}=direct(home),hosts=new HostAttachments(uploads,send,async()=>true);
    const prompt=`이거 봐줘\n\n[첨부파일]\n- ${shot} (화면 캡처 (1).png)\n- ${short} (log)\n- ${long} (log.txt)`,payload={prompt,model:"m"};
    const sent=await hosts.prepare("pc",payload);
    expect(payload.prompt).toBe(prompt);expect(sent.model).toBe("m");expect(sent.prompt).not.toContain(uploads);
    const copy=(name:string)=>path.join(home,"uploads",name);
    expect(sent.prompt).toBe(`이거 봐줘\n\n[첨부파일]\n- ${copy("0a1b2c3d-화면 캡처 (1).png")} (화면 캡처 (1).png)\n- ${copy("11111111-log")} (log)\n- ${copy("11111111-log.txt")} (log.txt)`);
    expect(fs.readFileSync(copy("0a1b2c3d-화면 캡처 (1).png")).equals(big)).toBe(true);expect(fs.readFileSync(copy("11111111-log.txt"),"utf8")).toBe("text");
    expect(calls.filter(item=>item.endsWith("chunk"))).toHaveLength(4);
    calls.length=0;await hosts.prepare("pc",payload);expect(new Set(calls)).toEqual(new Set(["attachment.receive.begin"]));
  });
  it("leaves every other prompt alone, even for a worker that cannot receive files",async()=>{
    const {root,uploads,home}=folder(),{calls,send}=direct(home),hosts=new HostAttachments(uploads,send,async()=>false);
    put(path.join(root,"server"),"22222222-secret.txt","no");put(uploads,"private.txt","no");
    for(const prompt of ["plain",`${uploads}/33333333-expired.png`,`${uploads}/../22222222-secret.txt`,`${uploads}/private.txt`]){const payload={prompt};expect(await hosts.prepare("pc",payload)).toBe(payload);}
    fs.symlinkSync(path.join(root,"server","22222222-secret.txt"),path.join(uploads,"44444444-link.txt"));
    expect(promptUploads(`${uploads}/44444444-link.txt`,uploads)).toEqual([]);expect(calls).toEqual([]);
  });
  it("says so instead of sending a path the device cannot open",async()=>{
    const {uploads,home}=folder(),payload={prompt:put(uploads,"55555555-a.txt","a")};
    await expect(new HostAttachments(uploads,direct(home).send,async()=>false).prepare("pc",payload)).rejects.toMatchObject({code:"WORKER_ATTACHMENTS_UNSUPPORTED",statusCode:409});
    const failing=(code:string)=>new HostAttachments(uploads,async()=>{throw Object.assign(new Error("x"),{code});},async()=>true).prepare("pc",payload);
    expect(await failing("WORKER_TIMEOUT").catch(attachmentNotDelivered)).toBe(true);expect(await failing("HOST_OFFLINE").catch(attachmentNotDelivered)).toBe(false);
    await expect(failing("WORKER_TIMEOUT")).rejects.toMatchObject({code:"ATTACHMENT_TRANSFER_FAILED"});await expect(failing("HOST_OFFLINE")).rejects.toMatchObject({code:"HOST_OFFLINE"});
  });
  it("sends one copy when two participants start together",async()=>{
    const {uploads,home}=folder(),{calls,send}=direct(home),hosts=new HostAttachments(uploads,send,async()=>true),payload={prompt:put(uploads,"66666666-a.txt","a")};
    const [a,b]=await Promise.all([hosts.prepare("pc",payload),hosts.prepare("pc",payload)]);expect(a).toEqual(b);expect(calls).toHaveLength(3);
  });
  it("keeps a large file under the worker message limit",async()=>{
    vi.useFakeTimers({toFake:["Date","setTimeout"]});
    const {uploads}=folder(),file=path.join(uploads,"77777777-video.mp4");fs.writeFileSync(file,"");fs.truncateSync(file,501*512*1024);
    let chunks=0;const hosts=new HostAttachments(uploads,async(_host,command)=>{if(command.endsWith("begin"))return{transferId:"t"};if(command.endsWith("chunk")){chunks++;return{};}return{path:"C:\\copy"};},async()=>true);
    const done=hosts.prepare("pc",{prompt:file});
    await vi.waitFor(()=>expect(vi.getTimerCount()).toBeGreaterThan(0),{timeout:20_000});expect(chunks).toBe(500);
    await vi.advanceTimersByTimeAsync(60_000);expect((await done).prompt).toBe("C:\\copy");expect(chunks).toBe(501);
  },30_000);
});

describe("the receiving device",()=>{
  it("refuses names, sizes and content that do not match",()=>{
    const {home}=folder(),receiver=new WorkerAttachments(home),value=Buffer.from("hello"),begin=(name:string)=>receiver.begin({name,size:5,checksum:sum(value)}) as any;
    for(const name of ["../a","0a1b2c3d-../a","0a1b2c3d-a\\b","notes.md",""])expect(()=>begin(name)).toThrow(/metadata/);
    const bad=begin("0a1b2c3d-a.txt").transferId;receiver.chunk({transferId:bad,offset:0,dataBase64:Buffer.from("HELLO").toString("base64")});expect(()=>receiver.complete({transferId:bad})).toThrow(/checksum/);
    const wrong=begin("0a1b2c3d-a.txt").transferId;expect(()=>receiver.chunk({transferId:wrong,offset:3,dataBase64:"aGk="})).toThrow(/chunk/);
    begin("0a1b2c3d-a.txt");receiver.close();expect(fs.readdirSync(path.join(home,"uploads"))).toEqual([]);
    const odd=begin("0a1b2c3d-a:b?. ").transferId;receiver.chunk({transferId:odd,offset:0,dataBase64:value.toString("base64")});expect(path.basename(receiver.complete({transferId:odd}).path)).toBe("0a1b2c3d-a_b__");
  });
  it("deletes only its own files after seven days",()=>{
    const {home}=folder(),uploads=path.join(home,"uploads");fs.mkdirSync(uploads);
    const old=new Date(Date.now()-8*86400000);for(const name of ["0a1b2c3d-old.png","keep-me.txt"]){put(uploads,name,"x");fs.utimesSync(path.join(uploads,name),old,old);}put(uploads,"0a1b2c3e-new.png","x");
    const receiver=new WorkerAttachments(home);receiver.begin({name:"0a1b2c3f-a.txt",size:1,checksum:sum(Buffer.from("x"))});receiver.close();
    expect(fs.readdirSync(uploads).sort()).toEqual(["0a1b2c3e-new.png","keep-me.txt"]);
  });
});

it("a real worker connection receives the file before the prompt",async()=>{
  const {root,uploads}=folder(),home=path.join(root,"worker");vi.stubEnv("CLAUDEX_WORKHOUSE_ROOT",root);vi.stubEnv("CLAUDEX_WORKHOUSE_WORKER_HOME",home);
  const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"test.sqlite"));await db.ping();
  const hub=new WorkerHub(db,root),app=Fastify({logger:false});await app.register(fastifyWebsocket,{options:{maxPayload:1024*1024,perMessageDeflate:false}});await hub.register(app);await app.listen({host:"127.0.0.1",port:0});
  let client:DesktopWorkerClient|null=null;
  try{
    const address=app.server.address() as {port:number},paired=await pairWorker(`http://127.0.0.1:${address.port}`,hub.createPairing().code,"Studio PC");
    client=new DesktopWorkerClient();const running=client.run(),received:any[]=[];
    (client as any).tasks.command=async(command:string,payload:any)=>{received.push([command,payload.prompt]);return{status:"pending"};};
    await vi.waitFor(async()=>expect((await db.getHost(paired.hostId))?.capabilities?.commands).toContain("attachment.receive.begin"),{timeout:10_000});
    const hosts=new HostAttachments(uploads,(host,command,payload)=>hub.request(host,command,payload),async()=>true);hub.onPrompt((host,payload)=>hosts.prepare(host,payload));
    const value=crypto.randomBytes(1_100_000),file=put(uploads,"0a1b2c3d-shot.png",value),prompt=`look\n\n[Attached files]\n- ${file} (shot.png)`,copy=path.join(home,"uploads","0a1b2c3d-shot.png");
    for(const command of ["provider.task.start","provider.session.resume","provider.session.fork","provider.session.control"] as const)await hub.request(paired.hostId,command,{prompt});
    expect(received.map(item=>item[0])).toEqual(["provider.task.start","provider.session.resume","provider.session.fork","provider.session.control"]);
    for(const [,text] of received){expect(text).toContain(`- ${copy} (shot.png)`);expect(text).not.toContain(uploads);
      // A transcript read back from the device still shows the server's picture.
      expect(parseConversationUserContent(text).attachments).toEqual(parseConversationUserContent(prompt).attachments);}
    expect(fs.readFileSync(copy).equals(value)).toBe(true);
    client.stop();await running;
  }finally{client?.stop();hub.shutdown();await app.close();await db.close();}
},45_000);
