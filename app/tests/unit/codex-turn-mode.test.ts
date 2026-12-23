import {describe,expect,it} from "vitest";
import {codexTurnMode} from "../../src/server/codex/turn-mode.js";
import {codexSettingsPatch} from "../../src/server/automation-level.js";
import {withCodexSettings} from "../../src/web/codex-session-location.js";

describe("Codex execution settings across a resumed turn",()=>{
  const initial={threadId:"thread",permissionProfile:":read-only",settingsUpdatedAt:"2026-01-01T00:00:00Z",metadata:{workMode:"plan",automationLevel:"read"}};
  it("resets native Plan Mode and replaces a stale first-turn read policy",()=>{
    const settings=codexSettingsPatch(initial,{automationLevel:"full"});
    expect(settings).toEqual({workMode:"default",permissionProfile:":danger-full-access",automationLevel:"full"});
    const turn=codexTurnMode({...settings,model:"requested",reasoningEffort:"high"},"fallback",{level:settings.automationLevel,workspace:"/project"});
    expect(turn.collaborationMode).toEqual({mode:"default",settings:{model:"requested",reasoning_effort:"high",developer_instructions:null}});
    expect(turn.additionalContext?.workhouseExecutionPolicy.kind).toBe("application");
    expect(turn.additionalContext?.workhouseExecutionPolicy.value).toContain("Automation: full");
    expect(turn.additionalContext?.workhouseExecutionPolicy.value).toContain("Plan Mode is off");
  });
  it("keeps read-only as a separate choice and respects permission downgrades",()=>{
    expect(codexSettingsPatch(initial,{workMode:"default"})).toEqual({workMode:"default",permissionProfile:":read-only",automationLevel:"read"});
    const full={permissionProfile:":danger-full-access",metadata:{automationLevel:"full",workMode:"default"}};
    expect(codexSettingsPatch(full,{automationLevel:"read"})).toEqual({workMode:"default",permissionProfile:":read-only",automationLevel:"read"});
    expect(codexSettingsPatch(full,{automationLevel:"confirm"})).toEqual({workMode:"default",permissionProfile:":workspace",automationLevel:"confirm"});
    const turn=codexTurnMode({workMode:"plan"},"thread-model",{level:"read",workspace:"/project"});
    expect(turn.collaborationMode).toMatchObject({mode:"plan",settings:{model:"thread-model",developer_instructions:null}});
    expect(turn.additionalContext?.workhouseExecutionPolicy.value).toContain("This turn is read-only");
    expect(codexTurnMode({},"thread-model")).not.toHaveProperty("additionalContext");
  });
  it("uses a newer thread save without copying stale task activity or reviving a stopped turn",()=>{
    const session={...initial,status:"stopped",metadata:{...initial.metadata,activity:"stopped"}};
    const saved={threadId:"thread",permissionProfile:":workspace",settingsUpdatedAt:"2026-01-01T00:01:00Z",status:"running",metadata:{workMode:"default",automationLevel:"confirm",activity:"running"}};
    const updated=withCodexSettings(session,saved);
    expect(updated).toMatchObject({status:"stopped",permissionProfile:":workspace",metadata:{workMode:"default",automationLevel:"confirm",activity:"stopped"}});
    expect(withCodexSettings(updated,initial)).toBe(updated);
    expect(withCodexSettings(session,{...saved,threadId:"another"})).toBe(session);
  });
});
