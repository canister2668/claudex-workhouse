// One way to repeat a background read. It waits while the page is hidden, reads
// once when the page returns, and after a 429 stays quiet for as long as the
// server asked. A failed repeat is never an alert; the caller keeps its data.

/** show: the page became visible again. now: something asked for a fresh answer. */
export type PollReason="timer"|"show"|"now";
export type Poller={
  /** Reads at once, or as soon as a pause or a hidden page allows. */
  now():Promise<void>;
  /** Applies a changed interval. */
  reschedule():void;
  stop():void;
};

const BACKOFF_BASE_MS=2_000,BACKOFF_MAX_MS=60_000,MIN_PAUSE_MS=1_000;
const isHidden=()=>typeof document!=="undefined"&&document.visibilityState==="hidden";
const backoff=(refusals:number)=>Math.min(BACKOFF_MAX_MS,BACKOFF_BASE_MS*2**Math.min(refusals,10));
// Added on top, never subtracted: nobody asks before the server said to.
const jitter=(waitMs:number)=>Math.random()*Math.min(5_000,Math.max(500,waitMs*.25));

let sharedUntil=0,sharedRefusals=0;
/** A limit that every read shares was hit, so all of them wait. */
export function pausePolling(retryAfterMs:number|null){
  const now=Date.now();
  if(retryAfterMs===null){
    if(sharedUntil>now)return;
    sharedRefusals=now-sharedUntil<BACKOFF_MAX_MS?sharedRefusals+1:0;
  }else sharedRefusals=0;
  sharedUntil=Math.max(sharedUntil,now+(retryAfterMs===null?backoff(sharedRefusals):Math.max(MIN_PAUSE_MS,retryAfterMs)));
}
export const pollingPaused=()=>sharedUntil>Date.now();
export function resetPollingPause(){sharedUntil=0;sharedRefusals=0;}

/**
 * `every` returns null while there is nothing to follow. `run` throws to report
 * a refusal of its own; refusals of the shared limits arrive by pausePolling.
 */
export function startPolling(run:(reason:PollReason)=>unknown,every:number|(()=>number|null),options:{immediate?:boolean;whenHidden?:boolean}={}):Poller{
  let timer:ReturnType<typeof setTimeout>|null=null,stopped=false,busy=false,running=Promise.resolve(),again=false,owed:PollReason|null=null,ownUntil=0,refusals=0,lastAt=Date.now();
  const hidden=()=>!options.whenHidden&&isHidden();
  const interval=()=>typeof every==="function"?every():every;
  function clear(){if(timer)clearTimeout(timer);timer=null;}
  function arm(delayMs:number,reason:PollReason){clear();timer=setTimeout(()=>{timer=null;void go(reason);},delayMs);}
  function schedule(){
    clear();if(stopped||hidden())return;
    const waitMs=Math.max(sharedUntil,ownUntil)-Date.now(),gap=interval();
    if(owed)arm(waitMs>0?waitMs+jitter(waitMs):0,owed);
    // Counted from the last answer, so frequent calls cannot push the next read away.
    else if(gap!==null)arm(Math.max(0,lastAt+gap-Date.now()),"timer");
  }
  function go(reason:PollReason):Promise<void>{
    if(stopped)return Promise.resolve();
    if(busy){if(reason==="now")again=true;return running;}
    if(hidden()||Math.max(sharedUntil,ownUntil)>Date.now()){if(owed!=="now")owed=reason;schedule();return Promise.resolve();}
    clear();owed=null;busy=true;const before=sharedUntil;
    running=(async()=>{
      try{await run(reason);refusals=0;}
      catch(error){
        const refusal=error as {status?:unknown;retryAfterMs?:unknown}|null;
        if(refusal?.status===429){ownUntil=Date.now()+(typeof refusal.retryAfterMs==="number"?Math.max(MIN_PAUSE_MS,refusal.retryAfterMs):backoff(refusals));refusals++;owed=reason;}
      }
      if(sharedUntil>before&&pollingPaused())owed=reason;
      busy=false;lastAt=Date.now();
      if(again){again=false;owed="now";}
      schedule();
    })();
    return running;
  }
  const visibility=()=>{if(hidden())clear();else if(owed||interval()!==null)void go(owed??"show");};
  if(!options.whenHidden&&typeof document!=="undefined")document.addEventListener("visibilitychange",visibility);
  if(options.immediate===false)schedule();else void go("now");
  return{
    now:()=>go("now"),
    reschedule(){if(!busy)schedule();},
    stop(){stopped=true;clear();if(typeof document!=="undefined")document.removeEventListener("visibilitychange",visibility);}
  };
}
