import {get,writable} from "svelte/store";

// What happens to a follow-up between the press and the answer, per input (its
// draft key). A request to a PC can take most of a minute, because the files
// are made equal first. The person may open another session meanwhile, so
// neither "sending" nor the reason of a failure belongs to the whole screen.
export type FollowupKind="start"|"queue";
export type FollowupSend={kind:FollowupKind;since:number};
export const followupSends=writable<Record<string,FollowupSend>>({});
export type FollowupFailure={reason:string;/** Nobody knows whether it arrived. */uncertain?:boolean};
const STORAGE_KEY="deck-followup-failures",MAX_FAILURES=40;
function stored():Record<string,FollowupFailure>{
  try{const value=JSON.parse(localStorage.getItem(STORAGE_KEY)??"{}");return value&&typeof value==="object"&&!Array.isArray(value)?Object.fromEntries(Object.entries(value).filter(([,row])=>typeof (row as FollowupFailure|null)?.reason==="string")) as Record<string,FollowupFailure>:{};}catch{return{};}
}
/** Why the last send of an input did not go. Stays, also across a reload, until the next send or until it is closed. */
export const followupFailures=writable<Record<string,FollowupFailure>>(stored());
followupFailures.subscribe(rows=>{
  try{const list=Object.entries(rows).slice(-MAX_FAILURES);if(list.length)localStorage.setItem(STORAGE_KEY,JSON.stringify(Object.fromEntries(list)));else localStorage.removeItem(STORAGE_KEY);}catch{/* Blocked storage: this page still shows it. */}
});

function without<T>(rows:Record<string,T>,key:string){if(!(key in rows))return rows;const next={...rows};delete next[key];return next;}
export const isFollowupSending=(key:string)=>Boolean(key&&get(followupSends)[key]);
/** False when this input is already sending: a second press starts nothing. */
export function beginFollowup(key:string,kind:FollowupKind,now=Date.now()){
  if(isFollowupSending(key))return false;
  clearFollowupFailure(key);
  followupSends.update(rows=>({...rows,[key]:{kind,since:now}}));
  return true;
}
export const endFollowup=(key:string)=>followupSends.update(rows=>without(rows,key));
const UNCERTAIN=new Set<unknown>(["REQUEST_OUTCOME_UNKNOWN","REQUEST_DELIVERED"]);
export function failFollowup(key:string,error:unknown){
  if(!key)return;
  const reason=error instanceof Error?error.message:String(error),uncertain=UNCERTAIN.has((error as {code?:unknown}|null)?.code);
  followupFailures.update(rows=>({...rows,[key]:{reason,...(uncertain?{uncertain}:{})}}));
}
export const clearFollowupFailure=(key:string)=>followupFailures.update(rows=>without(rows,key));
/** A running session just learned its thread id; its input has a new key. */
export function moveFollowup(from:string,to:string){
  if(!from||!to||from===to)return;
  const move=<T>(rows:Record<string,T>)=>from in rows?{...without(rows,from),[to]:rows[from]!}:rows;
  followupSends.update(move);followupFailures.update(move);
}
