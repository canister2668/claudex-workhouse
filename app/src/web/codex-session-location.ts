type SessionLocation={
  threadId?:string|null;
  taskId?:string|null;
  ownership?:string|null;
  projectId?:string|null;
  cwd?:string|null;
  executionHostId?:string|null;
  workspaceId?:string|null;
  canMutate?:boolean;
  [key:string]:unknown;
};

type TaskLocation={
  id?:string|null;
  threadId?:string|null;
  projectId?:string|null;
  cwd?:string|null;
  executionHostId?:string|null;
  workspaceId?:string|null;
};

// A task can predate a settings-only save on its thread. Copy only the
// requested settings so a cached list row cannot revive an ended turn.
export function withCodexSettings<T extends SessionLocation>(session:T,source:SessionLocation|null|undefined,confirmed=false):T{
  if(!source||!session.threadId||session.threadId!==source.threadId)return session;
  if(!confirmed&&String(source.settingsUpdatedAt??"")<=String(session.settingsUpdatedAt??""))return session;
  const updated:SessionLocation={...session};
  for(const key of ["requestedModel","requestedReasoningEffort","requestedServiceTier","permissionProfile","settingsUpdatedAt"]){
    if(key in source)updated[key]=source[key];
  }
  const metadata={...(session.metadata as Record<string,unknown>)},incoming=source.metadata as Record<string,unknown>|undefined;
  for(const key of ["workMode","automationLevel"])if(incoming&&key in incoming)metadata[key]=incoming[key];
  updated.metadata=metadata;
  return updated as T;
}

export function recoverCodexSessionLocation<T extends SessionLocation>(session:T,task:TaskLocation|null|undefined):T{
  if(session.canMutate||session.ownership!=="claudex-workhouse"||!session.threadId||!task)return session;
  const sameTask=Boolean(session.taskId&&task.id===session.taskId);
  const sameThread=Boolean(task.threadId&&task.threadId===session.threadId);
  if(!sameTask&&!sameThread)return session;
  const cwd=task.cwd??session.cwd??null,workspaceId=task.workspaceId??session.workspaceId??null;
  if(!cwd&&!workspaceId)return session;
  return{
    ...session,
    projectId:task.projectId??session.projectId??null,
    cwd,
    executionHostId:task.executionHostId??session.executionHostId??"local",
    workspaceId,
    canMutate:true
  };
}
