import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { heldPlaces, holdBack } from "../../src/server/folder-hold.js";
import { readPrograms } from "../../src/server/desktop-worker/programs.js";
import { heldNote, programsNote } from "../../src/server/run-on-pc.js";

const MB=1024*1024,files=(list:Record<string,number>)=>new Map(Object.entries(list).map(([name,size])=>[name,{size,mtimeMs:1,mode:0o644}]));
const root=fs.mkdtempSync(path.join(os.tmpdir(),"programs-"));
afterEach(()=>fs.rmSync(root,{recursive:true,force:true}));

describe("what waits on the server",()=>{
  it("is nothing in a folder of ordinary size",()=>{expect(holdBack(files({"a.ts":1,"영상.mp4":150*MB,"backup/a.zip":40*MB})).size).toBe(0);});
  it("is backups, archives and large files first, and never small sources",()=>{
    const held=holdBack(files({"src/a.ts":1000,"src/big.json":6*MB,"backup/a.sql":2*MB,"백업/설명.txt":1000,"old.zip":3*MB,"영상.mp4":300*MB,"작은.png":1000}));expect([...held.keys()].sort()).toEqual(["backup/a.sql","old.zip","src/big.json","영상.mp4"].sort());
  });
  it("is then the largest pictures and sounds, until the rest is small enough",()=>{
    const many=Object.fromEntries(Array.from({length:120},(_,index)=>[`에셋/${index}.png`,(2+index/100)*MB])),held=holdBack(files({...many,...Object.fromEntries(Array.from({length:50},(_,index)=>[`src/${index}.ts`,MB]))}));
    expect([...held.keys()].every(name=>name.endsWith(".png"))).toBe(true);expect(held.has("에셋/119.png")).toBe(true);expect(held.has("에셋/0.png")).toBe(false);
    // Sources alone are never held for their number.
    expect(holdBack(files(Object.fromEntries(Array.from({length:300},(_,index)=>[`src/${index}.ts`,MB])))).size).toBe(0);
  });
  it("is told to the task with its places",()=>{
    const held=[{path:"영상/a.mp4",size:300*MB},{path:"영상/b.mp4",size:10*MB},{path:"c.zip",size:2*MB}];expect(heldPlaces(held).places[0]).toEqual({folder:"영상",files:2,bytes:310*MB});
    expect(heldNote(held)).toContain("3 files, 312 MB");expect(heldNote(held)).toContain('"영상" (2, 310 MB)');expect(heldNote([])).toBe("");
  });
});

describe("the programs of the PC",()=>{
  it("are only those a task would find, without Windows programs under WSL",async()=>{
    const bin=path.join(root,"bin"),cache=path.join(root,"cache");fs.mkdirSync(bin,{recursive:true});fs.mkdirSync(path.join(cache,"chromium-1200"),{recursive:true});
    for(const name of ["node","python3"])fs.writeFileSync(path.join(bin,name),"",{mode:0o755});fs.writeFileSync(path.join(bin,"zip"),"",{mode:0o644});
    const value=await readPrograms({PATH:`${bin}:/mnt/c/Windows:relative`,PLAYWRIGHT_BROWSERS_PATH:cache},"linux",root,async()=>false);
    expect(value.present).toEqual(["Node.js","Python","Playwright browser"]);expect(value.missing).toEqual(expect.arrayContaining(["npm","pip","zip","Korean font"]));
    expect((await readPrograms({PATH:bin},"linux",root,async()=>null)).missing).not.toContain("Korean font");
    const note=programsNote(value);expect(note).toContain("Not found: npm");expect(note).toContain("Never install anything with sudo");expect(programsNote(null)).toBe("");expect(programsNote({present:"x",missing:[1]})).toBe("");
  });
});
