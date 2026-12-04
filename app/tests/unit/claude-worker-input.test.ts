import {afterEach,describe,expect,it} from "vitest";
import fs from "node:fs";
import path from "node:path";
import {spawn} from "node:child_process";
import {readStreamEvents} from "../../src/server/stream-events.js";
const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
async function run(prompt:string,script:string,mode="new"){
  const root=fs.mkdtempSync(path.join(process.cwd(),".claude-input-"));roots.push(root);
  const statePath=path.join(root,"data/claude-jobs/test.json"),fake=path.join(root,"claude.mjs"),argvPath=path.join(root,"argv.json");
  fs.mkdirSync(path.dirname(statePath),{recursive:true});
  fs.writeFileSync(fake,`#!${process.execPath}\nimport fs from 'node:fs';\nfs.writeFileSync(${JSON.stringify(argvPath)},JSON.stringify(process.argv.slice(2)));\n${script}`);fs.chmodSync(fake,0o700);
  const env={...process.env};for(const key of Object.keys(env))if(key.startsWith("CLAUDEX_WORKHOUSE_"))delete env[key];
  const child=spawn(process.execPath,[path.resolve("dist-server/claude-worker.js"),statePath,"claude:test",fake,mode,root,"test",":read-only","default","default","default",mode==="new"?"":"11111111-1111-4111-8111-111111111111",prompt],{env,stdio:"ignore"});
  await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>{child.kill("SIGKILL");reject(new Error("worker timeout"));},10000);child.once("error",error=>{clearTimeout(timer);reject(error);});child.once("close",()=>{clearTimeout(timer);resolve();});});
  return {argv:JSON.parse(fs.readFileSync(argvPath,"utf8")),state:JSON.parse(fs.readFileSync(statePath,"utf8")),events:readStreamEvents(root,"claude:test").events};
}
describe("Claude prompt and failure transport",()=>{
  it.each(["/compact", "/compact 변경한 파일 위주로 요약해줘"])("preserves native command input: %s",async prompt=>{
    const {argv,state,events}=await run(prompt,'console.log(JSON.stringify({type:"result",is_error:false,result:"ok"}));',"resume");
    expect(argv.slice(-2)).toEqual(["--",prompt]);
    expect(state).toMatchObject({status:"completed",result:"Context compacted."});
    expect(events.some(event=>event.type==="context_compaction")).toBe(true);
  });
  it.each(["new","resume","fork"])("preserves leading options and multiline prompts in %s",async mode=>{
    const prompt='-3::hat::도 반영해줘\n--model fake "quoted"';
    const result=await run(prompt,'console.log(JSON.stringify({type:"result",is_error:false,result:"ok"}));',mode);
    expect(result.argv.slice(-2)).toEqual(["--",prompt]);expect(result.state.status).toBe("completed");
  });
  it("reports sanitized stderr in state and terminal event",async()=>{
    const {state,events}=await run("hello",'process.stderr.write("No conversation found with session ID: missing\\nAuthorization: Bearer private-value\\n");process.exitCode=1;');
    expect(state.error).toContain("Claude exited with code 1: No conversation found");
    expect(state.error).toContain("[REDACTED]");expect(state.error).not.toContain("private-value");
    expect(events.find(event=>event.type==="task_failed")?.content).toBe(state.error);
  });
  it("prefers structured failure over unrelated stderr",async()=>{
    const {state}=await run("hello",'console.error("warning");console.log(JSON.stringify({type:"result",is_error:true,errors:["Request rejected"]}));process.exitCode=1;');
    expect(state.error).toBe("Claude exited with code 1: Request rejected");
  });
  it("retains fallback for silent failures",async()=>{
    const {state}=await run("hello",'process.exitCode=1;');expect(state.error).toBe("Claude exited with code 1");
  });
});
