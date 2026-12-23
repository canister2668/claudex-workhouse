import os from "node:os";
import { runCommand } from "../process.js";
import type { WorkerConfig } from "./config.js";
import { resolveWorkerAntigravityBinary, workerRuntimePaths } from "./provider-adapters.js";
import { resolveProviderBinary } from "./provider-binary.js";
import { workerHome } from "./config.js";

/** Asks the official CLI whether somebody is signed in. Null means it could not say; its output is not passed on. */
export async function providerSignedIn(config:WorkerConfig,provider:string):Promise<{signedIn:boolean|null}>{
  const binary=provider==="claude"||provider==="codex"?resolveProviderBinary(config,provider).binary:provider==="antigravity"?resolveWorkerAntigravityBinary(workerRuntimePaths(config,config.runtimeHome??workerHome())):null;
  if(!binary)return{signedIn:null};
  const result=await runCommand(binary,provider==="claude"?["auth","status"]:provider==="codex"?["login","status"]:["login","--status"],{cwd:os.homedir(),timeoutMs:15_000,outputLimit:65_536}).catch(()=>null);
  if(!result)return{signedIn:null};
  if(provider==="claude")try{const value=JSON.parse(result.stdout).loggedIn;return{signedIn:typeof value==="boolean"?value:null};}catch{return{signedIn:null};}
  return{signedIn:result.exitCode===0?true:/not (?:logged|signed) in/i.test(`${result.stdout}\n${result.stderr}`)?false:null};
}
