import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { suggestFolder, type SuggestInput } from "../../src/server/folder-suggest.js";
import { makeFresh } from "../../src/server/pc-fresh.js";
import { emptyMemory, folderBundle, leadingName, learnPick, namedProjects, PcProjects, staysOnServer, type PcProject, type ProjectMemory } from "../../src/server/pc-projects.js";

const project=(name:string,change:Partial<PcProject>={}):PcProject=>({id:name,name,aliases:[],folders:[`work/${name}`],reads:[],copies:[],ask:false,joins:false,fresh:null,...change});
const shop=project("shop",{name:"별빛상점",aliases:["상점","Star Shop"],folders:["work/shop","work/shop-ui"],copies:["work/shop-pc"]}),hero=project("hero",{name:"용사 미나",aliases:["미나"]}),mod=project("mod",{name:"미나 모듈",aliases:["미나"]}),tale=project("tale",{name:"달빛이야기",folders:["work/tale-a","work/tale-b"],ask:true});
const memory:ProjectMemory={...emptyMemory(),projects:[shop,hero,mod,tale],serverWords:["라이브 반영","Proton"]};
let root:string;
beforeEach(()=>{root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),"pc-projects-")));for(const item of ["shop","shop-ui","shop-pc","hero","mod","tale-a","tale-b","other"])fs.mkdirSync(path.join(root,"work",item),{recursive:true});});
afterEach(()=>fs.rmSync(root,{recursive:true,force:true}));
const ask=(prompt:string,change:Partial<SuggestInput>={})=>suggestFolder({root,files:[],recent:[],chosen:[],memory,prompt,...change});
const names=(prompt:string)=>namedProjects(prompt,memory.projects).map(item=>item.id);

describe("the project a request names",()=>{
  it("is found by every name, with Korean endings and in Latin letters",async()=>{
    for(const prompt of ["상점 화면 개선 시안","상점봇수정해줘","별빛상점은 어때?","star shop: fix the menu"])expect(names(prompt)).toEqual(["shop"]);
    expect(await ask("상점 화면을 고쳐 줘")).toMatchObject({folder:"work/shop",project:"별빛상점",candidates:[{folder:"work/shop",reason:"project"},{folder:"work/shop-ui",reason:"project"}]});
    for(const prompt of ["상점주인을 고쳐","노상점","workshop star shops"])expect(names(prompt)).toEqual([]);
  });
  it("asks when a name means two projects or two are named; the longer name is clear",async()=>{
    const both=await ask("미나 이벤트 추가");expect(both.folder).toBeNull();expect(both.candidates.map(item=>item.folder)).toEqual(["work/hero","work/mod"]);
    expect((await ask("용사 미나 이벤트 추가")).folder).toBe("work/hero");expect((await ask("미나 모듈 이벤트 추가")).folder).toBe("work/mod");
    expect((await ask("상점에 쓴 방식을 용사 미나에도 적용")).folder).toBeNull();
  });
  it("takes the subject of a long plan, not what it mentions once",()=>{
    const plan=(first:string,other:number)=>`${first}\n${"상점 메뉴와 진열을 늘리는 내용을 자세히 적는다. ".repeat(40)}${"용사 미나 ".repeat(other)}`;
    expect(names(plan("상점 확장 계획.",2))).toEqual(["shop"]);expect(names(plan("상점 확장 계획.",20)).sort()).toEqual(["hero","shop"]);expect(names(plan("용사 미나 방식을 상점에.",1)).sort()).toEqual(["hero","shop"]);
  });
  it("does not listen to attached files, links and paths",()=>{
    expect(names("이거 봐 줘 [첨부 파일 — 참고]\n- /x/상점 (상점.md)")).toEqual([]);expect(names("https://example.com/상점 고쳐")).toEqual([]);
  });
  it("asks when the owner has not settled the original, and never takes a copy",async()=>{
    const open=await ask("달빛이야기 버그");expect(open.folder).toBeNull();expect(open.candidates.map(item=>item.folder)).toEqual(["work/tale-a","work/tale-b"]);
    const step="cat work/shop-pc/",steps=[step,step,step,step],copy=await ask("",{steps,recent:["work/shop-pc"],chosen:["work/shop-pc"]});
    expect(copy.folder).toBeNull();expect(copy.candidates.map(item=>item.folder)).toEqual(["work/shop","work/shop-pc"]);
    expect((await ask("work/shop-pc 에서 고쳐 줘")).folder).toBeNull();
    expect((await ask("상점 고쳐 줘",{recent:["work/shop-pc"],chosen:["work/shop-pc"]})).candidates.map(item=>item.folder)).not.toContain("work/shop-pc");
  });
  it("leaves releases on the server and asks when the session worked elsewhere",async()=>{
    expect(await ask("상점 라이브반영 해줘")).toMatchObject({folder:null,server:true});expect((await ask("상점 proton 업로드")).folder).toBeNull();
    const steps=Array(4).fill("ls work/other/");expect((await ask("상점 고쳐 줘",{steps})).folder).toBeNull();expect((await ask("work/other 처럼 상점을 고쳐 줘")).folder).toBeNull();
    // A session at work in another folder of the same project stays there.
    expect((await ask("상점 고쳐 줘",{steps:Array(4).fill("ls work/shop-ui/")})).folder).toBe("work/shop-ui");
  });
});

describe("what a choice teaches",()=>{
  const at="2026-01-01T00:00:00.000Z",learn=(value:ProjectMemory,...picks:Array<[string,string]>)=>picks.reduce((state,[prompt,folder])=>learnPick(state,prompt,folder,at),value);
  it("takes a new name after the same choice twice, for a known and for a new project",()=>{
    const once=learn(memory,["반짝가게 메뉴 추가","work/shop"]);expect(namedProjects("반짝가게 고쳐",once.projects)).toEqual([]);
    expect(namedProjects("반짝가게 고쳐",learn(once,["반짝가게는 왜 느려?","work/shop"]).projects).map(item=>item.id)).toEqual(["shop"]);
    const fresh=learn(emptyMemory(),["바다마을 UI","work/other"],["바다마을봇 버그","work/other"]);expect(fresh.projects).toMatchObject([{name:"바다마을",folders:["work/other"],ask:false}]);
  });
  it("learns nothing from ordinary words or from choices that disagree",()=>{
    expect(learn(memory,["버그 수정해줘","work/shop"],["버그 고쳐","work/shop"]).projects).toEqual(memory.projects);
    expect(learn(memory,["반짝가게 고쳐","work/shop"],["반짝가게 고쳐","work/hero"],["반짝가게 고쳐","work/hero"]).projects).toEqual(memory.projects);
    expect([leadingName("이거 고쳐줘"),leadingName("https://a.b/c 설치"),leadingName("바다마을봇 어때")]).toEqual([null,null,"바다마을"]);
  });
  it("asks from now on when the owner corrects a name",()=>{
    const value=learn(memory,["상점 고쳐","work/hero"]);expect(namedProjects("상점 고쳐",value.projects).map(item=>item.id)).toEqual(["shop","hero"]);
  });
  it("changes the main folder only after two choices in a row, and never to a copy",()=>{
    const main=(...folders:string[])=>learn(memory,...folders.map(folder=>["상점 고쳐",folder] as [string,string])).projects[0]!.folders[0];
    expect(main("work/shop-ui")).toBe("work/shop");expect(main("work/shop-ui","work/shop","work/shop-ui")).toBe("work/shop");expect(main("work/shop-ui","work/shop-ui")).toBe("work/shop-ui");expect(main("work/shop-pc","work/shop-pc")).toBe("work/shop");
  });
  it("is stored, and an outdated list does not replace what was learned",async()=>{
    let stored:any=null;const db={getSystemSetting:async()=>stored?{value:stored}:null,putSystemSetting:async(_key:string,value:unknown)=>{stored=structuredClone(value);}} as any,list=await PcProjects.open(db);
    await list.save("w",0,{projects:memory.projects,serverWords:[]});await list.learn("w","상점 고쳐","work/shop");
    await expect(list.save("w",1,{projects:[],serverWords:[]})).rejects.toMatchObject({code:"PC_PROJECTS_CHANGED"});
    expect((await PcProjects.open(db)).of("w")).toMatchObject({revision:2,projects:memory.projects,picks:[{projectId:"shop",folder:"work/shop"}]});expect(list.of("other").projects).toEqual([]);
  });
});

describe("work that needs more than one folder",()=>{
  const cover=project("cover",{name:"표지 그림",aliases:["표지","대표 이미지"],folders:["work/other"],reads:["docs"],joins:true}),bot=project("bot",{name:"별빛상점",aliases:["상점"],folders:["work/shop","work/shop-ui"],reads:["work/lib","work/shop/art"]}),unsure=project("unsure",{name:"달빛",folders:["work/tale-a","work/tale-b"],ask:true});
  const list=[cover,bot,unsure],all:ProjectMemory={...emptyMemory(),projects:list},look=(prompt:string)=>ask(prompt,{memory:all});
  it("takes the folders of a project together, and only the chosen one when that is not settled",()=>{
    expect(folderBundle(list,"상점 버그","work/shop")).toEqual({folders:["work/shop","work/shop-ui"],reads:["work/lib"]});
    expect(folderBundle(list,"상점 버그","work/shop-ui")).toEqual({folders:["work/shop-ui"],reads:["work/lib","work/shop/art"]});
    expect(folderBundle(list,"달빛 버그","work/tale-a")).toEqual({folders:["work/tale-a"],reads:[]});expect(folderBundle(list,"아무거나","work/mod")).toEqual({folders:["work/mod"],reads:[]});expect(folderBundle(list,"상점","")).toEqual({folders:[""],reads:[]});
  });
  it("sends the folder for pictures together with the project they are for",async()=>{
    expect(await look("상점 캐릭터를 보고 새로운 대표 이미지 만들어줘")).toMatchObject({folder:"work/shop",project:"별빛상점"});expect(folderBundle(list,"상점 대표 이미지 만들어줘","work/shop")).toEqual({folders:["work/other"],reads:["work/shop","work/shop-ui","docs","work/lib"]});
    // Whose pictures they are is not known, or not settled: the owner says it.
    expect(await look("새로운 대표 이미지 만들어줘")).toMatchObject({folder:null});expect(await look("달빛 표지 만들어줘")).toMatchObject({folder:null,candidates:[{folder:"work/tale-a"},{folder:"work/tale-b"}]});expect(folderBundle(list,"달빛 표지","work/tale-a")).toEqual({folders:["work/other"],reads:["work/tale-a","docs"]});
    expect((await look("상점이랑 달빛 표지 만들어줘")).folder).toBeNull();
    // A choice for such a request does not make the picture word a name of that project.
    const after=learnPick(learnPick(all,"바다마을 표지 만들어줘","work/hero","t"),"바다마을 대표 이미지","work/hero","t");expect(after.projects.slice(0,3)).toEqual(list);expect(after.projects[3]).toMatchObject({name:"바다마을",folders:["work/hero"],joins:false,fresh:null});
  });
  it("offers the newest version in a new folder only while the folder is open",async()=>{
    const fresh={label:"라이브 카드 받아 새 폴더에서 시작",prefix:"work/tale",command:"tools/pull.cjs tale"},spell=project("spell",{name:"달빛 카드",folders:["work/tale-b"]}),memory={...all,projects:[...list.slice(0,2),{...unsure,fresh},spell]};
    expect((await ask("달빛 새 장면 추가",{memory})).fresh).toEqual({project:"unsure",label:fresh.label});expect(await ask("달빛 카드 고쳐줘",{memory})).toMatchObject({folder:"work/tale-b",project:"달빛 카드"});expect((await ask("달빛 카드 고쳐줘",{memory})).fresh).toBeUndefined();expect((await ask("달빛 라이브 반영",{memory:{...memory,serverWords:["라이브 반영"]}})).fresh).toBeUndefined();
  });
});

describe("a new folder with the newest version",()=>{
  const day=new Date(2026,11,28),fresh=(command:string,prefix="work/tale")=>({label:"",prefix,command}),script=(name:string,text:string)=>{fs.mkdirSync(path.join(root,"tools"),{recursive:true});fs.writeFileSync(path.join(root,"tools",name),text);};
  it("is filled by the script of the owner, which sees none of our settings",async()=>{
    process.env.CLAUDEX_TEST_SECRET="hidden";script("pull.cjs","require('fs').writeFileSync('live.json',JSON.stringify([process.argv.slice(2),process.env.CLAUDEX_TEST_SECRET??null]))");
    try{expect(await makeFresh(root,fresh("tools/pull.cjs id-1"),day)).toBe("work/tale-20261228");expect(await makeFresh(root,fresh("tools/pull.cjs id-1"),day)).toBe("work/tale-20261228-2");}finally{delete process.env.CLAUDEX_TEST_SECRET;}
    expect(JSON.parse(fs.readFileSync(path.join(root,"work/tale-20261228/live.json"),"utf8"))).toEqual([["id-1"],null]);
  });
  it("leaves nothing behind when it fails, and runs only scripts of the workspace",async()=>{
    script("fails.cjs","process.exit(1)");script("empty.cjs","");script("half.cjs","require('fs').writeFileSync('part','x');process.exit(1)");script("tool.sh","");fs.symlinkSync("/bin/sh",path.join(root,"tools/out.js"));const before=fs.readdirSync(path.join(root,"work"));
    for(const name of ["fails.cjs","empty.cjs"])await expect(makeFresh(root,fresh(`tools/${name}`),day)).rejects.toMatchObject({code:"PC_FRESH_FAILED"});
    for(const command of ["tools/tool.sh","tools/out.js","tools/none.js","../x.js","/bin/sh","tools/empty.cjs ;ls","tools/empty.cjs $(id)",""])await expect(makeFresh(root,fresh(command),day),command).rejects.toMatchObject({code:"PC_FRESH_SCRIPT"});
    expect(fs.readdirSync(path.join(root,"work"))).toEqual(before);await expect(makeFresh(root,fresh("tools/half.cjs"),day)).rejects.toMatchObject({code:"PC_FRESH_FAILED"});expect(fs.readdirSync(path.join(root,"work/tale-20261228"))).toEqual(["part"]);
  });
});

describe("work that starts without a question",()=>{
  it("keeps work for the server there, unless the request says not to do it",()=>{
    for(const text of ["상점 라이브 반영해 줘","상점 고치고 라이브반영까지","라이브 반영은 하지 말고, 끝나면 Proton 업로드"])expect(staysOnServer(text,memory.serverWords)).toBe(true);
    for(const text of ["상점 고쳐 줘. 라이브 반영은 하지 마","라이브 반영하지 말고 상점만","라이브 반영 금지"])expect(staysOnServer(text,memory.serverWords)).toBe(false);
  });
  it("takes a workspace that is one project as a whole, but only while nothing speaks for a part",async()=>{
    const free={memory:{projects:[],serverWords:[]}};expect((await ask("버튼 색을 바꿔 줘",free)).folder).toBeNull();
    fs.mkdirSync(path.join(root,".git"));expect((await ask("버튼 색을 바꿔 줘",free)).folder).toBeNull();
    fs.writeFileSync(path.join(root,"package.json"),"{}");expect(await ask("버튼 색을 바꿔 줘",free)).toEqual({folder:"",candidates:[{folder:"",reason:"workspace"}]});
    expect((await ask("",free)).folder).toBeNull();expect((await ask("버튼 색을 바꿔 줘")).folder).toBeNull();
    expect((await ask("버튼 색을 바꿔 줘",{...free,chosen:["work/shop"]})).folder).toBeNull();
  });
  it("takes a folder written in the request although nothing marks it as a project",async()=>{
    for(const prompt of ["work/other 폴더에 글을 추가해 줘","work/other/ 정리"])expect((await ask(prompt)).folder).toBe("work/other");
    fs.mkdirSync(path.join(root,"work/other/part"));expect((await ask("work/other/part 정리")).folder).toBeNull();expect((await ask("work/other 와 work/hero 비교")).folder).toBeNull();
  });
  it("remembers the workspaces that always use the PC, without touching the list being edited",async()=>{
    let stored:unknown=null;const db={getSystemSetting:async()=>stored?{value:stored}:null,putSystemSetting:async(_:string,value:unknown)=>{stored=value;}} as any,first=await PcProjects.open(db);
    await first.setAlways("nas",true);expect(first.always()).toEqual(["nas"]);await first.save("nas",0,{projects:[shop],serverWords:[]});
    const again=await PcProjects.open(db);expect(again.always()).toEqual(["nas"]);expect(again.of("nas").revision).toBe(1);await again.setAlways("nas",false);expect(again.always()).toEqual([]);expect(again.of("nas").projects).toHaveLength(1);
  });
});
