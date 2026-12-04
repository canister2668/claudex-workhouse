import {describe,expect,it} from "vitest";
import {parseAntigravityStableVersion} from "../../src/server/antigravity-cli-update";
import {normalizeGlobalModelSettings,repairStoredGlobalModelSettings} from "../../src/server/global-model-settings";
import {parseGrokModels} from "../../src/server/grok-runtime";

describe("Antigravity CLI managed runtime",()=>{
  it("reads the stable version from the updater service banner",()=>{
    expect(parseAntigravityStableVersion("Antigravity CLI auto updater is running! Stable Version: 1.5.20. Rolled out to 100%")).toBe("1.5.20");
    expect(parseAntigravityStableVersion("<html>404</html>")).toBeNull();
  });
});

describe("stored model catalog repair",()=>{
  const entry=(id:string)=>({id,displayName:id,source:"runtime" as const,validatedAt:null});
  const candidates={codex:[entry("gpt-a"),entry("gpt-b")],claude:[entry("claude-a"),entry("claude-b")],deepseek:[],ollama:[],antigravity:[{id:"gemini-4-neon-high",displayName:"Gemini 4 Neon (High)",source:"runtime" as const,validatedAt:null},entry("gemini-4-carbon-low")],grok:[entry("grok-4.7")]};
  it("does not collapse other providers when one stored id carries a tab",()=>{
    const stored={version:1,codex:{models:[entry("gpt-a"),entry("gpt-b")]},claude:{models:[entry("claude-a"),entry("claude-b")]},deepseek:{models:[]},ollama:{models:[]},antigravity:{models:[{id:"gemini-4-neon-high\tGemini 4 Neon (High)",displayName:"gemini-4-neon-high\tGemini 4 Neon (High)",source:"runtime",validatedAt:null}]},grok:{models:[]}};
    const settings=normalizeGlobalModelSettings(stored,candidates);
    expect(settings.codex.models.map(item=>item.id)).toEqual(["gpt-a","gpt-b"]);
    expect(settings.claude.models.map(item=>item.id)).toEqual(["claude-a","claude-b"]);
    expect(settings.antigravity.models).toEqual([{id:"gemini-4-neon-high",displayName:"Gemini 4 Neon (High)",source:"runtime",validatedAt:null}]);
  });
  it("drops entries whose id can never be valid",()=>{
    const repaired=repairStoredGlobalModelSettings({version:1,grok:{models:[entry("bad\nid"),entry("grok-4.7")]}}) as any;
    expect(repaired.grok.models.map((item:any)=>item.id)).toEqual(["grok-4.7"]);
  });
});

describe("Grok model catalog",()=>{
  it("skips the account banner",()=>{
    expect(parseGrokModels("You are logged in with grok.com.\n\nDefault model: grok-4.7\n\nAvailable models:\n  * grok-4.7 (default)\n  - grok-4.6\n").map(item=>item.id)).toEqual(["grok-4.7","grok-4.6"]);
  });
});
