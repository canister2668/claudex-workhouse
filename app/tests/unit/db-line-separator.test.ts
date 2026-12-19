import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DeckDatabase } from "../../src/server/db/client.js";

const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});

describe("database worker response framing",()=>{
  it("round-trips U+2028 and U+2029 without splitting the response line",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"claudex-db-ls-"));roots.push(root);
    const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"workhouse.sqlite"));
    try{
      const value={text:"before middle after"};
      await db.putSystemSettingIfUpdated("line-separator-check",value,new Date().toISOString(),null);
      expect((await db.getSystemSetting("line-separator-check"))?.value).toEqual(value);
    }finally{await db.close();}
  });
});
