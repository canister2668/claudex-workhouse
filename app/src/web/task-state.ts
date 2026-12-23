import { writable, type Readable } from "svelte/store";

export type TaskState<T extends {id:string;provider:string;status:string}> = Readable<T[]> & {
  replace(rows:T[]):void;
  replaceProvider(provider:string,rows:T[]):void;
  upsert(snapshot:T):void;
  remove(id:string):void;
  removeSession(provider:string,threadId:string):void;
  update(id:string,update:(current:T)=>T):void;
  patchStatus(provider:string,id:string,status:string,updatedAt?:string):void;
};

type StatusRow={status:string;updatedAt?:string};
export function terminalSnapshot(active:StatusRow,other:StatusRow|undefined){
  if(!other||!["running","pending","queued","waiting"].includes(active.status)||
    !["completed","failed","stopped"].includes(other.status))return false;
  return !(Date.parse(active.updatedAt??"")>Date.parse(other.updatedAt??""));
}

export function createTaskState<T extends {id:string;provider:string;status:string}>():TaskState<T>{
  const state=writable<T[]>([]);
  function mergeRows(current:T[],rows:T[]){
    const byId=new Map(current.map(row=>[row.id,row]));
    return rows.map(row=>{
      const previous=byId.get(row.id);
      return previous&&previous.provider===row.provider&&terminalSnapshot(row,previous)?previous:row;
    });
  }
  return {
    subscribe:state.subscribe,
    replace(rows){state.set([...rows]);},
    replaceProvider(provider,rows){state.update(current=>[...current.filter(item=>item.provider!==provider),...mergeRows(current,rows)]);},
    upsert(snapshot){state.update(current=>{
      const previous=current.find(item=>item.id===snapshot.id);
      if(previous&&previous.provider===snapshot.provider&&terminalSnapshot(snapshot,previous))return current;
      return [snapshot,...current.filter(item=>item.id!==snapshot.id)];
    });},
    remove(id){state.update(current=>current.filter(item=>item.id!==id));},
    removeSession(provider,threadId){state.update(current=>current.filter(item=>item.provider!==provider||(item as T&{threadId?:string|null}).threadId!==threadId));},
    update(id,update){state.update(current=>current.map(item=>item.id===id?update(item):item));},
    patchStatus(provider,id,status,updatedAt=new Date().toISOString()){state.update(current=>current.map(item=>item.provider===provider&&item.id===id?{...item,status,updatedAt}:item));}
  };
}
