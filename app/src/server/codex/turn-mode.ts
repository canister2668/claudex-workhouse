import { executionPolicyScope, type AutomationLevel } from "../automation-level.js";

// Codex keeps the last collaboration mode when turn/start receives null.
// thread/resume also replays the initial developer message. Keep Codex's
// built-in instructions and refresh the Workhouse policy at developer priority.
export function codexTurnMode(settings:{workMode?:string;model?:string|null;reasoningEffort?:string|null},
  threadModel:string,policy?:{level:AutomationLevel;workspace:string}){
  const mode=settings.workMode==="plan"?"plan":"default";
  const collaborationMode={mode,settings:{model:settings.model||threadModel,reasoning_effort:settings.reasoningEffort??null,developer_instructions:null}};
  if(!policy)return{collaborationMode};
  const value=[
    "Current Claudex Workhouse execution policy supersedes earlier Workhouse permissions and work modes.",
    `Work mode: ${mode}. Automation: ${policy.level}. Workspace root: ${JSON.stringify(policy.workspace)}.`,
    executionPolicyScope(policy.level),
    mode==="plan"?"Plan only. Do not implement changes.":"Plan Mode is off. Follow the current user request within the stated permissions."
  ].join("\n");
  return{collaborationMode,additionalContext:{workhouseExecutionPolicy:{kind:"application",value}}};
}
