import {expect,it,vi} from "vitest";
import {uuid} from "../../src/web/uuid";

it("can issue distinct UUIDv4 mutation keys on LAN origins without randomUUID",()=>{
  vi.stubGlobal("crypto",{getRandomValues:crypto.getRandomValues.bind(crypto)});
  try{
    const id=uuid();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(uuid()).not.toEqual(id);
  }finally{vi.unstubAllGlobals();}
});

it("keeps web code on the LAN-safe uuid helper instead of crypto.randomUUID",async()=>{
  const fs=await import("node:fs"),path=await import("node:path");
  const root=path.resolve(__dirname,"../../src/web"),offenders:string[]=[];
  const guarded=new Set(["uuid.ts","api-client.ts","TaskRecoveryCard.svelte"]);
  const walk=(dir:string)=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())walk(file);else if(/\.(ts|svelte)$/.test(entry.name)&&!guarded.has(path.relative(root,file))&&/crypto\.randomUUID\(\)/.test(fs.readFileSync(file,"utf8")))offenders.push(path.relative(root,file));}};
  walk(root);
  expect(offenders).toEqual([]);
});
