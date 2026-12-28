import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "../../src/web/i18n/en";
import { ko } from "../../src/web/i18n/ko";
import { ja } from "../../src/web/i18n/ja";
import { compactModelLabel } from "../../src/web/session-ui";

const web = (file: string) => fs.readFileSync(path.join(process.cwd(), "src", "web", file), "utf8");
const app = web("App.svelte");
const styles = web("styles.css");
const picker = web("ModelPicker.svelte");
const dialog = app.slice(app.indexOf('<div class="modal create-panel create-composer"'), app.indexOf("{#if toneSheetProvider}"));
const home = app.slice(app.indexOf("{:else if overviewOpen}"), app.indexOf("\n    {:else", app.indexOf("{:else if overviewOpen}")));

describe("mobile composer model label", () => {
  it("uses the catalog name and keeps a readable label when a saved model is absent", () => {
    const id = "claude-opus-4-6";
    expect(compactModelLabel(id, [{id, displayName:"Legacy Opus"}], "Default")).toBe("Legacy Opus");
    expect(compactModelLabel(id, [{id, displayName:id}], "Default")).toBe("Opus 4.6");
    expect(compactModelLabel("claude-haiku-4-5-20251001", [], "Default")).toBe("Haiku 4.5");
    expect(compactModelLabel("vendor/custom-tuned", [], "Default")).toBe("custom-tuned");
    expect(compactModelLabel(null, [], "Default")).toBe("Default");
    expect(compactModelLabel("default", [{id:"gpt-5.4",displayName:"GPT-5.4"}], "Default", "gpt-5.4")).toBe("GPT-5.4");
  });
});

describe("prompt-first composer", () => {
  it("puts attachments and presets below the prompt, then configuration and quota above the footer", () => {
    const composer = web("SharedComposer.svelte");
    const sequence = [
      '<SharedComposer id="create-prompt"',
      'bind:value={createPrompt}',
      'bind:attachments={createAttachments}',
      'onclick={savePromptPreset}',
      '<section class="create-settings"',
      '<ModelPicker fields={["provider","model","effort","tier"]}',
      '<select id="create-workspace"',
      '<select id="create-automation"',
      '<details class="create-settings-more">',
      'class="create-quota-strip"',
      'class="create-footer"',
    ].map(marker => dialog.indexOf(marker));
    expect(sequence.every((position, index) => position > (index ? sequence[index - 1] : 0))).toBe(true);
    expect(composer.indexOf("{@render input()}")).toBeLessThan(composer.indexOf('class="preset-strip"'));
    expect(dialog).toContain('aria-pressed={active}');
    expect(dialog).toContain('{#if active}<Check size={13}/>{/if}');
    // Settings sit inline in the dialog; no floating settings panel or summary chip.
    expect(dialog).toContain('showConfig={false}');
    expect(dialog).not.toContain('<ComposerSettings');
    // One picker decides the place: a second device control could disagree with it.
    expect(dialog).not.toContain('id="create-host"');
    expect(dialog).toContain('class="create-target"');
    expect(dialog).toContain('id="create-branch"');
    expect(dialog).toContain('<WorkModeChips inline provider={createProvider}');
  });

  it("keeps both keyboard shortcuts, quota reservation, cancellation and task creation", () => {
    const footer = dialog.slice(dialog.indexOf('<footer class="create-footer">'));
    expect(ko["create.start"]).toBe("작업 시작");
    expect(ko["quotaReservation.afterReset"]).toBe("한도 초기화 후 시작");
    expect(footer).toContain('onclick={reserveTask}');
    expect(footer).toContain('$t("common.cancel")');
    expect(footer).toContain('onclick={()=>createTask()}');
    expect(footer).toContain('aria-keyshortcuts="Meta+Enter Control+Enter"');
    expect(app).toContain('const modifierEnter=event.key==="Enter"&&(event.metaKey||event.ctrlKey)&&!event.altKey&&!event.isComposing;if(!(modifierEnter||shouldSubmitOnEnter(event,enterToSend))||');
  });

  it("writes model and effort back to the same per-provider variable the payload reads", () => {
    expect(app).toContain('function setCreateModel(value:string){if(createProvider==="codex"){createModel=value;createModelChanged();}else if(createProvider==="claude")createClaudeModel=value;else setCreateCompatibleModel(createProvider as CompatibleExecutionProvider,value);}');
    expect(app).toContain('function setCreateEffort(value:string){if(createProvider==="codex")createEffort=value;else if(createProvider==="claude")createClaudeEffort=value;else createCompatibleEfforts={...createCompatibleEfforts,[createProvider]:value};}');
  });
});

describe("shared model picker", () => {
  it("chooses agent → model → effort → speed with labelled selects and no fetching", () => {
    expect(picker).toContain('export let fields: Field[] = ["provider", "model", "effort", "tier"];');
    for (const key of ["create.engine", "model.label", "model.reasoningEffort", "model.speed"]) expect(picker).toContain(`aria-label={$t("${key}")}`);
    expect(picker).not.toMatch(/fetch\(|api\(/);
    expect(picker).toContain('{#if has("tier") && hasPriority}');
    expect(picker).toContain('{#if effortEmptyLabel !== null}<option value="">{effortEmptyLabel}</option>{/if}');
  });

  it("is the shared picker for execution choices while delegation follows agent defaults", () => {
    expect(web("SessionSettingsFields.svelte")).toContain('<ModelPicker fields={["model","effort","tier"]} layout="stack"');
    expect(web("ProviderExecutionPicker.svelte")).toContain('<ModelPicker fields={["provider","model","effort","tier"]} layout="stack"');
    expect(web("ProviderExecutionPicker.svelte")).not.toContain('role="tablist"');
    const policy = web("settings/ExecutionPolicyPage.svelte");
    expect(policy).not.toContain('<ModelPicker');
    expect(policy).toContain('settings.provider.delegationCompatible');
    expect(policy).toContain('{globalCodexModel}');
    expect(policy).toContain('{globalClaudeModel}');
    expect(policy).toContain('delegationSettings.codex.launchMode');
    expect(policy).toContain('delegationSettings.claude.launchMode');
    const provider = web("settings/ProviderPage.svelte");
    expect(provider).toContain('idPrefix="defaults-codex" onmodel={() => globalCodexModelChanged()}');
    expect(provider).toContain('idPrefix="defaults-claude"');
    expect(provider).toContain("idPrefix={`defaults-${compatible}`}");
    const delegation = provider.slice(provider.indexOf('{:else if tab === "delegation"}'));
    expect(delegation).not.toContain('<ModelPicker');
    expect(delegation).toContain('settings.provider.delegationCompatible');
    expect(delegation).toContain('{globalCodexModel}');
    expect(delegation).toContain('{globalClaudeModel}');
    // Review and conversation participants use the same picker per block.
    const participant = app.slice(app.indexOf("{#snippet participantModel("),app.indexOf("{/snippet}",app.indexOf("{#snippet participantModel(")));
    expect(dialog.match(/{@render participantModel\(provider,/g)).toHaveLength(2);
    expect(participant.match(/<ModelPicker fields=\{\["model","effort"(?:,"tier")?\]\} layout="row" size="sm"/g)).toHaveLength(6);
    expect(dialog).not.toContain('<label class="cf">{$t("model.label")}<select');
  });
});

describe("home", () => {
  it("asks for work first, then shows what waits on the user, recent results and running tasks", () => {
    const order = ['class="home-ask"', 'class="overview-panel home-turn"', 'class="overview-panel overview-recent"', "{#each overviewRunning"].map(part => home.indexOf(part));
    expect(order.every(index => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(home).toContain('onopen={()=>openTask(task)}');
    expect(home).toContain("openCreateInWorkspace(workspace)");
    expect(home).not.toContain("home-kpi");
  });

  it("answers approvals and questions on the home screen", () => {
    expect(home).toContain("<ApprovalPanel {api} {task}/>");
    expect(home).toContain("<UserInputPanel {api} {task}/>");
  });

  it("starts from the ask box through the create form, leaves full access to its confirmation, and isolates modal drafts/attachments and provider choice", () => {
    expect(home).toContain("openCreateFromHome(true)");
    const at = app.indexOf("async function openCreateFromHome("), start = app.slice(at, app.indexOf("function homePromptKey(", at));
    expect(start).toContain("await openCreate();");
    expect(start).toContain('confirm($t("home.replaceCreateDraft"))');
    expect(start).toContain("providerConnected(availability,agent)");
    expect(start).toContain('error=$t("home.providerDisconnected",{provider:providerDisplayName(agent)})');
    expect(start).toContain('await createTask({prompt:homePrompt,attachments:[],draftKey:"home"})');
    expect(start.indexOf('":danger-full-access"&&!dangerConfirmed')).toBeGreaterThan(-1);
    expect(start.indexOf('":danger-full-access"&&!dangerConfirmed')).toBeLessThan(start.indexOf("await createTask("));
  });

  it("explains that deleting a moved session also removes its pre-move origin", () => {
    const deletion = web("SessionDeletion.svelte");
    expect(deletion).toContain('{#if target.moved}{" "}{$t("session.deleteMovedOrigin")}{/if}');
    expect(en["session.deleteMovedOrigin"]).toBeTruthy();
    expect(ko["session.deleteMovedOrigin"]).toBeTruthy();
    expect(ja["session.deleteMovedOrigin"]).toBeTruthy();
  });

  it("shows the agent, place and activity on each compact task row", () => {
    const panel = web("TaskLivenessPanel.svelte");
    expect(panel).toContain('class="home-task-row" onclick={onopen}');
    expect(panel).toContain("<AgentFace provider={task.provider}");
    expect(panel).toContain("{workspaceName} · ");
    expect(panel).toContain('<StatusBadge state={taskBadgeState(task.status)} size="sm"/>');
    expect(panel).toContain("readableActivity(task.metadata?.activity)");
  });

  it("defines every composer and home key in all three locales", () => {
    const keys = Object.keys(en).filter(key => key.startsWith("home.") || ["create.composerSentence", "create.start", "create.submitShortcut", "create.advanced", "create.branch", "create.branchHelp", "create.planFirstHelp", "create.agentToken"].includes(key));
    expect(keys.length).toBeGreaterThanOrEqual(20);
    for (const key of keys) {
      expect(ko[key as keyof typeof ko], key).toBeTruthy();
      expect(ja[key as keyof typeof ja], key).toBeTruthy();
    }
  });
});
