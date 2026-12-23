import {describe,expect,it} from "vitest";
import {createLatestRequestGate} from "../../src/web/latest-request.js";

describe("latest request gate",()=>{
  it("aborts the previous fetch immediately on invalidation",()=>{
    const gate=createLatestRequestGate(),previous=gate.signal();
    gate.begin();
    expect(previous.aborted).toBe(true);
    expect(gate.signal().aborted).toBe(false);
  });
  it("rejects every response older than the newest request",()=>{
    const gate=createLatestRequestGate(),first=gate.begin(),second=gate.begin();
    expect(gate.isCurrent(first)).toBe(false);
    expect(gate.isCurrent(second)).toBe(true);
  });
});
