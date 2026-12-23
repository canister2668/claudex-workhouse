// Where a new task runs. The workspace is the only choice: the device always
// follows from it, so the two can never point at different machines.
export type LocationHost={id:string;displayName:string;status?:string|null};
export type LocationWorkspace={id:string;hostId:string;projectId:string;displayName:string};
export type LocationTask={workspaceId?:string|null;updatedAt:string};
export type LocationGroup<W extends LocationWorkspace=LocationWorkspace>={id:string;name:string;status:string|null;available:boolean;workspaces:W[]};
export type LocationBlock="choose"|"offline";

// A device missing from the list is left to the server to judge.
export const hostAvailable=(host:LocationHost|undefined)=>!host?.status||host.status==="online"||host.status==="connected";

/** Every device with its workspaces, this server first. */
export function locationGroups<W extends LocationWorkspace>(hosts:readonly LocationHost[],workspaces:readonly W[]):LocationGroup<W>[]{
  const known=new Set(hosts.map(item=>item.id)),extra=[...new Set(workspaces.map(item=>item.hostId))].filter(id=>!known.has(id)).map(id=>({id,displayName:id}));
  return[...hosts,...extra as LocationHost[]]
    .sort((left,right)=>Number(right.id==="local")-Number(left.id==="local"))
    .map(host=>({id:host.id,name:host.displayName||host.id,status:host.status??null,available:hostAvailable(host),workspaces:workspaces.filter(item=>item.hostId===host.id)}));
}

/** The workspace the newest task on this device used, then the one remembered in this browser. */
export function lastUsedWorkspace<W extends LocationWorkspace>(hostId:string,workspaces:readonly W[],tasks:readonly LocationTask[],remembered:Readonly<Record<string,string>>={}):W|null{
  const onHost=new Map(workspaces.filter(item=>item.hostId===hostId).map(item=>[item.id,item]));
  let latest:LocationTask|null=null;
  for(const task of tasks)if(task.workspaceId&&onHost.has(task.workspaceId)&&(!latest||task.updatedAt>latest.updatedAt))latest=task;
  return onHost.get(latest?.workspaceId??"")??onHost.get(remembered[hostId]??"")??null;
}

/**
 * Keeps the chosen workspace while it exists. Otherwise picks the last one used
 * on the same device, or none: another device is never picked in its place.
 */
export function resolveLocation<W extends LocationWorkspace>(selectedId:string,hostId:string,workspaces:readonly W[],tasks:readonly LocationTask[],remembered:Readonly<Record<string,string>>={}):W|null{
  return workspaces.find(item=>item.id===selectedId)
    ??lastUsedWorkspace(hostId,workspaces,tasks,remembered)
    ??(!selectedId&&workspaces.length===1&&workspaces[0].hostId===hostId?workspaces[0]:null);
}

export function locationBlock(workspace:LocationWorkspace|null|undefined,hosts:readonly LocationHost[]):LocationBlock|null{
  if(!workspace)return"choose";
  return hostAvailable(hosts.find(item=>item.id===workspace.hostId))?null:"offline";
}

const REMEMBERED_KEY="deck-last-workspace-by-host";
export function rememberedWorkspaces():Record<string,string>{
  try{const value=JSON.parse(localStorage.getItem(REMEMBERED_KEY)??"{}");return value&&typeof value==="object"&&!Array.isArray(value)?value:{};}catch{return{};}
}
export function rememberWorkspace(workspace:LocationWorkspace){
  try{localStorage.setItem(REMEMBERED_KEY,JSON.stringify({...rememberedWorkspaces(),[workspace.hostId]:workspace.id}));}catch{}
}
