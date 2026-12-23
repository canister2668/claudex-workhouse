import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {afterEach,describe,expect,it,vi} from "vitest";
import {safeError} from "../../src/server/desktop-worker/client.js";
import {missingRuntimeFault,resolveProviderBinary} from "../../src/server/desktop-worker/provider-binary.js";
import {capabilityError,providerCapabilities,workerRuntimePaths} from "../../src/server/desktop-worker/provider-adapters.js";
import {workerMessageSchema} from "../../src/server/worker-protocol.js";
import {discoverWindowsProvider} from "../../src/server/windows/provider-discovery.js";
import {workerProviderBinary} from "../../src/server/desktop-worker/tasks.js";
import type {WorkerConfig} from "../../src/server/desktop-worker/config.js";

const config=(overrides:Partial<WorkerConfig>={}):WorkerConfig=>({
  schemaVersion:1,serverUrl:null,hostId:"local",credential:null,credentialVersion:0,entryKey:"k",
  roots:[],workspaces:[],tasks:[],claudeBinary:"claude",codexBinary:"codex",...overrides
});

const record=(verifiedPath:string|null,lastError:string|null=null)=>({
  selectedPath:null,verifiedPath,source:"official-cli" as const,interfaceKind:"cli" as const,
  version:"1.2.3",verifiedAt:"2026-08-14T00:00:00.000Z",lastError
});

// Everything a machine decides (PATH, home folder, which files exist) is pinned.
const machine=(files:string[],environment:NodeJS.ProcessEnv={},extra={})=>({environment,homeDir:"/home/t",wsl:false,isExecutable:(file:string)=>files.includes(file),listDirectory:()=>[] as string[],...extra});
const windows=(files:string[],environment:NodeJS.ProcessEnv={})=>machine(files,environment,{homeDir:"C:\\Users\\t"});

/** The managed-CLI status a Windows user reads and the executable a Worker
 * task launches must be the same value. */
describe("Worker provider binary resolution",()=>{
  it("uses the verified Windows path over the configured fallback",()=>{
    const value=config({claudeBinary:"claude",providerBinaries:{claude:record("C:\\Users\\t\\.local\\bin\\claude.exe")}});
    expect(workerProviderBinary(value,"claude","win32",windows(["C:\\Users\\t\\.local\\bin\\claude.exe"]))).toBe("C:\\Users\\t\\.local\\bin\\claude.exe");
  });

  it("keeps reporting and launching the same retained path after a failed re-probe",()=>{
    // Discovery keeps `verifiedPath` when a re-probe fails, and a launch would
    // still run it. Status must describe that binary rather than claim the
    // runtime is unavailable while the Worker silently launches it.
    const value=config({codexBinary:"C:\\Data\\runtime\\codex-bin\\codex.exe",providerBinaries:{codex:record("C:\\Data\\runtime\\codex-bin\\codex.exe","runtime-unavailable")}});
    expect(workerProviderBinary(value,"codex","win32",windows(["C:\\Data\\runtime\\codex-bin\\codex.exe"]))).toBe("C:\\Data\\runtime\\codex-bin\\codex.exe");
  });

  it("searches for the CLI when nothing was ever verified, and answers null when there is none",()=>{
    const file="C:\\Tools\\codex.exe",value=config({providerBinaries:{codex:record("   ")}});
    expect(workerProviderBinary(value,"codex","win32",windows([file],{Path:"C:\\Windows;C:\\Tools"}))).toBe(file);
    expect(workerProviderBinary(value,"codex","win32",windows([]))).toBeNull();
  });

  it("ignores the Windows-only record on other platforms",()=>{
    const value=config({codexBinary:"/usr/local/bin/codex",providerBinaries:{codex:record("C:\\Tools\\codex.exe")}});
    expect(workerProviderBinary(value,"codex","linux",machine(["/usr/local/bin/codex"]))).toBe("/usr/local/bin/codex");
  });

  it("is the single resolver used by launch, status, sessions and the sandbox probe",()=>{
    const source=fs.readFileSync(path.resolve("src/server/desktop-worker/tasks.ts"),"utf8");
    expect(source).not.toMatch(/this\.config\.(claudeBinary|codexBinary)/);
    expect(source).not.toMatch(/useCodexBinary\(config\.codexBinary\)/);
    expect(source.match(/workerProviderBinary\(/g)?.length).toBeGreaterThanOrEqual(7);
  });
});

describe("finding an installed CLI from a bare name",()=>{
  it("resolves the default config value through PATH to an absolute path",()=>{
    for(const provider of["claude","codex"] as const)
      expect(workerProviderBinary(config(),provider,"linux",machine([`/opt/tools/${provider}`],{PATH:"/usr/sbin:/opt/tools"}))).toBe(`/opt/tools/${provider}`);
  });
  it("finds an installer folder that a systemd PATH does not contain",()=>{
    expect(workerProviderBinary(config(),"claude","linux",machine(["/home/t/.local/bin/claude"],{PATH:"/usr/bin:/bin"}))).toBe("/home/t/.local/bin/claude");
  });
  it("prefers the newest nvm version",()=>{
    const bin=(version:string)=>`/home/t/.nvm/versions/node/${version}/bin/codex`;
    expect(workerProviderBinary(config(),"codex","linux",machine([bin("v9.1.0"),bin("v22.4.0")],{},{listDirectory:()=>["v9.1.0","v22.4.0"]}))).toBe(bin("v22.4.0"));
  });
  it("follows a CLI that is installed, moved or updated later without touching the config",()=>{
    const files:string[]=[],value=config({claudeBinary:"/opt/claude-1/claude"}),deps=machine(files,{PATH:"/opt/new"});
    expect(workerProviderBinary(value,"claude","linux",deps)).toBeNull();
    files.push("/opt/claude-1/claude");expect(workerProviderBinary(value,"claude","linux",deps)).toBe("/opt/claude-1/claude");
    files.splice(0,1,"/opt/new/claude");expect(workerProviderBinary(value,"claude","linux",deps)).toBe("/opt/new/claude");
    expect(value.claudeBinary).toBe("/opt/claude-1/claude");
  });
  it("keeps an absolute path set by hand ahead of PATH",()=>{
    expect(workerProviderBinary(config({claudeBinary:"/my/claude"}),"claude","linux",machine(["/my/claude","/usr/bin/claude"],{PATH:"/usr/bin"}))).toBe("/my/claude");
  });
  it("does not take a Windows npm script for a Linux CLI under WSL",()=>{
    const shim="/mnt/c/Users/t/AppData/Roaming/npm/claude",real="/home/t/.local/bin/claude",environment={PATH:"/mnt/c/Users/t/AppData/Roaming/npm:/usr/bin"};
    expect(workerProviderBinary(config(),"claude","linux",machine([shim,real],environment,{wsl:true}))).toBe(real);
    expect(workerProviderBinary(config(),"claude","linux",machine([shim],environment,{wsl:true}))).toBeNull();
  });
  it("runs the executable behind a Windows npm .cmd script, never the script",async()=>{
    const npm="C:\\Users\\t\\AppData\\Roaming\\npm",claude=`${npm}\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe`,
      codex=`${npm}\\node_modules\\@openai\\codex\\node_modules\\@openai\\codex-win32-x64\\vendor\\x86_64-pc-windows-msvc\\bin\\codex.exe`,files=[`${npm}\\claude.cmd`,claude,codex];
    expect(workerProviderBinary(config({claudeBinary:"claude.cmd"}),"claude","win32",windows(files))).toBe(claude);
    expect(workerProviderBinary(config(),"codex","win32",windows(files))).toBe(codex);
    const found=await discoverWindowsProvider({provider:"codex",dependencies:{environment:{},homeDir:"C:\\Users\\t",where:async name=>name==="codex.cmd"?[`${npm}\\codex.cmd`]:[],
      fileInfo:file=>files.includes(file)?{regular:true,reparse:false,realPath:file}:null,run:async()=>({exitCode:0,stdout:"codex-cli 1.2.3",stderr:""})}});
    expect(found.discovery).toMatchObject({binaryPath:codex,runtimeAvailable:true});
  });
  it("requires an executable file, not just a matching name",()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"worker-binary-"));
    try{
      fs.mkdirSync(path.join(root,"a","claude"),{recursive:true});fs.mkdirSync(path.join(root,"b"));fs.writeFileSync(path.join(root,"b","claude"),"",{mode:0o644});
      const at=()=>resolveProviderBinary(config(),"claude","linux",{environment:{PATH:`${root}/a:${root}/b`},homeDir:root,listDirectory:()=>[]}).binary;
      expect(at()?.startsWith(root)??false).toBe(false);
    }finally{fs.rmSync(root,{recursive:true,force:true});}
  });
});

describe("a CLI that is really missing",()=>{
  afterEach(()=>vi.unstubAllEnvs());
  it("says where it looked and how to install it, within a Worker response",()=>{
    const directories=Array.from({length:60},(_,index)=>`/very/long/path/entry/number/${index}`);
    const fault=missingRuntimeFault("claude",resolveProviderBinary(config({claudeBinary:"/old/claude"}),"claude","linux",machine([],{PATH:directories.join(":")})));
    expect(fault.params.searched).toMatch(/^\/old\/claude, .* \(\+\d+\)$/);
    expect(fault.params.install).toContain("claude.ai/install.sh");
    expect(fault.message.length).toBeLessThanOrEqual(500);
    expect(missingRuntimeFault("claude",resolveProviderBinary(config(),"claude","win32",windows([]))).params.install).toContain("install.ps1");
  });
  it("reaches the server with its code and values intact",()=>{
    vi.stubEnv("PATH","/nowhere");
    const value=config({runtimeHome:"/nowhere/runtime/worker"}),capability=providerCapabilities({config:value,paths:workerRuntimePaths(value,"/nowhere/runtime/worker"),claudeBinary:null,codexBinary:null,platform:"linux",homeDir:"/nowhere"}).find(item=>item.provider==="claude")!;
    expect(capability.runnable).toBe(false);
    const error=safeError(capabilityError(capability));
    expect(error).toMatchObject({code:"PROVIDER_RUNTIME_NOT_FOUND",params:{runtime:"Claude Code",setting:"claudeBinary"}});
    const id="11111111-1111-4111-8111-111111111111",parsed=workerMessageSchema.parse({type:"response",generation:id,sequence:1,requestId:id,ok:false,error});
    expect(parsed).toMatchObject({error});
  });
});
