import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { isLoopbackAddress } from "../security/auth.js";
import type { AutomationLevel } from "../automation-level.js";

/** The path the provider runners already accept on a loopback address. */
export const MANAGED_RELAY_PATH="/mcp/claudex-workhouse";
const MAX_BODY_BYTES=512*1024;

/** What is kept about a task's access. The token itself exists only in the task's own process. */
export type RelayGrant={tokenHash:string;automationLevel:AutomationLevel};
type RelayDeps={
  /** The grant of a task that is running now; null for any other task. */
  grant(taskId:string):RelayGrant|null;
  forward(taskId:string,automationLevel:AutomationLevel,body:Record<string,unknown>):Promise<unknown>;
};
const hash=(token:string)=>crypto.createHash("sha256").update(token).digest("hex");
export function createRelayGrant(automationLevel:AutomationLevel):{token:string;grant:RelayGrant}{
  const token=crypto.randomBytes(32).toString("base64url");return{token,grant:{tokenHash:hash(token),automationLevel}};
}

/**
 * Lets a task on this computer reach the server's managed-session tools.
 *
 * It listens on loopback only and passes a single JSON-RPC message at a time
 * over the Worker's existing server connection. The task identity comes from
 * the token issued for that task, and the Worker's own credential stays here.
 */
export class ManagedRelay{
  private server:http.Server|null=null;private port=0;
  constructor(private deps:RelayDeps){}
  /** Tasks outlive a Worker restart and keep the address they were given, so the earlier port is tried first. */
  async start(preferredPort=0){
    if(this.server)return this.port;
    const listen=(port:number)=>new Promise<http.Server>((resolve,reject)=>{
      const server=http.createServer((request,response)=>{void this.handle(request,response).catch(()=>{if(!response.headersSent)this.reply(response,500,{error:"Relay failure."});});});
      server.once("error",reject);server.listen(port,"127.0.0.1",()=>{server.off("error",reject);server.on("error",()=>{});resolve(server);});
    });
    this.server=await listen(preferredPort).catch(error=>{if(!preferredPort)throw error;return listen(0);});
    this.server.unref();this.port=(this.server.address() as AddressInfo).port;
    return this.port;
  }
  get url(){return this.port?`http://127.0.0.1:${this.port}${MANAGED_RELAY_PATH}`:"";}
  private reply(response:http.ServerResponse,status:number,value?:unknown){response.writeHead(status,{"cache-control":"no-store",...(value===undefined?{}:{"content-type":"application/json"})});response.end(value===undefined?undefined:JSON.stringify(value));}
  private async handle(request:http.IncomingMessage,response:http.ServerResponse){
    // A web page can reach loopback too: it always names an origin, or a host other than this one.
    if(!isLoopbackAddress(request.socket.remoteAddress)||request.headers.origin!==undefined||![`127.0.0.1:${this.port}`,`localhost:${this.port}`].includes(String(request.headers.host)))return this.reply(response,403,{error:"Local task access only."});
    if(request.url!==MANAGED_RELAY_PATH)return this.reply(response,404,{error:"Not found."});
    if(request.method!=="POST")return this.reply(response,405,{error:"Method Not Allowed. Use POST."});
    const taskId=String(request.headers["x-claudex-workhouse-task-id"]??""),token=/^Bearer (\S+)$/.exec(request.headers.authorization??"")?.[1]??"";
    const allowed=()=>{const grant=taskId&&token?this.deps.grant(taskId):null;return grant&&crypto.timingSafeEqual(Buffer.from(hash(token),"hex"),Buffer.from(grant.tokenHash,"hex"))?grant:null;};
    if(!allowed())return this.reply(response,401,{error:"Managed provider task identity is invalid."});
    const chunks:Buffer[]=[];let size=0;
    for await(const chunk of request){size+=chunk.length;if(size>MAX_BODY_BYTES){response.setHeader("connection","close");return this.reply(response,413,{error:"Request is too large."});}chunks.push(chunk);}
    let body:any;try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return this.reply(response,400,{jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}});}
    if(!body||typeof body!=="object"||Array.isArray(body)||typeof body.method!=="string")return this.reply(response,400,{jsonrpc:"2.0",id:null,error:{code:-32600,message:"Send one JSON-RPC request at a time."}});
    // Asked again: the task may have ended while its request was being read.
    const grant=allowed();if(!grant)return this.reply(response,401,{error:"Managed provider task identity is invalid."});
    // Notifications carry nothing the stateless server side keeps.
    if(body.id===undefined||body.id===null)return this.reply(response,202);
    try{this.reply(response,200,await this.deps.forward(taskId,grant.automationLevel,body));}
    catch(error){this.reply(response,200,{jsonrpc:"2.0",id:body.id,error:{code:-32000,message:error instanceof Error?error.message:"The managed session request failed."}});}
  }
  close(){this.server?.close();this.server?.closeAllConnections();this.server=null;this.port=0;}
}
