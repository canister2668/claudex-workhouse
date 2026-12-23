import type {BadgeState} from "./ui/status-badge";

export type PanelMode="turn"|"project"|"status";
// 2: the list groups by whose turn it is by default; older stored choices move over once.
const PANEL_LAYOUT=2;
export type PanelPrefs={mode:PanelMode;favorites:string[];since:number;seen:Record<string,number>;
  // "all" or a project id; collapsed holds group ids; pinned holds project ids shown first in the chip row.
  workspace:string;collapsed:string[];pinnedWorkspaces:string[];layout?:number};
export const ALL_WORKSPACES="all";
export const GROUP_PREVIEW_LIMIT=5;
const storageKey="deck-session-groups-v1";

export function readPanelPrefs():PanelPrefs{
  const fallback:PanelPrefs={mode:"turn",layout:PANEL_LAYOUT,favorites:[],since:Date.now(),seen:{},workspace:ALL_WORKSPACES,collapsed:[],pinnedWorkspaces:[]};
  const strings=(value:unknown)=>Array.isArray(value)?value.filter((id):id is string=>typeof id==="string"):[];
  try{
    const value=JSON.parse(localStorage.getItem(storageKey)??"null");
    if(value&&Array.isArray(value.favorites)&&value.favorites.every((id:unknown)=>typeof id==="string")&&
      Number.isFinite(value.since)&&value.seen&&typeof value.seen==="object"&&!Array.isArray(value.seen)){
      return {...value,layout:PANEL_LAYOUT,mode:value.layout===PANEL_LAYOUT&&(value.mode==="status"||value.mode==="project")?value.mode:"turn",
        workspace:typeof value.workspace==="string"&&value.workspace?value.workspace:ALL_WORKSPACES,
        collapsed:strings(value.collapsed),pinnedWorkspaces:strings(value.pinnedWorkspaces)};
    }
  }catch{}
  return fallback;
}
export function savePanelPrefs(prefs:PanelPrefs){
  try{localStorage.setItem(storageKey,JSON.stringify(prefs));}catch{}
}
export function markSeen(prefs:PanelPrefs,key:string,updatedAt:string){
  const time=Date.parse(updatedAt);
  if(!Number.isFinite(time)||time<=Math.max(prefs.since,prefs.seen[key]??0))return prefs;
  const seen={...prefs.seen,[key]:time};
  if(Object.keys(seen).length>500){
    const oldest=Math.min(...Object.values(seen));
    for(const id of Object.keys(seen))if(seen[id]===oldest)delete seen[id];
    return {...prefs,since:oldest,seen};
  }
  return {...prefs,seen};
}

export type PanelItem<T>={entry:T;key:string;state:BadgeState;projectId:string;project:string;updatedAt:string};
export function groupPanelItems<T>(items:PanelItem<T>[],prefs:PanelPrefs){
  const groups=new Map<string,{id:string;project:string;status:BadgeState|null;rows:(PanelItem<T>&{favorite:boolean;unread:boolean})[]}>();
  const favorites=new Set(prefs.favorites);
  for(const item of items){
    const favorite=favorites.has(item.key);
    const status=prefs.mode==="status"&&!favorite?item.state:null;
    // "turn" puts what waits on the user first, even when it is a favorite.
    const turn=prefs.mode!=="turn"?null:item.state==="attention"&&!isForgotten(item)||isFresh(prefs,item)?"mine":item.state==="running"||item.state==="delayed"?"live":favorite?"favorites":"recent";
    const id=turn??(favorite?"favorites":status??"project:"+item.projectId);
    if(!groups.has(id))groups.set(id,{id,project:item.project,status,rows:[]});
    const unread=isUnread(prefs,item);
    groups.get(id)!.rows.push({...item,favorite,unread});
  }
  const order=prefs.mode==="turn"?["mine","live","favorites","recent"]:["favorites","attention","running","delayed","failed","completed"];
  const rank=(id:string)=>id.startsWith("project:")?order.length:order.indexOf(id);
  return [...groups.values()].sort((a,b)=>rank(a.id)-rank(b.id));
}

// A question left unanswered this long is history, not a turn. It keeps its
// "needs a check" label among the recent rows.
const FORGOTTEN_MS=14*86_400_000;
const isForgotten=(item:{updatedAt:string})=>Date.now()-Date.parse(item.updatedAt)>FORGOTTEN_MS;

export const isUnread=(prefs:PanelPrefs,item:{key:string;state:BadgeState;updatedAt:string})=>
  item.state==="completed"&&Date.parse(item.updatedAt)>Math.max(prefs.since,prefs.seen[item.key]??0);

// A result nobody has opened yet, good or bad.
export const isFresh=(prefs:PanelPrefs,item:{key:string;state:BadgeState;updatedAt:string})=>
  (item.state==="completed"||item.state==="failed")&&Date.parse(item.updatedAt)>Math.max(prefs.since,prefs.seen[item.key]??0);

export type WorkspaceChip={id:string;project:string;unread:number;running:boolean;pinned:boolean;count:number};
// One chip per project, pinned first, then the most recently active.
export function workspaceChips<T>(items:PanelItem<T>[],prefs:PanelPrefs):WorkspaceChip[]{
  const chips=new Map<string,WorkspaceChip&{latest:number}>();
  const pinned=new Set(prefs.pinnedWorkspaces);
  for(const item of items){
    let chip=chips.get(item.projectId);
    if(!chip)chips.set(item.projectId,chip={id:item.projectId,project:item.project,unread:0,running:false,pinned:pinned.has(item.projectId),count:0,latest:0});
    chip.count++;
    if(isUnread(prefs,item))chip.unread++;
    if(item.state==="running")chip.running=true;
    chip.latest=Math.max(chip.latest,Date.parse(item.updatedAt)||0);
  }
  const order=prefs.pinnedWorkspaces;
  return [...chips.values()].sort((a,b)=>a.pinned!==b.pinned?(a.pinned?-1:1):
    a.pinned?order.indexOf(a.id)-order.indexOf(b.id):b.latest-a.latest).map(({latest,...chip})=>chip);
}

// A preview shows the newest rows of a group; older running or unread rows stay reachable
// through the workspace chip, whose markers count them.
export function previewRows<R>(rows:R[],limit=GROUP_PREVIEW_LIMIT):R[]{
  return rows.length<=limit?rows:rows.slice(0,limit);
}

// Marks every unread completed item read; returns the same prefs object when nothing changed.
export function markAllSeen(prefs:PanelPrefs,items:{key:string;state:BadgeState;updatedAt:string}[]){
  let next=prefs;
  for(const item of items)if(isFresh(next,item))next=markSeen(next,item.key,item.updatedAt);
  return next;
}

// Which chips stay in the row: as many as fit in their usual order, always keeping the
// selected one, which takes the last visible place when its own is out of reach.
// `lead` is the "all" chip and `more` the "+N" button; -1 means "all" is selected.
export function fitChips(widths:number[],active:number,room:{available:number;lead:number;more:number;gap:number}):Set<number>{
  const {available,lead,more,gap}=room,everything=new Set(widths.keys());
  // Sub-pixel rounding must not push a chip out of a row it exactly fills.
  let left=available+.5-lead;
  if(widths.reduce((sum,width)=>sum+gap+width,0)<=left)return everything;
  left-=gap+more;
  const visible=new Set<number>();
  if(active>=0){visible.add(active);left-=gap+(widths[active]??0);}
  for(const [index,width] of widths.entries()){
    if(index===active)continue;
    left-=gap+width;
    if(left<0)break;
    visible.add(index);
  }
  return visible;
}
