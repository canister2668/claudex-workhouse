import crypto from "node:crypto";
import type {DeckTask,ProviderId} from "./types.js";

// Nobody waits for this answer, so a Worker that has to start its runtime
// first gets the time it needs.
const DISCOVERY_TIMEOUT_MS=20_000;
const KNOWN_STATUSES=["pending","queued","running","waiting","completed","failed","stopped"];

type DiscoveryOptions={
  request:(hostId:string,timeoutMs:number)=>Promise<any>;
  getWorkspace:(id:string)=>Promise<{id:string;hostId:string;projectId:string}|null|undefined>;
  upsertTask:(task:DeckTask)=>Promise<DeckTask>;
  hidden:(session:{provider:ProviderId;id:string;threadId:string|null})=>boolean;
  stored:(task:DeckTask)=>void;
};

/**
 * Stores sessions somebody started directly on a connected PC. Listing them
 * takes the PC seconds, so it runs beside the task list, once per PC at a time.
 */
export class WorkerSessionDiscovery{
  private running=new Map<string,Promise<void>>();
  constructor(private options:DiscoveryOptions){}
  run(hostId:string,previous:Map<string,DeckTask>,provider?:ProviderId){
    const current=this.running.get(hostId);if(current)return current;
    // A slow or offline Worker only means its sessions show up later.
    const next=this.discover(hostId,previous,provider).catch(()=>{}).finally(()=>{this.running.delete(hostId);});
    this.running.set(hostId,next);return next;
  }
  private async discover(hostId:string,storedById:Map<string,DeckTask>,provider?:ProviderId){
    const {request,getWorkspace,upsertTask,hidden,stored}=this.options;
    const remote=await request(hostId,DISCOVERY_TIMEOUT_MS);
    for(const session of remote?.sessions??[]){
      // The Worker reports which providers genuinely own a discoverable session
      // store. Trusting that instead of a hardcoded pair keeps the server from
      // ingesting sessions a provider cannot actually have.
      if(remote?.discovery?.[session.provider]?.externalSessionDiscovery!==true||session.ownership==="claudex-workhouse"||(provider&&session.provider!==provider)||typeof session.workspaceId!=="string")continue;
      const workspace=await getWorkspace(session.workspaceId);if(!workspace||workspace.hostId!==hostId)continue;
      const timestamp=typeof session.updatedAt==="string"?session.updatedAt:new Date().toISOString(),providerId=session.provider as ProviderId;
      const nativeId=String(session.threadId??session.id??crypto.randomUUID()),threadId=typeof session.threadId==="string"?session.threadId:null;
      const id=`${providerId}:external:${hostId}:${crypto.createHash("sha256").update(nativeId).digest("hex").slice(0,32)}`;
      const status=(KNOWN_STATUSES.includes(session.status)?session.status:"unknown") as DeckTask["status"],title=String(session.title??`${providerId} session`).slice(0,100),source=session.source??"unknown",previous=storedById.get(id);
      if(hidden({provider:providerId,id,threadId})||previous&&previous.threadId===threadId&&previous.status===status&&previous.updatedAt===timestamp&&previous.title===title&&previous.source===source&&previous.workspaceId===workspace.id)continue;
      stored(await upsertTask({id,provider:providerId,nativeId,threadId,projectId:workspace.projectId,title,prompt:"",status,createdAt:previous?.createdAt??timestamp,updatedAt:timestamp,result:null,error:null,log:"",owned:false,pid:null,pgid:null,processStart:null,commandMarker:null,parentThreadId:null,ownership:"external",source,cwd:null,lastSeenAt:timestamp,executionHostId:hostId,workspaceId:workspace.id,remoteWorkerId:hostId,hostTaskId:null,providerSessionId:threadId,metadata:{canStop:false,discoveredOnHost:hostId}}));
    }
  }
}
