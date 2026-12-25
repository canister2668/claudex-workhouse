import { outcomeFailure, requestOutcome } from "./api-client";
import { verifyingSends } from "./connection";

// Text typed but not sent yet, kept across a reload. One small record per input
// in localStorage. A record also remembers the key of a send in progress, so a
// reload in the middle of a lost send can tell whether the text already arrived.
// `sent` is the text of that send when more was typed after it.
type Draft={text:string;at:number;sendKey?:string;sent?:string};
const STORAGE_KEY="deck-drafts",MAX_DRAFTS=40,MAX_CHARS=100_000,WRITE_DELAY_MS=250;

const pending=new Map<string,string>();
// A send belongs to the input it came from, not to whatever is on screen when
// the answer arrives. Sends of this page are known here until they are answered.
type Sending={key:string;text:string;done:Promise<boolean>;finish:(delivered:boolean)=>void};
const sending=new Map<string,Sending>();
const deliveredListeners=new Set<(key:string,text:string)=>void>();
let writeTimer:ReturnType<typeof setTimeout>|null=null,listening=false;

function read():Record<string,Draft>{
  try{const value=JSON.parse(localStorage.getItem(STORAGE_KEY)??"{}");return value&&typeof value==="object"&&!Array.isArray(value)?value:{};}catch{return{};}
}
function write(drafts:Record<string,Draft>){
  const rows=Object.entries(drafts).sort((a,b)=>(b[1]?.at??0)-(a[1]?.at??0)).slice(0,MAX_DRAFTS);
  try{if(rows.length)localStorage.setItem(STORAGE_KEY,JSON.stringify(Object.fromEntries(rows)));else localStorage.removeItem(STORAGE_KEY);}catch{/* Storage full or blocked: drafts stay in memory only. */}
}
export function flushDrafts(){
  if(writeTimer){clearTimeout(writeTimer);writeTimer=null;}
  if(!pending.size)return;
  const drafts=read();
  for(const [key,text] of pending){
    if(!text.trim())delete drafts[key];
    else if(drafts[key]?.text!==text){
      const {sendKey,sent=drafts[key]?.text}=drafts[key]??{};
      drafts[key]={text:text.slice(0,MAX_CHARS),at:Date.now(),...(sendKey&&sent&&withoutSentText(text,sent)!==text?{sendKey,sent}:{})};
    }
  }
  pending.clear();write(drafts);
}
export function saveDraft(key:string,text:string){
  if(!key)return;
  if(!listening&&typeof document!=="undefined"){listening=true;addEventListener("pagehide",flushDrafts);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")flushDrafts();});}
  pending.set(key,text);
  if(!writeTimer)writeTimer=setTimeout(flushDrafts,WRITE_DELAY_MS);
}
export function loadDraft(key:string){return key?pending.get(key)??read()[key]?.text??"":"";}

/** The same text under another key, with a send in progress. */
export function moveDraft(from:string,to:string){
  if(!from||!to||from===to)return;
  flushDrafts();const drafts=read();if(drafts[from]){drafts[to]=drafts[from];delete drafts[from];write(drafts);}
  for(const item of sending.values())if(item.key===from)item.key=to;
}
/** What is left of an input once `sent` was delivered: nothing, or what was typed after it. */
export function withoutSentText(text:string,sent:string){
  const own=sent.trim(),typed=text.trimStart();
  if(!own)return text;
  if(typed.trimEnd()===own)return"";
  const rest=typed.startsWith(own)?typed.slice(own.length):"";
  // Without a break in between, the sent text itself was edited: keep it all.
  return /^\s/.test(rest)?rest.trimStart():text;
}
/** A request that came back goes before what was typed since, and only once. */
export function withReturnedText(typed:string,returned:string){
  if(!typed.trim())return returned;
  return withoutSentText(typed,returned)!==typed?typed:`${returned}\n\n${typed}`;
}
/** Tells the input that shows this draft to drop the delivered text. */
export function onDraftDelivered(listener:(key:string,text:string)=>void){deliveredListeners.add(listener);return()=>{deliveredListeners.delete(listener);};}
function finishSending(sendKey:string,delivered:boolean){const item=sending.get(sendKey);sending.delete(sendKey);item?.finish(delivered);return item;}
/** Marks the draft as being sent under this Idempotency-Key. */
export function markDraftSending(key:string,text:string,sendKey:string){
  if(!key||!text.trim())return;
  for(const [other,item] of sending)if(item.key===key)finishSending(other,false);
  let finish=(_:boolean)=>{};const done=new Promise<boolean>(resolve=>{finish=resolve;});
  sending.set(sendKey,{key,text,done,finish});
  flushDrafts();const drafts=read();drafts[key]={text:text.slice(0,MAX_CHARS),at:Date.now(),sendKey};write(drafts);
}
/** The send got a definite answer. A delivered text is dropped, what was typed after it stays. */
export function settleDraftSending(key:string,sendKey:string,delivered:boolean){
  flushDrafts();
  const item=sending.get(sendKey),at=item?.key??key;if(!at)return;
  const drafts=read(),draft=drafts[at],own=draft?.sendKey===sendKey,sent=item?.text??(own?draft.sent??draft.text:"");
  if(draft&&(own||item&&!draft.sendKey)){
    const text=delivered?withoutSentText(draft.text,sent):draft.text;
    if(text)drafts[at]={text,at:draft.at};else delete drafts[at];
    write(drafts);
  }
  if(delivered&&sent)for(const listener of [...deliveredListeners])listener(at,sent);
  finishSending(sendKey,delivered);
}
/** Records a failed send. True when the text arrived anyway and was cleared. */
export function draftSendFailed(key:string,sendKey:string,error:unknown){
  const code=(error as {code?:unknown}|null)?.code;
  // Still open: keep the key so a reload can ask again.
  if(code==="REQUEST_OUTCOME_UNKNOWN"){finishSending(sendKey,false);return false;}
  settleDraftSending(key,sendKey,code==="REQUEST_DELIVERED");
  return code==="REQUEST_DELIVERED";
}
/**
 * If this draft was being sent, find out what happened: from the send itself
 * while this page still waits for it, otherwise (a reload) from the server.
 * Resolves true when the text did arrive; the input was told to drop it.
 * A send that a reload cut off has nobody left to report it: onUnsent gets why it did not go.
 */
export async function draftAlreadySent(key:string,onUnsent?:(error:Error)=>void){
  const sendKey=key?read()[key]?.sendKey:undefined;if(!sendKey)return false;
  const own=sending.get(sendKey);if(own)return own.done;
  verifyingSends.update(count=>count+1);
  let outcome;try{outcome=await requestOutcome(sendKey);}finally{verifyingSends.update(count=>count-1);}
  if(outcome.state!=="completed")onUnsent?.(outcomeFailure(outcome));
  if(outcome.state==="unknown"||outcome.state==="pending")return false;
  settleDraftSending(key,sendKey,outcome.state==="completed");
  return outcome.state==="completed";
}
