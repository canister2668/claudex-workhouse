import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {afterEach,describe,expect,it} from "vitest";
import {isLongJob} from "../../src/server/build-command.js";
import {BuildLogParser} from "../../src/server/build-log.js";
import {buildSnapshotSchema,BuildWatcher,commandLogFiles,commandMentions,type WatchedTask} from "../../src/server/build-watch.js";
import {BuildStore,normalizeBuildRecords} from "../../src/server/build-store.js";
import {StreamSpool} from "../../src/server/stream-events.js";

const roots:string[]=[];
afterEach(()=>{while(roots.length)fs.rmSync(roots.pop()!,{recursive:true,force:true});});
const folder=()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),"build-watch-"));roots.push(root);return root;};
const read=(text:string,command="")=>{const parser=new BuildLogParser(command);parser.feed(text,1_000);return parser;};

describe("numbers a log prints",()=>{
  it.each([
    ["[ 458/898  0s] CXX a.o\n","compile",458,898,51],["\u001b[2K[12/40] Linking x\r","compile",12,40,30],
    ["#9 [build 7/12] RUN make\n","image",7,12,58],["Step 3/8 : COPY . .\n","image",3,8,37],
    ["<---------> 64% EXECUTING [38s]\n","gradle",null,null,64],["  1,234,567  37%   10.00MB/s    0:00:12\n","transfer",null,null,37],
    ["[ 37%] Building CXX object a.o\n","compile",null,null,37],["Building [=====>   ] 45/120: serde\n","compile",45,120,37]
  ] as const)("%j",(text,stage,current,total,percent)=>{
    const parser=read(text);expect(parser.view(1_000,"running").at(-1)?.key).toBe(stage);
    expect([parser.current,parser.total,parser.percent]).toEqual([current,total,percent]);
  });
  it("reads a robocopy percentage only from robocopy",()=>{expect(read(" 37%\n","robocopy a b /E").percent).toBe(37);expect(read(" 37%\n","make").percent).toBeNull();});
  it("gives no percentage when the log has no numbers",()=>{const parser=read("Converting managed assemblies\n");expect(parser.percent).toBeNull();expect(parser.latestLine).toBe("Converting managed assemblies");});
  it("rejects impossible counts",()=>expect(read("[9/3] x\n").percent).toBeNull());
  it("walks the Unity stages in order",()=>{
    const parser=new BuildLogParser("Unity.exe -batchmode -quit");const keys=()=>parser.view(9_000,"running").map(item=>`${item.key}:${item.state}`);
    expect(keys()).toEqual(["prepare:next","il2cpp:next","compile:next","package:next","sign:next"]);
    parser.feed("Refreshing assets\n",1_000);parser.feed("Starting: il2cpp.exe --convert\n",3_000);parser.feed("[ 10/898  0s] C_Android_arm64\n",6_000);
    expect(keys()).toEqual(["prepare:done","il2cpp:done","compile:now","package:next","sign:next"]);
    expect(parser.view(9_000,"running").map(item=>item.durationMs)).toEqual([2_000,3_000,3_000,null,null]);
    expect(parser.view(9_000,"failed").map(item=>item.state)).toEqual(["done","done","failed"]);
  });
  it("keeps the first error and hides secrets",()=>{
    const parser=read("0 errors\nwarning: error: maybe\nBridge.cpp:214:18: error: no member named 'x'\nother error: later\ntoken=ghp_abcdefghijklmnopqrstuvwxyz0123456789AB\n");
    expect(parser.errorLine).toContain("no member named 'x'");expect(parser.latestLine).not.toContain("abcdefghijklmnop");
  });
  it("reads the format agents write",()=>{
    const parser=read("@title 게임 빌드\n@host PC\n@steps 변환 | 컴파일 | 묶기\n@step 컴파일\n@progress 3/12 core.cpp\n");
    expect(parser).toMatchObject({title:"게임 빌드",host:"PC",current:3,total:12,percent:25,latestLine:"core.cpp",outcome:null});
    expect(parser.view(2_000,"running").map(item=>[item.label,item.state])).toEqual([["변환","done"],["컴파일","now"],["묶기","next"]]);
    parser.feed("@fail 서명 키 없음\n",3_000);expect(parser).toMatchObject({outcome:"failed",errorLine:"서명 키 없음"});
  });
});

it("follows builds and copies, not commands that only mention them",()=>{
  for(const command of ["pnpm build","cd app && sh scripts/pc-build.sh build","rsync -a a b","Unity -batchmode -quit","ssh box 'cd x && ./gradlew assembleRelease'","ninja -C out"])expect(isLongJob(command),command).toBe(true);
  for(const command of ["grep -n 'pnpm build' package.json","cat build.sh","git log --grep build","ls","cat > a.md <<'E'\npnpm build\nE"])expect(isLongJob(command),command).toBe(false);
});
it("finds log files and the device only where the command really names them",()=>{
  const root=folder();fs.writeFileSync(path.join(root,"build.sh"),"ssh -F cfg studio-pc 'make'\n");fs.writeFileSync(path.join(root,"local.sh"),"make\n");
  expect(commandLogFiles("cd sub && make > out.log 2>&1 | tee -a 'b c.log'","/w")).toEqual(["/w/sub/out.log","/w/sub/b c.log"]);
  expect(commandLogFiles("Unity -logFile - ; make > $HOME/x 2>/dev/null","/w")).toEqual([]);
  expect(commandMentions("./build.sh",root,["studio-pc"])).toEqual(["studio-pc"]);expect(commandMentions("./local.sh",root,["studio-pc"])).toEqual([]);expect(commandMentions("ssh studio-pc2 make",root,["studio-pc"])).toEqual([]);
});

function session(provider:"claude"|"codex"="claude"){
  const root=folder(),temp=path.join(root,"temp"),cwd=path.join(root,"work"),output=path.join(temp,"claude-1000","-work","s1","tasks");for(const directory of [output,cwd])fs.mkdirSync(directory,{recursive:true});
  const spool=new StreamSpool(root,"t",provider),watcher=new BuildWatcher(root),task:WatchedTask={id:"t",active:true,sessionId:"s1",cwd,tempDir:temp,progressFile:path.join(temp,"progress.log")};
  return{root,temp,cwd,output,spool,watcher,task,see:(now=Date.now(),change:Partial<WatchedTask>={})=>watcher.update([{...task,...change}],now)[0]};
}
describe("a running task",()=>{
  it("is read live from Claude Code's output file and ends with its exit code",()=>{
    const {spool,see,output}=session();spool.append({type:"command_started",content:"ninja -C out",itemId:"a"});
    expect(see()).toMatchObject({status:"running",percent:null});
    fs.writeFileSync(path.join(output,"b1.output"),"[1/4] a\n");expect(see()).toMatchObject({current:1,total:4,percent:25});
    fs.appendFileSync(path.join(output,"b1.output"),"[3/4] b\nx.cpp:1: error: bad\n");expect(see()).toMatchObject({percent:75,errorLine:null});
    spool.append({type:"command_completed",content:"…",itemId:"a",metadata:{exitCode:1}});
    const done=see();expect(done).toMatchObject({status:"failed",errorLine:"x.cpp:1: error: bad"});expect(buildSnapshotSchema.safeParse(done).success).toBe(true);
  });
  it("is read from the events Codex streams",()=>{
    const {spool,see}=session("codex");spool.append({type:"command_started",content:"ninja",metadata:{command:["ninja","-C","out"]},itemId:"a"});spool.append({type:"command_output",content:"[2/4] a\n",itemId:"a"});
    expect(see()).toMatchObject({percent:50});spool.append({type:"command_completed",content:"",itemId:"a",metadata:{exitCode:0}});expect(see()).toMatchObject({status:"completed",percent:null});
  });
  it("keeps following a build that moved to the background",()=>{
    const {spool,see,output,task,watcher}=session();spool.append({type:"command_started",content:"pnpm build",itemId:"a"});spool.append({type:"command_completed",content:"Command running in background with ID: bg7. Output is being written to: x",itemId:"a",metadata:{exitCode:0}});
    fs.writeFileSync(path.join(output,"other.output"),"[1/2] no\n");fs.writeFileSync(path.join(output,"bg7.output"),"[9/10] yes\n");
    expect(see()).toMatchObject({status:"running",percent:90});expect(watcher.update([{...task,active:false}])).toEqual([]);
  });
  it("reads a log inside the workspace and refuses one outside",()=>{
    const {root,spool,see,cwd}=session("codex");spool.append({type:"command_started",content:"make -s > build.log 2> ../outside.log",itemId:"m"});spool.append({type:"command_started",content:"ninja > build.log 2> ../outside.log",itemId:"a"});
    fs.writeFileSync(path.join(root,"outside.log"),"[8/8] no\n");see();fs.writeFileSync(path.join(cwd,"build.log"),"[1/5] yes\n");
    expect(see()).toMatchObject({current:1,total:5});
  });
  it("shows what an agent writes itself, and only calls it finished when told",()=>{
    const {see,task}=session();expect(see()).toBeUndefined();fs.writeFileSync(task.progressFile!,"@title 변환\n@progress 1/2\n");expect(see()).toMatchObject({title:"변환",percent:50,status:"running"});
    fs.appendFileSync(task.progressFile!,"@done\n");expect(see()).toMatchObject({status:"completed"});expect(see(Date.now()+11*60_000)).toBeUndefined();
  });
  it("drops an unfinished build when the turn ends",()=>{const {spool,see}=session();spool.append({type:"command_started",content:"pnpm build",itemId:"a"});expect(see()).toBeDefined();expect(see(Date.now(),{active:false})).toBeUndefined();});
});

it("estimates only from earlier successful runs and compares the two computers",()=>{
  const saved:any[]=[],store=new BuildStore({},value=>saved.push(structuredClone(value))),place=(onDevice:boolean)=>({hostId:"local",workspaceId:"w",onDevice});
  const build=(id:string,status:"running"|"completed"|"failed",durationMs:number)=>({id,taskId:"t",key:"make",title:null,tool:"Make",host:null,status,stages:[],current:null,total:null,percent:null,detail:null,latestLine:"",errorLine:null,startedAt:new Date(1_000).toISOString(),finishedAt:status==="running"?null:new Date(10_000).toISOString(),durationMs,mentions:["studio-pc"]});
  const row=(onDevice:boolean,...args:Parameters<typeof build>)=>{store.put(build(...args),place(onDevice),10_000);return store.list(10_000)[0];};
  expect(row(true,"1","running",20_000)).toMatchObject({etaMs:null,savedMs:null});
  row(false,"2","completed",600_000);row(false,"2","completed",600_000);row(true,"3","failed",9_000);expect(saved).toHaveLength(1);
  const fast=row(true,"4","completed",60_000);expect(fast).toMatchObject({savedMs:540_000});expect(fast).not.toHaveProperty("mentions");expect(fast).not.toHaveProperty("key");
  expect(row(true,"5","running",20_000).etaMs).toBe(40_000);expect(row(true,"5","running",70_000).etaMs).toBeNull();
  expect(store.list(40_000)).toEqual([]);expect(normalizeBuildRecords({a:{device:[1,"x",-2],local:null}})).toEqual({a:{device:[1],local:[],at:0}});
});
