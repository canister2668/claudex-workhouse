import { get, writable } from "svelte/store";

// One shared view of "can this browser reach the server". Requests report what
// they see; while the server is unreachable a light probe repeats with growing
// pauses, and everything waiting to retry is released the moment it answers.

/** lost: reconnecting. stalled: still lost after several probes. */
export type ConnectionState="online"|"lost"|"stalled";
export const connectionState=writable<ConnectionState>("online");
/** Number of sends whose arrival is being checked right now. */
export const verifyingSends=writable(0);
export const RECONNECTED_EVENT="claudex:reconnected";

const PROBE_PATH="/api/health/live",PROBE_TIMEOUT_MS=8_000,STALLED_AFTER_PROBES=6,RECONNECT_REFRESH_GAP_MS=10_000;
export const PROBE_DELAYS_MS=[500,1_000,2_000,4_000,8_000,15_000,30_000];
const CONNECTION_CODES=new Set(["REQUEST_TIMEOUT","TRANSIENT_GATEWAY_ERROR","NETWORK_UNREACHABLE","REQUEST_NOT_DELIVERED","REQUEST_OUTCOME_UNKNOWN"]);
const NETWORK_MESSAGE=/^(?:Failed to fetch|fetch failed|Load failed|network error|NetworkError when attempting to fetch resource\.?|The network connection was lost\.?|The Internet connection appears to be offline\.?|The request timed out\.?)$/i;

let monitoring=false,probeTimer:ReturnType<typeof setTimeout>|null=null,probeCount=0,probing=false,announceTimer:ReturnType<typeof setTimeout>|null=null,announcedAt=-Infinity;
const waiters=new Set<()=>void>();

export function isNetworkError(error:unknown){
  const name=(error as {name?:unknown}|null)?.name,message=String((error as {message?:unknown}|null)?.message??"");
  return name==="NetworkError"||error instanceof TypeError&&NETWORK_MESSAGE.test(message);
}
export function isAbortError(error:unknown){const name=(error as {name?:unknown}|null)?.name;return name==="AbortError"||name==="TimeoutError";}
/** Lost connection, timeout or cancelled request: never a crash of the app. */
export function isConnectionError(error:unknown){return CONNECTION_CODES.has(String((error as {code?:unknown}|null)?.code??""))||isNetworkError(error)||isAbortError(error);}

export function reportConnectionLost(){
  if(!monitoring)return;
  if(get(connectionState)==="online"){probeCount=0;connectionState.set("lost");}
  if(!probeTimer&&!probing)scheduleProbe();
}
export function reportConnectionOk(){
  if(get(connectionState)==="online")return;
  if(probeTimer){clearTimeout(probeTimer);probeTimer=null;}
  probeCount=0;connectionState.set("online");
  for(const release of [...waiters])release();
  announceReconnected();
}
// One endpoint that keeps failing while the rest answer flips the state back
// and forth. Listeners reload lists, so space their refreshes out.
function announceReconnected(){
  if(announceTimer)return;
  announceTimer=setTimeout(()=>{announceTimer=null;announcedAt=Date.now();globalThis.dispatchEvent?.(new Event(RECONNECTED_EVENT));},Math.max(0,announcedAt+RECONNECT_REFRESH_GAP_MS-Date.now()));
}
/** Runs release once when the server answers again. Returns an unsubscribe. */
export function onceReconnected(release:()=>void){
  const run=()=>{waiters.delete(run);release();};
  waiters.add(run);return()=>{waiters.delete(run);};
}

function scheduleProbe(){probeTimer=setTimeout(()=>{probeTimer=null;void probe();},PROBE_DELAYS_MS[Math.min(probeCount,PROBE_DELAYS_MS.length-1)]);}
async function probe(){
  if(probing||get(connectionState)==="online")return;
  probing=true;let reachable=false;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),PROBE_TIMEOUT_MS);
  try{reachable=(await fetch(PROBE_PATH,{cache:"no-store",headers:{Accept:"application/json"},signal:controller.signal})).ok;}catch{/* still unreachable */}
  finally{clearTimeout(timeout);probing=false;}
  if(reachable){reportConnectionOk();return;}
  if(get(connectionState)==="online")return;
  if(++probeCount>=STALLED_AFTER_PROBES)connectionState.set("stalled");
  scheduleProbe();
}
function probeNow(){if(get(connectionState)==="online"||probing)return;if(probeTimer){clearTimeout(probeTimer);probeTimer=null;}void probe();}

/** Browser only. Without it the module stays passive, as in unit tests. */
export function startConnectionMonitor(){
  if(monitoring)return stopConnectionMonitor;
  monitoring=true;
  globalThis.addEventListener?.("offline",reportConnectionLost);
  globalThis.addEventListener?.("online",probeNow);
  globalThis.document?.addEventListener("visibilitychange",wake);
  return stopConnectionMonitor;
}
function wake(){if(document.visibilityState==="visible")probeNow();}
export function stopConnectionMonitor(){
  monitoring=false;if(announceTimer)clearTimeout(announceTimer);announceTimer=null;announcedAt=-Infinity;if(probeTimer)clearTimeout(probeTimer);probeTimer=null;probeCount=0;waiters.clear();connectionState.set("online");
  globalThis.removeEventListener?.("offline",reportConnectionLost);
  globalThis.removeEventListener?.("online",probeNow);
  globalThis.document?.removeEventListener("visibilitychange",wake);
}

// A read that gave up is already covered by the small indicator and repeats on
// reconnection, so its message must not also open an error bar.
const readMessages=new Set<string>();
export function rememberReadFailure(message:string){readMessages.add(message);if(readMessages.size>50)readMessages.delete(readMessages.values().next().value!);}
export function isReadFailureMessage(message:string){return readMessages.has(message);}
