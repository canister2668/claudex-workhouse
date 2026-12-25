import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

export const ANTIGRAVITY_MCP_DIRECTORY_ENV="CLAUDEX_WORKHOUSE_ANTIGRAVITY_MCP_DIR";
const RULE="mcp(claudex-workhouse/*)";

/**
 * Attaches the folder that names this task's managed-session tools.
 *
 * Without full access agy refuses every MCP tool in print mode, because nobody
 * can answer its question. The rule for our own tools is therefore passed for
 * this run only, together with the owner's rules, which stay in force.
 */
export function antigravityManagedArguments(input:{directory:string;binary:string;home:string;fullAccess:boolean}):string[]{
  if(!input.directory)return[];
  const args=["--add-dir",input.directory];if(input.fullAccess)return args;
  const help=spawnSync(input.binary,["--help"],{encoding:"utf8",timeout:5_000,windowsHide:true,shell:false});
  if(!/^\s*--settings\s/m.test(`${help.stdout??""}\n${help.stderr??""}`))return args;
  let owner:any={};
  try{owner=JSON.parse(fs.readFileSync(path.join(input.home,".gemini","antigravity-cli","settings.json"),"utf8").replace(/^\uFEFF/,""));}
  // Rules that cannot be read may forbid something, so nothing is allowed on top of them.
  catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")return args;}
  const permissions=owner?.permissions&&typeof owner.permissions==="object"?owner.permissions:{},allow=Array.isArray(permissions.allow)?permissions.allow:[];
  const file=path.join(input.directory,"settings.json");
  fs.writeFileSync(file,JSON.stringify({permissions:{...permissions,allow:[...allow,RULE]}}),{mode:0o600});
  return[...args,"--settings",file];
}
