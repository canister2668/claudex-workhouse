<script lang="ts">
  import { uuid } from "./uuid";
  import SessionListState from "./SessionListState.svelte";
  export let onresetfilters:()=>void;
  import { Activity, Archive, ArchiveRestore, ArrowRightLeft, Bot, Check, ChevronDown, ChevronUp, CircleAlert, Clipboard, FileText, GitBranch, GitPullRequest, LoaderCircle, MoreVertical, Pencil, Settings, Square, Trash2, Clock3, X, EllipsisVertical, MapPinned } from "@lucide/svelte";
  import {sameSession,sessionMenuGesture,type MenuPoint,type SessionMenuTarget} from "./session-menu";
  import { onDestroy,onMount,tick } from "svelte";
  import { type AgentEvent } from "./events";
  import { turnBreak, withoutReplacedPieces } from "./remote-turn";
  import { pageBlock } from "./pager";
  import Conversation from "./Conversation.svelte";
  import { eventsBeforeInput, type InputRewindAnchor, type InputRewindMode } from "./input-rewind";
  import ComposerNote from "./ComposerNote.svelte";
  import { beginFollowup, clearFollowupFailure, endFollowup, failFollowup, followupSends, isFollowupSending } from "./followup-send";
  import SharedComposer from "./SharedComposer.svelte";
  import ComposerSettings from "./ComposerSettings.svelte";
  import AttachBar, { type Attachment } from "./AttachBar.svelte";
  import type { AgentRecentStatus } from "./agent-status";
  import { codexConversationEvents, codexTurnsToEvents } from "./codex-turns";
  import SessionBadges from "./SessionBadges.svelte";
  import BillingToggle from "./BillingToggle.svelte";
  import SessionModelBadges from "./SessionModelBadges.svelte";
  import BuildBar from "./BuildBar.svelte";
  import BuildMini from "./BuildMini.svelte";
  import SessionActivityStrip from "./SessionActivityStrip.svelte";
  import WorkspaceGitOverview from "./WorkspaceGitOverview.svelte";
  import { workspaceGitOverview } from "./session-git-state";
  import { canApplyLiveSnapshot, liveSnapshotSequence, mergeLiveEvents, mergeTerminalSnapshot } from "./live-events";
  import { shouldSubmitOnEnter } from "./input-submit";
  import SessionSettingsFields from "./SessionSettingsFields.svelte";
  import RunOnPcField from "./RunOnPcField.svelte";
  import { noteRun, viewSession, withEarlier, type EarlierView } from "./run-on-pc";
  import { compactModelLabel, effortLabel, ownershipLabel, permissionLabel as permLabel, relativeTime, shortId, sourceLabel, statusLabel } from "./session-ui";
  import ApprovalPanel from "./ApprovalPanel.svelte";
  import UserInputPanel from "./UserInputPanel.svelte";
  import { terminalSnapshot, type TaskState } from "./task-state";
  import ContextMeter from "./ContextMeter.svelte";
  import { latestContextUsage, type ContextUsage } from "./context-usage";
  import WorkModeChips from "./WorkModeChips.svelte";
  import { workModeOf, type WorkMode } from "./work-mode";
  import AutomationLevelChips from "./AutomationLevelChips.svelte";
  import { automationLevelOf, permissionForAutomation, type AutomationLevel } from "./automation-level";
  import { acknowledgeDangerFullAccess, dangerFullAccessAcknowledged, requestDangerFullAccessAcknowledgement } from "./danger-confirmation";
  import HandoffDialog from "./HandoffDialog.svelte";
  import ProviderExecutionPicker from "./ProviderExecutionPicker.svelte";
  import CollaborationTimeline from "./CollaborationTimeline.svelte";
  import MessageQueue from "./MessageQueue.svelte";
  import { mergeWorkspaceRecords } from "./identity-selectors";
  import { sessionMatchesConversationScope, type ConversationSessionScope } from "./conversation-session-scope";
  import type { SessionClassificationContext } from "./session-classification";
  import { locale, t } from "./i18n";
  import { subscribeTaskLiveness } from "./liveness";
  import { applyChromePhase, bottomChromeProgress, chromeCollapse, chromeSlide, chromeVisible, setChromeBlocking, updateChromeDistance } from "./immersive-chrome";
  import { shouldAutoFoldSessionChrome } from "./scroll-navigation";
  import { createLatestRequestGate } from "./latest-request";
  import { sessionSearchMatch } from "./session-search";
  import { recoverCodexSessionLocation, withCodexSettings } from "./codex-session-location";
  import { isRateLimited, isTransientApiError } from "./api-client";
  import { startPolling } from "./polling";
  import { noticeBuildCommand } from "./builds";
  import { isReadFailureMessage, RECONNECTED_EVENT } from "./connection";
  import { draftAlreadySent, draftSendFailed, loadDraft, markDraftSending, onDraftDelivered, saveDraft, settleDraftSending, withReturnedText, withoutSentText } from "./drafts";
  import type { ApiRequestOptions } from "./api-client";
  import TaskOutcomeSummary from "./TaskOutcomeSummary.svelte";
  import ChangedFilesChip from "./ChangedFilesChip.svelte";
  import { collectChangedFiles, type ChangedFileEntry } from "./session-panel";
  import { hasTaskOutcomeDetails, taskOutcomeSummary } from "./task-outcome";
  import TaskRecoveryCard from "./TaskRecoveryCard.svelte";
  import PullRequestDialog from "./PullRequestDialog.svelte";
  import { readRunningHistoryPreference, runningHistoryPreferenceKey, writeRunningHistoryPreference } from "./running-history-preference";
  export let api:(path:string,init?:RequestInit,options?:ApiRequestOptions)=>Promise<any>;
  export let query = "";
  export let status:""|"running"|"waiting"|"completed"|"failed"="";
  export let projectId="";
  export let source="";
  export let ownership="";
  export let model="";
  export let archived=false;
  export let active=true;
  export let compactShell=false;
  export let sessionScope:ConversationSessionScope="regular";
  export let classificationContext:SessionClassificationContext={};
  export let onRecentStatus:((recent:AgentRecentStatus|null)=>void)|null=null;
  export let taskState:TaskState<any>;
  export let enterToSend=false;
  export let scrollAutoSwitch=true;
  export let projects:Array<{id:string;name:string;enabled:boolean}>=[];
  export let workspaces:Array<{id:string;projectId:string;hostId:string;displayName:string;canonicalPath:string;lastGitStatus?:Record<string,unknown>|null;lastVerifiedAt?:string|null}>=[];
  export let hosts:Array<{id:string;displayName:string}>=[];
  export let modelOptions:any[]=[];
  export let providerQuota:any=null;
  export let onDetail:((open:boolean,taskId?:string|null)=>void)|null=null;
  export let onOpenTask:((task:any)=>void)|null=null;
  export let onSessionMenu:((target:SessionMenuTarget,point:MenuPoint)=>void)|null=null;
  export let onRestart:((target:SessionMenuTarget)=>void)|null=null;
  export let onDelete:((target:SessionMenuTarget)=>void)|null=null;
  const menuTarget=(item:any):SessionMenuTarget=>({provider:"codex",taskId:item.taskId??null,threadId:item.threadId??null,title:item.title??"",status:item.status??"unknown",executionHostId:item.executionHostId??null,workspaceId:item.workspaceId??null,moved:Boolean(item.metadata?.movedFrom||$taskState.some(task=>sameSession({provider:task.provider,taskId:task.id,threadId:task.threadId},{provider:"codex",taskId:item.taskId??null,threadId:item.threadId??null})&&Boolean(task.metadata?.movedFrom)))});
  export const showsSession=(target:SessionMenuTarget)=>Boolean(selected&&sameSession(menuTarget(selected),target));
  export function forgetSession(target:SessionMenuTarget){sessions=sessions.filter(item=>!sameSession(menuTarget(item),target));}
  export function runSessionAction(kind:"fork"|"handoff"|"assist"){if(!selected)return;if(kind==="fork")void mutate("fork");else if(kind==="handoff")handoffOpen=true;else openAssist();}
  export let onOpenFile:((file:{path:string;pathBase:"workspace"|"task-cwd";sourceTaskId?:string;workspaceId?:string;line?:number;initialEdit?:boolean;review?:boolean})=>void)|null=null;
  export let codexAvatar:string="Gpt-Sol";
  export function closeDetail(){ detailRequests.begin();turnRequests.begin();turnsLoading=false;stopLive();discardLive();turns=[];events=[];handoffEvents=[]; selected=null; selectedAssistId=null; assistOpen=false; renameEditing=false;locationRecoveryLoading=false; liveMode="History"; }
  export async function refreshSessions(){
    const current=selected;
    await load(true,false);
    if(!current)return;
    await Promise.allSettled([
      current.threadId?moreTurns(true):Promise.resolve(),
      current.taskId?loadEvents(current.taskId,true):Promise.resolve(),
      reconcileSelectedStatus()
    ]);
  }
  $: onDetail?.(Boolean(selected),selected?.taskId??null);
  let lastQuery = "";
  let searchTimer:ReturnType<typeof setTimeout>|null=null;
  type Session=Record<string,any>;
  let sessions:Session[]=[];let selected:Session|null=null;let turns:any[]=[];let nextCursor:string|null=null;let turnCursor:string|null=null;let turnsLoading=false;
  let showRunningHistory=false,runningHistoryPreference="";
  function syncRunningHistoryPreference(item:Session|null=selected){
    const sessionId=item?.threadId??item?.taskId??"",next=sessionId?runningHistoryPreferenceKey("codex",sessionId):"";
    if(next===runningHistoryPreference)return;
    runningHistoryPreference=next;showRunningHistory=next?readRunningHistoryPreference(localStorage,"codex",sessionId):false;
  }
  $: syncRunningHistoryPreference(selected);
  let headingCollapsed=false;let headingKey="";let outcomeMobileExpanded=false;let outcomeMobileDismissed=false;let outcomeTaskKey="";let outcomeDesktopOpen=false;
  $: {const nextHeadingKey=selected?.threadId??selected?.taskId??"";if(nextHeadingKey!==headingKey){headingKey=nextHeadingKey;headingCollapsed=Boolean(selected?.status==="completed");}}
  $: {const nextOutcomeTaskKey=selected?.taskId??selected?.threadId??"";if(nextOutcomeTaskKey!==outcomeTaskKey){outcomeTaskKey=nextOutcomeTaskKey;outcomeMobileExpanded=false;outcomeMobileDismissed=false;outcomeDesktopOpen=false;}}
  // Mirrors the Claude detail view: phones fade the whole chrome, while wider
  // screens keep bottom controls fixed and fold only the heading while reading.
  $: setChromeBlocking("codex",Boolean(selected&&(selected.status==="waiting"||selected.metadata?.approvalLoop)));
  let settingsAnchor:HTMLElement|null=null;
  let headingActions:HTMLButtonElement;
  $: chromeHidden=!$chromeVisible;
  $: bottomChromeHidden=$bottomChromeProgress<=0;
  // A reader sitting at the very end of the log must be able to see the session
  // controls. The direction-based rule misses the case where the browser clamps
  // scrollTop after the log shrank: that arrives as an upward scroll at the
  // bottom, which is deliberately ignored, so nothing ever expanded them again.
  const handleConversationScroll=(direction:"down"|"up",scrollTop:number,nearBottom:boolean)=>{if(!shouldAutoFoldSessionChrome(direction,scrollTop,nearBottom))return;if(!chromeHidden&&!headingCollapsed)headingCollapsed=true;};
  let publishedRecent="";
  function publishRecentItem(item:Session|null|undefined){const recent:AgentRecentStatus|null=item?{provider:"codex",taskId:item.taskId??null,status:item.status??"unknown",title:item.title??$t("session.untitledCodex"),updatedAt:item.updatedAt??new Date(0).toISOString(),threadId:item.threadId??null}:null;const key=JSON.stringify(recent);if(key!==publishedRecent){publishedRecent=key;onRecentStatus?.(recent);}}
  const recentFrom=(rows:Session[])=>{const activeRows=rows.filter(item=>["pending","queued","running","waiting"].includes(item.status));return [...(activeRows.length?activeRows:rows)].sort((a,b)=>String(b.updatedAt??"").localeCompare(String(a.updatedAt??"")))[0];};
  function publishRecent(){publishRecentItem(recentFrom(sessions));}
  let recentLoading=false;
  function completedSession(row:Session,task:any){
    if(!row.taskId||task?.provider!=="codex"||task.id!==row.taskId||
      !terminalSnapshot({status:row.status,updatedAt:row.updatedAt},task))return row;
    return {...row,status:task.status,updatedAt:task.updatedAt,canStop:false};
  }
  function scopedSessions(rows:Session[]){
    const linked=new Map($taskState.filter(task=>task.provider==="codex").map(task=>[task.id,task]));
    return rows.filter(item=>sessionMatchesConversationScope(item,sessionScope,$taskState,classificationContext))
      .map(row=>completedSession(row,linked.get(row.taskId)));
  }
  function syncOpenTask(row:Session|null,task:any){
    if(row&&completedSession(row,task)!==row)finishSelected(task.status);
  }
  $: syncOpenTask(selected,outcomeDeckTask);
  // Native Codex threads can arrive before the matching Workhouse task list.
  // Re-apply the scope when task metadata catches up so linked threads cannot
  // remain stranded in the provider tab.
  $:{
    $taskState;classificationContext;
    const scoped=scopedSessions(sessions);
    if(scoped.length!==sessions.length){sessions=scoped;publishRecent();}
    else if(scoped.some((row,i)=>row!==sessions[i])){sessions=scoped;publishRecent();}
  }
  async function pollRecent(){
    if(!active||recentLoading||loading||loadingMore||document.visibilityState==="hidden")return;
    recentLoading=true;
    const generation=detailRequests.value(),taskId=selected?.taskId;
    const current=()=>detailRequests.isCurrent(generation)&&taskId===selected?.taskId;
    try{
      const d=await api("/api/codex/threads?limit=20&archived=false&recent=true",{}, {caller:"CodexSessions.pollRecent"});
      if(!current())return;
      const rows=scopedSessions(d.sessions??[]);
      publishRecentItem(recentFrom(rows));
      const refreshed=selected?.threadId?rows.find(item=>item.threadId===selected?.threadId):null;
      if(!refreshed||!selected)return;
      if(!sessionLocked()&&refreshed.ownership==="claudex-workhouse"&&activeStatus(refreshed.status)){
        const different=refreshed.taskId&&refreshed.taskId!==taskId;
        if(different&&selected.status==="failed"){
          // Thread timestamps can predate a failed attempt. Verify the actual
          // writer before switching to it, even when the thread date is equal.
          const {task}=await api("/api/tasks/codex/"+encodeURIComponent(refreshed.taskId!));
          if(current()&&!sessionLocked()&&task?.id===refreshed.taskId&&task.owned&&task.threadId===selected?.threadId&&activeStatus(task.status)){
            await openTaskSession(task);
          }
          return;
        }
        if((different||!activeStatus(selected.status))&&Date.parse(refreshed.updatedAt)>Date.parse(selected.updatedAt)){
          await open(refreshed);
          return;
        }
      }
      if(refreshed.canMutate){
        selected=withCodexSettings(selected,refreshed);
        applySelectedLocation(refreshed);
      }
    }catch(e){if(isRateLimited(e))throw e;/* otherwise retry on the next visible poll */}finally{recentLoading=false;}
  }
  let loading=true;let loadingMore=false;let initialLoadComplete=false;let filterApplying=false;let filterStage:"debounce"|"request"="request";let filterSlow=false;let filterSlowTimer:ReturnType<typeof setTimeout>|null=null;let stale=false;let syncedAt:string|null=null;let error="";let search="";
  const loadRequests=createLatestRequestGate(),detailRequests=createLatestRequestGate(),turnRequests=createLatestRequestGate();
  function beginFilterFeedback(stage:"debounce"|"request"="request"){filterApplying=true;filterStage=stage;filterSlow=false;if(filterSlowTimer)clearTimeout(filterSlowTimer);filterSlowTimer=stage==="request"?setTimeout(()=>filterSlow=true,900):null;}
  function finishFilterFeedback(){filterApplying=false;filterSlow=false;if(filterSlowTimer)clearTimeout(filterSlowTimer);filterSlowTimer=null;}
  // Invalidate an in-flight result as soon as search text changes, including
  // during the debounce window. It must never paint rows for the old query.
  $: if (query !== lastQuery) { lastQuery = query; search = query; loadRequests.begin(); if(filtersReady)beginFilterFeedback("debounce");if (searchTimer) clearTimeout(searchTimer); searchTimer = setTimeout(() => load(), 300); }
  let bulkMode=false;let bulkSelected=new Set<string>();let bulkDeleteOpen=false;let bulkAcknowledged=false;let bulkDeleting=false;let bulkProgress="";
  let statusReady=false;let loadedStatus=status;
  $: if(statusReady&&status!==loadedStatus){loadedStatus=status;void load();}
  const filterSignature=()=>JSON.stringify({projectId,source,ownership,model,archived});
  let filtersReady=false;let loadedFilters="";
  $: if(filtersReady){const next=filterSignature();if(next!==loadedFilters){loadedFilters=next;void load();}}
  let actionOpen=false;let followup="";let sending=false;let stoppingTask="";let contextRequestBusy=false;let capabilities:any={};let settingsOpen=false;let handoffOpen=false;let pullRequestOpen=false;let assistOpen=false;let assistPrompt="";let assistSourceContent="";let assistTargetProvider:"codex"|"claude"|"deepseek"|"ollama"|"antigravity"|"grok"="claude";let assistTargetModel="";let assistTargetEffort="default";let assistTargetTier:string|null=null;let selectedAssistId:string|null=null;let messageQueueRef:any=null;
  let renameEditing=false;let renameTitle="";let renameSaving=false;
  let msgAttachments:Attachment[]=[];
  let msgAttachRef:any=null;
  // Text not sent yet belongs to its session and survives a reload.
  // List refreshes clear their own errors, not the result of a failed send.
  let sendFailure="";
  let followupDraftKey="",followupChecking="";
  const parkedAttachments=new Map<string,Attachment[]>();
  // A follow-up belongs to its session: another one stays usable while this one waits for a PC.
  $: followupSend=$followupSends[followupDraftKey];
  $: followupStarting=followupSend?.kind==="start";
  $: sessionBusy=sending||followupStarting;
  const sessionLocked=()=>sending||isFollowupSending(followupDraftKey);
  const noteSendFailure=(key:string,reason:unknown)=>{failFollowup(key,reason);if(key!==followupDraftKey)error=sendFailure=reason instanceof Error?reason.message:String(reason);};
  $: syncFollowupDraft(selected?.threadId?`session:codex:${selected.threadId}`:"");
  $: saveDraft(followupDraftKey,followup);
  $: if(error&&isReadFailureMessage(error))error="";
  function syncFollowupDraft(key:string){
    const previous=followupDraftKey;if(key===previous)return;
    if(previous){saveDraft(previous,followup);if(msgAttachments.length)parkedAttachments.set(previous,msgAttachments);}
    followupDraftKey=key;msgAttachments=parkedAttachments.get(key)??[];parkedAttachments.delete(key);
    followup=loadDraft(key);
    if(!followup){if(!msgAttachments.length&&!isFollowupSending(key))clearFollowupFailure(key);return;}
    followupChecking=key;
    void draftAlreadySent(key,error=>failFollowup(key,error)).finally(()=>{if(followupChecking===key)followupChecking="";});
  }
  onDestroy(onDraftDelivered((key,text)=>{if(key===followupDraftKey)followup=withoutSentText(followup,text);}));
  // Delivered files leave the input, wherever that session waits now.
  function dropSentFiles(files:Attachment[]){
    if(!files.length)return;
    msgAttachments=msgAttachments.filter(file=>!files.includes(file));
    for(const [key,parked] of parkedAttachments)parkedAttachments.set(key,parked.filter(file=>!files.includes(file)));
  }
  const withAttachments=(text:string,files:Attachment[])=>files.length?`${text.trim()}\n\n${$t("attachment.promptInstruction")}\n${files.map(f=>`- ${f.path} (${f.name})`).join("\n")}`:text;
  function submitFollowupKey(event:KeyboardEvent){if(!shouldSubmitOnEnter(event,enterToSend)||sessionLocked()||(!followup.trim()&&!msgAttachments.length))return;event.preventDefault();void sendFollowup();}
  let page=1;const PAGE_SIZE=20;
  let catalog:any={models:[],permissions:[]};let selectedModel="";let selectedEffort="";let selectedTier:string|null=null;let selectedPermission=":workspace";let selectedWorkMode:WorkMode="default";let selectedAutomation:AutomationLevel="auto";let dangerAcknowledged=dangerFullAccessAcknowledged();let dangerConfirmed=dangerAcknowledged;let selectedProject="";let selectedWorkspace="";
  const selectableModels=()=>modelOptions.length?modelOptions:(catalog.models??[]).filter((item:any)=>!item.hidden);
  const selectedHost=()=>selected?.executionHostId??"local";
  const workspaceChoices=()=>mergeWorkspaceRecords(workspaces);
  const gitOverviewForAllSessions=()=>workspaceGitOverview([...sessions,...$taskState],workspaceChoices());
  const conversationWorkspacePath=(session:Session)=>session.cwd??workspaceChoices().find(item=>item.id===session.workspaceId)?.canonicalPath??null;
  const locationChoices=()=>workspaceChoices().filter(item=>item.hostId===selectedHost()&&item.projectId===selectedProject);
  const hostLocations=()=>workspaceChoices().filter(item=>item.hostId===selectedHost());
  const projectName=(id:string)=>projects.find(item=>item.id===id)?.name??id;
  const hostName=(id:string|null|undefined)=>hosts.find(item=>item.id===(id??"local"))?.displayName??(id??$t("common.unknown"));
  function syncSelectedWorkspace(){const choices=locationChoices();if(!choices.some(item=>item.id===selectedWorkspace))selectedWorkspace=choices[0]?.id??"";}
  let events:AgentEvent[]=[];let handoffEvents:AgentEvent[]=[];let liveMode:"Live"|"Delayed"|"History"="History";let liveUnsubscribe:(()=>void)|null=null;let liveScope=0;let lastLiveSequence=0;const liveIds=new Set<string>();let liveQueue:AgentEvent[]=[];let liveTimer:ReturnType<typeof setTimeout>|null=null;
  let contextUsage:ContextUsage|null=null;
  $: contextUsage=latestContextUsage(events,selected?.contextUsage??selected?.metadata?.contextUsage);
  $: historyCwd=selected?.cwd??null;
  $: historyEvents=codexTurnsToEvents(turns,historyCwd);
  $: conversationHistory=codexConversationEvents(historyEvents,handoffEvents,true);
  $: viewSession("codex",selected?.taskId??null);
  // A session that came back from the PC keeps what was said there.
  let earlier:{key:string;view:EarlierView|null}={key:"",view:null};
  $: void loadEarlier(selected?.taskId??"");
  async function loadEarlier(id:string){
    if(earlier.key===id)return;if(!id||!$taskState.find(task=>task.id===id)?.metadata?.movedFrom&&!selected?.metadata?.movedFrom)return;
    earlier={key:id,view:null};
    try{const view=await api(`/api/tasks/codex/${encodeURIComponent(id)}/earlier`);if(earlier.key===id)earlier={key:id,view};}catch{}
  }
  $: conversationEvents=withEarlier(codexConversationEvents(conversationHistory,events,Boolean(selected&&activeStatus(selected.status)),showRunningHistory?3:1),earlier.key===selected?.taskId?earlier.view:null);
  $: detailFileEntries=collectChangedFiles(conversationEvents);
  const detailFileCanOpen=(file:ChangedFileEntry)=>Boolean(selected?.workspaceId&&onOpenFile&&file.pathBase!=="unresolved"&&(file.pathBase==="workspace"||selected?.taskId));
  const openDetailFile=(file:ChangedFileEntry)=>{if(detailFileCanOpen(file))onOpenFile?.({path:file.path,pathBase:file.pathBase as "workspace"|"task-cwd",sourceTaskId:selected?.taskId??undefined,workspaceId:selected?.workspaceId,review:true});};
  // Same result entry points as the App session view: in place when wide,
  // the composer badge sheet when compact.
  $: selectedOutcomeAvailable=Boolean(selected&&!followupStarting&&["completed","failed"].includes(selected.status)&&hasTaskOutcomeDetails(taskOutcomeSummary(selectedOutcomeTask,conversationEvents)));
  function showTaskOutcome(){actionOpen=false;if(window.innerWidth<=900){outcomeMobileExpanded=true;outcomeMobileDismissed=false;}else outcomeDesktopOpen=true;}
  const statusIcon=(value:string)=>value==="completed"?Check:value==="failed"?CircleAlert:value==="running"?Activity:value==="waiting"?Clock3:value==="stopped"?Square:Clock3;
  const executionBackendLabel=(metadata:any)=>metadata?.executionBackend?$t(`execution.${metadata.executionBackend}`):metadata?.executionUiLabel??null;
  function filterSummary(){const values=[search.trim()?`${$t("common.search")}: ${search.trim()}`:null,projectId?`${$t("session.project")}: ${projectName(projectId)}`:null,source?`${$t("session.source")}: ${sourceLabel(source)}`:null,ownership?`${$t("session.owner")}: ${ownershipLabel(ownership)}`:null,status?`${$t("session.statusFilter")}: ${statusLabel(status)}`:null,model?`${$t("session.model")}: ${model}`:null,archived?$t("session.archived"):null].filter(Boolean);return values.join(" · ")||$t("common.all");}
  function filterProgressBody(){const filters=filterSummary();return $t(filterStage==="debounce"?"session.filterDebounceReason":filterSlow?"session.filterDelayedReason":"session.filterRequestReason",{filters});}
  function params(cursor:string|null=null){const p=new URLSearchParams({limit:"50",archived:String(archived)});if(cursor)p.set("cursor",cursor);if(projectId)p.set("projectId",projectId);if(source)p.set("source",source);if(ownership)p.set("ownership",ownership);if(status)p.set("status",status);if(model)p.set("model",model);if(search.trim())p.set("search",search.trim());return p;}
  async function load(reset=true,feedback=true){
    const generation=reset?loadRequests.begin():loadRequests.value();
    if(reset){nextCursor=null;page=1;loadingMore=false;loading=!sessions.length&&!initialLoadComplete;if(feedback&&(initialLoadComplete||filterApplying))beginFilterFeedback("request");else finishFilterFeedback();}
    else loadingMore=true;
    try{
      const searching=Boolean(search.trim());
      const d=await api(searching?`/api/codex/search?q=${encodeURIComponent(search.trim())}&limit=50${!reset&&nextCursor?`&cursor=${nextCursor}`:""}`:`/api/codex/threads?${params(reset?null:nextCursor)}`,{signal:loadRequests.signal()}, {caller:"CodexSessions.load"});
      if(!loadRequests.isCurrent(generation))return;
      const rows=scopedSessions(searching?d.results:d.sessions);
      if(reset)sessions=rows;
      else{
        const key=(row:Session)=>JSON.stringify([row.threadId,row.jobId]);
        const existing=new Set(sessions.map(key));
        sessions=[...sessions,...rows.filter((row:Session)=>!existing.has(key(row)))];
      }
      const refreshed=selected?.threadId?sessions.find(item=>item.threadId===selected?.threadId):null;
      if(refreshed?.canMutate&&selected){selected=withCodexSettings(selected,refreshed);applySelectedLocation(refreshed);}
      if(reset&&bulkMode)bulkSelected=new Set([...bulkSelected].filter(id=>sessions.some(item=>item.threadId===id)));
      nextCursor=d.nextCursor;stale=searching?Boolean(d.fallback):d.stale;syncedAt=searching?new Date().toISOString():d.syncedAt;capabilities=searching?{...capabilities,search:!d.fallback}:d.capabilities??{};if(error!==sendFailure)error="";publishRecent();
    }catch(e){if(loadRequests.isCurrent(generation)&&(feedback||!sessions.length&&!isRateLimited(e)))error=isTransientApiError(e)?"":e instanceof Error?e.message:String(e);}
    finally{if(loadRequests.isCurrent(generation)){if(reset){initialLoadComplete=true;loading=false;finishFilterFeedback();}else loadingMore=false;}}
  }
  // Native thread pages can be large. Never drain the full history in the
  // background: each page also reconciles provider and SQLite metadata.
  async function loadNext(){if(nextCursor&&!loadingMore)await load(false);}
  const activeStatus=(value:string)=>["pending","queued","running","waiting"].includes(value);
  const terminalStatus=(value:string)=>["completed","failed","stopped"].includes(value);
  const canBulkDelete=(item:Session)=>Boolean(capabilities.delete&&item.threadId&&!activeStatus(item.status));
  const selectedBulkSessions=()=>sessions.filter(item=>item.threadId&&bulkSelected.has(item.threadId));
  function startBulkMode(){bulkMode=true;bulkSelected=new Set();error="";}
  function exitBulkMode(){bulkMode=false;bulkSelected=new Set();bulkDeleteOpen=false;bulkAcknowledged=false;bulkProgress="";}
  function toggleBulk(item:Session){if(!canBulkDelete(item))return;const next=new Set(bulkSelected);if(next.has(item.threadId))next.delete(item.threadId);else next.add(item.threadId);bulkSelected=next;}
  function togglePageBulk(items:Session[]){const eligible=items.filter(canBulkDelete);const allSelected=eligible.length>0&&eligible.every(item=>bulkSelected.has(item.threadId));const next=new Set(bulkSelected);for(const item of eligible){if(allSelected)next.delete(item.threadId);else next.add(item.threadId);}bulkSelected=next;}
  function openBulkDelete(){if(!bulkSelected.size)return;bulkAcknowledged=false;bulkProgress="";bulkDeleteOpen=true;}
  function closeBulkDelete(){if(bulkDeleting)return;bulkDeleteOpen=false;bulkAcknowledged=false;bulkProgress="";}
  function flushLive(){if(liveTimer)clearTimeout(liveTimer);liveTimer=null;if(liveQueue.length)events=mergeLiveEvents(events,liveQueue);liveQueue=[];}
  function discardLive(){if(liveTimer)clearTimeout(liveTimer);liveTimer=null;liveQueue=[];}
  function setSelectedStatus(status:string){if(!selected)return;selected={...selected,status,canStop:activeStatus(status)&&Boolean(selected.canStop),updatedAt:new Date().toISOString()};if(selected.taskId)taskState.patchStatus("codex",selected.taskId,status,selected.updatedAt);sessions=sessions.map(item=>(item.threadId&&item.threadId===selected?.threadId)||(item.taskId&&item.taskId===selected?.taskId)?selected!:item);publishRecent();}
  function finishSelected(status:string){if(!selected||!terminalStatus(status)||!activeStatus(selected.status))return;setSelectedStatus(status);flushLive();liveMode="History";stopLive();if(selected?.taskId)void loadEvents(selected.taskId,true);if(selected?.threadId)void moreTurns(true);}
  function receiveLive(event:AgentEvent){if(event.eventId&&liveIds.has(event.eventId))return;noticeBuildCommand(event);if(event.eventId){liveIds.add(event.eventId);if(liveIds.size>2000)liveIds.delete(liveIds.values().next().value!);}lastLiveSequence=Math.max(lastLiveSequence,event.sequence??0);liveQueue.push(event);if(!liveTimer)liveTimer=setTimeout(flushLive,100);if(event.terminal)finishSelected(event.type==="task_completed"?"completed":event.type==="task_stopped"?"stopped":"failed");}
  function stopLive(){liveScope++;liveUnsubscribe?.();liveUnsubscribe=null;}
  function startLive(){stopLive();if(selected?.ownership!=="claudex-workhouse"){liveMode="History";return;}if(!active||!selected?.taskId||!activeStatus(selected.status)||document.visibilityState!=="visible"){liveMode=selected&&activeStatus(selected.status)?"Delayed":"History";return;}liveMode="Delayed";const taskId=selected.taskId,scope=liveScope,current=()=>liveScope===scope&&selected?.taskId===taskId;const unsubscribe=subscribeTaskLiveness({provider:"codex",taskId,after:lastLiveSequence,onChange:()=>{},onStatus:(status)=>{if(current())liveMode=status==="live"?"Live":"Delayed";},onEvent:(event)=>{if(current())receiveLive(event);},onResync:()=>{if(!current())return;liveMode="Delayed";if(selected?.taskId)void loadEvents(selected.taskId,true);else if(selected?.threadId)void moreTurns(true);void reconcileSelectedStatus();}});
    // Buffered replay can finish this task synchronously during subscription.
    if(current())liveUnsubscribe=unsubscribe;else unsubscribe();
  }
  async function loadEvents(taskId:string,preserveLive=false){try{const d=await api(`/api/tasks/codex/${encodeURIComponent(taskId)}/events`,{signal:detailRequests.signal()});if(selected?.taskId!==taskId||!canApplyLiveSnapshot(lastLiveSequence,d.latestSequence))return;const snapshot=Array.isArray(d.events)?d.events:[];events=preserveLive&&events.length?mergeTerminalSnapshot(snapshot,withoutReplacedPieces(events,snapshot)):snapshot;waitForOutput(taskId,d.outputPending===true);lastLiveSequence=Math.max(lastLiveSequence,liveSnapshotSequence(d.latestSequence));if(typeof d.status==="string"&&terminalStatus(d.status))finishSelected(d.status);}catch{}}
  // The rest of an answer can arrive after its session is reported finished.
  let outputPending="",outputTimer:ReturnType<typeof setTimeout>|null=null;
  function waitForOutput(taskId:string,pending:boolean){
    if(outputTimer)clearTimeout(outputTimer);outputPending=pending?taskId:"";
    outputTimer=pending?setTimeout(()=>{outputTimer=null;if(selected?.taskId===taskId)void loadEvents(taskId,true);},5_000):null;
  }
  let locationRecoveryLoading=false;
  function applySelectedLocation(location:Session){
    if(!selected||!location.canMutate||location.threadId!==selected.threadId)return;
    const updated:Session={...selected,projectId:location.projectId??selected.projectId,cwd:location.cwd??selected.cwd,executionHostId:location.executionHostId??selected.executionHostId??"local",workspaceId:location.workspaceId??selected.workspaceId,canMutate:true};
    selected=updated;sessions=sessions.map(item=>item.threadId===updated.threadId?{...item,...updated}:item);
  }
  async function recoverSelectedLocation(current:Session){
    if(current.canMutate||!current.taskId||current.ownership!=="claudex-workhouse")return;
    locationRecoveryLoading=true;
    try{
      const d=await api(`/api/tasks/codex/${encodeURIComponent(current.taskId)}`);
      if(selected?.taskId!==current.taskId||!d?.task)return;
      taskState.upsert(d.task);
      const recovered=recoverCodexSessionLocation(selected!,d.task);
      if(recovered.canMutate)applySelectedLocation(recovered);
    }catch{}finally{if(selected?.taskId===current.taskId)locationRecoveryLoading=false;}
  }
  let reconcileLoading=false;
  async function reconcileSelectedStatus(){const current=selected;if(reconcileLoading||!current?.taskId||current.ownership!=="claudex-workhouse"||!activeStatus(current.status)||document.visibilityState==="hidden")return;reconcileLoading=true;try{const d=await api(`/api/tasks/codex/${encodeURIComponent(current.taskId)}`);if(selected?.taskId!==current.taskId||!d?.task||!activeStatus(selected!.status))return;taskState.upsert(d.task);const open:Session=recoverCodexSessionLocation(selected!,d.task);const status=String(d.task.status??open.status);if(open.canMutate)applySelectedLocation(open);if(terminalStatus(status))finishSelected(status);else if(activeStatus(status)){const updated:Session={...open,status,updatedAt:d.task.updatedAt??open.updatedAt,canStop:true};selected=updated;sessions=sessions.map(item=>item.taskId===current.taskId||item.threadId===updated.threadId?updated:item);publishRecent();}}catch{}finally{reconcileLoading=false;}}
  async function open(item:Session){
    const generation=detailRequests.begin();
    turnRequests.begin();turnsLoading=false;
    liveMode=activeStatus(item.status)?"Delayed":"History";
    stopLive();discardLive();locationRecoveryLoading=false;const linked=item.taskId?$taskState.find((task:any)=>task.id===item.taskId):null,recovered=recoverCodexSessionLocation(item,linked);selected={...recovered,canStop:Boolean(item.canStop&&activeStatus(item.status))};syncRunningHistoryPreference(selected);selectedAssistId=null;assistOpen=false;turns=[];turnCursor=null;actionOpen=false;events=[];handoffEvents=[];lastLiveSequence=0;liveIds.clear();const recovery=selected.canMutate?Promise.resolve():recoverSelectedLocation(selected);if(item.taskId)await loadEvents(item.taskId);
    if(!detailRequests.isCurrent(generation)||selected?.taskId!==item.taskId)return;
    startLive();
    // A running task's stream is task-local. It can already contain startup
    // events while still omitting every completed turn that came before it.
    // Always hydrate native thread history for an active session; the
    // conversation window below still limits collapsed history to the latest
    // answered turn, so this restores the prior output card without expanding
    // the entire transcript.
    if(item.threadId&&!turnsLoading&&(!events.length||activeStatus(selected.status)))await moreTurns(true);
    await recovery;
  }
  export function restoreDraft(taskId:string,prompt:string){if(selected?.taskId!==taskId)return false;followup=withReturnedText(followup,prompt);return true;}
  export async function openTaskSession(task:any){
    if(task?.id)taskState.upsert(task);
    const cached=sessions.find(item=>item.threadId&&item.threadId===task.threadId);
    const item={
      ...(cached??{}),threadId:task.threadId,taskId:task.id,jobId:task.jobId??cached?.jobId??null,projectId:task.projectId??cached?.projectId??null,cwd:task.cwd??cached?.cwd??null,executionHostId:task.executionHostId??cached?.executionHostId??"local",workspaceId:task.workspaceId??cached?.workspaceId??null,
      title:task.title??cached?.title??$t("session.untitledCodex"),preview:task.prompt??cached?.preview??"",source:task.source??cached?.source??"claudex-workhouse",
      ownership:task.ownership??cached?.ownership??(task.owned?"claudex-workhouse":"external"),status:task.status??cached?.status??"unknown",archived:cached?.archived??false,
      effectiveModel:task.effectiveModel??cached?.effectiveModel??null,
      requestedModel:task.requestedModel??cached?.requestedModel??null,requestedReasoningEffort:task.requestedReasoningEffort??cached?.requestedReasoningEffort??null,
      requestedServiceTier:task.requestedServiceTier===undefined?cached?.requestedServiceTier??null:task.requestedServiceTier,permissionProfile:task.permissionProfile??cached?.permissionProfile??null,settingsUpdatedAt:task.settingsUpdatedAt,
      updatedAt:task.updatedAt??cached?.updatedAt??new Date().toISOString(),canMutate:Boolean(task.threadId),canStop:Boolean(task.owned&&["pending","queued","running","waiting"].includes(task.status)),metadata:task.metadata??cached?.metadata??{},contextUsage:task.metadata?.contextUsage??cached?.contextUsage??null
    };
    await open(withCodexSettings(item,cached));
  }
  export async function openSearchResult(result:any){
    const cached=sessions.find(item=>item.threadId===result.threadId);
    await open({...cached,threadId:result.threadId,taskId:result.taskId??cached?.taskId??null,title:result.title??cached?.title??$t("session.untitledCodex"),
      preview:result.snippet??cached?.preview??"",projectId:result.projectId??cached?.projectId??null,workspaceId:result.workspaceId??cached?.workspaceId??null,
      status:result.status??cached?.status??"unknown",updatedAt:result.updatedAt??cached?.updatedAt??new Date().toISOString(),
      source:cached?.source??"unknown",ownership:cached?.ownership??"external",canMutate:Boolean(cached?.canMutate),canStop:false,metadata:cached?.metadata??{}});
    await tick();const needle=String(result.match??"").trim(),card=[...document.querySelectorAll<HTMLElement>(".bubble")].find(item=>needle&&item.textContent?.includes(needle));
    card?.classList.add("history-search-target");card?.scrollIntoView({block:"center"});setTimeout(()=>card?.classList.remove("history-search-target"),1800);
  }
  async function moreTurns(reset=false){
    if(!selected?.threadId||turnsLoading)return;
    const generation=turnRequests.begin(),threadId=selected.threadId;
    turnsLoading=true;
    try{
      const p=new URLSearchParams({limit:"8"});
      if(!reset&&turnCursor)p.set("cursor",turnCursor);
      const d=await api(`/api/codex/threads/${threadId}/turns?${p}`,{signal:turnRequests.signal()}, {caller:"CodexSessions.moreTurns"});
      if(!turnRequests.isCurrent(generation)||selected?.threadId!==threadId)return;
      const chronological=[...(d.turns??[])].reverse();
      turns=reset?chronological:[...chronological,...turns];turnCursor=d.nextCursor;
    }catch(e){if(turnRequests.isCurrent(generation))error=e instanceof Error?e.message:String(e);}
    finally{if(turnRequests.isCurrent(generation))turnsLoading=false;}
  }
  async function toggleRunningHistory(){const next=!showRunningHistory,sessionId=selected?.threadId??selected?.taskId;showRunningHistory=next;if(sessionId)writeRunningHistoryPreference(localStorage,"codex",sessionId,next);if(next&&selected?.threadId&&!turns.length)await moreTurns(true);}
  async function mutate(suffix:string,method="POST",body:any={},keepDraft=false){if(!selected?.threadId||sessionLocked())return null;const generation=detailRequests.value(),taskId=selected.taskId,draft=followup,attachments=msgAttachments;const followupHandoff=suffix==="messages"?(flushLive(),[...events]):[];const draftKey=followupDraftKey,sendKey=uuid(),tracksDraft=suffix==="messages"&&!keepDraft;if(suffix==="messages")beginFollowup(draftKey,"start");else sending=true;try{if(tracksDraft)markDraftSending(draftKey,draft,sendKey);const d=await api(`/api/codex/threads/${selected.threadId}/${suffix}`,{method,headers:{"Idempotency-Key":sendKey},body:JSON.stringify(body)});if(tracksDraft){settleDraftSending(draftKey,sendKey,true);dropSentFiles(attachments);}if(!detailRequests.isCurrent(generation)||selected?.taskId!==taskId){if(d.task)taskState.upsert(d.task);return d;}if(d.run){noteRun(d.run);return d;}if(suffix==="messages"){stopLive();discardLive();const started={...d.task,status:d.task.status??"running",updatedAt:d.task.updatedAt??new Date().toISOString()},latestPrompt=String(started.prompt??body?.prompt??selected.preview??"");taskState.upsert(started);selected={...selected,status:started.status,taskId:started.id,preview:latestPrompt,canStop:Boolean(started.owned),updatedAt:started.updatedAt};sessions=sessions.map(item=>item.threadId===selected?.threadId?selected!:item);publishRecent();handoffEvents=followupHandoff;events=[];lastLiveSequence=0;liveIds.clear();startLive()}if(suffix==="fork"){if(d?.task)taskState.upsert(d.task);closeDetail();await load()}if(suffix==="archive"||suffix==="unarchive"){closeDetail();await load()}actionOpen=false;return d;}catch(e){if(suffix==="messages")noteSendFailure(draftKey,e);else error=sendFailure=e instanceof Error?e.message:String(e);if(tracksDraft&&draftSendFailed(draftKey,sendKey,e))dropSentFiles(attachments);return null;}finally{if(suffix==="messages")endFollowup(draftKey);else sending=false;}}
  // Edits an earlier input, like App.rewindInput: "replace" drops the edited
  // input and everything after it from this thread, "branch" opens a new one.
  $: inputEditAvailable=Boolean(selected?.taskId&&selected.threadId&&selected.ownership==="claudex-workhouse"&&(selected.executionHostId??"local")==="local");
  async function rewindInput(anchor:InputRewindAnchor,prompt:string,mode:InputRewindMode){
    if(!selected?.taskId||sessionLocked()||activeStatus(selected.status))return false;
    const generation=detailRequests.value(),taskId=selected.taskId,draftKey=followupDraftKey;
    sending=true;if(mode==="replace")beginFollowup(draftKey,"start");
    try{
      const d=await api(`/api/tasks/codex/${encodeURIComponent(taskId)}/rewind`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({prompt,mode,anchor})});
      taskState.upsert(d.task);
      if(!detailRequests.isCurrent(generation)||selected?.taskId!==taskId)return true;
      if(mode==="branch"){if(onOpenTask)onOpenTask(d.task);else await openTaskSession(d.task);return true;}
      flushLive();stopLive();discardLive();
      const kept=eventsBeforeInput(conversationEvents,anchor,"codex");
      // Loaded native turns still hold the replaced ones, so drop them all.
      turnRequests.begin();turnsLoading=false;turns=[];turnCursor=null;
      const status=d.task.status??"running";
      selected={...selected,status,taskId:d.task.id,preview:prompt,canStop:Boolean(d.task.owned&&activeStatus(status)),updatedAt:d.task.updatedAt??new Date().toISOString(),metadata:{...selected.metadata,...d.task.metadata}};
      sessions=sessions.map(item=>item.threadId===selected?.threadId?selected!:item);publishRecent();
      handoffEvents=[...kept,{type:"message",content:prompt,timestamp:d.task.createdAt,taskId:d.task.id,metadata:{role:"user",section:"request"}} as AgentEvent];
      events=[];lastLiveSequence=0;liveIds.clear();startLive();
      return true;
    }catch(e){error=e instanceof Error?e.message:String(e);return false;}
    finally{sending=false;endFollowup(draftKey);}
  }
  async function queueFollowup(){
    if(!selected||sessionLocked()||followupChecking===followupDraftKey||(!followup.trim()&&!msgAttachments.length))return;
    const draft=followup,attachments=msgAttachments,key=followupDraftKey;
    if(!selected.taskId||!selected.threadId||!messageQueueRef){failFollowup(key,$t("followup.notReady"));return;}
    beginFollowup(key,"queue");
    try{if(await messageQueueRef.enqueue(withAttachments(draft,attachments),{key,text:draft}))dropSentFiles(attachments);}catch(e){noteSendFailure(key,e);}finally{endFollowup(key);}
  }
  async function sendFollowup(){
    if(!selected||sessionLocked()||followupChecking===followupDraftKey||(!followup.trim()&&!msgAttachments.length))return;
    if(activeStatus(selected.status))return queueFollowup();
    await mutate("messages","POST",{prompt:withAttachments(followup,msgAttachments)});
  }
  async function queuedTaskStarted(task:any){if(!selected||task.threadId!==selected.threadId||task.provider!=="codex"||task.id===selected.taskId)return;await openTaskSession(task);}
  async function stop(){
    if(!selected?.taskId||sessionBusy)return;
    const taskId=selected.taskId;
    sending=true;stoppingTask=taskId;
    try{
      const data=await api(`/api/tasks/codex/${encodeURIComponent(taskId)}/stop`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:"{}"});
      if(data?.task)taskState.upsert(data.task);
      if(selected?.taskId===taskId)finishSelected(data?.task?.status??"stopped");
    }catch(e){if(selected?.taskId===taskId)error=e instanceof Error?e.message:String(e);}
    finally{sending=false;stoppingTask="";}
  }
  async function toggleFollow(){if(!selected?.taskId||selected.ownership==="claudex-workhouse")return;sending=true;try{const enabled=selected.controlState!=="follow",data=await api(`/api/tasks/codex/${encodeURIComponent(selected.taskId)}/follow`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({enabled})});selected={...selected,controlState:data.controlState};}catch(e){error=e instanceof Error?e.message:String(e)}finally{sending=false;}}
  async function takeControl(){if(!selected?.taskId||selected.ownership==="claudex-workhouse"||!confirm($t("session.takeControlConfirm")))return;sending=true;try{const data=await api(`/api/tasks/codex/${encodeURIComponent(selected.taskId)}/take-control`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});await openTaskSession(data.task);}catch(e){error=e instanceof Error?e.message:String(e)}finally{sending=false;}}
  const selectedDeckTask=()=>selected?.taskId?$taskState.find((task:any)=>task.id===selected?.taskId):null;
  $: outcomeDeckTask=selected?.taskId?$taskState.find((task:any)=>task.id===selected?.taskId):null;
  $: selectedOutcomeTask=selected?{...selected,...(outcomeDeckTask??{}),status:selected.status,result:outcomeDeckTask?.result??selected.result??null,error:outcomeDeckTask?.error??selected.error??null,metadata:{...selected.metadata,...outcomeDeckTask?.metadata}}:selected;
  function currentAssistSource(){
    const task=selectedDeckTask(),result=terminalStatus(selected?.status??"")?String(task?.result??selected?.result??"").trim():"";if(result)return result;
    const rows=(events.length?events:historyEvents).filter((item:any)=>String(item?.content??"").trim()).slice(-80).map((item:any)=>{const role=item.metadata?.role==="user"?$t("conversation.userDefault"):item.metadata?.role==="agent"||item.type==="message_completed"||item.type==="message_delta"?"Codex":item.type.startsWith("command_")?$t("conversation.command"):item.type.startsWith("file_change_")?$t("conversation.fileChange"):$t("conversation.process");return `[${role}] ${String(item.content).trim()}`;});
    return (rows.join("\n\n")||String(task?.log??selected?.preview??"").trim()).slice(-20000);
  }
  function openAssist(){assistSourceContent=currentAssistSource();const active=activeStatus(selected?.status??"");assistPrompt=$t(active?"assist.defaultActivePrompt":"assist.defaultCompletedPrompt",{provider:"Codex",content:assistSourceContent});assistTargetProvider="claude";assistTargetModel="";assistTargetEffort="default";assistTargetTier=null;assistOpen=true;}
  async function createAssist(){if(!selected?.taskId||!selected.workspaceId||!assistTargetModel||!assistPrompt.trim()||!assistSourceContent.trim()||sessionLocked())return;sending=true;try{const data=await api(`/api/tasks/codex/${encodeURIComponent(selected.taskId)}/assist`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({targetProvider:assistTargetProvider,executionHostId:selected.executionHostId??"local",workspaceId:selected.workspaceId,title:$t("assist.sessionTitle",{title:selected.title}),prompt:assistPrompt,sourceContent:assistSourceContent,model:assistTargetModel,reasoningEffort:assistTargetEffort,serviceTier:assistTargetTier})});selectedAssistId=data.session.id;assistOpen=false;assistPrompt="";assistSourceContent="";}catch(e){error=e instanceof Error?e.message:String(e)}finally{sending=false;}}
  const handoffSource=()=>selected?{...selected,id:selected.taskId,provider:"codex",threadId:selected.threadId,result:selected.preview??null,owned:selected.ownership==="claudex-workhouse"}:null;
  async function handoffCompleted(task:any){handoffOpen=false;taskState.upsert(task);if(onOpenTask)onOpenTask(task);else if(task.provider==="codex")await openTaskSession(task);}
  async function compactContext(){if(!selected?.taskId||!selected.threadId||selected.ownership!=="claudex-workhouse"||activeStatus(selected.status)||contextRequestBusy)return;contextRequestBusy=true;try{const current=selected;const data=await api(`/api/tasks/codex/${encodeURIComponent(current.taskId)}/compact`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});flushLive();stopLive();discardLive();const task=data.task;taskState.upsert(task);selected={...current,taskId:task.id,status:task.status??"pending",updatedAt:task.updatedAt??new Date().toISOString(),canStop:true,metadata:{...current.metadata,...task.metadata,operation:"context_compaction"},contextUsage:task.metadata?.contextUsage??current.contextUsage};sessions=sessions.map(item=>item.threadId===current.threadId?selected!:item);publishRecent();lastLiveSequence=0;liveIds.clear();startLive();}catch(e){error=e instanceof Error?e.message:String(e)}finally{contextRequestBusy=false;}}
  async function applyNextSettings(current:Session,body:Record<string,unknown>){
    if(!current.threadId||sessionLocked())return false;
    const remote=current.taskId&&((current.executionHostId??"local")!=="local"||current.taskId.startsWith("codex:worker:"));
    const path=remote?`/api/tasks/codex/${encodeURIComponent(current.taskId)}/settings`:`/api/codex/threads/${encodeURIComponent(current.threadId)}/settings`;
    sending=true;
    try{
      const result=await api(path,{method:"PATCH",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(body)});
      if(result.task)taskState.upsert(result.task);
      if(!selected||selected.threadId!==current.threadId)return false;
      const updated=result.thread??result.task;
      if(!updated)return false;
      selected=withCodexSettings({...selected,projectId:updated.projectId??selected.projectId,workspaceId:updated.workspaceId??selected.workspaceId,cwd:updated.cwd??selected.cwd,metadata:{...selected.metadata,...updated.metadata}},updated,true);
      sessions=sessions.map(item=>item.threadId===current.threadId?selected!:item);
      return true;
    }catch(e){error=e instanceof Error?e.message:String(e);return false;}
    finally{sending=false;}
  }
  async function saveSettings(){
    if(!selected||!selectedWorkspace)return;
    const applied=await applyNextSettings(selected,{
      model:selectedModel,reasoningEffort:selectedEffort,serviceTier:selectedTier,
      permissionProfile:selectedPermission,workMode:selectedWorkMode,automationLevel:selectedAutomation,
      dangerConfirmation:dangerConfirmed,fullAccessAcknowledged:dangerConfirmed,acknowledgementVersion:dangerConfirmed?1:undefined,
      projectId:selectedProject,workspaceId:selectedWorkspace
    });
    if(applied)settingsOpen=false;
  }
  async function permanentlyDeleteBulk(){if(!bulkAcknowledged||!bulkSelected.size||bulkDeleting)return;const targets=selectedBulkSessions();if(!targets.length){exitBulkMode();return;}bulkDeleting=true;const failures:Array<{id:string;title:string;message:string}>=[];let deleted=0;try{for(const item of targets){bulkProgress=$t("bulk.deletingProgress",{current:deleted+failures.length+1,total:targets.length});try{await api(`/api/codex/threads/${encodeURIComponent(item.threadId)}`,{method:"DELETE",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirmDelete:true,acknowledgeFilesRemain:true})});deleted++;}catch(e){failures.push({id:item.threadId,title:item.title||$t("session.untitled"),message:e instanceof Error?e.message:String(e)});}}bulkSelected=new Set(failures.map(item=>item.id));bulkDeleteOpen=false;bulkAcknowledged=false;bulkProgress="";await load();if(failures.length){bulkMode=true;error=$t("bulk.deleteResult",{deleted,failed:failures.length,details:failures.map(item=>`${item.title} (${item.message})`).join(", ")});}else{bulkMode=false;bulkSelected=new Set();}}finally{bulkDeleting=false;}}
  function recordDangerAcknowledgement(){acknowledgeDangerFullAccess();dangerAcknowledged=true;dangerConfirmed=true;}
  async function sendInMode(mode:WorkMode){
    const thread=selected;
    if(!thread?.threadId||sessionLocked()||activeStatus(thread.status)||(!followup.trim()&&!msgAttachments.length))return;
    if(workModeOf("codex",thread.permissionProfile,thread.metadata)!==mode){
      const level=mode==="plan"?"read":automationLevelOf(thread.permissionProfile,thread.metadata);
      if(level==="full"&&!requestDangerFullAccessAcknowledgement())return;
      const permission=permissionForAutomation("codex",level);
      const model=thread.requestedModel&&thread.requestedModel!=="default"?thread.requestedModel:thread.effectiveModel;
      const body={
        model:model&&model!=="default"?model:undefined,reasoningEffort:thread.requestedReasoningEffort??undefined,serviceTier:thread.requestedServiceTier??null,
        projectId:thread.metadata?.nextProjectId??thread.projectId??undefined,workspaceId:thread.metadata?.nextWorkspaceId??thread.workspaceId??undefined,
        workMode:mode,automationLevel:level,permissionProfile:permission,
        ...(level==="full"?{dangerConfirmation:true,fullAccessAcknowledged:true,acknowledgementVersion:1}:{})
      };
      if(!await applyNextSettings(thread,body)||!selected||selected.threadId!==thread.threadId||activeStatus(selected.status))return;
    }
    await sendFollowup();
  }
  function showSettings(anchor:HTMLElement){settingsAnchor=anchor;const models=selectableModels();selectedModel=models.some((x:any)=>x.id===selected?.requestedModel)?selected!.requestedModel:models.find((x:any)=>x.isDefault)?.id||models[0]?.id||"";const m=models.find((x:any)=>x.id===selectedModel);selectedEffort=selected?.requestedReasoningEffort||m?.defaultReasoningEffort||"medium";selectedTier=selected?.requestedServiceTier??null;selectedPermission=selected?.permissionProfile||":workspace";selectedWorkMode=workModeOf("codex",selected?.permissionProfile,selected?.metadata);selectedAutomation=automationLevelOf(selected?.permissionProfile,selected?.metadata);selectedProject=typeof selected?.metadata?.nextProjectId==="string"?selected.metadata.nextProjectId:selected?.projectId??"";selectedWorkspace=typeof selected?.metadata?.nextWorkspaceId==="string"?selected.metadata.nextWorkspaceId:selected?.workspaceId??"";syncSelectedWorkspace();dangerConfirmed=dangerAcknowledged;settingsOpen=true;actionOpen=false;}
  function copy(value:string){navigator.clipboard.writeText(value);}
  function copySelected(){if(selected?.threadId)copy(selected.threadId);}
  function beginRename(){if(!selected)return;renameTitle=selected.title??"";renameEditing=true;actionOpen=false;}
  function cancelRename(){renameEditing=false;renameTitle=selected?.title??"";}
  const focusRename=(node:HTMLInputElement)=>{node.focus();node.select();};
  function renameKeydown(event:KeyboardEvent){if(event.isComposing)return;if(event.key==="Escape"){event.preventDefault();cancelRename();}else if(event.key==="Enter"){event.preventDefault();void saveRename();}}
  async function saveRename(){
    const current=selected,title=renameTitle.trim();if(!current?.threadId||!title||renameSaving)return;
    if(title===current.title){cancelRename();return;}
    renameSaving=true;
    try{
      const data=await api(`/api/sessions/codex/${encodeURIComponent(current.threadId)}/title`,{method:"PATCH",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({title})});
      for(const task of data.tasks??[])taskState.upsert(task);
      if(selected?.threadId!==current.threadId)return;
      const updated={...current,title:data.title??title,metadata:{...current.metadata,...(data.thread?.metadata??{}),customTitle:data.title??title}};
      selected=updated;sessions=sessions.map(item=>item.threadId===current.threadId?{...item,title:updated.title,metadata:updated.metadata}:item);renameEditing=false;publishRecent();
    }catch(e){error=e instanceof Error?e.message:String(e);}finally{renameSaving=false;}
  }
  let mounted=false,previousActive=active;
  $: if(mounted&&active!==previousActive){previousActive=active;if(active){void load(true,false);if(selected)startLive();}else stopLive();}
  onMount(()=>{let alive=true;mounted=true;previousActive=active;loadedStatus=status;loadedFilters=filterSignature();statusReady=true;filtersReady=true;void load();void (async()=>{try{const d=await api("/api/providers/codex/models");if(alive&&d.catalog)catalog=d.catalog;}catch{}})();const recentPoller=startPolling(()=>active?Promise.all([pollRecent(),reconcileSelectedStatus()]):undefined,8000,{immediate:false});const visibility=()=>{if(document.visibilityState==="hidden"||!active)stopLive();else if(selected)startLive();},reconnected=()=>{visibility();void recentPoller.now();};document.addEventListener("visibilitychange",visibility);addEventListener(RECONNECTED_EVENT,reconnected);return()=>{alive=false;removeEventListener(RECONNECTED_EVENT,reconnected);loadRequests.begin();mounted=false;detailRequests.begin();turnRequests.begin();statusReady=false;filtersReady=false;if(searchTimer)clearTimeout(searchTimer);finishFilterFeedback();recentPoller.stop();document.removeEventListener("visibilitychange",visibility);stopLive();discardLive();onDetail?.(false);};});
</script>

{#if error}<button class="error-band session-error" title={$t("fatal.close")} onclick={()=>error=""}><CircleAlert size={18}/><span role="alert">{error}</span><X size={17}/></button>{/if}
{#if !selected}
  <p class="codex-sync-state" class:stale>{stale?"Cached":syncedAt?new Date(syncedAt).toLocaleTimeString($locale):$t("status.checking")}</p>
  {#if filterApplying}<div class="filter-progress" class:slow={filterSlow} role="status" aria-live="polite"><LoaderCircle class="spin" size={17}/><span><strong>{$t(filterStage==="debounce"?"session.filterDebouncing":"session.filterApplying")}</strong><small>{filterProgressBody()}</small></span></div>{/if}
  {#if loading}<SessionListState {loading} onreset={onresetfilters}/>
  {:else}
    {@const pageCount=Math.max(1,Math.ceil(sessions.length/PAGE_SIZE))}
    {@const cur=Math.min(page,pageCount)}
    {@const pageSessions=sessions.slice((cur-1)*PAGE_SIZE,cur*PAGE_SIZE)}
    {@const selectableOnPage=pageSessions.filter(canBulkDelete)}
    {@const pageFullySelected=selectableOnPage.length>0&&selectableOnPage.every(item=>bulkSelected.has(item.threadId))}
    <div class="bulk-session-toolbar" class:active={bulkMode}>
      {#if bulkMode}
        <span>{$t("bulk.selected",{count:bulkSelected.size})}</span>
        <button onclick={()=>togglePageBulk(pageSessions)} disabled={!selectableOnPage.length}>{$t(pageFullySelected?"bulk.unselectPage":"bulk.selectPage")}</button>
        <button onclick={exitBulkMode}>{$t("common.cancel")}</button>
        <button class="destructive" onclick={openBulkDelete} disabled={!bulkSelected.size}><Trash2 size={16}/>{$t("common.delete")}</button>
      {:else}
        <span>{$t("bulk.description")}</span>
        <button onclick={startBulkMode} disabled={!capabilities.delete||!sessions.some(canBulkDelete)}><Trash2 size={16}/>{$t("bulk.deleteMultiple")}</button>
      {/if}
    </div>
    <div class="session-list session-browser-list" class:filtering={filterApplying} aria-busy={filterApplying}>
      <WorkspaceGitOverview items={gitOverviewForAllSessions()}/>
      {#each pageSessions as item}
        {@const Icon=statusIcon(item.status)}
        {@const bulkEligible=canBulkDelete(item)}
        {@const bulkChecked=Boolean(item.threadId&&bulkSelected.has(item.threadId))}
        {@const searchMatch=search.trim()?sessionSearchMatch({result:item.preview??""},search):null}
        <div class="session-card-row" use:sessionMenuGesture={(point)=>{if(!bulkMode)onSessionMenu?.(menuTarget(item),point);}}>
        <button class="task-card session-card" class:terminal-task={!activeStatus(item.status)} class:active-task={activeStatus(item.status)} class:failed={item.status==="failed"} class:bulk-selected={bulkMode&&bulkChecked} class:bulk-unavailable={bulkMode&&!bulkEligible} disabled={bulkMode&&!bulkEligible} aria-pressed={bulkMode?bulkChecked:undefined} title={bulkMode&&!bulkEligible?$t(activeStatus(item.status)?"bulk.cannotDeleteRunning":"bulk.cannotDelete"):undefined} onclick={()=>bulkMode?toggleBulk(item):open(item)}>
          {#if bulkMode}<span class="bulk-check" class:checked={bulkChecked} aria-hidden="true">{#if bulkChecked}<Check size={17}/>{/if}</span>{:else}<span class="status-mark s-{item.status}"><Icon size={17}/></span>{/if}
          <span class="task-copy">
            <strong>{item.title||$t("task.untitled")}</strong>
            <span class="meta">
              <span class="engine codex">Codex</span>
              <SessionModelBadges provider="codex" modelLabel={item.requestedModel??$t("model.default")} effort={item.requestedReasoningEffort} serviceTier={item.requestedServiceTier}/>
              <span class="host-badge">{hostName(item.executionHostId)}</span>
              <span>{item.projectId?projectName(item.projectId):$t("workspace.noWorkspace")}</span>
              {#if !activeStatus(item.status)}<span>{statusLabel(item.status)}</span>{/if}
              <span>{sourceLabel(item.source)}</span>
              <span>{ownershipLabel(item.ownership)}</span>
              {#if item.archived}<span>{$t("session.archived")}</span>{/if}
              {#if bulkMode&&!bulkEligible}<span class="bulk-disabled-reason">{activeStatus(item.status)?$t("task.status.running"):$t("common.delete")}</span>{/if}
              <span>{relativeTime(item.updatedAt)}</span>
            </span>
            <span class="preview" class:search-hit-card={Boolean(searchMatch)}>{#if searchMatch}<span class="search-hit-label">{$t("conversation.result")}</span><span class="search-hit-text">{searchMatch.leading?"…":""}{searchMatch.before}{searchMatch.before?" ":""}<mark>{searchMatch.match}</mark>{searchMatch.after?" ":""}{searchMatch.after}{searchMatch.trailing?"…":""}</span>{:else}{item.preview||item.threadId||item.jobId}{/if}</span>
            <BuildMini taskId={item.taskId}/>
            <SessionActivityStrip provider="codex" taskId={item.taskId??""} status={item.status} updatedAt={item.updatedAt} startedAt={item.createdAt??null} activity={statusLabel(item.activity??item.status)} streamEnabled={item.ownership==="claudex-workhouse"}/>
          </span>
        </button>
        {#if !bulkMode&&onSessionMenu}<button type="button" class="row-menu-button" data-popup-trigger="session-row-menu" aria-haspopup="menu" aria-label={$t("session.rowMenu")} title={$t("session.rowMenuFor",{title:item.title||$t("task.untitled")})} onclick={(event)=>onSessionMenu?.(menuTarget(item),event.currentTarget.getBoundingClientRect())}><EllipsisVertical size={16}/></button>{/if}
        </div>
      {:else}
        <SessionListState {loading} onreset={onresetfilters}/>
      {/each}
    </div>
    {#if pageCount>1||nextCursor}
      {@const blk = pageBlock(cur,pageCount)}
      <nav class="pager" aria-label={$t("pagination.label")}>
        {#if blk.hasPrev}<button aria-label={$t("pagination.previousBlock")} onclick={()=>page=blk.pages[0]-1}>‹</button>{/if}
        {#each blk.pages as p}<button class:cur={p===cur} onclick={()=>page=p}>{p}</button>{/each}
        {#if blk.hasNext}<button aria-label={$t("pagination.nextBlock")} onclick={()=>page=blk.pages[blk.pages.length-1]+1}>›</button>{/if}
        {#if nextCursor}<button class="pager-more" disabled={loadingMore} onclick={loadNext}>{loadingMore?$t("common.loading"):$t("common.more")}</button>{/if}
      </nav>
    {/if}
  {/if}
{:else}
  <main class="codex-detail">
    <div class="detail-main">
      <section class="task-heading" class:collapsed={headingCollapsed} inert={chromeHidden} use:chromeCollapse>
        <div class="detail-heading-layout">
          <div class="detail-heading-copy">
            <div class="task-heading-top">
              {#if headingCollapsed}<strong class="collapsed-title">{selected.title}</strong>{:else if renameEditing}<div class="session-title-editor"><input bind:value={renameTitle} aria-label={$t("session.rename")} maxlength="100" onkeydown={renameKeydown} use:focusRename/><button type="button" class="save" aria-label={$t("common.save")} title={$t("common.save")} disabled={!renameTitle.trim()||renameSaving} onclick={saveRename}>{#if renameSaving}<LoaderCircle class="spin" size={17}/>{:else}<Check size={17}/>{/if}</button><button type="button" aria-label={$t("common.cancel")} title={$t("common.cancel")} disabled={renameSaving} onclick={cancelRename}><X size={17}/></button></div>{:else}<div class="session-title-row"><h1>{selected.title}</h1><button type="button" class="session-title-edit" aria-label={$t("session.rename")} title={$t("session.rename")} onclick={beginRename}><Pencil size={14}/></button></div>{/if}
              <SessionBadges provider="codex" status={selected.status} liveMode={liveMode} ownership={selected.ownership}/>
            </div>
            {#if !headingCollapsed}
              <div class="detail-heading-meta">
                <span class="detail-project" title={[sourceLabel(selected.source),executionBackendLabel(selected.metadata),relativeTime(selected.updatedAt)].filter(Boolean).join(" · ")}>{workspaces.find(item=>item.id===selected?.workspaceId)?.displayName??selected.projectId??$t("session.unregisteredProject")}</span>
                {#if selected.taskId}<button type="button" class="inline-copy" onclick={()=>copy(selected!.taskId)} aria-label={$t("task.copyId")} title={`${$t("task.copyId")} · ${selected.taskId}`}>{#if !compactShell}{$t("task.label")} {/if}<code>{shortId(selected.taskId,compactShell)}</code><Clipboard size={12}/></button>{/if}
                {#if selected.threadId}<button type="button" class="inline-copy" onclick={copySelected} aria-label={$t("session.copyThreadId")} title={`${$t("session.copyThreadId")} · ${selected.threadId}`}>{$t("session.thread")}{#if !compactShell} <code>{shortId(selected.threadId)}</code>{/if}<Clipboard size={12}/></button>{/if}
                <ContextMeter compact={compactShell} provider="codex" usage={contextUsage} canCompact={Boolean(selected.ownership==="claudex-workhouse"&&selected.threadId)} busy={activeStatus(selected.status)} compacting={contextRequestBusy||Boolean(selected.metadata?.operation==="context_compaction"&&activeStatus(selected.status))} oncompact={compactContext}/>
              </div>
            {/if}
          </div>
          <div class="detail-heading-actions"><span class="task-heading-tools">{#if !compactShell}<ChangedFilesChip files={detailFileEntries} canOpen={detailFileCanOpen} onopen={openDetailFile}/><BillingToggle provider="codex"/>{/if}</span><button bind:this={headingActions} class="icon-button more" aria-label={$t("common.more")} onclick={()=>actionOpen=!actionOpen}><MoreVertical size={19}/></button><button class="heading-toggle" aria-label={$t(headingCollapsed?"session.expandTitle":"session.collapseTitle")} title={$t(headingCollapsed?"session.expandTitle":"session.collapseTitle")} onclick={()=>headingCollapsed=!headingCollapsed}>{#if headingCollapsed}<ChevronDown size={18}/>{:else}<ChevronUp size={18}/>{/if}</button></div>
        </div>
        {#if actionOpen}<div class="action-menu">
          {#if compactShell}<ChangedFilesChip files={detailFileEntries} canOpen={detailFileCanOpen} onopen={(file)=>{actionOpen=false;openDetailFile(file);}}/><BillingToggle provider="codex"/>{/if}
          {#if selectedOutcomeAvailable}<button onclick={showTaskOutcome}><FileText/>{$t("outcome.viewDetails")}</button>{/if}{#if selected.canMutate}<button title={$t("session.fork")} onclick={()=>{actionOpen=false;mutate("fork");}} disabled={sessionBusy}><GitBranch/>{$t("session.fork")}</button>{/if}{#if selected.taskId&&selected.ownership==="claudex-workhouse"}<button title={$t("handoff.newSessionTitle")} onclick={()=>{actionOpen=false;handoffOpen=true;}} disabled={sessionBusy}><ArrowRightLeft/>{$t("handoff.title")}</button><button title={$t(!selected.workspaceId?"assist.noWorkspace":activeStatus(selected.status)?"assist.runningTitle":"assist.title")} onclick={()=>{actionOpen=false;openAssist();}} disabled={sessionBusy||!selected.workspaceId}><Bot/>{$t("assist.chooseReviewer")}</button>{/if}{#if selected.taskId&&selected.status==="completed"&&selected.workspaceId&&selectedDeckTask()}<button title={$t("pr.title")} onclick={()=>{actionOpen=false;pullRequestOpen=true;}} disabled={sessionBusy}><GitPullRequest/>{$t("pr.action")}</button>{/if}<hr/><button onclick={()=>showSettings(headingActions)}><Settings/>{$t("session.settings")}</button>{#if selected.archived}<button onclick={()=>mutate("unarchive")}><ArchiveRestore/>{$t("common.back")}</button>{:else}<button onclick={()=>mutate("archive")}><Archive/>{$t("session.archived")}</button>{/if}<hr/><button onclick={()=>{actionOpen=false;if(selected)onRestart?.(menuTarget(selected));}}><MapPinned/>{$t("session.restartElsewhere")}</button><hr/><button class="destructive" onclick={()=>{actionOpen=false;if(selected)onDelete?.(menuTarget(selected));}}><Trash2/>{$t("common.delete")}</button></div>{/if}
      </section>
      {#if selected.taskId}<ApprovalPanel {api} task={{id:selected.taskId,provider:"codex",status:selected.status,executionHostId:selected.executionHostId??null,workspaceId:selected.workspaceId??null,title:selected.title}}/>{/if}
      {#if selected.taskId}<TaskRecoveryCard {api} task={selectedOutcomeTask} onstarted={openTaskSession} sending={sessionBusy}
        onretry={selected.canMutate&&selected.ownership==="claudex-workhouse"&&selected.threadId&&selectedDeckTask()?.prompt
          ?()=>mutate("messages","POST",{prompt:selectedDeckTask()!.prompt},true):null}/>{/if}
      {#if !followupStarting}<TaskOutcomeSummary {api} task={selectedOutcomeTask} events={conversationEvents} mobileCollapsible={selected.canMutate&&selected.ownership==="claudex-workhouse"} mobileExpanded={outcomeMobileExpanded} mobileDismissed={outcomeMobileDismissed} hideOnWide onclose={()=>{outcomeMobileExpanded=false;outcomeMobileDismissed=true;}}/>{/if}
      {#if outcomeDesktopOpen&&selectedOutcomeAvailable}<div class="outcome-in-place"><TaskOutcomeSummary {api} task={selectedOutcomeTask} events={conversationEvents} onclose={()=>outcomeDesktopOpen=false}/></div>{/if}
      {#if !events.length&&turnCursor}<button class="load-more" disabled={turnsLoading} onclick={()=>moreTurns(false)}>{$t(turnsLoading?"common.loading":"conversation.moreHistory")}</button>{/if}
      {#if conversationEvents.length||activeStatus(selected.status)}{#key selected?.threadId??selected?.taskId??"closed"}<Conversation startingAt={followupStarting?followupSend?.since:undefined} taskFailed={selected?.status==="failed"} turnBreak={turnBreak(selectedOutcomeTask,Boolean(outputPending)&&outputPending===selected?.taskId)} provider="codex" providerModel={selected?.effectiveModel??selected?.requestedModel??selected?.metadata?.model??null} events={conversationEvents} request={selected?.preview??""} requestTimestamp={selected?.createdAt??null} responseTimestamp={selected?.updatedAt??null} busy={followupStarting||["pending","queued","running","waiting"].includes(selected?.status??"")&&liveMode!=="History"} liveMode={followupStarting?"Delayed":liveMode} rootThreadId={selected?.threadId??null} {providerQuota} persistedOutputUsage={selectedOutcomeTask?.metadata?.outputUsage} hostNameOf={(id)=>hosts.find(host=>host.id===id)?.displayName??id} {scrollAutoSwitch} onScrollDirection={handleConversationScroll} onRevealChrome={()=>applyChromePhase("tap")} onScrollActivity={(top,distance,userInitiated)=>{return userInitiated?applyChromePhase("scrolling",top,distance):updateChromeDistance(distance,top);}} runningHistoryVisible={Boolean(activeStatus(selected?.status??"")&&selected?.threadId)} runningHistoryExpanded={showRunningHistory} runningHistoryLoading={turnsLoading} ontogglerunninghistory={toggleRunningHistory} workspaceId={selected?.workspaceId??null} workspacePath={selected?conversationWorkspacePath(selected):null} executionHostId={selected?.executionHostId??"local"} workspaceTargets={workspaces} sourceTaskId={selected?.taskId??null} onopenfile={(file)=>onOpenFile?.({...file,workspaceId:file.workspaceId??selected?.workspaceId})} onviewoutcome={selectedOutcomeAvailable?showTaskOutcome:null} oneditinput={inputEditAvailable?rewindInput:null}/>{/key}
      {:else}<div class="session-empty">{$t("conversation.empty")}</div>{/if}
      {#if selectedAssistId}<CollaborationTimeline collaborationId={selectedAssistId} {api} {codexAvatar} quotaByProvider={{codex:providerQuota}} {enterToSend} embedded onopen={(task)=>onOpenTask?.(task)} onclose={()=>selectedAssistId=null}/>{/if}
      <div class="bottom-chrome-drawer" inert={bottomChromeHidden} use:chromeSlide>
      {#if selected.taskId&&selected.threadId&&selected.ownership==="claudex-workhouse"}{#key selected.threadId}<MessageQueue bind:this={messageQueueRef} {api} provider="codex" taskId={selected.taskId} threadId={selected.threadId} active={activeStatus(selected.status)} onstarted={queuedTaskStarted}/>{/key}{/if}
      {#if selected.taskId}<UserInputPanel {api} task={{id:selected.taskId,provider:"codex",title:selected.title,status:selected.status}}/><BuildBar taskId={selected.taskId}/>{/if}
      {#if selected.canMutate&&selected.ownership==="claudex-workhouse"}
        <ComposerNote {api} draftKey={followupDraftKey} workspaceId={selected.workspaceId} checking={followupChecking===followupDraftKey} busyElsewhere={sending} hasDraft={Boolean(followup.trim()||msgAttachments.length)}/>
        <SharedComposer id="codex-thread-composer" agent="codex" agentStatus={selected?.status} inert={bottomChromeHidden}
          model={compactModelLabel(selected.requestedModel,[...modelOptions,...(catalog?.models??[])],$t("common.default"),selected.effectiveModel??selected.metadata?.model)}
          effort={selected.requestedReasoningEffort?effortLabel(selected.requestedReasoningEffort):""}
          permission={automationLevelOf(selected.permissionProfile,selected.metadata)} running={activeStatus(selected.status)}
          hasDraft={Boolean(followup.trim()||msgAttachments.length)} busy={sessionBusy} sendPending={Boolean(followupSend)} sendBlocked={followupChecking===followupDraftKey} stopping={Boolean(stoppingTask)&&stoppingTask===selected.taskId} canStop={Boolean(selected.canStop)}
          canQueue={Boolean(selected.taskId&&selected.threadId)} canSend={!activeStatus(selected.status)} canPlan={!activeStatus(selected.status)}
          shortcut={enterToSend?"Enter":""} shortcutAction={activeStatus(selected.status)?"queue":workModeOf("codex",selected.permissionProfile,selected.metadata)} onsettings={showSettings} onsend={sendFollowup} onmode={sendInMode} onqueue={queueFollowup} onstop={stop}>
          {#snippet input()}{#if selected}<div class="composer-input" class:with-outcome={!outcomeMobileDismissed&&selectedOutcomeAvailable}><textarea bind:value={followup} placeholder={$t(activeStatus(selected.status)?"conversation.followupQueuedPlaceholder":"conversation.threadFollowupPlaceholder")} rows="1" maxlength="20000" onkeydown={submitFollowupKey} onpaste={(event)=>void msgAttachRef?.handlePaste(event)}></textarea>{#if !outcomeMobileDismissed&&selectedOutcomeAvailable}<button type="button" class="outcome-badge" class:failed={selected.status==="failed"} aria-expanded={outcomeMobileExpanded} aria-controls="mobile-task-outcome" aria-label={$t(outcomeMobileExpanded?"outcome.hide":"outcome.show")} title={$t(outcomeMobileExpanded?"outcome.hide":"outcome.show")} onclick={()=>{if(outcomeMobileExpanded){outcomeMobileExpanded=false;outcomeMobileDismissed=true;}else outcomeMobileExpanded=true;}}>{#if selected.status==="failed"}<CircleAlert size={14}/>{:else}<FileText size={14}/>{/if}<span>{$t(selected.status==="failed"?"outcome.badgeFailed":"outcome.badgeSummary")}</span>{#if outcomeMobileExpanded}<ChevronDown size={13}/>{:else}<ChevronUp size={13}/>{/if}</button>{/if}</div>{/if}{/snippet}
          {#snippet attach()}<AttachBar mobileMenuId="thread-attach-menu" bind:this={msgAttachRef} bind:attachments={msgAttachments} disabled={sending||Boolean(followupSend)}/>{/snippet}
        </SharedComposer>
      {:else if selected.canMutate&&selected.taskId}<div class="external-control-card"><span><strong>{$t(selected.controlState==="follow"?"session.following":"session.history")}</strong><small>{$t("session.externalOwnershipBody")}</small></span><div><button onclick={toggleFollow}>{$t(selected.controlState==="follow"?"session.stopFollowing":"session.followSafely")}</button><button class="primary" disabled={!terminalStatus(selected.status)} onclick={takeControl}>{$t("session.takeControl")}</button></div>{#if !terminalStatus(selected.status)}<small>{$t("session.takeControlAfterExit")}</small>{/if}</div>
      {:else if locationRecoveryLoading&&selected.ownership==="claudex-workhouse"}<p class="composer-unavailable checking"><LoaderCircle class="spin" size={16}/>{$t("status.checking")}</p>
      {:else}<div class="chat-settings-bar orphan"><button type="button" class="setting-summary tap" disabled title={$t("session.changeModelPermission")} aria-label={$t("session.modelPermissionSettings")}><Settings size={16}/><span>{selected.requestedModel??$t("session.modelUnknown")}</span><span>{effortLabel(selected.requestedReasoningEffort??"medium")}</span><span>{selected.requestedServiceTier==="priority"?"Fast":"Standard"}</span><span>{permLabel(selected.permissionProfile??":workspace")}</span></button></div><p class="composer-unavailable">{$t("session.workspaceUnavailableFollowup")}</p>{/if}
      </div>
    </div>
  </main>
{/if}

{#if settingsOpen&&selected}
  <ComposerSettings provider="codex" title={$t("session.settings")} anchor={settingsAnchor} onclose={()=>settingsOpen=false}>
    <SessionSettingsFields composer provider="codex" models={selectableModels()} permissions={catalog?.permissions??[]} bind:model={selectedModel} bind:effort={selectedEffort} bind:tier={selectedTier} bind:permission={selectedPermission} bind:danger={dangerConfirmed} showPermission={false}/>
    <div class="composer-field"><strong>{$t("workMode.label")}</strong><WorkModeChips inline provider="codex" value={selectedWorkMode} onchange={(mode)=>{selectedWorkMode=mode;if(mode==="plan"){selectedAutomation="read";selectedPermission=":read-only";}}}/></div>
    <div class="composer-field"><strong>{$t("permission.level")}</strong><AutomationLevelChips inline provider="codex" value={selectedAutomation} onchange={(level)=>{if(level!=="read")selectedWorkMode="default";selectedAutomation=level;selectedPermission=permissionForAutomation("codex",level);dangerConfirmed=level==="full"&&dangerAcknowledged;}}/></div>
    {#if selectedAutomation==="full"}
      <div class="composer-danger"><strong>{$t("permission.fullAccess")}</strong>
        <small>{$t("permission.unrestrictedDescription")}</small>
        <label class="danger-confirm"><input type="checkbox" bind:checked={dangerConfirmed} disabled={dangerAcknowledged} onchange={()=>dangerConfirmed&&recordDangerAcknowledgement()}/>{$t("permission.fullAccessAcknowledge")}</label>
      </div>
    {/if}
    <label class="composer-field"><strong>{$t("workspace.nextRequest")}</strong>
      <select aria-label={$t("workspace.nextRequest")} bind:value={selectedWorkspace} onchange={event=>{const workspace=hostLocations().find(item=>item.id===event.currentTarget.value);if(workspace)selectedProject=workspace.projectId;}}>
        {#each hostLocations() as workspace}<option value={workspace.id}>{projectName(workspace.projectId)} · {workspace.canonicalPath}</option>{/each}
      </select>
    </label>
    {#if !hostLocations().length}<small class="field-warning">{$t("workspace.noRegistered")}</small>{/if}
    <footer class="composer-settings-footer"><small class:field-warning={activeStatus(selected.status)}>{$t(activeStatus(selected.status)?"workspace.activeRequestUnchanged":"workspace.resumeNextRequest")}</small>
    <button class="primary" onclick={saveSettings} disabled={sessionBusy||!selectedWorkspace||(selectedPermission===":danger-full-access"&&!dangerConfirmed)}>{$t("workspace.applyNextRequest")}</button></footer>
  </ComposerSettings>
{/if}
{#if bulkDeleteOpen}<div class="modal-backdrop"><div class="modal delete-dialog bulk-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="codex-bulk-delete-title" aria-busy={bulkDeleting}><header><h2 id="codex-bulk-delete-title">{$t("bulk.deleteCodexTitle",{count:bulkSelected.size})}</h2><button class="icon-button" aria-label={$t("a11y.closeDialog")} onclick={closeBulkDelete} disabled={bulkDeleting}>×</button></header><ul class="bulk-delete-list">{#each selectedBulkSessions().slice(0,5) as item}<li>{item.title||$t("session.untitled")}</li>{/each}{#if bulkSelected.size>5}<li>{$t("bulk.moreCount",{count:bulkSelected.size-5})}</li>{/if}</ul><p>{$t("bulk.deleteBody")}</p><p><strong>{$t("session.deleteFilesWarning")}</strong></p>{#if bulkDeleting}<p class="bulk-delete-progress"><LoaderCircle class="spin" size={18}/>{bulkProgress}</p>{/if}<label class="delete-check"><input type="checkbox" bind:checked={bulkAcknowledged} disabled={bulkDeleting}/>{$t("bulk.deleteAcknowledge")}</label><div class="delete-actions"><button onclick={closeBulkDelete} disabled={bulkDeleting}>{$t("common.cancel")}</button><button class="destructive" onclick={permanentlyDeleteBulk} disabled={bulkDeleting||!bulkAcknowledged}>{bulkDeleting?bulkProgress:$t("bulk.deleteCount",{count:bulkSelected.size})}</button></div></div></div>{/if}
{#if assistOpen&&selected}<div class="modal-backdrop" role="presentation" onclick={(event)=>event.target===event.currentTarget&&(assistOpen=false)}><div class="modal" role="dialog" aria-modal="true" aria-labelledby="codex-assist-title"><header><h2 id="codex-assist-title">{$t("assist.dialogTitle")}</h2><button class="icon-button" aria-label={$t("a11y.closeDialog")} onclick={()=>assistOpen=false}><X size={20}/></button></header><p class="assist-note">{$t(activeStatus(selected.status)?"assist.runningBody":"assist.body")}</p><ProviderExecutionPicker {api} sourceProvider="codex" hostId={selected.executionHostId??"local"} selectionKey="assist" bind:provider={assistTargetProvider} bind:model={assistTargetModel} bind:effort={assistTargetEffort} bind:tier={assistTargetTier}/><label>{$t("assist.request")}<textarea bind:value={assistPrompt} rows="7" maxlength="20000"></textarea></label><button class="primary" onclick={createAssist} disabled={!assistTargetModel||!assistPrompt.trim()||!assistSourceContent.trim()||sending}>{$t(sending?"assist.requesting":"assist.start")}</button></div></div>{/if}
{#if handoffOpen&&handoffSource()}<HandoffDialog {api} source={handoffSource()} onclose={()=>handoffOpen=false} oncomplete={handoffCompleted}/>{/if}
{#if pullRequestOpen&&selected?.taskId&&selectedDeckTask()}<PullRequestDialog {api} task={selectedDeckTask()} events={conversationEvents} onclose={()=>pullRequestOpen=false} oncreated={(task)=>{taskState.upsert(task);selected={...selected,metadata:{...selected?.metadata,...task.metadata}};}}/>{/if}
