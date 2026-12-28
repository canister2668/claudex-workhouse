// Shared by the server and the browser, so both give the same reason.
export type RunOnPcReason="noDevice"|"provider"|"onDevice"|"outdated"|"asleep";
export type RunOnPcDevice={hostId:string;name:string;online:boolean;canWake:boolean;canSync:boolean|null};
export type FolderConflictView={path:string;server:{size:number;mtimeMs:number}|null;device:{size:number;mtimeMs:number}|null};
export type FolderProblem={code:string;files:string[];conflicts:FolderConflictView[];conflictCount:number;deleted:{side:"server"|"device";count:number}|null;at:string};
export type FolderProgress={phase:"comparing"|"copying";files:number;totalFiles:number;bytes:number;totalBytes:number;to:"server"|"device"|null};
export type FolderHistory={runId:string;at:string;toServer:{copied:number;removed:number};toDevice:{copied:number;removed:number};undone:boolean};
export type PcFolderView={
  id:string;serverWorkspaceId:string;path:string;deviceWorkspaceId:string|null;name:string;devicePath:string|null;
  /** Work on the PC began and its files are not all back yet; the server folder waits. */
  onDevice:boolean;released:boolean;lastSyncedAt:string|null;lastReturnedAt:string|null;
  problem:FolderProblem|null;progress:FolderProgress|null;left:{files:number;bytes:number}|null;secrets:string[];
  /** Could not be looked at the last time; left alone on both sides. */
  unread:{server:string[];device:string[]};
  /** Large files that are only on the server until the task asks for them. */
  held?:{files:number;bytes:number}|null;
  /** Changes on the PC that belonged to no session. They lie in `place` until the owner removes them. */
  aside?:Array<{runId:string;at:string;count:number;files:string[];place:string}>;history:FolderHistory[];
};
export type RunOnPcStatus={device:RunOnPcDevice|null;folders:PcFolderView[]};
export const RUN_ON_PC_PROVIDERS=["claude","codex","antigravity"];

/** The link a session on the PC belongs to. */
export const folderOnDevice=<T extends{deviceWorkspaceId:string|null}>(folders:readonly T[],workspaceId:string|null|undefined)=>workspaceId?folders.find(item=>item.deviceWorkspaceId===workspaceId)??null:null;
export function runOnPcReason(status:{device:RunOnPcDevice|null}|null,provider:string):RunOnPcReason|null{
  if(!status?.device)return"noDevice";
  if(!RUN_ON_PC_PROVIDERS.includes(provider))return"provider";
  if(status.device.canSync===false)return"outdated";
  return status.device.online||status.device.canWake?null:"asleep";
}
