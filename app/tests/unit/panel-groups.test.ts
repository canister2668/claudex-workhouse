import {expect,it,vi} from "vitest";
import {groupPanelItems,markAllSeen,markSeen,previewRows,readPanelPrefs,workspaceChips,type PanelPrefs} from "../../src/web/panel-groups";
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
