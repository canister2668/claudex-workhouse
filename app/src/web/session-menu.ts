export type MenuPoint={top:number;bottom:number;left:number;right:number};
export type SessionMenuTarget={
  provider:string;taskId:string|null;threadId:string|null;title:string;status:string;
  executionHostId:string|null;workspaceId:string|null;
  moved?:boolean;
};

const LIVE=new Set(["pending","queued","running","waiting"]);
/** `unknown` is a session whose device stopped answering, so it may still be running. */
export const sessionMayRun=(status:string)=>LIVE.has(status)||status==="unknown";
export const sameSession=(left:{provider:string;taskId?:string|null;threadId?:string|null},right:{provider:string;taskId?:string|null;threadId?:string|null})=>
  left.provider===right.provider&&(left.threadId||right.threadId?left.threadId===right.threadId:Boolean(left.taskId)&&left.taskId===right.taskId);
/** The request that started the session, not its latest follow-up. */
export function firstTurn<T extends {id:string;provider:string;threadId?:string|null;createdAt?:string}>(rows:T[],target:SessionMenuTarget):T|null{
  return rows.filter(row=>sameSession({provider:row.provider,taskId:row.id,threadId:row.threadId},target))
    .sort((left,right)=>String(left.createdAt??"").localeCompare(String(right.createdAt??"")))[0]??null;
}

const HOLD_MS=480,SLOP=10;
/** Right click with a mouse, or a long press with a finger, opens the menu where it happened. */
export function sessionMenuGesture(node:HTMLElement,open:(point:MenuPoint)=>void){
  let handler=open,timer:ReturnType<typeof setTimeout>|undefined,startX=0,startY=0,heldAt=0;
  const show=(x:number,y:number)=>handler({top:y,bottom:y,left:x,right:x});
  const cancel=()=>{clearTimeout(timer);timer=undefined;};
  const down=(event:PointerEvent)=>{
    cancel();heldAt=0;
    if(event.pointerType==="mouse"||!event.isPrimary)return;
    startX=event.clientX;startY=event.clientY;
    timer=setTimeout(()=>{timer=undefined;heldAt=Date.now();show(startX,startY);},HOLD_MS);
  };
  const move=(event:PointerEvent)=>{if(timer&&Math.hypot(event.clientX-startX,event.clientY-startY)>SLOP)cancel();};
  const context=(event:MouseEvent)=>{
    event.preventDefault();
    // Android reports the same long press again as a context menu.
    if(heldAt)return;
    const touch=Boolean(timer);cancel();if(touch)heldAt=Date.now();
    // The keyboard's menu key has no position of its own.
    const rect=node.getBoundingClientRect(),inside=event.clientX>0||event.clientY>0;
    show(inside?event.clientX:rect.left+24,inside?event.clientY:rect.top+rect.height/2);
  };
  // Lifting the finger after a long press must not also open the session.
  const click=(event:MouseEvent)=>{if(heldAt&&Date.now()-heldAt<5000){event.preventDefault();event.stopPropagation();}heldAt=0;};
  node.addEventListener("pointerdown",down);node.addEventListener("pointermove",move);
  node.addEventListener("pointerup",cancel);node.addEventListener("pointercancel",cancel);
  node.addEventListener("contextmenu",context);node.addEventListener("click",click,true);
  return{
    update(next:(point:MenuPoint)=>void){handler=next;},
    destroy(){
      cancel();
      node.removeEventListener("pointerdown",down);node.removeEventListener("pointermove",move);
      node.removeEventListener("pointerup",cancel);node.removeEventListener("pointercancel",cancel);
      node.removeEventListener("contextmenu",context);node.removeEventListener("click",click,true);
    }
  };
}
