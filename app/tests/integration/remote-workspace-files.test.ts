import { ensureWorkContainer, workRoot } from "../../src/server/work-folders.js";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {DeckDatabase} from "../../src/server/db/client.js";
import {WorkerHub} from "../../src/server/worker-hub.js";
import {workerFolder} from "../../src/server/folder-sync-worker.js";
import {RemoteWorkspaceFiles} from "../../src/server/remote-workspace-files.js";
import {DesktopWorkerClient,pairWorker} from "../../src/server/desktop-worker/client.js";
import {loadWorkerConfig,saveWorkerConfig} from "../../src/server/desktop-worker/config.js";
import {addRoot,workspaceCommand} from "../../src/server/desktop-worker/workspaces.js";
import type {WorkerCommand} from "../../src/server/worker-protocol.js";

// A real Worker connected to a real hub: the reads must work with what Workers
// already installed on PCs understand, and stay inside the workspace.
const jpeg=(size:number)=>Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(size-4,7)]);
const webp=Buffer.from("RIFF0000WEBP"),webpUrl=`data:image/webp;base64,${webp.toString("base64")}`;
let base:string,root:string,hub:WorkerHub,db:DeckDatabase,app:ReturnType<typeof Fastify>,client:DesktopWorkerClient,running:Promise<void>,files:RemoteWorkspaceFiles,workspace:{id:string;hostId:string};
const sent:WorkerCommand[]=[];
const until=async(check:()=>boolean)=>{const end=Date.now()+10_000;while(!check()){if(Date.now()>end)throw new Error("condition timed out");await new Promise(resolve=>setTimeout(resolve,25));}};
const put=(name:string,value:string|Buffer)=>{const target=path.join(root,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,value);};
const read=(name:string,limit=20*1024*1024)=>files.read(workspace,name,limit,()=>Object.assign(new Error("too large"),{code:"TOO_LARGE"}));
const idOf=async(name:string)=>(await hub.request(workspace.hostId,"workspace.files.resolve",{workspaceId:workspace.id,path:name,pathBase:"workspace"}) as any).entry.id as string;

beforeAll(async()=>{
  fs.mkdirSync(path.resolve("../data"),{recursive:true});base=fs.mkdtempSync(path.join(path.resolve("../data"),"claudex-workhouse-remote-files-"));
  vi.stubEnv("CLAUDEX_WORKHOUSE_ROOT",base);vi.stubEnv("CLAUDEX_WORKHOUSE_WORKER_HOME",path.join(base,"worker"));
  db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(base,"test.sqlite"));await db.ping();hub=new WorkerHub(db,base);
  app=Fastify({logger:false});await app.register(fastifyWebsocket,{options:{maxPayload:1024*1024,perMessageDeflate:false}});await hub.register(app);await app.listen({host:"127.0.0.1",port:0});
  const url=`http://127.0.0.1:${(app.server.address() as any).port}`,paired=await pairWorker(url,hub.createPairing().code,"PC"),projects=path.join(base,"projects");fs.mkdirSync(projects);
  const config=loadWorkerConfig(),folder=addRoot(config,projects,"Projects"),made=await workspaceCommand(config,"workspace.create",{rootId:folder.id,projectId:"p",folderName:"apk",mode:"empty"},paired.hostId) as any;saveWorkerConfig(config);
  root=made.workspace.canonicalPath;workspace={id:made.workspace.id,hostId:paired.hostId};
  client=new DesktopWorkerClient();running=client.run();await until(()=>hub.isOnline(paired.hostId));
  files=new RemoteWorkspaceFiles((hostId,command,payload)=>{sent.push(command);return hub.request(hostId,command,payload);},async hostId=>((await db.getHost(hostId))?.capabilities as any)?.commands??null);
  put("../secret.webp",webp);
},60_000);
afterAll(async()=>{client?.stop();await running;hub?.shutdown();await app?.close();await db?.close();vi.unstubAllEnvs();fs.rmSync(base,{recursive:true,force:true});});

describe("files of a PC Worker workspace",()=>{
  it("reads an image larger than one piece, and does not send an unchanged one twice",async()=>{
    const value=jpeg(700*1024);put("img/01/book.jpg",value);
    expect((await read("img/01/book.jpg")).value.equals(value)).toBe(true);
    sent.length=0;expect(await read("img/01/book.jpg")).toMatchObject({name:"book.jpg",relativePath:"img/01/book.jpg"});
    expect(sent).toEqual(["workspace.files.download.prepare","workspace.files.download.cancel"]);
    const next=jpeg(300*1024);put("img/01/book.jpg",next);expect((await read("img/01/book.jpg")).value.equals(next)).toBe(true);
  });
  it("asks for the next pieces before the last one arrived, and never for many more than were taken",async()=>{
    const value=crypto.randomBytes(3*1024*1024+5),piece=256*1024;put("app.apk",value);
    const asked:number[]=[];let waiting=0,most=0;
    const counted=new RemoteWorkspaceFiles(async(hostId,command,payload)=>{if(!command.endsWith(".chunk"))return hub.request(hostId,command,payload);asked.push((payload as any).offset);most=Math.max(most,++waiting);try{return await hub.request(hostId,command,payload);}finally{waiting--;}},async()=>null);
    const taken:Buffer[]=[],file=await counted.open(workspace,"app.apk");for await(const part of counted.pieces(workspace,file))taken.push(part);
    expect(Buffer.concat(taken).equals(value)).toBe(true);expect(asked).toEqual(Array.from({length:13},(_,index)=>index*piece));expect(most).toBe(4);
    // The receiver takes one piece and then nothing: the PC stops reading too, and closes the file when told.
    asked.length=0;const slow=await counted.open(workspace,"app.apk"),pieces=counted.pieces(workspace,slow);await pieces.next();await new Promise(resolve=>setTimeout(resolve,200));expect(asked).toHaveLength(4);
    await pieces.return(undefined);expect((client as any).downloads.size).toBe(1);await counted.cancel(workspace,slow.transferId);expect((client as any).downloads.size).toBe(0);
  });
  it("shares the pieces in flight between the downloads of one PC, and still answers other commands",async()=>{
    const value=crypto.randomBytes(2*1024*1024);put("one.apk",value);let waiting=0,most=0;
    const counted=new RemoteWorkspaceFiles(async(hostId,command,payload)=>{if(!command.endsWith(".chunk"))return hub.request(hostId,command,payload);most=Math.max(most,++waiting);try{return await hub.request(hostId,command,payload);}finally{waiting--;}},async()=>null);
    const open=await Promise.all([1,2,3,4].map(()=>counted.open(workspace,"one.apk"))),runs=open.map(file=>counted.pieces(workspace,file)),first=await Promise.all(runs.map(run=>run.next()));most=0;
    const rest=Promise.all(runs.map(async(run,index)=>{const parts=[first[index]!.value as Buffer];for await(const part of run)parts.push(part);return Buffer.concat(parts);}));
    await hub.request(workspace.hostId,"workspace.files.resolve",{workspaceId:workspace.id,path:"one.apk",pathBase:"workspace"});
    for(const received of await rest)expect(received.equals(value)).toBe(true);expect(most).toBeLessThanOrEqual(8);
  });
  it("cuts a range out of the file, and refuses pieces that are not what was asked for",async()=>{
    const value=crypto.randomBytes(900*1024);put("part.apk",value);const take=async(start:number,end:number)=>{const file=await files.open(workspace,"part.apk"),parts:Buffer[]=[];for await(const part of files.pieces(workspace,file,{start,end}))parts.push(part);await files.cancel(workspace,file.transferId);return Buffer.concat(parts);};
    for(const[start,end]of[[300_000,value.length-1],[262_143,262_144],[0,0],[262_144,524_287]] as const)expect((await take(start,end)).equals(value.subarray(start,end+1))).toBe(true);
    const wrong=(change:(part:any)=>object)=>{const altered=new RemoteWorkspaceFiles(async()=>change({offset:0,dataBase64:"AAAA",done:true}),async()=>null);return altered.pieces(workspace,{transferId:crypto.randomUUID(),size:3}).next();};
    expect((await wrong(part=>part)).value).toEqual(Buffer.alloc(3));
    for(const change of [{offset:1},{done:false},{dataBase64:"AAA="},{dataBase64:"AA A"},{dataBase64:"AAAAAAAA"},{dataBase64:"AA-_"},{dataBase64:""}])await expect(wrong(part=>({...part,...change}))).rejects.toMatchObject({code:"WORKER_FILE_INVALID"});
  });
  it("says why a file cannot be read",async()=>{
    put("large.jpg",jpeg(64));fs.mkdirSync(path.join(root,"folder"),{recursive:true});fs.symlinkSync(path.join(root,"../secret.webp"),path.join(root,"link.webp"));fs.symlinkSync(path.dirname(root),path.join(root,"up"));
    await expect(read("none.jpg")).rejects.toMatchObject({code:"WORKSPACE_FILE_NOT_FOUND",statusCode:404});
    await expect(read("large.jpg",63)).rejects.toMatchObject({code:"TOO_LARGE"});
    await expect(read("folder")).rejects.toMatchObject({code:"WORKSPACE_FILE_EXPECTED",statusCode:400});
    await expect(read("../secret.webp")).rejects.toMatchObject({code:"WORKSPACE_FILE_PATH_ESCAPE",statusCode:403});
    await expect(read("up/secret.webp")).rejects.toMatchObject({code:"WORKSPACE_FILE_PATH_ESCAPE",statusCode:403});
    await expect(read("link.webp")).rejects.toMatchObject({code:"WORKSPACE_FILE_SYMLINK",statusCode:403});
    await expect(read(path.join(root,"large.jpg"))).rejects.toMatchObject({code:"INVALID_WORKSPACE_FILE_PATH",statusCode:400});
  });
  it("puts an HTML page together with the styles, scripts and pictures around it",async()=>{
    put("m/index.html","<!doctype html><link rel=stylesheet href=\"css/a.css\"><img src=\"img/a.webp\"><img src=\"../shared/b%20c.webp\"><script src=\"app.js\"></script>");
    put("m/css/a.css","body{background:url(../img/bg.webp)}");put("m/app.js","const f=n=>`img/face_${n}.webp`;");
    for(const name of ["m/img/a.webp","m/img/bg.webp","m/img/face_x.webp","shared/b c.webp"])put(name,webp);
    const run=await files.readHtmlRun(workspace,await idOf("m/index.html"));
    expect(run.relativePath).toBe("m/index.html");expect(run.html.match(new RegExp(`<img src="${webpUrl}">`,"g"))).toHaveLength(2);
    expect(Buffer.from(/href="data:text\/css;charset=utf-8;base64,([^"]+)"/.exec(run.html)![1]!,"base64").toString()).toContain(`url(${webpUrl})`);
    expect(run.html).toContain(`"img/face_x.webp":"${webpUrl}"`);
    const preview=await files.readHtmlPreview(workspace,await idOf("m/index.html"),false,["img/a.webp","none.webp"]);
    expect(preview).toMatchObject({relativePath:"m/index.html",images:{"img/a.webp":webpUrl}});expect(Object.keys(preview.images)).toHaveLength(1);expect(preview.revision).toMatch(/^[a-f0-9]{64}$/);
  });
  it("never fetches secrets, links, disguised files or anything outside for a page",async()=>{
    put(".env","TOKEN=1");put("m/fake.webp","secret");put("m/real/x.webp",webp);fs.symlinkSync(path.join(root,"m/real"),path.join(root,"m/linked"));fs.symlinkSync(path.join(root,"../secret.webp"),path.join(root,"m/l.webp"));
    put("m/evil.html","<img src='fake.webp'><img src='l.webp'><img src='linked/x.webp'><img src='../../secret.webp'><script src='../.env'></script><script>x=`../../${1}`;y=`../.git/${1}`</script>");
    sent.length=0;const run=await files.readHtmlRun(workspace,await idOf("m/evil.html"));
    expect(run.html).not.toContain("data:image/webp");expect(run.html).not.toContain("data:text/javascript");expect(run.html).toContain("})({});");
    expect(sent.filter(command=>command==="workspace.files.download.prepare")).toHaveLength(4);
  });
  it("keeps the size, type and sensitive-file checks of local pages",async()=>{
    put("big.html","x".repeat(5*1024*1024+1));put("note.txt","x");put("secrets.html","<p>x</p>");put("latin.html",Buffer.from([0xff,0xfe]));
    await expect(files.readHtmlRun(workspace,await idOf("big.html"))).rejects.toMatchObject({code:"HTML_PREVIEW_TOO_LARGE",errorParams:{limit:"5 MiB"}});
    await expect(files.readHtmlRun(workspace,await idOf("note.txt"))).rejects.toMatchObject({code:"HTML_PREVIEW_EXTENSION_REQUIRED"});
    await expect(files.readHtmlRun(workspace,await idOf("secrets.html"))).rejects.toMatchObject({code:"HTML_PREVIEW_SENSITIVE_CONFIRMATION_REQUIRED"});
    expect((await files.readHtmlRun(workspace,await idOf("secrets.html"),true)).html).toContain("<p>x</p>");
    await expect(files.readHtmlRun(workspace,await idOf("latin.html"))).rejects.toMatchObject({code:"HTML_PREVIEW_INVALID_UTF8"});
    await expect(files.readHtmlRun(workspace,"forged.id")).rejects.toThrow();
  });
  it("does not drop a Worker for the many answers a large gallery needs",async()=>{
    put("small.jpg",jpeg(100));for(let round=0;round<13;round++)await Promise.all(Array.from({length:50},()=>read("small.jpg")));
    expect(hub.isOnline(workspace.hostId)).toBe(true);
  },30_000);
  it("answers instead of failing when the Worker is too old",async()=>{
    const refuse=async()=>{throw Object.assign(new Error("Worker command failed."),{code:"WORKER_COMMAND_FAILED"});};
    const old=new RemoteWorkspaceFiles((hostId,command,payload)=>command.includes(".download.")?refuse():hub.request(hostId,command,payload),async()=>["workspace.files.read"]);
    await expect(old.read(workspace,"small.jpg",1000,()=>new Error())).rejects.toMatchObject({code:"WORKER_FILES_UNSUPPORTED",statusCode:409});
    const silent=new RemoteWorkspaceFiles(refuse,async()=>null);
    await expect(silent.read(workspace,"small.jpg",1000,()=>new Error())).rejects.toMatchObject({code:"WORKER_FILES_UNSUPPORTED"});
  });
  it("lists the work folders of its own workspace and refuses a path from outside",async()=>{
    ensureWorkContainer(root);fs.mkdirSync(path.join(workRoot(root),"claude_x"));
    expect(((await db.getHost(workspace.hostId))?.capabilities as any).commands).toContain("workspace.leftovers");
    expect(await hub.request(workspace.hostId,"workspace.leftovers",{workspaceId:workspace.id,operation:"list",existing:true})).toMatchObject({available:true,entries:[{kind:"work",name:"work/claude_x",path:path.join(workRoot(root),"claude_x")}],existing:{basis:"names"}});
    await expect(hub.request(workspace.hostId,"workspace.leftovers",{workspaceId:"other",operation:"list"})).rejects.toThrow();
  });
  it("copies a folder in pieces the Worker does not keep",async()=>{
    put("moved.bin",crypto.randomBytes(700*1024));
    const folder=workerFolder(workspace.id,(command,payload,timeout)=>hub.request(workspace.hostId,command,payload,undefined,timeout)),scan=await folder.scan();
    expect(scan.files.get("moved.bin")?.size).toBe(700*1024);expect(scan.skipped.secrets).toContain(".env");
    let offset=0,pieces=0;while(offset<700*1024){const[part]=await folder.read([{path:"moved.bin",offset,length:480*1024}]);if(!part||"code" in part)throw new Error("no piece");offset+=part.data.length;pieces++;}
    expect(pieces).toBe(2);expect(await folder.read([{path:".env",offset:0,length:10}])).toEqual([{code:"NOT_ALLOWED"}]);
    expect(JSON.stringify([...(client as any).receipts.values()])).not.toContain("moved.bin");
    await expect(hub.request(workspace.hostId,"workspace.sync.scan",{workspaceId:"other"})).rejects.toThrow();
  });
  it("reports a PC that is off, for images and for pages",async()=>{
    const page=await idOf("m/index.html");client.stop();await running;await until(()=>!hub.isOnline(workspace.hostId));
    await expect(read("img/01/book.jpg")).rejects.toMatchObject({code:"HOST_OFFLINE",statusCode:503});
    await expect(files.readHtmlRun(workspace,page)).rejects.toMatchObject({code:"HOST_OFFLINE",statusCode:503});
  });
});
