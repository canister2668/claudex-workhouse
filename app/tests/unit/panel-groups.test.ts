import {expect,it,vi} from "vitest";
import {fitChips,groupPanelItems,isFresh,markAllSeen,markSeen,previewRows,readPanelPrefs,workspaceChips,type PanelPrefs} from "../../src/web/panel-groups";
import type {BadgeState} from "../../src/web/ui/status-badge";
const prefs:PanelPrefs={mode:"project",favorites:["star"],since:100,seen:{},workspace:"all",collapsed:[],pinnedWorkspaces:[]};
const item=(key:string,projectId:string,state:BadgeState="completed",time=200)=>({
  key,entry:key,updatedAt:new Date(time).toISOString(),projectId,project:"same name",state
});
const rows=[item("a","1"),item("b","2","running"),item("star","2"),item("c","1","attention")];
it("pins only once and separates projects with the same title",()=>{
  expect(groupPanelItems(rows,prefs).map(group=>group.rows.map(row=>row.key))).toEqual([["star"],["a","c"],["b"]]);
});
it("prioritizes requests needing input in the status view",()=>{
  expect(groupPanelItems(rows,{...prefs,mode:"status"}).map(group=>group.id)).toEqual(["favorites","attention","running","completed"]);
});
it("does not count old history or active work, and recognizes a later completion",()=>{
  const unread=(state:PanelPrefs,time:number)=>groupPanelItems([item("a","1","completed",time)],state)[0].rows[0].unread;
  expect(unread(prefs,50)).toBe(false);
  expect(unread(prefs,200)).toBe(true);
  const read=markSeen(prefs,"a",new Date(200).toISOString());
  expect(unread(read,200)).toBe(false);
  expect(unread(read,300)).toBe(true);
  expect(groupPanelItems([rows[1]],prefs)[0].rows[0].unread).toBe(false);
});
it("builds one chip per workspace with unread and running markers, pinned first",()=>{
  const items=[item("a","1","completed",300),item("b","2","running",250),item("c","2","completed",200),item("d","3","completed",50)];
  expect(workspaceChips(items,prefs).map(chip=>[chip.id,chip.unread,chip.running,chip.count])).toEqual([["1",1,false,1],["2",1,true,2],["3",0,false,1]]);
  expect(workspaceChips(items,{...prefs,pinnedWorkspaces:["3"]}).map(chip=>chip.id)).toEqual(["3","1","2"]);
});
it("previews the newest rows of a group",()=>{
  const rows=["a","b","c","d","e","f","g"].map((key,index)=>({key,state:(index===5?"running":"completed") as BadgeState,unread:index===6}));
  expect(previewRows(rows,3).map(row=>row.key)).toEqual(["a","b","c"]);
  expect(previewRows(rows.slice(0,2),3).map(row=>row.key)).toEqual(["a","b"]);
});
it("upgrades stored preferences that predate workspace chips",()=>{
  const stored=JSON.stringify({mode:"project",favorites:[],since:1,seen:{}});
  vi.stubGlobal("localStorage",{getItem:()=>stored,setItem:()=>{}});
  expect(readPanelPrefs()).toMatchObject({workspace:"all",collapsed:[],pinnedWorkspaces:[]});
  vi.unstubAllGlobals();
});
it("drops malformed workspace preferences instead of trusting them",()=>{
  const stored=JSON.stringify({mode:"project",favorites:[],since:1,seen:{},workspace:"",collapsed:["project:a",7,null],pinnedWorkspaces:"a"});
  vi.stubGlobal("localStorage",{getItem:()=>stored,setItem:()=>{}});
  expect(readPanelPrefs()).toMatchObject({workspace:"all",collapsed:["project:a"],pinnedWorkspaces:[]});
  vi.unstubAllGlobals();
});
it("marks every unread item in scope read and leaves active work alone",()=>{
  const items=[item("a","1","completed",200),item("b","1","running",200),item("c","2","completed",300)];
  const next=markAllSeen(prefs,[items[0],items[1]]);
  expect(groupPanelItems(items,next).flatMap(group=>group.rows).filter(row=>row.unread).map(row=>row.key)).toEqual(["c"]);
  expect(markAllSeen(next,[items[0]])).toBe(next);
});

const turnPrefs:PanelPrefs={...prefs,mode:"turn"};
it("puts what waits on the user first and never hides it under favorites",()=>{
  const now=Date.now(),at=(key:string,state:BadgeState,time=50)=>({...item(key,"1",state),updatedAt:new Date(time).toISOString()});
  const items=[at("old","completed"),at("live","running"),at("star","completed"),at("ask","attention",now),at("bad","failed",now),at("done","completed",now)];
  expect(groupPanelItems(items,turnPrefs).map(group=>[group.id,group.rows.map(row=>row.key)])).toEqual([
    ["mine",["ask","bad","done"]],["live",["live"]],["favorites",["star"]],["recent",["old"]]
  ]);
});
it("stops calling a question the user's turn after two weeks without an answer",()=>{
  const days=(count:number)=>new Date(Date.now()-count*86_400_000).toISOString();
  const group=(count:number)=>groupPanelItems([{...item("ask","1","attention"),updatedAt:days(count)}],turnPrefs)[0].id;
  expect(group(1)).toBe("mine");
  expect(group(20)).toBe("recent");
});
it("treats an unopened failure as fresh until it is seen",()=>{
  const failed=item("bad","1","failed",200);
  expect(isFresh(prefs,failed)).toBe(true);
  const seen=markAllSeen(prefs,[failed]);
  expect(isFresh(seen,failed)).toBe(false);
  expect(markAllSeen(seen,[failed])).toBe(seen);
});
it("moves stored grouping choices to the turn order once",()=>{
  let stored=JSON.stringify({mode:"project",favorites:[],since:1,seen:{}});
  vi.stubGlobal("localStorage",{getItem:()=>stored,setItem:()=>{}});
  const moved=readPanelPrefs();
  expect(moved.mode).toBe("turn");
  stored=JSON.stringify({...moved,mode:"project"});
  expect(readPanelPrefs().mode).toBe("project");
  vi.unstubAllGlobals();
});

it("keeps the chips that fit in order and never drops the selected one",()=>{
  const room={available:300,lead:40,more:50,gap:2},fit=(widths:number[],active=-1,extra={})=>[...fitChips(widths,active,{...room,...extra})].sort((a,b)=>a-b);
  expect(fit([80,80,90])).toEqual([0,1,2]);
  expect(fit([80,84,90])).toEqual([0,1,2]);
  expect(fit([80,84,91])).toEqual([0,1]);
  expect(fit([80,80,80,80,80])).toEqual([0,1]);
  expect(fit([80,80,80,80,80],4)).toEqual([0,4]);
  expect(fit([80,80,80,80,80],1)).toEqual([0,1]);
  // A later, shorter chip does not jump ahead of the order.
  expect(fit([80,150,20,80])).toEqual([0]);
  expect(fit([200,200,200],2,{available:120})).toEqual([2]);
  expect(fit([])).toEqual([]);
});
