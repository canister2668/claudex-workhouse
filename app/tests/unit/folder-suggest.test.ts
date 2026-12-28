import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { namedFolders, suggestFolder, type SuggestInput } from "../../src/server/folder-suggest.js";

let root:string;
const put=(...files:string[])=>{for(const file of files){fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),"x");}};
const ask=(input:Partial<SuggestInput>)=>suggestFolder({root,files:[],prompt:"",recent:[],chosen:[],...input});
const folders=(value:Awaited<ReturnType<typeof ask>>)=>value.candidates.map(item=>item.folder);
beforeEach(()=>{root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),"folder-suggest-")));put("앱/샘플 앱/설명.md","앱/샘플 앱 2/설명.md","shop/package.json","shop/src/a.ts","tool-a/x.txt","tool-b/x.txt","node_modules/shop-kit/index.js",".ssh/id");});
afterEach(()=>fs.rmSync(root,{recursive:true,force:true}));

describe("the folder a session is about",()=>{
  it("is the project of the files it changed",async()=>{
    expect(await ask({files:["shop/src/a.ts","shop/src/deep/b.ts"]})).toEqual({folder:"shop",candidates:[{folder:"shop",reason:"session"}]});
    expect((await ask({files:["tool-a/x.txt"]})).folder).toBe("tool-a");
    put("package.json");fs.rmSync(path.join(root,"shop/package.json"));expect((await ask({files:["shop/src/a.ts"]})).folder).toBe("");
  });
  it("is not decided when the files lie in several projects, or in one inside another",async()=>{
    const two=await ask({files:["shop/src/a.ts","tool-a/x.txt","shop/b.ts"]});expect(two.folder).toBeNull();expect(folders(two)).toEqual(["shop","tool-a"]);
    put("shop/plugin/package.json");const nested=await ask({files:["shop/plugin/a.ts"]});expect(nested.folder).toBeNull();expect(folders(nested)).toEqual(["shop/plugin","shop"]);
    const plain=await ask({files:["앱/샘플 앱/그림/a.png"]});fs.mkdirSync(path.join(root,"앱/샘플 앱/그림"));expect(plain.folder).toBeNull();expect(folders(plain)).toEqual(["앱/샘플 앱","앱"]);
    // Once the owner has chosen, the same question is not asked again.
    expect((await ask({files:["앱/샘플 앱/그림/a.png"],chosen:["앱/샘플 앱","tool-a"]})).folder).toBe("앱/샘플 앱");
    expect((await ask({files:["앱/샘플 앱/그림/a.png","tool-b/x.txt"],chosen:["앱/샘플 앱"]})).folder).toBeNull();
  });
  it("is the folder most commands of the session were about",async()=>{
    put("work/game-a/src/a.lua","work/game-b/b.lua","docs/x.md","scripts/y.sh");
    const steps=["cd work/game-a; sed -n 1,5p src/a.lua","ls docs",`cat ${root}/work/game-a/src/a.lua`,"/bin/sh -lc \"grep -n x work/game-a/src/a.lua\"","echo done"];
    expect(await ask({steps})).toEqual({folder:"work/game-a",candidates:[{folder:"work/game-a",reason:"used"}]});
    expect((await ask({steps:["cat src/a.lua","ls src/","cat src/a.lua"],cwd:path.join(root,"work/game-a")})).folder).toBe("work/game-a");
    expect((await ask({steps:Array(4).fill("cat '앱/샘플 앱/설명.md'"),chosen:["앱/샘플 앱"]})).folder).toBe("앱/샘플 앱");
    // Files in a folder without a project mark are enough together with the commands.
    expect((await ask({steps,files:["work/game-a/src/a.lua"]})).folder).toBe("work/game-a");
  });
  it("still asks when the commands do not settle it, or the request names another folder",async()=>{
    put("work/game-a/a.lua","work/game-b/b.lua","docs/x.md");const a="cat work/game-a/a.lua",b="cat work/game-b/b.lua";
    for(const steps of [[a,a],[a,b,a,b],[`${a} work/game-b/b.lua`,`${a} work/game-b/b.lua`,`${a} work/game-b/b.lua`],["cat docs/x.md","ls docs/","cat docs/x.md"],["cat /etc/passwd","cat ../x/a","cat .ssh/id","cat none/a"]])expect((await ask({steps})).folder).toBeNull();
    expect((await ask({steps:[a,a,a],prompt:"game-b를 고쳐 줘"})).folder).not.toBe("work/game-a");
  });
  it("is the one the request names, and the longer name wins",async()=>{
    expect((await ask({prompt:"shop의 결제 화면을 고쳐 줘"})).folder).toBe("shop");
    put("앱/샘플 앱/AGENTS.md","앱/샘플 앱 2/AGENTS.md");
    expect((await ask({prompt:"샘플 앱 2를 고쳐 줘"})).folder).toBe("앱/샘플 앱 2");expect((await ask({prompt:"앱/샘플 앱/설명.md 고쳐"})).folder).toBe("앱/샘플 앱");
    const both=await ask({prompt:"샘플 앱하고 shop을 비교해"});expect(both.folder).toBeNull();expect(folders(both).sort()).toEqual(["shop","앱/샘플 앱"].sort());
  });
  it("is open when the request leads away from the session, and when only older work is known",async()=>{
    const away=await ask({files:["shop/src/a.ts"],prompt:"tool-b를 고쳐 줘"});expect(away.folder).toBeNull();expect(folders(away)).toEqual(["shop","tool-b"]);
    expect(await ask({prompt:"버그를 고쳐 줘",recent:["tool-a","gone"]})).toEqual({folder:null,candidates:[{folder:"tool-a",reason:"recent"}]});
    expect(await ask({})).toEqual({folder:null,candidates:[]});
  });
  it("never offers folders that do not exist, lie outside or hold secrets",async()=>{
    expect(await ask({files:["../x/a","/etc/passwd",".ssh/id","none/a.txt",".workhouse/work/a"],prompt:"node_modules/shop-kit 고쳐"})).toEqual({folder:null,candidates:[]});
  });
  it("does not take ordinary words for a folder",()=>{
    expect(namedFolders("make the app and test it, shopping list, myshop",["app","test","shop"])).toEqual([]);expect(namedFolders("fix shop.",["shop","tool-a"])).toEqual(["shop"]);
    expect(namedFolders("상점주인을 고쳐",["상점"])).toEqual([]);expect(namedFolders("상점을 고쳐",["상점"])).toEqual(["상점"]);
  });
});
