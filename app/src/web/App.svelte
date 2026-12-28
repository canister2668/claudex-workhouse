<script lang="ts">
  import { uuid } from "./uuid";
  import { showTaskNotification } from "./local-notification";
  import { Activity, ArrowRightLeft, Bot, EllipsisVertical, FileText, GitBranch, GitPullRequest, Check, ChevronDown, ChevronLeft, ChevronUp, CircleAlert, Clipboard, Clock3, CloudOff, Gauge, Globe, House, KanbanSquare, Link2, LoaderCircle, MessagesSquare, PanelLeftClose, PanelLeftOpen, Pencil, Plus, RefreshCw, Search, Send, Settings, SlidersHorizontal, Square, SquareTerminal, Trash2, X, Zap } from "@lucide/svelte";
  import { Inbox, KeyRound } from "@lucide/svelte";
  import { CalendarClock } from "@lucide/svelte";
  import { onDestroy, onMount, tick } from "svelte";
  import { type AgentEvent } from "./events";
  import { eventsBeforeInput, type InputRewindAnchor, type InputRewindMode } from "./input-rewind";
  import { pageBlock } from "./pager";
  import CodexSessions from "./CodexSessions.svelte";
  import Conversation from "./Conversation.svelte";
  import { ArrowUp } from "@lucide/svelte";
  import AttachBar, { type Attachment } from "./AttachBar.svelte";
  import AgentAvatarDock from "./AgentAvatarDock.svelte";
  import BuildBar from "./BuildBar.svelte";
  import BuildMini from "./BuildMini.svelte";
  import DeviceCard from "./DeviceCard.svelte";
  import DeviceChip from "./DeviceChip.svelte";
  import DeviceStatusSection from "./settings/DeviceStatusSection.svelte";
  import PcFoldersSection from "./settings/PcFoldersSection.svelte";
  import PcProjectsSection from "./settings/PcProjectsSection.svelte";
  import DeviceRunDialog from "./DeviceRunDialog.svelte";
  import WaitingRuns from "./WaitingRuns.svelte";
  import RunOnPcField from "./RunOnPcField.svelte";
  import PcFolderChooser from "./PcFolderChooser.svelte";
  import Switch from "./ui/Switch.svelte";
  import { noteRun, readRunOnPc, runOnPc, runOnPcReason, setAlwaysOnPc, startRunOnPc, stopRunOnPc, viewSession, withEarlier, type DeviceRunView, type EarlierView } from "./run-on-pc";
  import { startLiveUpdates, stopLiveUpdates, watchLive, type LiveNotice, type LiveWatch } from "./live-updates";
  import { followBuilds, noticeBuildCommand, stopBuilds } from "./builds";
  import { pollingPaused, startPolling, type Poller } from "./polling";
  import { device, loadDevice, loadServer, server } from "./device-status";
  import AgentFace from "./AgentFace.svelte";
  import { FolderOpen } from "@lucide/svelte";
  import TonePresetSheet from "./TonePresetSheet.svelte";
  import ComposerSettings from "./ComposerSettings.svelte";
  import { emptyGlobalModelSettings, normalizeGlobalModelSettings, normalizeModelCandidates, type GlobalModelEntry, type GlobalModelSettings } from "./global-model-shape";
  import { activeAgentStatus, activeSessions, avatarSessionRows, chooseProviderRecent, prioritizeCollaborationStatus, recentTerminalSessions, taskForRecentSession, type AgentRecentSession, type AgentRecentStatus, type CollaborationRecentStatuses } from "./agent-status";
  import { connectedParticipants, creationBlockReason, fallbackProvider, participantList, providerAvailability, providerAvailabilityPhase, providerConnected, type ProviderAvailability } from "./provider-availability";
  import { compactModelLabel, effortLabel, modelLabel, permissionLabel as permLabel, relativeTime as ago, shortId, statusLabel } from "./session-ui";
  import SessionBadges from "./SessionBadges.svelte";
  import SessionModelBadges from "./SessionModelBadges.svelte";
  import SessionActivityStrip from "./SessionActivityStrip.svelte";
  import SessionListState from "./SessionListState.svelte";
  import SessionFilterPill from "./SessionFilterPill.svelte";
  import TaskLivenessPanel from "./TaskLivenessPanel.svelte";
  import CollaborationBoardPanel from "./CollaborationBoardPanel.svelte";
  import CollaborationBoardPage from "./CollaborationBoardPage.svelte";
  import { createBoardCard, getBoardCard, type CollaborationBoardAttachCandidate, type CollaborationBoardCard, type CollaborationBoardExecutionConfig, type CollaborationBoardProvider } from "./collaboration-board";
  import WorkspaceGitOverview from "./WorkspaceGitOverview.svelte";
  import { recordedCodeFiles, workspaceFileCounts, workspaceGitOverview } from "./session-git-state";
  import { canApplyLiveSnapshot, canApplySnapshotStatus, liveRowsForTask, liveSnapshotSequence, mergeLiveEvents, mergeTerminalSnapshot } from "./live-events";
  import { shouldSubmitOnEnter } from "./input-submit";
  import SessionSettingsFields from "./SessionSettingsFields.svelte";
  import { currentViewportBand, installKeyboardInset, popoverPlacement } from "./mobile-viewport";
  import { dismissOnOutside } from "./outside-dismiss";
  import { applyChromePhase, bottomChromeProgress, chromeCollapse, chromeSlide, chromeVisible, configureImmersiveChrome, immersiveChromeEnabled, revealImmersiveChrome, IMMERSIVE_END_HEADING_MIN_HEIGHT, setChromeBlocking, updateChromeDistance } from "./immersive-chrome";
  import { shouldAutoFoldSessionChrome } from "./scroll-navigation";
  import { normalizeAvatarCollapseDelay, readAvatarTrayShape, writeAvatarTrayShape, type AvatarTrayShape } from "./avatar-notice";
  import ClaudeCloudSessions from "./ClaudeCloudSessions.svelte";
  import WorkspaceViewer from "./WorkspaceViewer.svelte";
  import EmbeddedAppViewer from "./EmbeddedAppViewer.svelte";
  import EmbeddedAppIcon from "./EmbeddedAppIcon.svelte";
  import { normalizeEmbeddedApps, type EmbeddedAppInfo } from "./embedded-apps";
  import type { WorkspaceViewerLayoutState } from "./workspace-viewer-layout";
  import HandoffDialog from "./HandoffDialog.svelte";
  import ProviderExecutionPicker from "./ProviderExecutionPicker.svelte";
  import WorkChainTimeline from "./WorkChainTimeline.svelte";
  import ApprovalPanel from "./ApprovalPanel.svelte";
  import UserInputPanel from "./UserInputPanel.svelte";
  import { createTaskState, terminalSnapshot } from "./task-state";
  import { beginBackdropPointer,moveBackdropPointer,shouldDismissBackdrop,type BackdropPointer } from "./backdrop-dismiss";
  import SetupWizard from "./SetupWizard.svelte";
  import OwnerClaim from "./OwnerClaim.svelte";
  import ContextMeter from "./ContextMeter.svelte";
  import { latestContextUsage, type ContextUsage } from "./context-usage";
  import { quotaForProviderModel, quotaIsStale, quotaNeedsRetry, quotaRetryDelay } from "./quota-retry";
  import WorkModeChips from "./WorkModeChips.svelte";
  import { permissionForWorkMode, workModeOf, type WorkMode } from "./work-mode";
  import AutomationLevelChips from "./AutomationLevelChips.svelte";
  import { automationLevelLabel, automationLevelOf, permissionForAutomation, platformAutomationDefault, shouldApplyPlatformAutomationDefault, type AutomationLevel } from "./automation-level";
  import { acknowledgeDangerFullAccess, dangerFullAccessAcknowledged, requestDangerFullAccessAcknowledgement } from "./danger-confirmation";
  import CollaborationTimeline from "./CollaborationTimeline.svelte";
  import ConversationDocumentManager from "./ConversationDocumentManager.svelte";
  import SharedComposer from "./SharedComposer.svelte";
  import MessageQueue from "./MessageQueue.svelte";
  import { conversationBusy, keepsTaskAcrossTurns, LATE_OUTPUT_DELAYS_MS, olderTurn, turnAdvanced, turnCursor, turnBreak, turnOutputComplete, turnStartedAt, withoutReplacedPieces } from "./remote-turn";
  import { newestSessionItems } from "./session-browser";
  import { sessionSearchMatch, type SessionSearchMatch } from "./session-search";
  import { DEFAULT_CHARACTERS, TONE_PRESETS, type CharacterSettings, type TonePreset } from "./character-settings";
  import { avatarDisplayMode } from "./provider-name-mark";
  import { isRateLimited, requestJson, responseFailure, type ApiRequestOptions } from "./api-client";
  import { isReadFailureMessage, RECONNECTED_EVENT } from "./connection";
  import ComposerNote from "./ComposerNote.svelte";
  import { beginFollowup, clearFollowupFailure, endFollowup, failFollowup, followupSends, isFollowupSending, moveFollowup } from "./followup-send";
  import { draftAlreadySent, draftSendFailed, loadDraft, markDraftSending, moveDraft, onDraftDelivered, saveDraft, settleDraftSending, withReturnedText, withoutSentText } from "./drafts";
  import BillingToggle from "./BillingToggle.svelte";
  import { claudeFastModeModel } from "./claude-fast-mode";
  import SpeedCostNotice from "./SpeedCostNotice.svelte";
  import { applyIndependentRegion, summarizeLoaderFailures, type LoaderFailure } from "./independent-loader";
  import { mergeWorkspaceRecords } from "./identity-selectors";
  import { locationBlock, locationGroups, rememberedWorkspaces, rememberWorkspace, resolveLocation } from "./create-location";
  import { resolveViewerWorkspace } from "./workspace-recovery";
  import { workspaceViewTarget } from "./markdown";
  import { sessionMatchesConversationScope } from "./conversation-session-scope";
  import { recentRunningConversationEvents } from "./running-history";
  import { readRunningHistoryPreference, runningHistoryPreferenceKey, writeRunningHistoryPreference } from "./running-history-preference";
  import { formatCurrency, formatDateTime, formatFileSize, formatQuotaPercentage, locale, saveLocale, t, type SupportedLocale, type Translator } from "./i18n";
  import { subscribeTaskLiveness } from "./liveness";
  import { createProviderRefreshCoordinator, shouldApplyProviderSnapshot } from "./provider-refresh";
  import { latestThreadMember, latestThreadRows } from "./provider-session-grouping";
  import { claudeSelectionTransitions, isClaudeCatalogFallback, type ClaudeCatalogMeta } from "./claude-model-filter";
  import { compatibleDefaultsFromUi, compatibleDefaultsPayload, compatibleUiFromDelegation, reconcileDelegationAfterModelSave } from "./delegation-save";
  import { applyPushPreference } from "./push-preference-apply";
  import { matchingVscodeWorkspace, vscodeContextFromLocation, vscodeContextPrompt, type VscodeContext } from "./vscode-context";
  import { BUILTIN_PROMPT_PRESETS, builtinPromptPresets, codePointSlice, normalizePromptPresets, previewPromptPresetMerge, promptPresetSignature, promptPresetSyncDecision, recommendTaskIntake, type PromptPreset } from "./task-intake";
  import{parseNewRequestTarget}from"./new-request-deep-link";
  import{exchangeLocalEntryFragment}from"./local-entry-bootstrap";
  import PromptPresetSyncNotice from "./PromptPresetSyncNotice.svelte";
  import TaskOutcomeSummary from "./TaskOutcomeSummary.svelte";
  import { hasTaskOutcomeDetails, taskOutcomeSummary } from "./task-outcome";
  import TaskRecoveryCard from "./TaskRecoveryCard.svelte";
  import HistorySearchResults from "./HistorySearchResults.svelte";
  import { sharedTaskPrompt } from "./share-target";
  import PullRequestDialog from "./PullRequestDialog.svelte";
  import { normalizePalette, normalizeSkin, normalizeTextSize, type Palette, type Skin, type TextSize } from "./ui-theme";
  import { liveWorkRedesignEnabled } from "./ui-feature-flags";
  import { providerDisplayName } from "./provider-display";
  import StatusBadge from "./ui/StatusBadge.svelte";
  import Menu from "./ui/Menu.svelte";
  import SessionDeletion from "./SessionDeletion.svelte";
  import {firstTurn,sameSession,sessionMenuGesture,type MenuPoint,type SessionMenuTarget} from "./session-menu";
  import { MapPinned } from "@lucide/svelte";
  import ChangedFilesChip from "./ChangedFilesChip.svelte";
  import WorkspaceChips from "./WorkspaceChips.svelte";
  import { collectChangedFiles, readSessionPanelOpen, sessionPanelAvailable, SESSION_PANEL_ROW_LIMIT, writeSessionPanelOpen, type ChangedFileEntry } from "./session-panel";
  import { ALL_WORKSPACES, groupPanelItems, isFresh, markAllSeen, markSeen, previewRows, readPanelPrefs, savePanelPrefs, workspaceChips, type PanelMode } from "./panel-groups";
  import { CheckCheck, Monitor, Pin } from "@lucide/svelte";
  import { ChevronRight, FolderGit2, Server, Star, TriangleAlert } from "@lucide/svelte";
  import Button from "./ui/Button.svelte";
  import ModelPicker from "./ModelPicker.svelte";
  import SettingsView from "./settings/SettingsView.svelte";
  import GeneralDisplayPage from "./settings/GeneralDisplayPage.svelte";
  import NotificationsPage from "./settings/NotificationsPage.svelte";
  import ExecutionPolicyPage from "./settings/ExecutionPolicyPage.svelte";
  import { isProviderPage, normalizeSettingsPage, providerOfPage, providerPage, type ProviderTab, type SettingsPageId } from "./settings/settings-nav";
  import { countSettingChanges } from "./settings/settings-changes";
  import { SETTINGS_GROUPS, settingsPageLabel } from "./settings/settings-nav";
  import CommandPalette from "./CommandPalette.svelte";
  import { isPaletteShortcut, type PaletteCommand } from "./command-palette";
  import { SESSION_VIEW_TABS, groupSessions, viewTabStatusFilter, type SessionViewTab } from "./session-groups";
  import { BADGE_TONE, badgeLabelKey, taskBadgeState, type BadgeState } from "./ui/status-badge";
  import { tokenDate, tokenDdayLabel, tokenNeedsAttention, type ClaudeTokenStatus } from "./claude-token";
  import { ACTIVITY_POLL_MS, lastEventMs, latestActivityMs, stopNeedsActiveConfirmation, type ServerTaskActivity } from "./task-activity";

  type Status = "pending" | "queued" | "running" | "waiting" | "completed" | "failed" | "stopped" | "unknown";
  type ProviderId="codex"|"claude"|"deepseek"|"ollama"|"antigravity"|"grok";
  const conversationProviders:ProviderId[]=["codex","claude","grok","antigravity","deepseek","ollama"];
  type ConnectionAuthProvider="codex"|"claude"|"antigravity"|"grok";
  type Task = { id:string; provider:ProviderId; nativeId:string; threadId:string|null; projectId:string; title:string; prompt?:string; status:Status; createdAt:string; updatedAt:string; result?:string|null; error?:string|null; log?:string; owned:boolean; ownership?:string|null; source?:string|null; jobId?:string|null; cwd?:string|null; requestedModel?:string|null;effectiveModel?:string|null; requestedReasoningEffort?:string|null; requestedServiceTier?:string|null; permissionProfile?:string|null; settingsUpdatedAt?:string|null; executionHostId?:string|null;workspaceId?:string|null;workChainId?:string|null;sourceSessionId?:string|null;metadata?:Record<string,any>;preview?:string;previewSource?:"result"|"error"|"log"|"prompt";listProjection?:boolean };
  const isAuthProvider=(provider:ProviderId):provider is "codex"|"claude"|"grok"=>provider==="codex"||provider==="claude"||provider==="grok";
  const isConnectionAuthProvider=(provider:ProviderId):provider is ConnectionAuthProvider=>provider==="codex"||provider==="claude"||provider==="antigravity"||provider==="grok";
  type Project = { id:string; name:string; enabled:boolean; error:string|null };
  type Host={id:string;type:"local"|"worker";displayName:string;platform:string;architecture:string;status:string;lastSeenAt:string|null;capabilities?:Record<string,any>};
  type Workspace={id:string;projectId:string;hostId:string;displayName:string;canonicalPath:string;state?:string;lastGitStatus?:any;lastVerifiedAt?:string|null};
  type WorkspaceViewerContext={workspace:Workspace;initialFile?:{path:string;pathBase:"workspace"|"task-cwd";sourceTaskId?:string;line?:number};sourceTaskId?:string|null;initialEdit?:boolean;review?:boolean;page?:boolean};
  let viewerInstance:WorkspaceViewer|undefined;
  type Collaboration={id:string;projectId:string;title:string;mode:"parallel"|"review"|"assist"|"debate";status:string;outcome:string|null;currentStep:string;sourceTaskId:string|null;workChainId?:string|null;updatedAt:string;maxTurnsPerParticipant?:number|null;currentTurnCounts?:Partial<Record<ProviderId,number>>;metadata?:Record<string,any>};
  type ConversationDocument={collaborationId:string;title:string;status:string;updatedAt:string;workspaceId:string;relativePath:string;revision:string};
  type QuotaReservation={id:string;provider:"codex"|"claude";projectId:string;executionHostId:string;workspaceId:string;title:string|null;status:"waiting-quota"|"claiming"|"starting"|"started"|"cancelled"|"failed";createdAt:string;updatedAt:string;nextCheckAt:string;lastQuotaCheckAt:string|null;lastQuotaStatus:string|null;taskId:string|null;error:string|null};

  const taskState=createTaskState<Task>();
  let tasks: Task[] = [],avatarTasks:Task[]=[];
  $: tasks=$taskState;
  let projects: Project[] = [];
  let hosts:Host[]=[];let workspaces:Workspace[]=[];let workspaceViewer:WorkspaceViewerContext|null=null,workspaceViewerLayout:WorkspaceViewerLayoutState={layout:"window",reversed:false};
  // Operator-registered local apps (embedded-apps.json) open in the same frame layouts as the file viewer.
  let embeddedApps:EmbeddedAppInfo[]=[],embeddedApp:EmbeddedAppInfo|null=null;
  $: viewerOpen=Boolean(workspaceViewer)||Boolean(embeddedApp);
  let vscodeContext:VscodeContext|null=null;
  let selected: Task | null = null;
  let collaborationBoardOpen=false;let collaborationBoardInitialCardId:string|null=null;let collaborationBoardCardIds=new Set<string>();
  type AssistIndex=Pick<Collaboration,"id"|"mode"|"title"|"status"|"sourceTaskId"|"workChainId"|"updatedAt">;
  let assists:AssistIndex[]=[];
  let collaborationListVersion="";
  function applyCollaborationList(data:{unchanged?:boolean;version?:string;collaborations?:Collaboration[];assists?:AssistIndex[]}){
    if(data.unchanged||!data.collaborations)return;
    collaborations=data.collaborations;
    assists=data.assists??[];
    collaborationListVersion=data.version??"";
  }
  let collaborations:Collaboration[]=[];let conversationDocuments:ConversationDocument[]=[];let conversationDocumentsOpen=false;let conversationDocumentDeleting="";let selectedCollaboration:string|null=null;let selectedAssistId:string|null=null;
  type ManagedSchedule={id:string;provider:string;model:string|null;title:string|null;promptPreview:string;automationLevel:string|null;startAt:string;status:"scheduled"|"starting"|"failed";error:string|null;attempts:number;taskId:string|null;executionHostId:string;workspaceId:string;sourceTaskId:string;sourceTitle:string|null;sourceProvider:string|null;createdAt:string;updatedAt:string};
  let managedSchedules:ManagedSchedule[]=[];let managedScheduleBusy:string|null=null;
  let quotaReservations:QuotaReservation[]=[];let reservationBusy:string|null=null;let reservationFocusId:string|null=null;
  let contextRequestBusy=false;
  let renameEditing=false;let renameTitle="";let renameSaving=false;
  let headingCollapsed=false;
  let outcomeMobileExpanded=false;let outcomeMobileDismissed=false;let outcomeTaskKey="";
  // Wide screens lost the rail copy of the result; it now opens in place from
  // the work-status card or the heading menu, and closes with its own button.
  let outcomeDesktopOpen=false;
  let pullRequestOpen=false;
  let headingKey="";
  $: {const nextHeadingKey=selected?.threadId??selected?.id??"";if(nextHeadingKey!==headingKey){headingKey=nextHeadingKey;headingCollapsed=Boolean(selected?.status==="completed");renameEditing=false;}}
  $: {const nextOutcomeTaskKey=selected?.id??"";if(nextOutcomeTaskKey!==outcomeTaskKey){outcomeTaskKey=nextOutcomeTaskKey;outcomeMobileExpanded=false;outcomeMobileDismissed=false;outcomeDesktopOpen=false;}}
  let coarsePointer=typeof window!=="undefined"&&window.matchMedia("(pointer:coarse)").matches;
  let viewportWidth=typeof window==="undefined"?Number.POSITIVE_INFINITY:window.innerWidth;
  let viewportHeight=typeof window==="undefined"?Number.POSITIVE_INFINITY:window.visualViewport?.height??window.innerHeight;
  let keyboardOpen=false;
  // A task that is waiting on the person must keep its controls on screen.
  $: chromeBlocking=Boolean(selected&&(selected.status==="waiting"||selected.metadata?.approvalLoop));
  $: immersiveActive=immersiveChromeEnabled(viewportWidth,viewportHeight,coarsePointer,immersiveScroll);
  $: configureImmersiveChrome({enabled:immersiveActive,keyboardOpen,revealHeadingAtBottom:viewportHeight>=IMMERSIVE_END_HEADING_MIN_HEIGHT});
  $: setChromeBlocking("claude",chromeBlocking);
  $: chromeHidden=immersiveActive&&!$chromeVisible;
  $: bottomChromeHidden=immersiveActive&&$bottomChromeProgress<=0;
  // At and below this width the header's views give way to a bottom tab bar
  // and the ambient utilities (usage, settings, search, refresh) move behind
  // the header's ⋮ sheet.
  const MOBILE_NAV_WIDTH=760;
  let overflowOpen=false,overflowStyle="",overflowTrigger:HTMLButtonElement|undefined,overflowMenu:HTMLDivElement|undefined;
  $: compactShell=viewportWidth<=MOBILE_NAV_WIDTH;
  $: if(!compactShell&&overflowOpen)closeOverflow();
  // Left sessions panel: one click from any open session to another, across
  // models. The choice is remembered per browser; without one it starts open
  // only on wide screens. It pushes the content and never shows on phones.
  let sessionPanelOpen=readSessionPanelOpen(typeof localStorage==="undefined"?null:localStorage,viewportWidth);
  function toggleSessionPanel(){sessionPanelOpen=!sessionPanelOpen;writeSessionPanelOpen(localStorage,sessionPanelOpen);}
  $: sessionsListView=!selected&&!selectedCollaboration&&!codexDetailOpen&&!overviewOpen&&!collaborationBoardOpen&&!overlayViewOpen;
  $: sessionPanelUsable=sessionPanelAvailable({compactShell,settingsOpen:globalOpen,viewerSplit:viewerOpen&&(workspaceViewerLayout.layout==="columns"||workspaceViewerLayout.layout==="rows"),sessionsListView});
  $: sessionPanelShown=sessionPanelOpen&&sessionPanelUsable;
  // A native Codex session renders without `selected`; remember the row that opened it.
  let sessionPanelCodexKey="";
  $: if(!codexDetailOpen)sessionPanelCodexKey="";
  $: sessionPanelCurrent=selected?taskSessionKey(selected):selectedCollaboration?`collaboration:${selectedCollaboration}`:sessionPanelCodexKey;
  function placeSheet(trigger:HTMLElement|undefined,menu:HTMLElement|undefined,maxWidth=260){
    if(!trigger||!menu)return"";
    const band=currentViewportBand(),rect=trigger.getBoundingClientRect();
    const width=Math.min(maxWidth,Math.max(180,band.width-16));
    const spot=popoverPlacement({top:rect.top,bottom:rect.bottom,left:rect.right-width},{width,height:menu.scrollHeight},band);
    return`left:${spot.left}px;top:${spot.top}px;width:${width}px;max-height:${spot.maxHeight}px`;
  }
  function placeOverflow(){overflowStyle=placeSheet(overflowTrigger,overflowMenu);}
  // ⌘K / Ctrl+K command palette.
  let paletteOpen=false;
  function openPalette(){closeOverflow();paletteOpen=true;}
  const paletteKey=(event:KeyboardEvent)=>{if(!isPaletteShortcut(event))return;event.preventDefault();paletteOpen=!paletteOpen;};
  function paletteCommands():PaletteCommand[]{
    const navigate=$t("palette.group.navigate"),newTask=$t("palette.group.newTask"),settingsGroup=$t("palette.group.settings"),recent=$t("palette.group.recent");
    const commands:PaletteCommand[]=[
      {id:"nav:home",group:navigate,label:$t("nav.home"),run:openOverview},
      {id:"nav:sessions",group:navigate,label:$t("nav.sessions"),run:openSessions},
      {id:"nav:conversation",group:navigate,label:$t("nav.conversation"),run:openConversations},
      {id:"nav:board",group:navigate,label:$t("collaborationBoard.title"),run:()=>openCollaborationBoard()},
    ];
    commands.push({id:"nav:settings",group:navigate,label:$t("settings.title"),keywords:[$t("a11y.openSettings")],run:openGlobalSettings});
    commands.push({id:"action:refresh",group:navigate,label:$t("common.refresh"),keywords:["refresh","reload"],run:()=>void refresh()});
    for(const provider of creatableProviders)commands.push({id:`new:${provider}`,group:newTask,label:$t("palette.newTaskWith",{name:providerDisplayName(provider)}),keywords:[provider,$t("task.create")],run:()=>void openOverviewCreate(provider as any)});
    for(const group of SETTINGS_GROUPS)for(const page of group.pages){const label=settingsPageLabel(page,$t,providerDisplayName);commands.push({id:`settings:${page}`,group:settingsGroup,label:$t("palette.openSettingsPage",{name:label}),hint:$t(group.labelKey),keywords:[label,page],run:()=>{globalTab=page;openGlobalSettings();}});}
    for(const task of latestThreadRows(tasks).slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,8))commands.push({id:`task:${task.id}`,group:recent,label:task.title||$t("task.untitled"),hint:`${providerDisplayName(task.provider)} · ${ago(task.updatedAt)}`,keywords:[task.provider],run:()=>void openTask(task)});
    return commands;
  }
  // Session filter popover: every filter that used to be its own row.
  let filtersOpen=false,filtersStyle="",filtersTrigger:HTMLButtonElement|undefined,filtersMenu:HTMLDivElement|undefined;
  function closeFilters(){if(!filtersOpen)return;filtersOpen=false;try{filtersMenu?.hidePopover();}catch{}}
  function toggleFilters(){
    if(filtersOpen)return closeFilters();
    filtersOpen=true;
    requestAnimationFrame(()=>{try{filtersMenu?.showPopover();}catch{}filtersStyle=placeSheet(filtersTrigger,filtersMenu,360);});
  }
  function closeOverflow(){if(!overflowOpen)return;overflowOpen=false;try{overflowMenu?.hidePopover();}catch{}}
  function toggleOverflow(){
    if(overflowOpen)return closeOverflow();
    overflowOpen=true;
    requestAnimationFrame(()=>{try{overflowMenu?.showPopover();}catch{}placeOverflow();});
  }
  const revealChrome=()=>applyChromePhase("tap");
  const handleScrollActivity=(scrollTop:number,distanceToBottom:number,userInitiated:boolean)=>{userInitiated?applyChromePhase("scrolling",scrollTop,distanceToBottom):updateChromeDistance(distanceToBottom,scrollTop);};
  // Phone reading mode fades the whole chrome. Wider screens keep the bottom
  // controls fixed and temporarily fold only this heading while reading.
  const handleConversationScroll=(direction:"down"|"up",scrollTop:number,nearBottom:boolean)=>{
    // Fold the heading before immersive mode hides it. When the reader reaches
    // the end and the chrome returns, compact landscape must restore the small
    // heading rather than pushing the composer under the mobile navigation.
    if(shouldAutoFoldSessionChrome(direction,scrollTop,nearBottom)&&!headingCollapsed)headingCollapsed=true;
  };
  const conversationWorkspacePath=(task:Task)=>task.cwd??workspaces.find(item=>item.id===task.workspaceId)?.canonicalPath??null;
  let events: AgentEvent[] = [];
  let transcriptTruncated:{before:true;droppedTurns:number|null;droppedBytes:number}|null=null,transcriptTurns=12,transcriptHistoryLoading=false,transcriptHistoryKey="";
  $: {
    const next=selected?.provider==="claude"?(selected.threadId??selected.id):"";
    if(next!==transcriptHistoryKey){transcriptHistoryKey=next;transcriptTurns=12;transcriptTruncated=null;transcriptHistoryLoading=false;}
  }
  let showRunningHistory=false,runningHistoryPreference="";
  $: {
    const sessionId=selected?.threadId??selected?.id??"",next=sessionId&&selected?runningHistoryPreferenceKey(selected.provider,sessionId):"";
    if(next!==runningHistoryPreference){runningHistoryPreference=next;showRunningHistory=next?readRunningHistoryPreference(localStorage,selected!.provider,sessionId):false;}
  }
  function setShowRunningHistory(value:boolean){
    const sessionId=selected?.threadId??selected?.id;
    showRunningHistory=value;
    if(selected&&sessionId)writeRunningHistoryPreference(localStorage,selected.provider,sessionId,value);
  }
  let contextUsage:ContextUsage|null=null;
  $: contextUsage=latestContextUsage(events,selected?.metadata?.contextUsage,{provider:selected?.provider,model:selected?.requestedModel??selected?.metadata?.model});
  $: viewSession("app",selected?.id??null);
  // Read once per session that came from another computer.
  let earlier:{key:string;view:EarlierView|null}={key:"",view:null};
  $: void loadEarlier(selected?.metadata?.movedFrom?selected.id:"",selected?.provider??"");
  async function loadEarlier(id:string,from:string){
    if(earlier.key===id)return;earlier={key:id,view:null};if(!id)return;
    try{const view=await api(`/api/tasks/${from}/${encodeURIComponent(id)}/earlier`);if(earlier.key===id)earlier={key:id,view};}catch{if(earlier.key===id)earlier={key:"",view:null};}
  }
  $: visibleConversationEvents=withEarlier(selected?.provider==="claude"&&active.has(selected.status)?recentRunningConversationEvents(events,showRunningHistory):events,earlier.key===selected?.id?earlier.view:null);
  // Live with the conversation: every new file event updates the heading chip.
  $: detailFileEntries=collectChangedFiles(visibleConversationEvents);
  const detailFileCanOpen=(file:ChangedFileEntry)=>Boolean(selected?.workspaceId&&file.pathBase!=="unresolved"&&(file.pathBase==="workspace"||selected?.id));
  const openDetailFile=(file:ChangedFileEntry)=>{if(selected&&detailFileCanOpen(file))openConversationFile({path:file.path,pathBase:file.pathBase as "workspace"|"task-cwd",sourceTaskId:selected.id,review:true});};
  let codexSessionRecent:AgentRecentStatus|null=null;
  let codexRef:{closeDetail:()=>void;openTaskSession:(task:Task)=>Promise<void>;openSearchResult:(result:any)=>Promise<void>;runSessionAction:(kind:"fork"|"handoff"|"assist")=>void;forgetSession:(target:SessionMenuTarget)=>void;restoreDraft:(taskId:string,prompt:string)=>boolean;showsSession:(target:SessionMenuTarget)=>boolean;refreshSessions:()=>Promise<void>}|null=null;
  let codexDetailOpen=false;
  let codexRecent:AgentRecentStatus|null=null;
  let claudeRecent:AgentRecentStatus|null=null;
  let grokRecent:AgentRecentStatus|null=null;
  let deepseekRecent:AgentRecentStatus|null=null;
  let ollamaRecent:AgentRecentStatus|null=null;
  let antigravityRecent:AgentRecentStatus|null=null;
  let collaborationRecent:CollaborationRecentStatuses={};
  let avatarOpenProvider:ProviderId|null=null;
  let avatarSessionsLoading:Record<ProviderId,boolean>={codex:false,claude:false,grok:false,antigravity:false,deepseek:false,ollama:false};
  let avatarSessionsError:Record<ProviderId,boolean>={codex:false,claude:false,grok:false,antigravity:false,deepseek:false,ollama:false};
  let avatarCompleted:Record<ProviderId,AgentRecentSession[]>={codex:[],claude:[],grok:[],antigravity:[],deepseek:[],ollama:[]};
  let avatarActive:Record<ProviderId,AgentRecentSession[]>={codex:[],claude:[],grok:[],antigravity:[],deepseek:[],ollama:[]};
  type SessionEngine="all"|"conversation"|"collaboration-work"|"conversation-linked"|ProviderId;
  let engine:SessionEngine="all";
  let overviewOpen=liveWorkRedesignEnabled();
  let codexMounted=false;
  $: if(engine==="codex")codexMounted=true;
  let statusFilter: ""|"active"|"waiting"|"done"|"failed" = "";
  let codexStatus: ""|"running"|"waiting"|"completed"|"failed" = "";
  let hostFilter="",workspaceFilter="",ownershipFilter="",sourceFilter="",chainFilter="";
  let codexProjectFilter="",codexSourceFilter="",codexOwnershipFilter="",codexModelFilter="";
  let searchOpen = false;
  let query = "";
  let taskSearchQuery="";
  let taskSearchTimer:ReturnType<typeof setTimeout>|null=null;
  function updateSearchQuery(value:string){
    query=value;
    if(taskSearchTimer)clearTimeout(taskSearchTimer);
    taskSearchTimer=null;
    if(!value.trim()){taskSearchQuery="";return;}
    taskSearchTimer=setTimeout(()=>{taskSearchTimer=null;taskSearchQuery=value;},180);
  }
  onDestroy(()=>{if(taskSearchTimer)clearTimeout(taskSearchTimer);});
  function applyCreateDefaultsForTab(value:typeof engine){if(value==="codex"||value==="claude"||value==="deepseek"||value==="ollama"||value==="antigravity"||value==="grok"){chooseCreateKind("single");createProvider=fallbackProvider(value,providerConnections);}else if(value==="conversation")chooseCreateKind("conversation");else if(value==="collaboration-work")chooseCreateKind("review");}
  function closeCurrentDetail(){
    if(selected){stopLive();discardLive();}
    selected=null;selectedAssistId=null;selectedCollaboration=null;events=[];chainOpen=false;
    codexRef?.closeDetail();codexDetailOpen=false;
  }
  let closeOverlayView=()=>{};
  // Whether an overlay-only view (the browser) owns the screen; shared nav
  // markup reads this so the public build never names the overlay's state.
  let overlayViewOpen=false;
  const resetPageScroll=()=>requestAnimationFrame(()=>window.scrollTo({top:0,left:0,behavior:"instant"}));
  function openOverview(){if(!leaveFilesPage())return;if(globalOpen&&!closeGlobalSettings())return;exitTaskBulkMode();exitConversationBulkMode();closeCurrentDetail();engine="all";closeOverlayView();collaborationBoardOpen=false;overviewOpen=true;resetPageScroll();void refresh();}
  function openSessions(){if(!leaveFilesPage())return;if(globalOpen&&!closeGlobalSettings())return;closeCurrentDetail();closeOverlayView();collaborationBoardOpen=false;overviewOpen=false;resetPageScroll();if(engine==="conversation")selectEngine("all");}
  function openConversations(){if(!leaveFilesPage())return;if(globalOpen&&!closeGlobalSettings())return;closeCurrentDetail();closeOverlayView();collaborationBoardOpen=false;selectEngine("conversation");}
  function openCollaborationBoard(card?:CollaborationBoardCard){if(!leaveFilesPage())return;if(globalOpen&&!closeGlobalSettings())return;exitTaskBulkMode();exitConversationBulkMode();closeCurrentDetail();closeOverlayView();overviewOpen=false;collaborationBoardInitialCardId=card?.id??null;collaborationBoardOpen=true;resetPageScroll();}
  async function promoteSelectedToBoard(){if(!selected)return;const source=selected;try{const card=await createBoardCard(api,{title:source.title||$t("session.untitled"),description:source.prompt??"",boardStatus:"in_progress",priority:"normal",workspaceId:source.workspaceId??null,targetBranch:"",roles:{implementer:{provider:source.provider,permissionProfile:source.permissionProfile??(source.provider==="codex"?":workspace":":workspace-write")},reviewer:{provider:source.provider==="claude"?"codex":"claude",permissionProfile:":read-only"}},sourceTaskId:source.id});openCollaborationBoard(card)}catch(error){window.alert(error instanceof Error?error.message:String(error))}}
  async function openOrPromoteSelectedBoard(){if(!selected?.workChainId)return promoteSelectedToBoard();try{openCollaborationBoard(await getBoardCard(api,selected.workChainId))}catch{await promoteSelectedToBoard()}}
  function setEngine(value:typeof engine,keepCodexDetail=false){if(engine===value)return;exitTaskBulkMode();exitConversationBulkMode();if(value!=="codex"&&!keepCodexDetail){codexRef?.closeDetail();codexDetailOpen=false;}engine=value;applyCreateDefaultsForTab(value);if(value!=="codex")void refresh();}
  function selectEngine(value:typeof engine){closeOverlayView();overviewOpen=false;setEngine(value);}
  // The side panel filters in place: switching its tab never navigates away
  // from the session on screen, including an open native Codex session.
  const selectPanelEngine=(value:typeof engine)=>setEngine(value,true);
  const codexStatusFor=(value:typeof statusFilter):typeof codexStatus=>value==="active"?"running":value==="done"?"completed":value;
  function statusSelected(value:typeof statusFilter){return engine==="codex"?codexStatus===codexStatusFor(value):statusFilter===value;}
  function selectStatus(value:typeof statusFilter){if(engine==="codex")codexStatus=codexStatusFor(value);else statusFilter=value;}
  // View tabs collapse the engine and status layers into five intents. The
  // remaining filters live behind the 필터 popover and show up as chips.
  $: currentStatus=engine==="codex"?(codexStatus==="running"?"active":codexStatus==="completed"?"done":codexStatus):statusFilter;
  $: viewTab=(engine==="collaboration-work"?"collaboration":currentStatus==="active"?"active":currentStatus==="waiting"?"waiting":currentStatus==="failed"?"failed":"all") as SessionViewTab;
  function selectViewTab(tab:SessionViewTab,choose:(value:typeof engine)=>void=selectEngine){
    closeFilters();
    if(tab==="collaboration"){choose("collaboration-work");return;}
    if(engine==="collaboration-work")choose("all");
    selectStatus(viewTabStatusFilter(tab));
  }
  type FilterChip={id:string;label:string;clear:()=>void};
  // The arguments are unused: they only make the reactive call below re-run.
  function activeFilterChips(..._inputs:unknown[]):FilterChip[]{
    const chips:FilterChip[]=[];
    if(currentStatus==="done")chips.push({id:"status",label:`${$t("sessions.filterStatus")}: ${$t("task.status.completed")}`,clear:()=>selectStatus("")});
    if(engine==="codex"){
      if(codexProjectFilter)chips.push({id:"project",label:`${$t("session.project")}: ${projectName(codexProjectFilter)}`,clear:()=>codexProjectFilter=""});
      if(codexSourceFilter)chips.push({id:"source",label:`${$t("session.source")}: ${codexSourceFilter}`,clear:()=>codexSourceFilter=""});
      if(codexOwnershipFilter)chips.push({id:"owner",label:`${$t("session.owner")}: ${codexOwnershipFilter}`,clear:()=>codexOwnershipFilter=""});
      if(codexModelFilter)chips.push({id:"model",label:`${$t("session.model")}: ${codexModelFilter}`,clear:()=>codexModelFilter=""});
    }else if(engine!=="conversation"&&engine!=="collaboration-work"){
      if(hostFilter)chips.push({id:"host",label:`${$t("session.host")}: ${hostName(hostFilter)}`,clear:()=>hostFilter=""});
      if(workspaceFilter)chips.push({id:"workspace",label:`${$t("session.workspace")}: ${workspaces.find(item=>item.id===workspaceFilter)?.displayName??workspaceFilter}`,clear:()=>workspaceFilter=""});
      if(ownershipFilter)chips.push({id:"owner",label:`${$t("session.owner")}: ${ownershipFilter}`,clear:()=>ownershipFilter=""});
      if(sourceFilter)chips.push({id:"source",label:`${$t("session.source")}: ${sourceFilter}`,clear:()=>sourceFilter=""});
      if(chainFilter)chips.push({id:"chain",label:`${$t("session.workChain")}: ${chainFilter.slice(0,8)}…`,clear:()=>chainFilter=""});
    }
    return chips;
  }
  // Passing every input keeps the chips in sync; the markup used to call
  // activeFilterChips() bare, which never re-ran, so 필터 지우기 looked broken.
  $: filterChips=activeFilterChips(engine,currentStatus,codexProjectFilter,codexSourceFilter,codexOwnershipFilter,codexModelFilter,hostFilter,workspaceFilter,ownershipFilter,sourceFilter,chainFilter,workspaces,projects,hosts,$t);
  const sidebarStatuses=["","active","waiting","failed"] as const;
  const sidebarStatusLabels={"":"sessions.viewTab.all",active:"sessions.shortRunning",waiting:"sessions.shortWaiting",failed:"sessions.viewTab.failed"} as const;
  type SidebarScope="all"|"collaboration-work"|"conversation-linked"|"solo";
  type SidebarProvider="all"|ProviderId;
  let sidebarProvider:SidebarProvider="all",sidebarScope:SidebarScope="all";
  let lastSidebarEngine:SessionEngine="all";
  const sidebarProviderOrder:ProviderId[]=["claude","codex","antigravity","grok","deepseek","ollama"];
  function followSessionEngine(next:typeof engine){
    if(lastSidebarEngine===next)return;
    lastSidebarEngine=next;
    sidebarProvider=sidebarProviderOrder.includes(next as ProviderId)?next as ProviderId:"all";
    sidebarScope=next==="collaboration-work"||next==="conversation-linked"?next:"all";
  }
  $: followSessionEngine(engine);
  function applySidebarFilters(provider:SidebarProvider,scope:SidebarScope){
    sidebarProvider=provider;
    sidebarScope=scope;
    const next=scope==="collaboration-work"||scope==="conversation-linked"?scope:provider;
    const status=currentStatus;
    lastSidebarEngine=next;
    selectPanelEngine(next);
    selectStatus(status);
  }
  $: sidebarFilterCount=Number(sidebarProvider!=="all")+Number(sidebarScope!=="all")+Number(Boolean(currentStatus))+filterChips.filter(chip=>chip.id!=="status").length+Number(Boolean(query.trim()));
  function resetSessionList(){
    clearAllFilters();
    updateSearchQuery("");
    searchOpen=false;
    statusFilter="";
    codexStatus="";
    sidebarProvider="all";
    sidebarScope="all";
    selectPanelEngine("all");
  }
  function clearAllFilters(){hostFilter="";workspaceFilter="";ownershipFilter="";sourceFilter="";chainFilter="";codexProjectFilter="";codexSourceFilter="";codexOwnershipFilter="";codexModelFilter="";if(currentStatus==="done")selectStatus("");}
  $: sessionEngineTabs=[["all",$t("nav.all")],["collaboration-work",$t("nav.collaborationWork")],["conversation-linked",$t("nav.linkedSessions")],["codex","Codex"],["claude","Claude"],["grok","Grok"],["antigravity","Gemini"],["deepseek","DeepSeek"],["ollama","Ollama"]] as Array<[typeof engine,string]>;
  const groupBrowserItems=(entries:BrowserListItem[])=>groupSessions(entries.map(entry=>({status:entry.kind==="task"?entry.task.status:entry.collaboration.status,updatedAt:entry.updatedAt,entry})));
  const recentFor=(provider:ProviderId)=>provider==="codex"?codexRecent:provider==="claude"?claudeRecent:provider==="grok"?grokRecent:provider==="antigravity"?antigravityRecent:provider==="deepseek"?deepseekRecent:ollamaRecent;
  const agentStateKey=(recent:AgentRecentStatus|null)=>recent&&(active.has(recent.status)||recent.status==="failed"||recent.status==="completed")?`status.badge.${taskBadgeState(recent.status)}`:"sidebar.agentIdle";
  const agentStateTone=(recent:AgentRecentStatus|null)=>recent&&(active.has(recent.status)||recent.status==="failed"||recent.status==="completed")?taskBadgeState(recent.status):"idle";
  let page = 1;
  const PAGE_SIZE = 20;
  $: { engine; statusFilter; taskSearchQuery; page = 1; }
  let quotaOpen = false;
  let quota: any = null;
  let quotaLoading=false,quotaRetryAttempt=0,quotaRetryTimer:ReturnType<typeof setTimeout>|null=null;
  function clearQuotaRetry(){if(quotaRetryTimer)clearTimeout(quotaRetryTimer);quotaRetryTimer=null;}
  function scheduleQuotaRetry(){
    clearQuotaRetry();
    const delay=quotaRetryDelay(quotaRetryAttempt,quota);quotaRetryAttempt++;
    quotaRetryTimer=setTimeout(()=>{quotaRetryTimer=null;if(typeof document==="undefined"||document.visibilityState==="visible")void loadQuota();},delay);
  }
  async function loadQuota(resetRetry=false){
    if(resetRetry)quotaRetryAttempt=0;
    if(quotaLoading)return;
    clearQuotaRetry();quotaLoading=true;
    try{quota=await api("/api/quota");if(quotaNeedsRetry(quota))scheduleQuotaRetry();else quotaRetryAttempt=0;}
    catch{scheduleQuotaRetry();}
    finally{quotaLoading=false;}
  }
  async function loadManagedSchedules(){const data=await api("/api/managed-schedules",{}, {caller:"App.managedSchedules"});managedSchedules=data.schedules??[];}
  async function managedScheduleAction(item:ManagedSchedule,action:"cancel"|"start-now"){
    if(managedScheduleBusy)return;
    if(!confirm($t(action==="cancel"?"managedSchedule.cancelConfirm":"managedSchedule.startNowConfirm")))return;
    managedScheduleBusy=item.id;
    try{await api(`/api/managed-schedules/${item.id}/${action}`,{method:"POST",body:JSON.stringify({confirm:true})});await loadManagedSchedules();if(action==="start-now")await refreshTaskSnapshot("App.managedSchedules.started");}
    catch(e){error=e instanceof Error?e.message:String(e);}finally{managedScheduleBusy=null;}
  }
  function openManagedScheduleSource(item:ManagedSchedule){const task=tasks.find(row=>row.id===item.sourceTaskId);if(task)void openTask(task as Task,true);}
  async function loadQuotaReservations(){const data=await api("/api/quota-reservations",{}, {caller:"App.quotaReservations"});quotaReservations=data.reservations??[];}
  // The header names the two subscriptions that run out; everything else stays
  // one click away in the quota popover.
  $: headerQuota=(["claude","codex"] as const).filter(provider=>connectedAvatarProviders[provider]).map(provider=>({provider,pct:quota?.[provider]?.fiveHour?.pct??quota?.[provider]?.sevenDay?.pct})).filter((item):item is {provider:"claude"|"codex";pct:number}=>typeof item.pct==="number");
  const quotaPeak = () => Math.max(quota?.claude?.fiveHour?.pct ?? 0, quota?.claude?.sevenDay?.pct ?? 0, quota?.codex?.fiveHour?.pct ?? 0, quota?.codex?.sevenDay?.pct ?? 0, ...[...(quota?.codex?.modelPools??[]),...(quota?.claude?.modelPools??[]),...(quota?.antigravity?.modelPools??[])].flatMap((pool:any)=>[pool?.fiveHour?.pct??0,pool?.sevenDay?.pct??0]), quota?.grok?.fiveHour?.pct ?? 0, quota?.grok?.sevenDay?.pct ?? 0, quota?.antigravity?.fiveHour?.pct ?? 0, quota?.antigravity?.sevenDay?.pct ?? 0, quota?.ollama?.fiveHour?.pct ?? 0, quota?.ollama?.sevenDay?.pct ?? 0);
  const quotaPct=(value:unknown)=>typeof value==="number"&&Number.isFinite(value)?formatQuotaPercentage(value,$locale):"?";
  const barClass = (pct:number|null) => (pct??0) >= 90 ? "crit" : (pct??0) >= 70 ? "warn" : "ok";
  const fmtReset = (iso:string|null,label?:string|null) => {
    if(!iso) return label ? $t("quota.reset",{label}) : "";
    const diff = new Date(iso).getTime() - Date.now();
    if(diff <= 0) return $t("quota.resetSoon");
    const h = Math.floor(diff/3600000), m = Math.round((diff%3600000)/60000);
    return h >= 24 ? $t("quota.resetDays",{days:Math.floor(h/24),hours:h%24}) : h ? $t("quota.resetHours",{hours:h,minutes:m}) : $t("quota.resetMinutes",{minutes:m});
  };
  const resetCreditCount=(q:any)=>typeof q?.resetCredits?.available==="number"?q.resetCredits.available:0;
  const nearestResetExpiry=(q:any):string|null=>(q?.resetCredits?.credits??[]).map((credit:any)=>credit.expiresAt).filter((iso:unknown):iso is string=>typeof iso==="string").sort((x:string,y:string)=>Date.parse(x)-Date.parse(y))[0]??null;
  $: quotaResetSummary=([["codex","Codex"],["claude","Claude"]] as const).map(([provider,name])=>({provider,name,count:resetCreditCount(quota?.[provider]),nearest:nearestResetExpiry(quota?.[provider]),urgent:urgentResetCount(quota?.[provider])})).filter(item=>item.count>0);
  const RESET_CREDIT_URGENT_MS=3*86_400_000;
  const urgentResetCount=(q:any)=>(q?.resetCredits?.credits??[]).filter((credit:any)=>typeof credit.expiresAt==="string"&&Date.parse(credit.expiresAt)-Date.now()<RESET_CREDIT_URGENT_MS).reduce((sum:number,credit:any)=>sum+(credit.count??1),0);
  const fmtResetShort=(iso:string|null)=>{
    if(!iso) return $t("quota.resetCreditNoExpiry");
    const days=Math.floor((Date.parse(iso)-Date.now())/86400000),date=new Intl.DateTimeFormat($locale,{month:"numeric",day:"numeric"}).format(new Date(iso));
    return days<1?$t("quota.resetCreditShortToday",{date}):$t("quota.resetCreditShort",{date,days});
  };
  $: quotaResetTitle=quotaResetSummary.map(item=>$t("quota.resetCreditsProvider",{provider:item.name,count:item.count,expiry:fmtResetShort(item.nearest)})).join(" / ");
  const fmtResetCreditExpiry=(iso:string|null)=>{
    if(!iso) return $t("quota.resetCreditNoExpiry");
    const days=Math.floor((Date.parse(iso)-Date.now())/86400000),date=formatDateTime(iso,$locale);
    return days<1?$t("quota.resetCreditExpiresToday",{date}):$t("quota.resetCreditExpires",{date,days});
  };
  let theme: "auto"|"light"|"dark" = (localStorage.getItem("deck-theme") as "light"|"dark"|null) ?? "auto";
  function syncThemeChrome(){requestAnimationFrame(()=>{const color=getComputedStyle(document.documentElement).backgroundColor;document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content",color);});}
  function applyTheme(value:typeof theme){theme=value;if(value==="auto"){localStorage.removeItem("deck-theme");delete document.documentElement.dataset.theme;}else{localStorage.setItem("deck-theme",value);document.documentElement.dataset.theme=value;}syncThemeChrome();}
  let palette:Palette=normalizePalette(localStorage.getItem("deck-palette"));
  function applyPalette(value:Palette){palette=value;localStorage.setItem("deck-palette",value);if(value==="forest")delete document.documentElement.dataset.palette;else document.documentElement.dataset.palette=value;syncThemeChrome();}
  let skin:Skin=normalizeSkin(localStorage.getItem("deck-skin"));
  function applySkin(value:Skin){skin=value;localStorage.setItem("deck-skin",value);if(value==="soft")delete document.documentElement.dataset.skin;else document.documentElement.dataset.skin=value;}
  let sessionTextSize:TextSize=normalizeTextSize(localStorage.getItem("deck-session-text-size"));
  function applySessionTextSize(value:TextSize){sessionTextSize=value;localStorage.setItem("deck-session-text-size",value);if(value==="medium")delete document.documentElement.dataset.sessionTextSize;else document.documentElement.dataset.sessionTextSize=value;}
  let conversationTextSize:TextSize=normalizeTextSize(localStorage.getItem("deck-conversation-text-size"));
  function applyConversationTextSize(value:TextSize){conversationTextSize=value;localStorage.setItem("deck-conversation-text-size",value);if(value==="medium")delete document.documentElement.dataset.conversationTextSize;else document.documentElement.dataset.conversationTextSize=value;}
  const paletteSwatches:Record<Palette,[string,string,string]>={
    forest:["#5ad38a","#62c9d8","#0f1411"],ocean:["#55b8ff","#55d6d0","#0d141c"],violet:["#b69cff","#75c8ff","#15121d"],
    sunset:["#ff9b68","#f6c65b","#1b120f"],rose:["#f08bb4","#b99cff","#1a1117"],mono:["#d4d8dc","#8f9aa3","#121416"],
  };
  let catalog:any={models:[],permissions:[]};
  let claudePermissions:Array<{id:string;description:string|null}>=[];
  type ClaudeModelOption={id:string;displayName:string;description?:string;source?:"runtime"|"custom"};
  let claudeModels:ClaudeModelOption[]=[];
  const COMPATIBLE_REASONING_EFFORTS:Array<{id:string;displayName:string}>=[
    {id:"default",displayName:"Default"},{id:"low",displayName:"Low"},{id:"medium",displayName:"Medium"},
    {id:"high",displayName:"High"},{id:"xhigh",displayName:"Extra high"},{id:"max",displayName:"Maximum"}
  ];
  let claudeEfforts:Array<{id:string;displayName:string}>=[...COMPATIBLE_REASONING_EFFORTS];
  type ClaudeModelTransition={scope:string;from:string;to:string;fromName:string;toName:string};
  let claudeCatalogLoading=true;let claudeCatalogRefreshing=false;let codexCatalogRefreshing=false;let providerCatalogRefreshing:Partial<Record<ProviderId,boolean>>={};let claudeCatalogMeta:ClaudeCatalogMeta|null=null;let claudeModelTransitions:ClaudeModelTransition[]=[];
  type RuntimeStatus={provider:ProviderId|"gemini-cli";name:string;current:string|null;latest:string|null;updateAvailable:boolean|null;managed:boolean;source:string;checkedAt:string|null;canUpdate:boolean;checksum:string|null;checksumSource?:"package"|"binary"|null;fault?:string|null;management:"managed"|"external"|"api";dependsOn:"codex"|"claude"|null;configured:boolean|null};
  type UpdatableRuntime="codex"|"claude"|"grok"|"gemini-cli"|"antigravity";
  type RuntimeAutoUpdateSettings={version:1;providers:Record<UpdatableRuntime,boolean>};
  type ApplicationUpdateStatus={state:string;current:{version:string;installMethod:string};target:{version:string;publishedAt:string;manifestSha256:string;keyId:string}|null;updateAvailable:boolean;reason:string|null;blockers:Array<{kind:string;id:string;status:string}>;recentAttempts:Array<{id:string;state:string;sourceVersion:string;targetVersion:string;rollbackPerformed:boolean;error:string|null;updatedAt:string}>};
  type AvatarNoticeAction={type:"open-provider-models";provider:ProviderId};
  type RuntimeAvatarNotice={key:string;emotion:string;line:string;statusLine:string;action?:AvatarNoticeAction};
  type ProviderAccount={provider:ProviderId;state:"unavailable"|"disconnected"|"unknown"|"connected";accountType:string|null;planType:string|null;emailMasked:string|null;errorCategory:string|null;checkedAt:string;longLivedToken?:boolean;apiKeyOverrideWarning?:boolean;reloginRequired?:boolean;lastAuthenticatedAt?:string|null;claudeToken?:ClaudeTokenStatus};
  type CompatibleProviderUiSettings={provider:"deepseek"|"ollama";baseUrl:string;secretConfigured:boolean;secretSource:"workhouse"|"environment"|null};
  type AuthAttempt={provider:ConnectionAuthProvider;attemptId:string;method:string;state:"starting"|"waiting"|"code_required"|"verifying"|"completed"|"failed"|"cancelled"|"timeout";createdAt:string;expiresAt:string;url:string|null;userCode:string|null;codeRequired:boolean;errorCategory:string|null;inputNonce?:string};
  type AuthFeedback={tone:"info"|"success"|"error";message:string};
  let runtimes:RuntimeStatus[]=[];
  // Every provider gets a card. Only the managed ones get install/update controls, so the screen
  // never implies that Workhouse manages the externally installed CLIs or the API providers.
  const RUNTIME_CARD_PROVIDERS:{provider:ProviderId;name:string;management:RuntimeStatus["management"]}[]=[
    {provider:"codex",name:"Codex CLI",management:"managed"},{provider:"claude",name:"Claude Code",management:"managed"},
    {provider:"antigravity",name:"Gemini Antigravity CLI",management:"external"},{provider:"grok",name:"Grok CLI",management:"external"},
    {provider:"deepseek",name:"DeepSeek",management:"api"},{provider:"ollama",name:"Ollama Cloud",management:"api"},
  ];
  let runtimeBusy:"check"|UpdatableRuntime|null=null;
  let runtimeSettingsBusy:UpdatableRuntime|null=null;
  let runtimeAutoUpdate:RuntimeAutoUpdateSettings={version:1,providers:{codex:false,claude:false,grok:true,"gemini-cli":true,antigravity:true}};
  let runtimeAvatarNotices:Partial<Record<ProviderId,RuntimeAvatarNotice>>={};
  let runtimeNoticeQueues:Partial<Record<ProviderId,RuntimeAvatarNotice[]>>={};
  const runtimeNoticeTimers:Partial<Record<ProviderId,ReturnType<typeof setTimeout>>>={};
  let runtimeNotice="";
  let applicationUpdate:ApplicationUpdateStatus|null=null,applicationUpdateBusy:false|"check"|"apply"=false,applicationUpdateNotice="";
  let systemDiagnostic:any=null;let diagnosticBusy=false;
  let providerAccounts:ProviderAccount[]=[];let providerAccountsLoaded=false;let providerAccountsLoading=false;let providerAuthNotice="";
  let compatibleProviderSettings:Record<"deepseek"|"ollama",CompatibleProviderUiSettings>={deepseek:{provider:"deepseek",baseUrl:"https://api.deepseek.com/anthropic",secretConfigured:false,secretSource:null},ollama:{provider:"ollama",baseUrl:"https://ollama.com",secretConfigured:false,secretSource:null}};
  let compatibleProviderSecrets:Record<"deepseek"|"ollama",string>={deepseek:"",ollama:""};
  let compatibleProviderSaving:"deepseek"|"ollama"|null=null;
  let connectedAvatarProviders:Record<ProviderId,boolean>={codex:false,claude:false,grok:false,antigravity:false,deepseek:false,ollama:false};
  let authAttempts:Partial<Record<ConnectionAuthProvider,AuthAttempt>>={};let authCodes:Partial<Record<ConnectionAuthProvider,string>>={};
  let authFeedback:Partial<Record<ConnectionAuthProvider,AuthFeedback>>={};
  const authStreams:Partial<Record<ConnectionAuthProvider,EventSource>>={};
  const authWindows:Partial<Record<ConnectionAuthProvider,Window>>={};
  const AUTH_TERMINAL=new Set<AuthAttempt["state"]>(["completed","failed","cancelled","timeout"]);let authPollTimer:Poller|null=null;let authPollBusy=false;
  const runtimeFor=(provider:UpdatableRuntime)=>runtimes.find(item=>item.provider===provider);
  const accountFor=(provider:ConnectionAuthProvider)=>providerAccounts.find(item=>item.provider===provider);
  // One source of truth for "may this provider take new work": the connection
  // snapshot. Session history no longer keeps a provider in any creation path,
  // while the session list and session detail stay reachable for every provider.
  $: runtimeCards=RUNTIME_CARD_PROVIDERS.map(card=>(runtimes.find(item=>item.provider===card.provider) as (RuntimeStatus&{provider:ProviderId})|undefined)??({provider:card.provider,name:card.name,current:null,latest:null,updateAvailable:null,managed:false,source:"",checkedAt:null,canUpdate:false,checksum:null,management:card.management,dependsOn:card.management==="api"?"claude":null,configured:null} satisfies RuntimeStatus));
  $: providerConnections=providerAvailability<ProviderId>(conversationProviders,providerAccounts,providerAccountsLoaded);
  $: creatableProviders=providerConnections.connected as ProviderId[];
  $: providerConnectionPhase=providerAvailabilityPhase(providerConnections);
  $: connectedAvatarProviders=Object.fromEntries(conversationProviders.map(provider=>[provider,providerConnected(providerConnections,provider)])) as Record<ProviderId,boolean>;
  // Creation stays blocked while the snapshot is still loading and whenever the
  // chosen engine or participant set is not backed by a connected account. The
  // rule itself lives in creationBlockReason so the submit buttons, the Enter
  // key path, and the request functions cannot drift apart.
  $: createConnectionBlocked=creationBlockReason({
    kind:createKind,
    provider:createKind==="conversation"?conversationFirstProvider:createProvider,
    participants:createKind==="single"?[createProvider]:createKind==="conversation"?conversationParticipants:activeReviewParticipants
  },reconciledCreateConnections)!==null;
  const isActiveAuthAttempt=(item:AuthAttempt|null|undefined)=>Boolean(item&&!(["completed","failed","cancelled","timeout"] as string[]).includes(item.state));
  const activeAuthAttempt=(provider:ConnectionAuthProvider)=>{const item=authAttempts[provider];return isActiveAuthAttempt(item)?item!:null;};
  // Markup passes the state in explicitly: a bare helper call that reads it
  // from the closure is not re-run when that state changes (legacy reactivity),
  // so the settings page kept a stale account and missed the auth-code field.
  const attemptIn=(attempts:typeof authAttempts,provider:ConnectionAuthProvider)=>{const item=attempts[provider];return isActiveAuthAttempt(item)?item!:null;};
  const accountIn=(accounts:typeof providerAccounts,provider:ConnectionAuthProvider)=>accounts.find(item=>item.provider===provider);
  const providerName=(provider:ConnectionAuthProvider)=>provider==="codex"?"Codex":provider==="claude"?"Claude Code":provider==="grok"?"Grok":"Gemini";
  const setAuthFeedback=(provider:ConnectionAuthProvider,tone:AuthFeedback["tone"],message:string)=>authFeedback={...authFeedback,[provider]:{tone,message}};
  const accountStatusLabel=(provider:ConnectionAuthProvider,attempt:AuthAttempt|null=activeAuthAttempt(provider),account:ProviderAccount|undefined=accountFor(provider))=>{if(attempt)return $t(attempt.state==="code_required"?"auth.codeRequired":attempt.state==="verifying"?"status.checking":"auth.inProgress");if(providerAccountsLoading&&!providerAccountsLoaded)return $t("status.checking");if(account?.reloginRequired)return $t("auth.reloginRequired");if(account?.longLivedToken&&account.claudeToken&&(account.claudeToken.invalid||account.claudeToken.level==="expired"))return $t("claudeToken.reissueRequired");const state=account?.state;if(state==="connected"&&account?.longLivedToken)return $t("auth.longLivedTokenActive");return $t(state==="connected"?"status.connected":state==="disconnected"?"auth.connectionRequired":state==="unavailable"?"auth.runtimeUnavailable":"host.statusUnavailable");};
  const planLabel=(account:ProviderAccount|undefined)=>{if(!account||account.state!=="connected")return"";if(account.longLivedToken)return $t("auth.longLivedTokenPlan");if(account.planType)return account.planType.replaceAll("_"," ");if(account.accountType==="apiKey")return"API key";if(account.accountType==="vertex-service-account")return"Vertex service account";return $t(account.provider==="codex"?"auth.chatGptAccount":account.provider==="antigravity"?"auth.antigravityAccount":"auth.claudeAccount");};
  const authErrorCategories=new Set(["device_code_unsupported","auth_url_invalid","auth_url_rejected","auth_timeout","provider_timeout","runtime_unavailable","provider_unavailable","provider_rejected","final_verification_failed","login_process_failed","unsupported_output","process_identity_mismatch","token_not_found","token_invalid_bearer","token_verification_failed","token_store_failed","long_lived_token_invalid"]);
  const authErrorLabel=(category:string|null|undefined)=>category?$t(`auth.error.${authErrorCategories.has(category)?category:"unknown"}`):"";
  const taskNeedsProviderAuth=(task:Task)=>isConnectionAuthProvider(task.provider)&&task.status==="failed"&&(accountFor(task.provider)?.state==="disconnected"||Boolean(accountFor(task.provider)?.reloginRequired)||task.metadata?.authExpired===true||/failed to authenticate|oauth session expired|time limit.*cannot be renewed|authentication|인증/i.test(`${task.error??""}\n${task.log??""}`));
  // Legacy last-run values are migration fallbacks only. Saved global defaults
  // are the canonical source for every newly opened create dialog.
  const savedPrefs=(()=>{try{return JSON.parse(localStorage.getItem("deck-create-prefs")||"{}")}catch{return{}}})();
  const globalPrefs=(()=>{try{return JSON.parse(localStorage.getItem("deck-global-settings")||"{}")}catch{return{}}})();
  const persistedCodexAutomation=[globalPrefs.codexAutomation,globalPrefs.codexPermission,savedPrefs.codexAutomation,savedPrefs.codexPermission];
  const conversationPrefs=(()=>{try{return JSON.parse(localStorage.getItem("deck-conversation-prefs")||"{}")}catch{return{}}})();
  // Settings pages: one id per page of the full-page settings view. The old
  // modal tab ids still arrive from storage and deep links and are mapped.
  type GlobalTab=SettingsPageId;
  type StorageTab="artifacts"|"snapshots"|"proton";
  type DelegationLaunchMode="managed"|"direct";
  type DelegationSettings={version:3;claude:{launchMode:DelegationLaunchMode;model:string;reasoningEffort:string};codex:{launchMode:DelegationLaunchMode;model:string|null;reasoningEffort:string|null;serviceTier:"priority"|null};deepseek:{launchMode:"managed";model:string|null;reasoningEffort:string|null};ollama:{launchMode:"managed";model:string|null;reasoningEffort:string|null};antigravity:{launchMode:"managed";model:string|null;reasoningEffort:string|null};grok:{launchMode:"managed";model:string|null;reasoningEffort:string|null}};

  type AntigravityExecutionSettings={version:1;backend:"consumer"|"vertex"|"vertex-agent";vertex:{projectId:string;location:string;credentialsPath:string;creditsUrl:string}};
  const DEFAULT_DELEGATION_SETTINGS:DelegationSettings={version:3,claude:{launchMode:"managed",model:"claude-opus-5",reasoningEffort:"default"},codex:{launchMode:"managed",model:null,reasoningEffort:null,serviceTier:null},deepseek:{launchMode:"managed",model:null,reasoningEffort:null},ollama:{launchMode:"managed",model:null,reasoningEffort:null},antigravity:{launchMode:"managed",model:null,reasoningEffort:null},grok:{launchMode:"managed",model:null,reasoningEffort:null}};
  const EMPTY_GLOBAL_MODELS:GlobalModelSettings=emptyGlobalModelSettings();
  const savedStorageTab=localStorage.getItem("deck-storage-settings-tab") as StorageTab|null;
  const savedGlobalTab=localStorage.getItem("deck-global-settings-tab");
  let globalOpen=false,settingsClosePrompt=false,globalTab:GlobalTab=normalizeSettingsPage(savedGlobalTab,"general"),globalBaseline:Record<string,string>={},characterSettings:CharacterSettings=structuredClone(DEFAULT_CHARACTERS),charactersLoaded=false,charactersLoading=false,providerOutfits:Record<ProviderId,string[]>={codex:["Gpt-Codex","Gpt-Sol"],claude:["normal","capy"],grok:["Grok"],antigravity:["Antigravity","Gemma-e4b"],deepseek:["DeepSeek","Ollama"],ollama:["Ollama","DeepSeek","Antigravity","Gemma-e4b"]},globalSaving=false,globalSaveNotice="";
  let providerSettingsTab:ProviderTab="defaults";
  let storageTab:StorageTab=savedStorageTab==="artifacts"||savedStorageTab==="snapshots"||savedStorageTab==="proton"?savedStorageTab:"artifacts";
  let localeSaving=false,localeNotice="";
  async function chooseLocale(event:Event){
    const next=(event.currentTarget as HTMLSelectElement).value as SupportedLocale;
    localeSaving=true;localeNotice=$t("language.saving");
    try{await saveLocale(next);localeNotice=$t("language.saved");}
    catch{localeNotice=$t("language.saveFailed");}
    finally{localeSaving=false;}
  }
  const providerNickname=(provider:"codex"|"claude")=>characterSettings.providers[provider].nickname.trim()||DEFAULT_CHARACTERS.providers[provider].nickname;
  const characterToneLabel=(provider:ProviderId)=>$t(`character.tone.${TONE_PRESETS.find(item=>item.id===characterSettings.providers[provider].tonePreset)?.id??"default"}`);
  let delegationSettings:DelegationSettings=structuredClone(DEFAULT_DELEGATION_SETTINGS),delegationLoaded=false,delegationLoading=false;
  let globalModelSettings:GlobalModelSettings=structuredClone(EMPTY_GLOBAL_MODELS),globalModelCandidates:Record<ProviderId,GlobalModelEntry[]>={claude:[],codex:[],grok:[],deepseek:[],ollama:[],antigravity:[]},globalModelsLoaded=false,globalModelsLoading=false,globalModelsLoadPromise:Promise<void>|null=null;
  let claudeSwitchModelsOnFlag=true,claudeExecutionLoaded=false,claudeExecutionLoading=false;
  const DEFAULT_ANTIGRAVITY_EXECUTION:AntigravityExecutionSettings={version:1,backend:"consumer",vertex:{projectId:"",location:"global",credentialsPath:"",creditsUrl:""}};
  let antigravityExecution:AntigravityExecutionSettings=structuredClone(DEFAULT_ANTIGRAVITY_EXECUTION),antigravityExecutionLoaded=false,antigravityExecutionLoading=false,antigravityExecutionTesting=false,antigravityCredentialUploading=false,antigravityExecutionNotice="",antigravityCredentialNotice="";
  type GeminiCliReadiness={installed:boolean;source:string|null;version:string|null;ripgrep:boolean;projectId:string;location:string;credentials:string};
  let geminiCliReadiness:GeminiCliReadiness|null=null;
  // Both Vertex backends read the same project, region, and service-account key,
  // so the credential fields stay visible for either one.
  let antigravityUsesVertex=false;
  $: antigravityUsesVertex=antigravityExecution.backend==="vertex"||antigravityExecution.backend==="vertex-agent";
  type CreditConsentChoice="cancel"|"once"|"always";
  type PaidCreditProvider="codex"|"claude"|"grok";
  type CreditConsentPrompt={providers:PaidCreditProvider[];reasons:Partial<Record<PaidCreditProvider,"exhausted"|"unknown">>;waiters:Array<(choice:CreditConsentChoice)=>void>};
  let allowPaidCredits=globalPrefs.allowPaidCredits===true,creditUsageLoaded=false,creditUsageLoading=false,creditConsentPrompt:CreditConsentPrompt|null=null;
  let customModelDraft:Record<"claude"|"codex",{id:string;displayName:string}>={claude:{id:"",displayName:""},codex:{id:"",displayName:""}};let modelValidation:Partial<Record<"claude"|"codex",{busy:boolean;valid?:boolean;detail?:string}>>={};
  let showAvatars=globalPrefs.showAvatars!==false;let showSpeech=globalPrefs.showSpeech!==false;let collapseCompleted=globalPrefs.collapseCompleted!==false;let notifications=globalPrefs.notifications===true;let vibration=globalPrefs.vibration===true;let rememberLast=globalPrefs.rememberLast!==false;let enterToSend=globalPrefs.enterToSend!==false;let hideLocalPaths=globalPrefs.hideLocalPaths===true;
  let avatarAutoCollapse=globalPrefs.avatarAutoCollapse!==false;let avatarCollapseDelayMs=normalizeAvatarCollapseDelay(globalPrefs.avatarCollapseDelayMs);let scrollAutoSwitch=globalPrefs.scrollAutoSwitch!==false;let immersiveScroll=globalPrefs.immersiveScroll!==false;
  // Card shape belongs to the screen, not the account, so it stays out of the
  // synced display payload and is written straight back to this device.
  let avatarTrayShape:AvatarTrayShape=readAvatarTrayShape();
  const changeAvatarTrayShape=(shape:AvatarTrayShape)=>{avatarTrayShape=writeAvatarTrayShape(shape);};
  let pushState:"unsupported"|"permission-needed"|"subscribed"|"disabled"|"failed"="disabled";let pushPreferences={approvals:true,userInput:true,completed:true,failed:true,hostOffline:false,handoff:true,vibration:false,quietStart:null as string|null,quietEnd:null as string|null};
  const browserId=(()=>{let value=localStorage.getItem("deck-browser-id");if(!value){value=uuid();localStorage.setItem("deck-browser-id",value);}return value;})();
  let codexAvatar:string=typeof globalPrefs.codexAvatar==="string"&&/^[a-zA-Z0-9_-]{1,40}$/.test(globalPrefs.codexAvatar)?globalPrefs.codexAvatar:"Gpt-Sol";
  const savedDefaultProvider=globalPrefs.defaultProvider??savedPrefs.provider;
  let globalDefaultProvider:ProviderId=(["codex","claude","grok","antigravity","deepseek","ollama"] as ProviderId[]).includes(savedDefaultProvider)?savedDefaultProvider:"codex";
  let globalCodexModel=globalPrefs.codexModel??savedPrefs.codexModel??"";
  let globalCodexEffort=globalPrefs.codexEffort??savedPrefs.codexEffort??"";
  let globalCodexTier:string|null=globalPrefs.codexTier==="priority"?"priority":null;
  let globalCodexWorkMode:WorkMode=(globalPrefs.codexWorkMode??savedPrefs.codexWorkMode)==="plan"?"plan":"default";
  let globalCodexAutomation:AutomationLevel=automationLevelOf(globalPrefs.codexPermission??savedPrefs.codexPermission??":workspace",{automationLevel:globalPrefs.codexAutomation??savedPrefs.codexAutomation});
  let globalClaudeModel=globalPrefs.claudeModel??savedPrefs.claudeModel??"claude-opus-4-8";
  let globalClaudeEffort=globalPrefs.claudeEffort??savedPrefs.claudeEffort??"medium";
  let globalClaudeWorkMode:WorkMode=(globalPrefs.claudeWorkMode??savedPrefs.claudeWorkMode)==="plan"||(globalPrefs.claudeWorkMode??savedPrefs.claudeWorkMode)==null&&(globalPrefs.claudePermission??savedPrefs.claudePermission??":read-only")===":read-only"?"plan":"default";
  let globalClaudeAutomation:AutomationLevel=automationLevelOf(globalPrefs.claudePermission??savedPrefs.claudePermission??":read-only",{automationLevel:globalPrefs.claudeAutomation??savedPrefs.claudeAutomation});
  let createModel=globalCodexModel;let createEffort=globalCodexEffort;let createTier:string|null=globalCodexTier;let createClaudeTier:string|null=null;let createPermission=permissionForAutomation("codex",globalCodexAutomation);let dangerAcknowledged=dangerFullAccessAcknowledged();let dangerConfirmed=dangerAcknowledged;
  let createClaudePermission=permissionForAutomation("claude",globalClaudeAutomation);let createClaudeModel=globalClaudeModel;let createClaudeEffort=globalClaudeEffort;
  type CompatibleExecutionProvider="antigravity"|"deepseek"|"ollama"|"grok";
  type VertexGoogleSearchMode="off"|"auto"|"always";
  const compatibleProviders:CompatibleExecutionProvider[]=["grok","antigravity","deepseek","ollama"];
  let globalCompatibleModels:Record<CompatibleExecutionProvider,string>={grok:globalPrefs.grokModel??savedPrefs.grokModel??"",antigravity:globalPrefs.antigravityModel??savedPrefs.antigravityModel??"",deepseek:globalPrefs.deepseekModel??savedPrefs.deepseekModel??"deepseek-v4-pro",ollama:globalPrefs.ollamaModel??savedPrefs.ollamaModel??""};
  let globalCompatibleEfforts:Record<CompatibleExecutionProvider,string>={grok:globalPrefs.grokEffort??savedPrefs.grokEffort??"default",antigravity:globalPrefs.antigravityEffort??savedPrefs.antigravityEffort??"default",deepseek:globalPrefs.deepseekEffort??savedPrefs.deepseekEffort??"default",ollama:globalPrefs.ollamaEffort??savedPrefs.ollamaEffort??"default"};
  let globalCompatibleWorkModes:Record<CompatibleExecutionProvider,WorkMode>={grok:globalPrefs.grokWorkMode==="plan"?"plan":"default",antigravity:globalPrefs.antigravityWorkMode==="plan"?"plan":"default",deepseek:globalPrefs.deepseekWorkMode==="plan"?"plan":"default",ollama:globalPrefs.ollamaWorkMode==="plan"?"plan":"default"};
  let globalCompatibleAutomation:Record<CompatibleExecutionProvider,AutomationLevel>={grok:automationLevelOf(globalPrefs.grokPermission??savedPrefs.grokPermission,{automationLevel:globalPrefs.grokAutomation??savedPrefs.grokAutomation}),antigravity:automationLevelOf(globalPrefs.antigravityPermission??savedPrefs.antigravityPermission,{automationLevel:globalPrefs.antigravityAutomation??savedPrefs.antigravityAutomation}),deepseek:automationLevelOf(globalPrefs.deepseekPermission??savedPrefs.deepseekPermission,{automationLevel:globalPrefs.deepseekAutomation??savedPrefs.deepseekAutomation}),ollama:automationLevelOf(globalPrefs.ollamaPermission??savedPrefs.ollamaPermission,{automationLevel:globalPrefs.ollamaAutomation??savedPrefs.ollamaAutomation})};
  let createGrokModel=globalCompatibleModels.grok;let createDeepseekModel=globalCompatibleModels.deepseek;let createOllamaModel=globalCompatibleModels.ollama;let createAntigravityModel=globalCompatibleModels.antigravity;
  let createGoogleSearchMode:VertexGoogleSearchMode="off";
  let createCompatibleEfforts={...globalCompatibleEfforts};let createCompatibleWorkModes={...globalCompatibleWorkModes};let createCompatibleAutomation={...globalCompatibleAutomation};
  let createCodexWorkMode:WorkMode=globalCodexWorkMode;
  let createClaudeWorkMode:WorkMode=globalClaudeWorkMode;
  let createCodexAutomation:AutomationLevel=globalCodexAutomation;
  let createClaudeAutomation:AutomationLevel=globalClaudeAutomation;
  createPermission=permissionForAutomation("codex",createCodexAutomation);
  createClaudePermission=permissionForAutomation("claude",createClaudeAutomation);
  function allCodexModelOptions():any[]{const base=(catalog.models??[]).find((item:any)=>item.isDefault&&!item.hidden)??(catalog.models??[]).find((item:any)=>!item.hidden),byId=new Map<string,any>((catalog.models??[]).map((item:any)=>[item.id,item]));for(const item of [...globalModelCandidates.codex,...globalModelSettings.codex.models])if(!byId.has(item.id))byId.set(item.id,{...base,id:item.id,model:item.id,displayName:item.displayName,hidden:false,isDefault:false,defaultReasoningEffort:base?.defaultReasoningEffort??"medium",supportedReasoningEfforts:base?.supportedReasoningEfforts??[],serviceTiers:base?.serviceTiers??[],defaultServiceTier:null});return[...byId.values()];}
  function allClaudeModelOptions(){const byId=new Map(claudeModels.map(item=>[item.id,item]));for(const item of [...globalModelCandidates.claude,...globalModelSettings.claude.models])if(!byId.has(item.id))byId.set(item.id,{id:item.id,displayName:item.displayName,source:item.source});return[...byId.values()];}
  function availableCodexModels(){if(!globalModelsLoaded)return(catalog.models??[]).filter((item:any)=>!item.hidden);const enabled=new Set(globalModelSettings.codex.models.map(item=>item.id));return allCodexModelOptions().filter((item:any)=>enabled.has(item.id)&&!item.hidden);}
  function availableClaudeModels(){if(!globalModelsLoaded)return claudeModels;const enabled=new Set(globalModelSettings.claude.models.map(item=>item.id));return allClaudeModelOptions().filter(item=>enabled.has(item.id));}
  function availableCompatibleModels(provider:CompatibleExecutionProvider){const enabled=new Set(globalModelSettings[provider].models.map(item=>item.id)),byId=new Map([...globalModelCandidates[provider],...globalModelSettings[provider].models].map(item=>[item.id,item]));return[...byId.values()].filter(item=>!globalModelsLoaded||enabled.has(item.id));}
  function compatibleEffortOptions(provider:CompatibleExecutionProvider){
    const catalog=new Map(claudeEfforts.map(item=>[item.id,item])),supported=provider==="antigravity"?["default","low","medium","high"]:["default","low","medium","high","xhigh","max"];
    return supported.map(id=>catalog.get(id)??COMPATIBLE_REASONING_EFFORTS.find(item=>item.id===id)!);
  }
  function createCompatibleModel(provider:CompatibleExecutionProvider){return provider==="grok"?createGrokModel:provider==="deepseek"?createDeepseekModel:provider==="ollama"?createOllamaModel:createAntigravityModel;}
  function setCreateCompatibleModel(provider:CompatibleExecutionProvider,value:string){if(provider==="grok")createGrokModel=value;else if(provider==="deepseek")createDeepseekModel=value;else if(provider==="ollama")createOllamaModel=value;else createAntigravityModel=value;}
  function compatibleCreateModel(){return createCompatibleModel(createProvider as CompatibleExecutionProvider);}
  function compatibleCreateProvider(provider:ProviderId):provider is CompatibleExecutionProvider{return compatibleProviders.includes(provider as CompatibleExecutionProvider);}
  function collaborationBoardExecutionConfig():CollaborationBoardExecutionConfig{
    const providerConfig=(provider:CollaborationBoardProvider)=>{const compatible=compatibleCreateProvider(provider),models=provider==="codex"?availableCodexModels():provider==="claude"?availableClaudeModels():availableCompatibleModels(provider as CompatibleExecutionProvider),defaultModel=provider==="codex"?globalCodexModel:provider==="claude"?globalClaudeModel:globalCompatibleModels[provider as CompatibleExecutionProvider],defaultReasoningEffort=provider==="codex"?globalCodexEffort:provider==="claude"?globalClaudeEffort:globalCompatibleEfforts[provider as CompatibleExecutionProvider],defaultServiceTier=provider==="codex"?globalCodexTier:null,defaultWorkMode=provider==="codex"?globalCodexWorkMode:provider==="claude"?globalClaudeWorkMode:globalCompatibleWorkModes[provider as CompatibleExecutionProvider],defaultAutomationLevel=provider==="codex"?globalCodexAutomation:provider==="claude"?globalClaudeAutomation:globalCompatibleAutomation[provider as CompatibleExecutionProvider];return{provider,models,efforts:provider==="codex"?[]:provider==="claude"?claudeEfforts:compatible?compatibleEffortOptions(provider):[],defaultModel,defaultReasoningEffort,defaultServiceTier,defaultWorkMode,defaultAutomationLevel,defaultPermissionProfile:permissionForAutomation(provider,defaultAutomationLevel),...(provider==="antigravity"?{defaultGoogleSearchMode:"off" as const}:{})};};
    // Board cards start new provider runs, so they follow the same connected-only rule as the create dialog.
    const boardProviders=(creatableProviders as CollaborationBoardProvider[]).filter(provider=>(["codex","claude","grok","antigravity","deepseek","ollama"] as string[]).includes(provider));
    return{defaultProvider:fallbackProvider(globalDefaultProvider,providerConnections),providers:boardProviders.map(providerConfig),fullAccessAcknowledged:dangerFullAccessAcknowledged()};
  }
  // A call in the markup would not see the values read inside it, so a board
  // opened early kept an empty default model after the lists had arrived.
  let boardExecutionConfig:CollaborationBoardExecutionConfig;
  $: {
    void [globalDefaultProvider,providerConnections,creatableProviders,globalModelsLoaded,globalModelSettings,globalModelCandidates,catalog,claudeModels,claudeEfforts,dangerAcknowledged,
      globalCodexModel,globalCodexEffort,globalCodexTier,globalCodexWorkMode,globalCodexAutomation,globalClaudeModel,globalClaudeEffort,globalClaudeWorkMode,globalClaudeAutomation,
      globalCompatibleModels,globalCompatibleEfforts,globalCompatibleWorkModes,globalCompatibleAutomation];
    boardExecutionConfig=collaborationBoardExecutionConfig();
  }
  function collaborationBoardSessionCandidates():CollaborationBoardAttachCandidate[]{return[...tasks.filter(item=>!item.workChainId).map(item=>({id:item.id,kind:"task" as const,title:item.title,provider:item.provider,status:item.status})),...[...collaborations,...assists].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).filter(item=>!item.workChainId).map(item=>({id:item.id,kind:"collaboration" as const,title:item.title,provider:null,status:item.status}))];}
  function createWorkModeFor(provider:ProviderId){return provider==="codex"?createCodexWorkMode:provider==="claude"?createClaudeWorkMode:createCompatibleWorkModes[provider as CompatibleExecutionProvider];}
  function createAutomationFor(provider:ProviderId){return provider==="codex"?createCodexAutomation:provider==="claude"?createClaudeAutomation:createCompatibleAutomation[provider as CompatibleExecutionProvider];}
  function createPermissionFor(provider:ProviderId){return provider==="codex"?createPermission:provider==="claude"?createClaudePermission:permissionForAutomation(provider,createCompatibleAutomation[provider as CompatibleExecutionProvider]);}
  $: composerModelCatalog=selected?[
    ...globalModelSettings[selected.provider].models,
    ...globalModelCandidates[selected.provider],
    ...(selected.provider==="claude"?claudeModels:selected.provider==="codex"?catalog.models??[]:[])
  ]:[];
  const claudeModelName=(id:string|null|undefined)=>allClaudeModelOptions().find(m=>m.id===(id??"default"))?.displayName??(id??$t("common.default"));
  let taskSettingsOpen=false;let taskSettingsNotice="";let editModel="";let editEffort="";let editTier:string|null=null;let editPermission=":workspace";let editWorkMode:WorkMode="default";let editAutomation:AutomationLevel="auto";let editDanger=false;let editProject="";let editWorkspace="";let editGoogleSearchMode:VertexGoogleSearchMode="off";
  const vertexGoogleSearchMode=(value:unknown):VertexGoogleSearchMode=>value==="auto"||value==="always"?value:"off";
  const editHost=()=>selected?.executionHostId??"local";
  const editWorkspaces=()=>workspaces.filter(item=>item.hostId===editHost()&&item.projectId===editProject);
  $: editLocations=workspaces.filter(item=>item.hostId===(selected?.executionHostId??"local"));
  function syncEditWorkspace(){const choices=editWorkspaces();if(!choices.some(item=>item.id===editWorkspace))editWorkspace=choices[0]?.id??"";}
  const canEditSettings=()=>Boolean(selected&&selected.threadId&&(selected.owned||selected.provider==="claude"));
  let taskSettingsAnchor:HTMLButtonElement|null=null;
  function openTaskSettings(trigger:HTMLButtonElement){
    if(!selected)return;
    taskSettingsAnchor=trigger;
    editDanger=dangerAcknowledged;
    editProject=typeof selected.metadata?.nextProjectId==="string"?selected.metadata.nextProjectId:selected.projectId;
    editWorkspace=typeof selected.metadata?.nextWorkspaceId==="string"?selected.metadata.nextWorkspaceId:selected.workspaceId??"";
    syncEditWorkspace();void loadHostData();
    editWorkMode=workModeOf(selected.provider,selected.permissionProfile,selected.metadata);
    editAutomation=automationLevelOf(selected.permissionProfile,selected.metadata);
    editGoogleSearchMode=vertexGoogleSearchMode(selected.metadata?.googleSearchMode);
    if(selected.provider==="claude"){editModel=selected.requestedModel??"default";editEffort=selected.requestedReasoningEffort??"default";editTier=selected.requestedServiceTier==="priority"?"priority":null;editPermission=selected.permissionProfile??":read-only";}
    else if(compatibleCreateProvider(selected.provider)){editModel=selected.requestedModel??globalCompatibleModels[selected.provider];editEffort=selected.requestedReasoningEffort??"default";editPermission=selected.permissionProfile??":read-only";}
    else{editModel=selected.requestedModel||availableCodexModels().find((x:any)=>x.isDefault)?.id||availableCodexModels()[0]?.id||"";const m=allCodexModelOptions().find((x:any)=>x.id===editModel);editEffort=selected.requestedReasoningEffort||m?.defaultReasoningEffort||"medium";editTier=selected.requestedServiceTier??null;editPermission=selected.permissionProfile||":workspace";}
    taskSettingsOpen=true;
  }
  async function saveTaskSettings(){
    if(!selected||sessionLocked())return;sending=true;taskSettingsNotice="";error="";
    try{
      if(selected.provider==="claude"){
        editPermission=permissionForWorkMode("claude",editWorkMode,editPermission);
        const d=await api(`/api/tasks/claude/${encodeURIComponent(selected.id)}/settings`,{method:"PATCH",body:JSON.stringify({model:editModel,reasoningEffort:editEffort,serviceTier:editTier==="priority"&&claudeFastModeModel(editModel)?"priority":null,permissionProfile:editPermission,workMode:editWorkMode,automationLevel:editAutomation,dangerConfirmation:editDanger,projectId:editProject,workspaceId:editWorkspace})});
        selected=d.task;taskState.upsert(d.task);
      }else if(compatibleCreateProvider(selected.provider)){
        editPermission=permissionForWorkMode(selected.provider,editWorkMode,editPermission);
        const data=await api(`/api/tasks/${selected.provider}/${encodeURIComponent(selected.id)}/settings`,{method:"PATCH",body:JSON.stringify({model:editModel,reasoningEffort:editEffort,permissionProfile:editPermission,workMode:editWorkMode,automationLevel:editAutomation,dangerConfirmation:editDanger,projectId:editProject,workspaceId:editWorkspace,...(selected.provider==="antigravity"?{googleSearchMode:editGoogleSearchMode}:{})})});selected=data.task;taskState.upsert(data.task);
      }else if(selected.threadId&&(!selected.executionHostId||selected.executionHostId==="local")&&!selected.id.startsWith("codex:worker:")){
        const current=selected,data=await api(`/api/codex/threads/${current.threadId}/settings`,{method:"PATCH",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({model:editModel,reasoningEffort:editEffort,serviceTier:editTier,permissionProfile:editPermission,workMode:editWorkMode,automationLevel:editAutomation,dangerConfirmation:editDanger,fullAccessAcknowledged:editDanger,acknowledgementVersion:editDanger?1:undefined,projectId:editProject,workspaceId:editWorkspace})});
        const canonical=data.thread??{},updated:Task={...current,projectId:canonical.projectId??current.projectId,workspaceId:canonical.workspaceId??current.workspaceId,cwd:canonical.cwd??current.cwd,requestedModel:canonical.requestedModel??null,requestedReasoningEffort:canonical.requestedReasoningEffort??null,requestedServiceTier:canonical.requestedServiceTier??null,permissionProfile:canonical.permissionProfile??current.permissionProfile,settingsUpdatedAt:canonical.settingsUpdatedAt??current.settingsUpdatedAt,metadata:{...current.metadata,...(canonical.metadata??{})}};selected=updated;taskState.upsert(updated);
      }else if(selected.provider==="codex"){
        const data=await api(`/api/tasks/codex/${encodeURIComponent(selected.id)}/settings`,{method:"PATCH",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({model:editModel,reasoningEffort:editEffort,serviceTier:editTier,permissionProfile:editPermission,workMode:editWorkMode,automationLevel:editAutomation,dangerConfirmation:editDanger,fullAccessAcknowledged:editDanger,acknowledgementVersion:editDanger?1:undefined,projectId:editProject,workspaceId:editWorkspace})});selected=data.task;taskState.upsert(data.task);
      }
      taskSettingsOpen=false;taskSettingsNotice=$t("settings.saved");
    }catch(e){error=e instanceof Error?e.message:String(e)}
    finally{sending=false;}
  }
  function chooseCreateWorkMode(provider:ProviderId,mode:WorkMode){
    if(provider==="codex")createCodexWorkMode=mode;
    else if(provider==="claude"){createClaudeWorkMode=mode;createClaudePermission=permissionForWorkMode("claude",mode,createClaudePermission);}
    else createCompatibleWorkModes={...createCompatibleWorkModes,[provider]:mode};
    if(mode==="plan")chooseCreateAutomation(provider,"read");
  }
  function chooseGlobalWorkMode(provider:ProviderId,mode:WorkMode){
    if(provider==="codex")globalCodexWorkMode=mode;
    else if(provider==="claude")globalClaudeWorkMode=mode;
    else globalCompatibleWorkModes={...globalCompatibleWorkModes,[provider]:mode};
    if(mode==="plan")chooseGlobalAutomation(provider,"read");
  }
  function chooseGlobalAutomation(provider:ProviderId,level:AutomationLevel){
    if(provider!=="codex"&&level==="confirm")return;
    if(provider==="codex"){globalCodexAutomation=level;if(level!=="read")globalCodexWorkMode="default";}
    else if(provider==="claude")globalClaudeAutomation=level;
    else globalCompatibleAutomation={...globalCompatibleAutomation,[provider]:level};
    dangerConfirmed=level==="full"&&dangerAcknowledged;
  }
  function recordDangerAcknowledgement(){acknowledgeDangerFullAccess();dangerAcknowledged=true;dangerConfirmed=true;editDanger=true;}
  function chooseCreateAutomation(provider:ProviderId,level:AutomationLevel){
    if(provider!=="codex"&&level==="confirm")return;
    const permission=permissionForAutomation(provider,level);
    if(provider==="codex"){createCodexAutomation=level;createPermission=permission;if(level!=="read")createCodexWorkMode="default";}
    else if(provider==="claude"){createClaudeAutomation=level;createClaudePermission=permission;}
    else createCompatibleAutomation={...createCompatibleAutomation,[provider]:level};
    dangerConfirmed=level==="full"&&dangerAcknowledged;
  }
  // Selecting a writable permission also exits the plan-only workflow.
  function chooseEditAutomation(level:AutomationLevel){if(!selected||selected.provider!=="codex"&&level==="confirm")return;if(level!=="read")editWorkMode="default";editAutomation=level;editPermission=permissionForAutomation(selected.provider,level);editDanger=level==="full"&&dangerAcknowledged;}
  async function sendWithWorkMode(mode:WorkMode){
    if(!selected||sessionLocked()||active.has(selected.status)||(!followup.trim()&&!msgAttachments.length))return;
    const current=selected,draftKey=followupDraftKey;
    if(workModeOf(current.provider,current.permissionProfile,current.metadata)!==mode){
      const automation=mode==="plan"?"read":automationLevelOf(current.permissionProfile,current.metadata);
      const permission=mode==="plan"?permissionForAutomation(current.provider,"read"):permissionForWorkMode(current.provider,mode,current.permissionProfile??":workspace");
      const full=automation==="full";
      if(full&&!requestDangerFullAccessAcknowledgement())return;
      if(full)dangerAcknowledged=true;
      const settings={
        workMode:mode,permissionProfile:permission,automationLevel:automation,
        ...(full?{dangerConfirmation:true,fullAccessAcknowledged:true,acknowledgementVersion:1}:{}),
        ...(current.provider==="codex"?{
          model:current.requestedModel&&current.requestedModel!=="default"?current.requestedModel:current.effectiveModel??null,
          reasoningEffort:current.requestedReasoningEffort,serviceTier:current.requestedServiceTier
        }:{})
      };
      if(followupChecking===draftKey||!beginFollowup(draftKey,"start"))return;
      try{
        const {task}=await api(`/api/tasks/${current.provider}/${encodeURIComponent(current.id)}/settings`,{method:"PATCH",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(settings)});
        taskState.upsert(task);
        if(selected?.id!==current.id)return;
        selected=task;
      }catch(e){noteSendFailure(draftKey,e);return;}
      finally{endFollowup(draftKey);}
    }
    await sendFollowup();
  }
  let loading = true;
  let setupRequired=false,resumeSetupAfterSettings=false,setupShowOnStartup=true,setupPreferenceBusy=false,setupPreferenceNotice="";
  let ownerClaimChecked=false;
  let ownerClaimRequired=false;
  let ownerClaimInitial:any=null;
  let ownerClaimStatusError="";
  let retryOwnerClaimStatus=()=>{};
  let error = "",lastRefreshFailure="";
  let createBackdropPointer:BackdropPointer|null=null;
  let createOpen = false;let createOpening=false;let createLocationLoading=false;let createLocationError="";let createError="";let createKind:"single"|"parallel"|"review"|"conversation"="single";let reviewDepth:"basic"|"deep"="basic";let reviewFinalization:"primary"|"side-by-side"|"raw"="primary";let reviewApplyFixes=true;let collaborationTimeoutMinutes=30;let conversationTimeoutMinutes=Number(conversationPrefs.timeoutMinutes)||30;let debateMaxTurns=Number(conversationPrefs.maxRounds)||5;let debateUnlimited=conversationPrefs.unlimited===true;let debateUnlimitedConfirmed=false;let debateKind:"discussion"|"artifact-review"=conversationPrefs.kind==="artifact-review"?"artifact-review":"discussion";let conversationFlow:"guided"|"automatic"=conversationPrefs.flow==="automatic"?"automatic":"guided";let conversationTurnLength:"compact"|"rich"="rich";let conversationAllowModelUserCall=conversationPrefs.allowModelUserCall===true;let conversationConclusionRequested=false;let conversationConclusionPath="";let conversationEnabled:Record<ProviderId,boolean>=Object.fromEntries(conversationProviders.map(provider=>[provider,conversationPrefs.enabled?.[provider]??(provider==="codex"||provider==="claude")])) as Record<ProviderId,boolean>;const savedConversationTone=(provider:ProviderId)=>TONE_PRESETS.some(item=>item.id===conversationPrefs.tonePresets?.[provider])?conversationPrefs.tonePresets[provider] as TonePreset:null;/* A null entry keeps that participant on the global character preset. The panel used to carry one shared global/session switch plus a per-provider select, so a single overridden participant silently moved every other one off its global tone. */let conversationTonePresets:Record<ProviderId,TonePreset|null>=Object.fromEntries(conversationProviders.map(provider=>[provider,conversationPrefs.useGlobalTone===false?savedConversationTone(provider):null])) as Record<ProviderId,TonePreset|null>;let conversationCustomTones:Record<ProviderId,string|null>=Object.fromEntries(conversationProviders.map(provider=>[provider,null])) as Record<ProviderId,string|null>;let conversationFirstProvider:ProviderId=conversationProviders.includes(conversationPrefs.firstProvider)?conversationPrefs.firstProvider:conversationProviders.includes(globalDefaultProvider)?globalDefaultProvider:"codex";let conversationUserNickname=typeof conversationPrefs.userNickname==="string"&&conversationPrefs.userNickname.trim()?conversationPrefs.userNickname.slice(0,40):$t("conversation.userDefault");let conversationCodexModel=conversationPrefs.codexModel??globalPrefs.codexModel??savedPrefs.codexModel??"";let conversationCodexEffort=conversationPrefs.codexEffort??globalPrefs.codexEffort??savedPrefs.codexEffort??"";let conversationClaudeModel=conversationPrefs.claudeModel??globalPrefs.claudeModel??savedPrefs.claudeModel??"claude-opus-4-8";let conversationClaudeEffort=conversationPrefs.claudeEffort??globalPrefs.claudeEffort??savedPrefs.claudeEffort??"medium";let conversationCompatibleModels:Record<CompatibleExecutionProvider,string>={grok:conversationPrefs.grokModel??globalCompatibleModels.grok,antigravity:conversationPrefs.antigravityModel??globalCompatibleModels.antigravity,deepseek:conversationPrefs.deepseekModel??globalCompatibleModels.deepseek,ollama:conversationPrefs.ollamaModel??globalCompatibleModels.ollama};let conversationCompatibleEfforts:Record<CompatibleExecutionProvider,string>={grok:conversationPrefs.grokEffort??globalCompatibleEfforts.grok,antigravity:conversationPrefs.antigravityEffort??globalCompatibleEfforts.antigravity,deepseek:conversationPrefs.deepseekEffort??globalCompatibleEfforts.deepseek,ollama:conversationPrefs.ollamaEffort??globalCompatibleEfforts.ollama};
  let reviewEnabled:Record<ProviderId,boolean>=Object.fromEntries(conversationProviders.map(provider=>[provider,savedPrefs.reviewEnabled?.[provider]??(provider==="codex"||provider==="claude")])) as Record<ProviderId,boolean>;
  let reviewTonePresets:Record<ProviderId,TonePreset|null>=Object.fromEntries(conversationProviders.map(provider=>[provider,null])) as Record<ProviderId,TonePreset|null>;
  let reviewCustomTones:Record<ProviderId,string|null>=Object.fromEntries(conversationProviders.map(provider=>[provider,null])) as Record<ProviderId,string|null>;
  let activeReviewParticipants:ProviderId[]=[];
  if(conversationProviders.filter(provider=>reviewEnabled[provider]).length<2)reviewEnabled={...reviewEnabled,codex:true,claude:true};
  if(!conversationProviders.some(provider=>conversationEnabled[provider]))conversationEnabled={...conversationEnabled,codex:true};
  if(!conversationEnabled[conversationFirstProvider])conversationFirstProvider=conversationProviders.find(provider=>conversationEnabled[provider])??"codex";
  function chooseCreateKind(kind:typeof createKind){createKind=kind;if(kind!=="single")syncReviewPrimary();if(kind!=="conversation")debateUnlimitedConfirmed=false;}
  function chooseReviewKind(){if(createKind!=="parallel"&&createKind!=="review")createKind="parallel";syncReviewPrimary();debateUnlimitedConfirmed=false;}
  // Review participants are the enabled providers with the final/primary one first, mirroring conversation mode.
  const reviewParticipants=():ProviderId[]=>activeReviewParticipants;
  function syncReviewPrimary(){const pool=participantList(conversationProviders,reviewEnabled,providerConnections);if(!pool.includes(createProvider))createProvider=pool[0]??fallbackProvider(createProvider,providerConnections);}
  function toggleReviewProvider(provider:ProviderId){const next=!reviewEnabled[provider];if(!next&&reviewParticipants().length<=2)return;reviewEnabled={...reviewEnabled,[provider]:next};syncReviewPrimary();dangerConfirmed=reviewFullAutoSelected()&&dangerAcknowledged;}
  const reviewCallCount=()=>{const count=reviewParticipants().length;return createKind==="parallel"?count:count*(reviewDepth==="deep"?3:2)+(reviewFinalization==="primary"?1:0);};
  const reviewFullAutoSelected=()=>reviewParticipants().some(provider=>createAutomationFor(provider)==="full");
  const reviewPrimaryAutomation=()=>createAutomationFor(createProvider);
  const reviewFixesEnabled=()=>createKind==="review"&&reviewFinalization==="primary"&&reviewApplyFixes&&reviewPrimaryAutomation()!=="read";
  function chooseReviewAutomation(provider:ProviderId,level:AutomationLevel){chooseCreateAutomation(provider,level);dangerConfirmed=reviewFullAutoSelected()&&dangerAcknowledged;}
  function toggleConversationProvider(provider:ProviderId){const next=!conversationEnabled[provider];if(!next&&conversationParticipants.length===1)return;conversationEnabled={...conversationEnabled,[provider]:next};const pool=participantList(conversationProviders,conversationEnabled,providerConnections);if(!pool.includes(conversationFirstProvider))conversationFirstProvider=pool[0]??provider;}
  const conversationToneFor=(provider:ProviderId)=>conversationTonePresets[provider]??characterSettings.providers[provider].tonePreset;
  const conversationToneOverridden=(provider:ProviderId)=>Boolean(conversationTonePresets[provider]);
  const conversationCustomTone=(provider:ProviderId)=>conversationCustomTones[provider]??characterSettings.providers[provider].customTone;
  function chooseConversationTone(provider:ProviderId,tone:TonePreset|null){conversationTonePresets={...conversationTonePresets,[provider]:tone};}
  function setConversationCustomTone(provider:ProviderId,value:string){conversationCustomTones={...conversationCustomTones,[provider]:value};}
  const conversationToneSummary=(provider:ProviderId)=>conversationToneOverridden(provider)
    ?`${$t(`character.tone.${conversationToneFor(provider)}`)} · ${$t("conversation.toneOverride")}`
    :`${$t("conversation.useGlobalTone")} · ${characterToneLabel(provider)}`;
  const reviewToneFor=(provider:ProviderId)=>reviewTonePresets[provider]??characterSettings.providers[provider].tonePreset;
  const reviewCustomTone=(provider:ProviderId)=>reviewCustomTones[provider]??characterSettings.providers[provider].customTone;
  function chooseReviewTone(provider:ProviderId,tone:TonePreset|null){reviewTonePresets={...reviewTonePresets,[provider]:tone};}
  function setReviewCustomTone(provider:ProviderId,value:string){reviewCustomTones={...reviewCustomTones,[provider]:value};}
  let assistOpen=false;let assistPrompt="";let assistSourceContent="";let assistTargetProvider:ProviderId="claude";let assistTargetModel="";let assistTargetEffort="default";let assistTargetTier:string|null=null;let messageQueueRef:any=null;
  let handoffOpen=false;let chainOpen=false;
  let createProvider: ProviderId = globalDefaultProvider;
  $: reviewParticipantPool=participantList(conversationProviders,reviewEnabled,reconciledCreateConnections);
  $: activeReviewParticipants=[createProvider,...reviewParticipantPool.filter(provider=>provider!==createProvider)].filter(provider=>reviewParticipantPool.includes(provider));
  $: conversationParticipants=participantList(conversationProviders,conversationEnabled,reconciledCreateConnections);
  // A stored default, participant set, or first responder can name a provider
  // that is no longer connected. Reconcile once the snapshot lands so every
  // creation path keeps a usable selection instead of pointing at dead state.
  // Keep the submit gate downstream of the fallback selection in Svelte's reactive order.
  $: reconciledCreateConnections=reconcileProviderSelections(providerConnections);
  function reconcileProviderSelections(availability:ProviderAvailability<ProviderId>){
    if(!availability.connected.length)return availability;
    const nextConversation=connectedParticipants(conversationProviders,conversationEnabled,availability,1);
    if(conversationProviders.some(provider=>nextConversation[provider]!==conversationEnabled[provider]))conversationEnabled=nextConversation;
    if(!nextConversation[conversationFirstProvider])conversationFirstProvider=conversationProviders.find(provider=>nextConversation[provider])??conversationFirstProvider;
    const nextReview=connectedParticipants(conversationProviders,reviewEnabled,availability,Math.min(2,availability.connected.length));
    if(conversationProviders.some(provider=>nextReview[provider]!==reviewEnabled[provider]))reviewEnabled=nextReview;
    const primaryPool=createKind==="parallel"||createKind==="review"?conversationProviders.filter(provider=>nextReview[provider]):availability.connected;
    if(!primaryPool.includes(createProvider))createProvider=primaryPool[0]??fallbackProvider(createProvider,availability);
    return availability;
  }
  let createProject = "";
  let createHost="local";let createWorkspace="";
  let createPrompt = loadDraft("create");
  const PROMPT_PRESET_CACHE_KEY="deck-prompt-presets",PROMPT_PRESET_SNAPSHOT_KEY="deck-prompt-presets-server-snapshot-v1";
  function savedPromptPresets(){try{return normalizePromptPresets(JSON.parse(localStorage.getItem("deck-prompt-presets")||"[]"));}catch{return[];}}
  function savedPromptPresetSnapshot(){try{const raw=localStorage.getItem(PROMPT_PRESET_SNAPSHOT_KEY);return raw===null?null:normalizePromptPresets(JSON.parse(raw));}catch{return null;}}
  function cachePromptPresets(value:PromptPreset[],serverSnapshot=false){const normalized=normalizePromptPresets(value);localStorage.setItem(PROMPT_PRESET_CACHE_KEY,JSON.stringify(normalized));if(serverSnapshot)localStorage.setItem(PROMPT_PRESET_SNAPSHOT_KEY,JSON.stringify(normalized));return normalized;}
  let customPromptPresets:PromptPreset[]=savedPromptPresets();
  let promptPresetUpdatedAt:string|null=null,promptPresetSyncBusy=false,promptPresetSyncNotice="",promptPresetUploadRetryAfter=0;
  let promptPresetConflict:{server:PromptPreset[];local:PromptPreset[];snapshot:PromptPreset[];merged:PromptPreset[];dropped:PromptPreset[];deletedOnServer:string[];deletedOnLocal:string[];degraded:boolean}|null=null;
  let intakeRecommendation=recommendTaskIntake("");
  $: intakeRecommendation=recommendTaskIntake(createPrompt);
  const allPromptPresets=(custom:PromptPreset[],translate:Translator)=>[...builtinPromptPresets(translate),...custom];
  async function persistPromptPresets(nextValue:PromptPreset[],baseUpdatedAt=promptPresetUpdatedAt){
    const next=cachePromptPresets(nextValue);customPromptPresets=next;promptPresetSyncBusy=true;promptPresetSyncNotice="";
    const body={settings:{version:1 as const,presets:next},baseUpdatedAt},key=uuid();
    const send=()=>api("/api/system-settings/prompt-presets",{method:"PUT",headers:{"Idempotency-Key":key},body:JSON.stringify(body)});
    try{
      let data;try{data=await send();}catch(first){const status=(first as any)?.status;if(status!==undefined&&status!==0)throw first;data=await send();}
      customPromptPresets=cachePromptPresets(data.settings?.presets??next,true);promptPresetUpdatedAt=data.updatedAt??null;promptPresetConflict=null;promptPresetUploadRetryAfter=0;
    }catch(value){
      promptPresetUploadRetryAfter=Date.now()+15_000;promptPresetSyncNotice=value instanceof Error?value.message:String(value);
      try{
        const current=await api("/api/system-settings/prompt-presets"),server=normalizePromptPresets(current.settings?.presets),snapshot=savedPromptPresetSnapshot()??[];
        promptPresetUpdatedAt=current.updatedAt??null;
        if(promptPresetSignature(server)===promptPresetSignature(next)){customPromptPresets=cachePromptPresets(server,true);promptPresetConflict=null;promptPresetSyncNotice="";promptPresetUploadRetryAfter=0;}
        else{const preview=previewPromptPresetMerge(server,next,snapshot);promptPresetConflict={server,local:next,snapshot,...preview,degraded:Boolean(current.degraded)};}
      }catch{}
    }finally{promptPresetSyncBusy=false;}
  }
  async function loadPromptPresetSettings(){
    if(promptPresetSyncBusy||promptPresetConflict)return;
    promptPresetSyncBusy=true;
    try{
      const data=await api("/api/system-settings/prompt-presets"),server=normalizePromptPresets(data.settings?.presets),local=savedPromptPresets(),decision=promptPresetSyncDecision(server,local,savedPromptPresetSnapshot());
      promptPresetUpdatedAt=data.updatedAt??null;promptPresetSyncNotice=data.degraded?$t("preset.serverRecovered"):"";
      if(decision.action==="use-server"){customPromptPresets=cachePromptPresets(server,true);promptPresetConflict=null;}
      else if(decision.action==="upload-local"){if(Date.now()<promptPresetUploadRetryAfter){customPromptPresets=local;promptPresetSyncNotice=$t("preset.syncRetryLater");}else await persistPromptPresets(local,promptPresetUpdatedAt);}
      else{customPromptPresets=local;promptPresetConflict={server,local,snapshot:savedPromptPresetSnapshot()??[],merged:decision.merged,dropped:decision.dropped,deletedOnServer:decision.deletedOnServer,deletedOnLocal:decision.deletedOnLocal,degraded:Boolean(data.degraded)};}
    }catch(value){promptPresetSyncNotice=value instanceof Error?value.message:String(value);}
    finally{promptPresetSyncBusy=false;}
  }
  function useServerPromptPresets(){if(!promptPresetConflict)return;customPromptPresets=cachePromptPresets(promptPresetConflict.server,true);promptPresetConflict=null;promptPresetUploadRetryAfter=0;promptPresetSyncNotice="";}
  function mergePromptPresetConflict(){if(!promptPresetConflict)return;if(promptPresetConflict.dropped.length&&!confirm($t("preset.mergeDropConfirm",{count:promptPresetConflict.dropped.length})))return;void persistPromptPresets(promptPresetConflict.merged,promptPresetUpdatedAt);}
  function savePromptPreset(){
    if(!createPrompt.trim()||promptPresetSyncBusy||promptPresetConflict)return;
    if(customPromptPresets.length>=20){promptPresetSyncNotice=$t("preset.limitReached",{count:20});return;}
    const labelValue=window.prompt($t("preset.namePrompt"),codePointSlice(createPrompt.trim().replace(/\s+/g," "),24));
    const label=labelValue?codePointSlice(labelValue.trim(),40):"";
    if(!label)return;
    const prompt=codePointSlice(createPrompt.trim(),4001);
    if(Array.from(prompt).length>4000){promptPresetSyncNotice=$t("preset.promptTooLong",{count:4000});return;}
    void persistPromptPresets([...customPromptPresets,{id:uuid(),label,prompt}]);
  }
  function deletePromptPreset(id:string){if(promptPresetSyncBusy||promptPresetConflict)return;void persistPromptPresets(customPromptPresets.filter(item=>item.id!==id));}
  function applyIntakeRecommendation(){createProvider=fallbackProvider(intakeRecommendation.provider,providerConnections);chooseCreateKind(intakeRecommendation.kind==="review"?"parallel":"single");}
  let followup = "";
  // Text not sent yet belongs to its session and survives a reload.
  let followupDraftKey="",followupDraftTask="",followupChecking="";
  const parkedAttachments=new Map<string,Attachment[]>();
  $: syncFollowupDraft(selected?`session:${selected.provider}:${selected.threadId||selected.id}`:"",selected?.id??"");
  $: saveDraft(followupDraftKey,followup);
  function syncFollowupDraft(key:string,taskId:string){
    const previous=followupDraftKey,sameTask=Boolean(previous&&key)&&taskId===followupDraftTask;
    followupDraftTask=taskId;if(key===previous)return;
    if(sameTask){moveDraft(previous,key);moveFollowup(previous,key);}else if(previous)saveDraft(previous,followup);
    followupDraftKey=key;
    // The running task just learned its thread id; the text stays in place.
    if(sameTask)return;
    if(previous&&msgAttachments.length)parkedAttachments.set(previous,msgAttachments);
    msgAttachments=parkedAttachments.get(key)??[];parkedAttachments.delete(key);
    followup=loadDraft(key);
    if(!followup){if(!msgAttachments.length&&!isFollowupSending(key))clearFollowupFailure(key);return;}
    followupChecking=key;
    void draftAlreadySent(key,error=>failFollowup(key,error)).finally(()=>{if(followupChecking===key)followupChecking="";});
  }
  onDestroy(onDraftDelivered((key,text)=>{
    if(key===followupDraftKey)followup=withoutSentText(followup,text);
    if(key==="home"){homePrompt=withoutSentText(homePrompt,text);return;}
    if(key!=="create")return;
    createPrompt=withoutSentText(createPrompt,text);
    // A task started from the home input went through the same form.
    if(homePrompt.trim()===text.trim())homePrompt="";
  }));
  // Delivered files leave the input, wherever that session waits now.
  function dropSentFiles(files:Attachment[]){
    if(!files.length)return;
    msgAttachments=msgAttachments.filter(file=>!files.includes(file));
    for(const [key,parked] of parkedAttachments)parkedAttachments.set(key,parked.filter(file=>!files.includes(file)));
  }
  let sending = false;
  let stoppingTask="";
  // A follow-up belongs to its session: another one stays usable while this one waits for a PC.
  $: followupSend=$followupSends[followupDraftKey];
  $: followupStarting=followupSend?.kind==="start";
  $: sessionBusy=sending||followupStarting;
  const sessionLocked=()=>sending||isFollowupSending(followupDraftKey);
  const noteSendFailure=(key:string,reason:unknown)=>{failFollowup(key,reason);if(key!==followupDraftKey)error=reason instanceof Error?reason.message:String(reason);};
  let msgAttachments: Attachment[] = [];
  let createAttachments: Attachment[] = [];
  let msgAttachRef:any=null;
  let createAttachRef:any=null;
  const withAttachments = (text:string, files:Attachment[]) => files.length ? `${text.trim()}\n\n${$t("attachment.promptInstruction")}\n${files.map(f=>`- ${f.path} (${f.name})`).join("\n")}` : text;
  let liveStatus:"Live"|"Delayed"|"History"="History";
  let liveUnsubscribe:(()=>void)|null=null;let liveScope=0;let lastLiveSequence=0;const liveIds=new Set<string>();let deltaQueue:AgentEvent[]=[];let deltaTimer:ReturnType<typeof setTimeout>|null=null;let terminalDrainTimer:ReturnType<typeof setTimeout>|null=null;

  const active = new Set(["pending","queued","running","waiting"]);
  const terminal = new Set(["completed","failed","stopped"]);
  let labels:Record<Status,string>;
  $: {$locale;labels={pending:statusLabel("pending"),queued:statusLabel("queued"),running:statusLabel("running"),waiting:statusLabel("waiting"),completed:statusLabel("completed"),failed:statusLabel("failed"),stopped:statusLabel("stopped"),unknown:statusLabel("unknown")};}
  let taskSearchMatches=new Map<string,SessionSearchMatch>();
  $:{
    tasks;projects;taskSearchQuery;
    const next=new Map<string,SessionSearchMatch>();
    if(taskSearchQuery.trim())for(const task of tasks){
      const match=sessionSearchMatch(task,taskSearchQuery,projects.find(item=>item.id===task.projectId)?.name??task.projectId);
      if(match)next.set(task.id,match);
    }
    taskSearchMatches=next;
  }
  const matchesQuery = (task:Task) => !taskSearchQuery.trim()||taskSearchMatches.has(task.id);
  const searchMatchLabel=(match:SessionSearchMatch)=>match.source==="result"?$t("conversation.result"):match.source==="prompt"?$t("conversation.request"):match.source==="log"?$t("conversation.process"):match.source==="error"?labels.failed:$t("common.search");
  const matchesStatus=(task:Task)=>currentStatus===""||(currentStatus==="active"&&active.has(task.status))||(currentStatus==="waiting"&&task.status==="waiting")||(currentStatus==="done"&&task.status==="completed")||(currentStatus==="failed"&&task.status==="failed");
  // Group before applying the status filter. Otherwise an older completed turn
  // from a currently running Claude thread leaks into the Completed tab.
  const grouped = (scope:typeof engine=engine) => latestThreadRows(filtered(scope)).filter(matchesStatus).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const turnCount = (task:Task) => task.threadId?tasks.filter(t=>t.provider===task.provider&&t.threadId===task.threadId).length:1;
  // The list must not open a stream per row, so the fan-out badge reads the
  // roll-up the worker already writes into task metadata.
  const fanoutSummary=(task:Task)=>{
    const raw=(task.metadata as any)?.parallelAgents;
    if(!raw||typeof raw!=="object")return null;
    const count=(value:unknown)=>Number.isFinite(Number(value))?Math.max(0,Math.round(Number(value))):0;
    const total=count(raw.total);
    if(!total)return null;
    return{total,running:count(raw.running),waiting:count(raw.waiting),failed:count(raw.failed),completed:count(raw.completed)};
  };
  // Provenance for the session classifier: a collaboration id resolves to the
  // mode and work chain that produced the provider task, so managed and Assist
  // work stays visible while conversation and board executions do not.
  $: collaborationProvenance=new Map([...collaborations,...assists].map(item=>[item.id,{mode:item.mode,workChainId:item.workChainId??null}]));
  $: sessionClassificationContext={collaborations:collaborationProvenance};
  const filtered = (scope:typeof engine=engine) => tasks.filter((task) => scope!=="conversation" && scope!=="collaboration-work" && (scope === "all" || scope==="conversation-linked" || task.provider === scope) && sessionMatchesConversationScope(task,scope==="conversation-linked"?"conversation-linked":"regular",tasks,sessionClassificationContext) && (!hostFilter||(task.executionHostId??"local")===hostFilter) && (!workspaceFilter||task.workspaceId===workspaceFilter) && (!ownershipFilter||(task.ownership??(task.owned?"claudex-workhouse":"unknown"))===ownershipFilter) && (!sourceFilter||(task.source??"unknown")===sourceFilter) && (!chainFilter||task.workChainId===chainFilter) && matchesQuery(task));
  const collaborationMatchesStatus=(item:Collaboration,status=statusFilter)=>status===""||status==="active"&&["starting","running","waiting-user","cancel-requested"].includes(item.status)||status==="waiting"&&item.status==="waiting-user"||status==="done"&&item.status==="completed"||status==="failed"&&["partial","failed","stop-unconfirmed"].includes(item.status);
  const visibleCollaborations=(conversationOnly=false)=>collaborations.filter(item=>item.mode!=="assist"&&(!conversationOnly||item.mode==="debate")&&collaborationMatchesStatus(item)&&(!taskSearchQuery||item.title.toLowerCase().includes(taskSearchQuery.toLowerCase())));
  const visibleWorkCollaborations=()=>collaborations.filter(item=>item.mode!=="assist"&&item.mode!=="debate"&&collaborationMatchesStatus(item)&&(!taskSearchQuery||item.title.toLowerCase().includes(taskSearchQuery.toLowerCase())));
  type BrowserListItem={kind:"task";id:string;updatedAt:string;task:Task}|{kind:"collaboration";id:string;updatedAt:string;collaboration:Collaboration};
  const buildBrowserItems=():BrowserListItem[]=>{
    const taskItems=grouped().map(task=>({kind:"task" as const,id:task.id,updatedAt:task.updatedAt,task}));
    const collaborationItems=(engine==="conversation"?visibleCollaborations(true):engine==="collaboration-work"?visibleWorkCollaborations():[]).map(collaboration=>({kind:"collaboration" as const,id:collaboration.id,updatedAt:collaboration.updatedAt,collaboration}));
    return newestSessionItems([...taskItems,...collaborationItems]);
  };
  type SidebarItem={entry:BrowserListItem;scope:Exclude<SidebarScope,"all">;providers:string[]};
  function sidebarItems():SidebarItem[]{
    const items:SidebarItem[]=[];
    if(engine!=="conversation"){
      for(const scope of ["solo","conversation-linked"] as const){
        for(const task of grouped(scope==="solo"?"all":scope)){
          items.push({entry:{kind:"task",id:task.id,updatedAt:task.updatedAt,task},scope,providers:[task.provider]});
        }
      }
    }
    for(const collaboration of collaborations){
      if(collaboration.mode==="assist"||(collaboration.mode==="debate")!==(engine==="conversation"))continue;
      if(!collaborationMatchesStatus(collaboration,currentStatus)||taskSearchQuery&&!collaboration.title.toLowerCase().includes(taskSearchQuery.toLowerCase()))continue;
      const roster=collaboration.metadata?.enabledProviders;
      const providers=Array.isArray(roster)?roster:Object.keys({...collaboration.metadata?.participantNicknames,...collaboration.currentTurnCounts});
      items.push({entry:{kind:"collaboration",id:collaboration.id,updatedAt:collaboration.updatedAt,collaboration},scope:"collaboration-work",providers});
    }
    return items;
  }
  let sidebarEntries:SidebarItem[]=[];
  $:{engine;tasks;collaborations;currentStatus;hostFilter;workspaceFilter;ownershipFilter;sourceFilter;chainFilter;taskSearchQuery;taskSearchMatches;sessionClassificationContext;
    sidebarEntries=sessionPanelShown?sidebarItems():[];
  }
  $: sidebarTypeMatches=sidebarEntries.filter(item=>sidebarScope==="all"||item.scope===sidebarScope);
  $: sidebarProviderMatches=sidebarEntries.filter(item=>sidebarProvider==="all"||item.providers.includes(sidebarProvider));
  $: sidebarRows=newestSessionItems(sidebarTypeMatches.filter(item=>sidebarProvider==="all"||item.providers.includes(sidebarProvider)).map(item=>item.entry));
  $: sidebarProviderOptions=[
    {id:"all" as const,label:$t("nav.all"),count:sidebarTypeMatches.length},
    ...sidebarProviderOrder.map(id=>({id,label:providerDisplayName(id),count:sidebarTypeMatches.filter(item=>item.providers.includes(id)).length}))
  ];
  const sidebarScopeKeys={"all":"sessions.allTypes","collaboration-work":"nav.collaborationWork","conversation-linked":"nav.linkedSessions","solo":"sessions.soloSessions"} as const;
  $: sidebarScopeOptions=(Object.keys(sidebarScopeKeys) as SidebarScope[]).map(id=>({id,label:$t(sidebarScopeKeys[id]),count:id==="all"?sidebarProviderMatches.length:sidebarProviderMatches.filter(item=>item.scope===id).length}));
  let browserRows:BrowserListItem[]=[];
  $:{engine;tasks;collaborations;currentStatus;statusFilter;hostFilter;workspaceFilter;ownershipFilter;sourceFilter;chainFilter;taskSearchQuery;taskSearchMatches;browserRows=buildBrowserItems();}
  const pageBrowserItems=()=>{const pageCount=Math.max(1,Math.ceil(browserRows.length/PAGE_SIZE)),current=Math.min(page,pageCount);return browserRows.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE);};
  let taskBulkMode=false;let taskBulkSelected=new Map<string,Task>();let taskBulkDeleteOpen=false;let taskBulkAcknowledged=false;let taskBulkDeleting=false;let taskBulkProgress="";
  const taskSessionKey=(task:Task)=>task.threadId?`${task.provider}:${task.threadId}`:task.id;
  const collaborationFaces=(item:Collaboration):ProviderId[]=>{
    const roster=item.metadata?.enabledProviders,names=Array.isArray(roster)?roster:Object.keys({...item.metadata?.participantNicknames,...item.currentTurnCounts});
    return names.filter((name:string):name is ProviderId=>(conversationProviders as readonly string[]).includes(name));
  };
  const panelModes:PanelMode[]=["turn","project","status"];
  const panelModeLabels={turn:"panel.turn",project:"panel.project",status:"panel.status"} as const;
  const panelGroupLabel=(group:{id:string;status:BadgeState|null;project:string})=>group.id==="favorites"?$t("panel.favorites"):group.id==="mine"?$t("panel.mine"):group.id==="live"?$t("panel.live"):group.id==="recent"?$t("panel.recent"):group.status?$t(badgeLabelKey(group.status)):group.project;
  // Filters are rarely touched, so they stay folded behind one button; an
  // applied filter keeps them visible because it changes what the list shows.
  let panelFiltersOpen=false;
  $: panelFiltersShown=panelFiltersOpen||Boolean(sidebarFilterCount);
  let panelPrefs=readPanelPrefs();
  const panelKey=(entry:BrowserListItem)=>entry.kind==="task"?taskSessionKey(entry.task):`collaboration:${entry.id}`;
  function toggleFavorite(key:string){
    const pins=panelPrefs.favorites;
    panelPrefs={...panelPrefs,favorites:pins.includes(key)?pins.filter(id=>id!==key):[key,...pins]};
  }
  $: savePanelPrefs(panelPrefs);
  function recordPanelVisit(key:string,rows:BrowserListItem[]){
    if(!key)return;
    const row=rows.find(entry=>panelKey(entry)===key);
    if(!row||!["completed","failed"].includes(taskBadgeState(row.kind==="task"?row.task.status:row.collaboration.status)))return;
    const next=markSeen(panelPrefs,key,row.updatedAt);
    if(next!==panelPrefs)panelPrefs=next;
  }
  $: recordPanelVisit(sessionPanelCurrent,sidebarRows);
  function panelItems(rows:BrowserListItem[]){
    return rows.map(entry=>{
      const item=entry.kind==="task"?entry.task:entry.collaboration;
      return {entry,key:panelKey(entry),updatedAt:entry.updatedAt,state:taskBadgeState(item.status),
        projectId:item.projectId,project:entry.kind==="task"?projectLabel(entry.task):projectName(item.projectId)};
    });
  }
  // Results nobody opened yet, one row per thread: the home screen's "내 차례".
  function freshTasks(rows:Task[],prefs:typeof panelPrefs){
    return latestThreadRows(rows).map(task=>({entry:task,key:taskSessionKey(task),state:taskBadgeState(task.status),updatedAt:task.updatedAt}))
      .filter(item=>isFresh(prefs,item)).sort((left,right)=>right.updatedAt.localeCompare(left.updatedAt));
  }
  function panelGroups(rows:BrowserListItem[],prefs:typeof panelPrefs){
    return groupPanelItems(panelItems(rows),prefs);
  }
  // Workspace chips: one tap switches the panel to a single workspace; "all" shows a short preview per group.
  $: sidebarChips=workspaceChips(panelItems(sidebarRows),panelPrefs);
  $: sidebarWorkspace=sidebarChips.some(chip=>chip.id===panelPrefs.workspace)?panelPrefs.workspace:ALL_WORKSPACES;
  $: sidebarWorkspaceRows=sidebarWorkspace===ALL_WORKSPACES?sidebarRows:sidebarRows.filter(row=>(row.kind==="task"?row.task.projectId:row.collaboration.projectId)===sidebarWorkspace);
  $: sidebarPreview=sidebarWorkspace===ALL_WORKSPACES&&panelPrefs.mode==="project";
  let sessionPanelList:HTMLDivElement|undefined;
  // "Mark all read" follows the chip in view: all workspaces, or just the selected one.
  $: sidebarScopeItems=panelItems(sidebarWorkspaceRows);
  $: sidebarScopeUnread=sidebarScopeItems.filter(item=>isFresh(panelPrefs,item)).length;
  let readAllUndo:{count:number;seen:Record<string,number>;since:number}|null=null;
  let readAllUndoTimer:ReturnType<typeof setTimeout>|undefined;
  function markPanelScopeRead(){
    const count=sidebarScopeUnread;
    if(!count)return;
    readAllUndo={count,seen:panelPrefs.seen,since:panelPrefs.since};
    panelPrefs=markAllSeen(panelPrefs,sidebarScopeItems);
    clearTimeout(readAllUndoTimer);
    readAllUndoTimer=setTimeout(()=>readAllUndo=null,5000);
  }
  function undoPanelScopeRead(){
    if(!readAllUndo)return;
    panelPrefs={...panelPrefs,seen:readAllUndo.seen,since:readAllUndo.since};
    readAllUndo=null;
    clearTimeout(readAllUndoTimer);
  }
  function selectPanelWorkspace(id:string){
    panelPrefs={...panelPrefs,workspace:id};
    sessionPanelList?.scrollTo({top:0});
  }
  function togglePanelWorkspacePin(id:string){
    const pins=panelPrefs.pinnedWorkspaces;
    panelPrefs={...panelPrefs,pinnedWorkspaces:pins.includes(id)?pins.filter(item=>item!==id):[...pins,id]};
  }
  function setPanelGroupOpen(id:string,open:boolean){
    const collapsed=panelPrefs.collapsed;
    if(open===!collapsed.includes(id))return;
    panelPrefs={...panelPrefs,collapsed:open?collapsed.filter(item=>item!==id):[...collapsed,id].slice(-100)};
  }

  const canBulkDeleteTask=(task:Task)=>Boolean(task.threadId&&terminal.has(task.status));
  const taskPageSessions=()=>pageBrowserItems().filter((item):item is Extract<BrowserListItem,{kind:"task"}>=>item.kind==="task").map(item=>item.task);
  function startTaskBulkMode(){taskBulkMode=true;taskBulkSelected=new Map();error="";}
  function exitTaskBulkMode(){taskBulkMode=false;taskBulkSelected=new Map();taskBulkDeleteOpen=false;taskBulkAcknowledged=false;taskBulkProgress="";}
  function toggleTaskBulk(task:Task){if(!canBulkDeleteTask(task))return;const key=taskSessionKey(task),next=new Map(taskBulkSelected);if(next.has(key))next.delete(key);else next.set(key,task);taskBulkSelected=next;}
  function toggleTaskPageBulk(){const eligible=taskPageSessions().filter(canBulkDeleteTask),allSelected=eligible.length>0&&eligible.every(task=>taskBulkSelected.has(taskSessionKey(task))),next=new Map(taskBulkSelected);for(const task of eligible){const key=taskSessionKey(task);if(allSelected)next.delete(key);else next.set(key,task);}taskBulkSelected=next;}
  function openTaskBulkDelete(){if(!taskBulkSelected.size)return;taskBulkAcknowledged=false;taskBulkProgress="";taskBulkDeleteOpen=true;}
  function closeTaskBulkDelete(){if(taskBulkDeleting)return;taskBulkDeleteOpen=false;taskBulkAcknowledged=false;taskBulkProgress="";}
  async function permanentlyDeleteTaskBulk(){
    if(!taskBulkAcknowledged||!taskBulkSelected.size||taskBulkDeleting)return;
    const targets=[...taskBulkSelected.entries()],failures:Array<{key:string;task:Task;message:string}>=[];let deleted=0;taskBulkDeleting=true;
    try{
      for(const [key,task] of targets){taskBulkProgress=$t("bulk.deletingProgress",{current:deleted+failures.length+1,total:targets.length});try{await api(`/api/tasks/${task.provider}/${encodeURIComponent(task.id)}/session`,{method:"DELETE",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirmDelete:true,acknowledgeFilesRemain:true})});deleted++;}catch(e){failures.push({key,task,message:e instanceof Error?e.message:String(e)});}}
      taskBulkSelected=new Map(failures.map(item=>[item.key,item.task]));taskBulkDeleteOpen=false;taskBulkAcknowledged=false;taskBulkProgress="";await refresh();
      if(failures.length){taskBulkMode=true;error=$t("bulk.deleteResult",{deleted,failed:failures.length,details:failures.map(item=>`${item.task.title} (${item.message})`).join(", ")});}else exitTaskBulkMode();
    }finally{taskBulkDeleting=false;}
  }
  const collaborationDeleteStatuses=new Set(["completed","partial","failed","cancelled","stop-unconfirmed","archived"]);
  let conversationBulkMode=false;let conversationBulkSelected=new Map<string,Collaboration>();let conversationBulkDeleteOpen=false;let conversationBulkAcknowledged=false;let conversationBulkDeleting=false;let conversationBulkProgress="";
  const canBulkDeleteConversation=(item:Collaboration)=>item.mode==="debate"&&collaborationDeleteStatuses.has(item.status);
  const conversationPageSessions=()=>pageBrowserItems().filter((item):item is Extract<BrowserListItem,{kind:"collaboration"}>=>item.kind==="collaboration").map(item=>item.collaboration);
  function startConversationBulkMode(){conversationBulkMode=true;conversationBulkSelected=new Map();error="";}
  function exitConversationBulkMode(){conversationBulkMode=false;conversationBulkSelected=new Map();conversationBulkDeleteOpen=false;conversationBulkAcknowledged=false;conversationBulkProgress="";}
  function toggleConversationBulk(item:Collaboration){if(!canBulkDeleteConversation(item))return;const next=new Map(conversationBulkSelected);if(next.has(item.id))next.delete(item.id);else next.set(item.id,item);conversationBulkSelected=next;}
  function toggleConversationPageBulk(){const eligible=conversationPageSessions().filter(canBulkDeleteConversation),allSelected=eligible.length>0&&eligible.every(item=>conversationBulkSelected.has(item.id)),next=new Map(conversationBulkSelected);for(const item of eligible){if(allSelected)next.delete(item.id);else next.set(item.id,item);}conversationBulkSelected=next;}
  function openConversationBulkDelete(){if(!conversationBulkSelected.size)return;conversationBulkAcknowledged=false;conversationBulkProgress="";conversationBulkDeleteOpen=true;}
  function closeConversationBulkDelete(){if(conversationBulkDeleting)return;if(!conversationBulkMode)conversationBulkSelected=new Map();conversationBulkDeleteOpen=false;conversationBulkAcknowledged=false;conversationBulkProgress="";}
  async function permanentlyDeleteConversationBulk(){
    if(!conversationBulkAcknowledged||!conversationBulkSelected.size||conversationBulkDeleting)return;
    const targets=[...conversationBulkSelected.values()],failures:Array<{item:Collaboration;message:string}>=[];let deleted=0;conversationBulkDeleting=true;
    try{
      for(const item of targets){conversationBulkProgress=$t("bulk.deletingProgress",{current:deleted+failures.length+1,total:targets.length});try{await api(`/api/collaborations/${encodeURIComponent(item.id)}`,{method:"DELETE",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirmDelete:true,deleteLinkedProviderSessions:true})});deleted++;}catch(e){failures.push({item,message:e instanceof Error?e.message:String(e)});}}
      conversationBulkSelected=new Map(failures.map(item=>[item.item.id,item.item]));conversationBulkDeleteOpen=false;conversationBulkAcknowledged=false;conversationBulkProgress="";await refresh();
      if(failures.length){conversationBulkMode=true;error=$t("bulk.deleteResult",{deleted,failed:failures.length,details:failures.map(item=>`${item.item.title} (${item.message})`).join(", ")});}else exitConversationBulkMode();
    }finally{conversationBulkDeleting=false;}
  }
  function openManagedConversationDocument(document:ConversationDocument){void openConversationFile({path:document.relativePath,pathBase:"workspace",workspaceId:document.workspaceId,initialEdit:false});}
  async function deleteManagedConversationDocument(document:ConversationDocument){
    if(conversationDocumentDeleting||!confirm($t("conclusion.deleteManagedConfirm",{title:document.title,path:document.relativePath})))return;
    conversationDocumentDeleting=document.collaborationId;
    try{
      const next=await api(`/api/collaborations/${encodeURIComponent(document.collaborationId)}/conclusion-markdown`,{method:"DELETE",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({workspaceId:document.workspaceId,relativePath:document.relativePath,revision:document.revision,confirmDelete:true})});
      conversationDocuments=conversationDocuments.filter(item=>item.collaborationId!==document.collaborationId);
      collaborations=collaborations.map(item=>item.id===document.collaborationId?next.session:item);
      error="";
    }catch(value){error=value instanceof Error?value.message:String(value);}finally{conversationDocumentDeleting="";}
  }
  const taskRecent=(provider:ProviderId,taskRows:Task[]):AgentRecentStatus|null=>{const rows=taskRows.filter(item=>item.provider===provider);const running=rows.filter(item=>active.has(item.status));const task=(running.length?running:rows).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];return task?{provider,taskId:task.id,status:task.status,title:task.title,updatedAt:task.updatedAt,threadId:task.threadId,startedAt:turnStartedAt(task)}:null;};
  // Pass `tasks` explicitly so Svelte tracks the polling result as a reactive
  // dependency. Reads hidden inside taskRecent() are otherwise evaluated once.
  $: avatarTasks=avatarSessionRows(tasks,collaborationBoardOpen?collaborationBoardCardIds:undefined,sessionClassificationContext);
  $: deviceChipShown=Boolean($server?.chip||$device?.enabled&&$device.chip);
  let shellReady=false;
  $: if(shellReady)followBuilds(api,tasks.some(task=>active.has(task.status)));
  // The card replaces the plain row of the same computer.
  const isDeviceHost=(host:Host,view:typeof $device)=>Boolean(view?.enabled&&(view.hostId?view.hostId===host.id:host.type==="worker"&&host.displayName.toLowerCase()===view.status?.reading?.name.toLowerCase()));
  function openTaskById(id:string){const task=tasks.find(item=>item.id===id);if(task)void openTask(task);}
  $: activeTaskCount=latestThreadRows(tasks).filter(task=>active.has(task.status)).length;
  $: activeConversationCount=collaborations.filter(item=>item.mode==="debate"&&["starting","running","waiting-user","cancel-requested"].includes(item.status)).length;
  $: if(!selectedCollaboration)collaborationRecent={};
  $: claudeTaskRecent=taskRecent("claude",avatarTasks);
  $: codexTaskRecent=chooseProviderRecent(taskRecent("codex",avatarTasks),codexSessionRecent);
  $: claudeRecent=selectedCollaboration?prioritizeCollaborationStatus(collaborationRecent.claude,claudeTaskRecent):claudeTaskRecent;
  $: codexRecent=selectedCollaboration?prioritizeCollaborationStatus(collaborationRecent.codex,codexTaskRecent):codexTaskRecent;
  $: grokRecent=selectedCollaboration?prioritizeCollaborationStatus(collaborationRecent.grok,taskRecent("grok",avatarTasks)):taskRecent("grok",avatarTasks);
  $: deepseekRecent=taskRecent("deepseek",avatarTasks);
  $: ollamaRecent=taskRecent("ollama",avatarTasks);
  $: antigravityRecent=taskRecent("antigravity",avatarTasks);
  $: collaborationStreamOwners=selectedCollaboration?Object.fromEntries(conversationProviders.map(provider=>[provider,activeAgentStatus(collaborationRecent[provider])])):{};
  $: avatarCompleted={codex:recentTerminalSessions(avatarTasks,"codex"),claude:recentTerminalSessions(avatarTasks,"claude"),antigravity:recentTerminalSessions(avatarTasks,"antigravity"),deepseek:recentTerminalSessions(avatarTasks,"deepseek"),ollama:recentTerminalSessions(avatarTasks,"ollama"),grok:recentTerminalSessions(avatarTasks,"grok")};
  $: avatarActive={codex:activeSessions(avatarTasks,"codex"),claude:activeSessions(avatarTasks,"claude"),antigravity:activeSessions(avatarTasks,"antigravity"),deepseek:activeSessions(avatarTasks,"deepseek"),ollama:activeSessions(avatarTasks,"ollama"),grok:activeSessions(avatarTasks,"grok")};
  const projectName = (id:string) => projects.find((item) => item.id === id)?.name ?? id;
  const projectLabel = (task:Task) => task.projectId.startsWith("dir:") ? (task.cwd ? `…/${task.cwd.split("/").filter(Boolean).slice(-1)[0]}` : $t("workspace.localFolder")) : projectName(task.projectId);
  const collaborationModeLabel=(item:any)=>$t(item.mode==="debate"?"collaboration.mode.conversationShort":item.mode==="parallel"?"collaboration.mode.independentReview":item.mode==="review"?(item.metadata?.reviewDepth?"collaboration.mode.crossReview":"collaboration.mode.legacyReview"):"collaboration.mode.unknown");
  const collaborationPreview=(item:any)=>item.mode==="parallel"?$t("collaboration.preview.independent"):item.mode==="review"?(item.metadata?.reviewDepth?$t("collaboration.preview.crossReview",{depth:item.metadata.reviewDepth==="deep"?$t("collaboration.depth.deepPrefix"):"",count:Number(item.metadata?.reviewExchangeCalls??4)+(item.metadata?.reviewFinalization==="primary"?1:0)}):$t("collaboration.preview.legacyReview")):$t("collaboration.preview.conversation",{flow:$t(item.metadata?.conversationFlow==="guided"?"collaboration.flow.guided":"collaboration.flow.automatic"),round:item.metadata?.currentRound??1,max:item.maxTurnsPerParticipant??"∞"});
  const taskDeleteUnavailableLabel=(task:Task)=>$t(active.has(task.status)?"bulk.cannotDeleteRunning":"bulk.cannotDelete");
  const hostName=(id:string|null|undefined)=>hosts.find(item=>item.id===(id??"local"))?.displayName??(id??"local");
  const workerOnline=(id:string|null|undefined)=>{
    const host=hosts.find(item=>item.id===(id??"local"));
    return host?host.status==="online"||host.status==="connected":null;
  };
  const fileCountsFor=(workspace:Workspace)=>workspaceFileCounts(tasks,workspaces,workspace);
  // Only a size to show; the page works the same without it.
  let reclaimableBytes:Record<string,number>={},reclaimableLoadedAt=0;
  async function loadReclaimable(){if(Date.now()-reclaimableLoadedAt<10*60_000)return;reclaimableLoadedAt=Date.now();try{const state=await api("/api/work-leftovers");reclaimableBytes=Object.fromEntries((state.workspaces??[]).map((item:any)=>[item.workspaceId,Number(item.reclaimableBytes)||0]));}catch{/* shown on a later load */}}
  const gitOverviewForAllSessions=()=>workspaceGitOverview(tasks,workspaces);
  // ---- create panel presentation -------------------------------------------
  // Automation runs most-restrictive first so the irreversible option is never
  // the one a thumb lands on by default.
  const AUTOMATION_ORDER:AutomationLevel[]=["read","confirm","auto","full"];
  const automationLabel=(level:AutomationLevel)=>$t(level==="full"?"permission.fullAccess":level==="auto"?"permission.automatic":level==="confirm"?"permission.confirm":"permission.readOnly");
  const automationDescription=(level:AutomationLevel)=>$t(level==="full"?"permission.fullAccessDescription":level==="auto"?"permission.automaticDescription":level==="confirm"?"permission.confirmDescription":"permission.readOnlyDescription");
  let toneSheetProvider:ProviderId|null=null,toneSheetMode:"conversation"|"review"="conversation";
  function openToneSheet(provider:ProviderId,mode:"conversation"|"review"){toneSheetProvider=provider;toneSheetMode=mode;}
  const tracked=(..._inputs:unknown[])=>true;
  // createAutomationFor/createWorkModeFor read state the template expression
  // never names, so a text node or {#if} built from them kept its first value
  // while the surrounding buttons restyled. Mirror the values into reactive
  // declarations and read those from the markup instead.
  $: createAutomationNow=(createProvider==="codex"?createCodexAutomation:createProvider==="claude"?createClaudeAutomation:createCompatibleAutomation[createProvider as CompatibleExecutionProvider]) as AutomationLevel;
  $: createWorkModeNow=(createProvider==="codex"?createCodexWorkMode:createProvider==="claude"?createClaudeWorkMode:createCompatibleWorkModes[createProvider as CompatibleExecutionProvider]) as WorkMode;
  $: createAutomations=Object.fromEntries(conversationProviders.map(provider=>[provider,
    provider==="codex"?createCodexAutomation:provider==="claude"?createClaudeAutomation:createCompatibleAutomation[provider as CompatibleExecutionProvider]])) as Record<ProviderId,AutomationLevel>;
  $: reviewHasFullAuto=activeReviewParticipants.some(provider=>createAutomations[provider]==="full");
  $: reviewPrimaryReadOnly=createAutomations[createProvider]==="read";
  $: reviewFixesNow=createKind==="review"&&reviewFinalization==="primary"&&reviewApplyFixes&&!reviewPrimaryReadOnly;
  $: reviewCallCountNow=tracked(createKind,reviewDepth,reviewFinalization,reviewEnabled,createProvider)?reviewCallCount():0;
  // Each participant decides on its own whether to keep the global character
  // tone, so the row has to restate that decision after every sheet choice.
  $: conversationToneRows=Object.fromEntries(conversationProviders.map(provider=>{
    const override=conversationTonePresets[provider];
    return[provider,{
      override:Boolean(override),
      name:$t(`character.tone.${override??characterSettings.providers[provider].tonePreset}`),
      scope:$t(override?"conversation.toneOverride":"conversation.toneScopeGlobal")
    }];
  })) as Record<ProviderId,{override:boolean;name:string;scope:string}>;
  $: reviewToneRows=Object.fromEntries(conversationProviders.map(provider=>{
    const override=reviewTonePresets[provider];
    return[provider,{
      override:Boolean(override),
      name:$t(`character.tone.${override??characterSettings.providers[provider].tonePreset}`),
      scope:$t(override?"conversation.toneOverride":"conversation.toneScopeGlobal")
    }];
  })) as Record<ProviderId,{override:boolean;name:string;scope:string}>;
  const createModelsFor=(provider:ProviderId)=>provider==="codex"?availableCodexModels():provider==="claude"?availableClaudeModels():availableCompatibleModels(provider as CompatibleExecutionProvider);
  const createModelFor=(provider:ProviderId)=>provider==="codex"?createModel:provider==="claude"?createClaudeModel:createCompatibleModel(provider as CompatibleExecutionProvider);
  function setCreateModel(value:string){if(createProvider==="codex"){createModel=value;createModelChanged();}else if(createProvider==="claude")createClaudeModel=value;else setCreateCompatibleModel(createProvider as CompatibleExecutionProvider,value);}
  const createEffortsFor=(provider:ProviderId)=>provider==="codex"?(createModelInfo()?.supportedReasoningEfforts??[]):provider==="claude"?claudeEfforts:compatibleEffortOptions(provider as CompatibleExecutionProvider);
  function setCreateEffort(value:string){if(createProvider==="codex")createEffort=value;else if(createProvider==="claude")createClaudeEffort=value;else createCompatibleEfforts={...createCompatibleEfforts,[createProvider]:value};}
  const createHasPriority=()=>createProvider==="codex"?Boolean(createModelInfo()?.serviceTiers?.some((item:any)=>item.id==="priority")):createProvider==="claude"&&claudeFastModeModel(createClaudeModel);
  $: createSelectedTier=createProvider==="claude"?createClaudeTier:createTier;
  // Workspace, device, path, branch and title all derive from createWorkspace.
  $: createLocationGroups=locationGroups(hosts,workspaces);
  $: createSelectedWorkspace=workspaces.find(item=>item.id===createWorkspace)??null;
  $: createLocationBlocked=locationBlock(createSelectedWorkspace,hosts);
  // Offered on the server's folder; a folder on the PC already runs there.
  // A choice counts for its workspace; without one the workspace decides.
  let createPcChoice:Record<string,boolean>={},createPcFolder="",createPcPicked=false,createPcFresh:string|null=null,createPcStays=false,createPcAsked:string|null=null,createAlwaysSaving=false;
  $: alwaysOnPc=$runOnPc?.always??[];
  $: homeOnPc=alwaysOnPc.includes(homeWorkspaceId)&&!runOnPcReason($runOnPc,homeAgent);
  $: createOnPcOffered=createKind==="single"&&Boolean($runOnPc?.device)&&createSelectedWorkspace?.hostId==="local";
  $: createOnPcReason=createOnPcOffered?runOnPcReason($runOnPc,createProvider):null;
  $: createOnPc=createOnPcOffered&&!createOnPcReason&&(createPcChoice[createWorkspace]??alwaysOnPc.includes(createWorkspace));
  $: createPcGoes=createOnPc&&!createPcStays;
  async function saveAlwaysOnPc(always:boolean){
    if(createAlwaysSaving)return;createAlwaysSaving=true;createError="";const id=createWorkspace;
    // Turning it off changes the later sessions; this one still goes where the switch says.
    try{await setAlwaysOnPc(api,id,always);createPcChoice={...createPcChoice,[id]:true};}
    catch(e){createError=e instanceof Error?e.message:String(e);}finally{createAlwaysSaving=false;}
  }
  $: createPlace=createSelectedWorkspace;
  $: createTarget=createPlace?`${createPcGoes?$runOnPc?.device?.name??"PC":hosts.find(item=>item.id===createPlace?.hostId)?.displayName??createPlace.hostId} · ${createPlace.displayName||projectName(createPlace.projectId)}${createPcGoes&&createPcFolder?` - ${createPcFolder}`:""}`:"";
  $: createPriorityAvailable=tracked(createProvider,createModel,createClaudeModel,catalog)?createHasPriority():false;
  $: createPickerEfforts=tracked(createModel,catalog,claudeEfforts,globalModelSettings)?createEffortsFor(createProvider):[];
  // The branch is whatever the workspace is on: the create payload has no
  // branch field, so the composer only shows it.
  const createBranch=()=>{const branch=workspaces.find(item=>item.id===createWorkspace)?.lastGitStatus?.branch;return typeof branch==="string"&&branch?branch:null;};
  $: createBranchName=tracked(createWorkspace,workspaces)?createBranch():null;
  let createPickerModels:Array<{id:string;displayName:string}>;
  $: createPickerModels=tracked(catalog,claudeModels,globalModelCandidates,globalModelSettings,globalModelsLoaded)
    ?createModelsFor(createProvider):[];
  $: createPickedModel=tracked(createModel,createClaudeModel,createDeepseekModel,createGrokModel,createOllamaModel,createAntigravityModel)
    ?createModelFor(createProvider):"";
  $: createPickedModelLabel=compactModelLabel(createPickedModel,createPickerModels,$t("common.default"));
  $: createPickedEffort=createProvider==="codex"?createEffort:createProvider==="claude"?createClaudeEffort:createCompatibleEfforts[createProvider];
  $: createSummaryProviders=createKind==="conversation"?conversationParticipants:activeReviewParticipants;
  $: createSummaryModel=createKind==="single"?createPickedModelLabel:
    $t("rev4Composer.modelCount",{count:createSummaryProviders.length})+" · "+
    (createKind==="conversation"?$t(conversationFlow==="automatic"?"collaboration.flow.automatic":"collaboration.flow.guided"):$t(createKind==="review"?"collaboration.mode.crossReview":"collaboration.mode.independentReview"));

  function setCreateTurns(value:number){debateMaxTurns=Math.min(100,Math.max(1,Math.round(Number.isFinite(value)?value:1)));}
  // Counts choices made by hand, so a dialog that is still loading does not
  // put its own location over the one just picked.
  let createLocationRevision=0;
  // Starting a session again somewhere else: nothing is chosen until the user
  // chooses, so the same wrong place cannot be used twice by accident.
  let createRestartFrom="";
  function setCreateLocation(workspace:Workspace|null){
    createWorkspace=workspace?.id??"";
    if(workspace){createHost=workspace.hostId;createProject=workspace.projectId;}
  }
  function pickCreateWorkspace(id:string){
    const workspace=workspaces.find(item=>item.id===id);
    if(!workspace)return;
    createLocationRevision++;createRestartFrom="";setCreateLocation(workspace);createError="";
  }
  function syncCreateWorkspace(){
    // An empty catalog is one that has not loaded, not a device without folders.
    if(!workspaces.length&&createWorkspace)return;
    if(createRestartFrom){setCreateLocation(null);return;}
    setCreateLocation(resolveLocation(createWorkspace,createHost,workspaces,tasks,rememberedWorkspaces())as Workspace|null);
  }
  // The last check before any request leaves, read from raw state.
  function blockCreateOnLocation(){
    const workspace=workspaces.find(item=>item.id===createWorkspace)??null,reason=locationBlock(workspace,hosts);
    if(!reason&&workspace){setCreateLocation(workspace);return false;}
    createError=reason==="offline"?$t("create.deviceOffline",{device:hostName(workspace?.hostId)}):$t("create.chooseWorkspace");
    return true;
  }
  function syncCodexOptions(){
    const visible=availableCodexModels();if(!visible.length)return;
    const current=visible.find((item:any)=>item.id===createModel),preferred=globalCodexModel;
    const model=current??visible.find((item:any)=>item.id===preferred)??visible.find((item:any)=>item.isDefault)??visible[0];
    const changed=createModel!==model.id;createModel=model.id;
    const preferredEffort=globalCodexEffort;
    if(!model.supportedReasoningEfforts?.some((item:any)=>item.reasoningEffort===createEffort))createEffort=model.supportedReasoningEfforts?.some((item:any)=>item.reasoningEffort===preferredEffort)?preferredEffort:model.defaultReasoningEffort??model.supportedReasoningEfforts?.[0]?.reasoningEffort??"medium";
    if(changed)createTier=globalCodexTier==="priority"&&model.serviceTiers?.some((item:any)=>item.id==="priority")?"priority":null;
    else if(!model.serviceTiers?.some((item:any)=>item.id===createTier))createTier=null;
  }
  function syncGlobalCodexOptions(){
    const visible=availableCodexModels();if(!visible.length)return;
    if(executionDefaultsLoaded&&globalCodexModel&&!visible.some((item:any)=>item.id===globalCodexModel)){globalSaveNotice=$t("settings.executionDefaultsUnavailable");return;}
    const model=visible.find((item:any)=>item.id===globalCodexModel)??visible.find((item:any)=>item.isDefault)??visible[0];
    const changed=globalCodexModel!==model.id;globalCodexModel=model.id;
    if(!model.supportedReasoningEfforts?.some((item:any)=>item.reasoningEffort===globalCodexEffort))globalCodexEffort=model.defaultReasoningEffort??model.supportedReasoningEfforts?.[0]?.reasoningEffort??"medium";
    if(changed||!model.serviceTiers?.some((item:any)=>item.id===globalCodexTier))globalCodexTier=null;
  }
  const conversationCodexModelInfo=()=>allCodexModelOptions().find((item:any)=>item.id===conversationCodexModel&&!item.hidden);
  function syncConversationCodexOptions(){
    const visible=availableCodexModels();if(!visible.length)return;
    const model=visible.find((item:any)=>item.id===conversationCodexModel)??visible.find((item:any)=>item.isDefault)??visible[0];conversationCodexModel=model.id;
    if(!model.supportedReasoningEfforts?.some((item:any)=>item.reasoningEffort===conversationCodexEffort))conversationCodexEffort=model.defaultReasoningEffort??model.supportedReasoningEfforts?.[0]?.reasoningEffort??"medium";
  }
  function conversationCodexModelChanged(){syncConversationCodexOptions();}
  function syncConversationClaudeOptions(){
    const models=availableClaudeModels();if(models.length&&!models.some(item=>item.id===conversationClaudeModel))conversationClaudeModel=models[0].id;
    if(claudeEfforts.length&&!claudeEfforts.some(item=>item.id===conversationClaudeEffort))conversationClaudeEffort=claudeEfforts.find(item=>item.id==="default")?.id??claudeEfforts[0].id;
  }
  function syncConversationCompatibleOptions(){for(const provider of compatibleProviders){const models=availableCompatibleModels(provider),efforts=compatibleEffortOptions(provider);if(models.length&&!models.some(item=>item.id===conversationCompatibleModels[provider]))conversationCompatibleModels={...conversationCompatibleModels,[provider]:models[0].id};if(efforts.length&&!efforts.some(item=>item.id===conversationCompatibleEfforts[provider]))conversationCompatibleEfforts={...conversationCompatibleEfforts,[provider]:"default"};}}
  function syncAllGlobalModelChoices(){syncGlobalCodexOptions();syncCodexOptions();syncConversationCodexOptions();syncConversationClaudeOptions();syncConversationCompatibleOptions();const claude=availableClaudeModels(),codex=availableCodexModels();if(claude.length&&!claude.some(item=>item.id===globalClaudeModel)){if(executionDefaultsLoaded&&globalClaudeModel)globalSaveNotice=$t("settings.executionDefaultsUnavailable");else globalClaudeModel=claude[0].id;}if(claude.length&&!claude.some(item=>item.id===createClaudeModel))createClaudeModel=globalClaudeModel;for(const provider of compatibleProviders){const efforts=compatibleEffortOptions(provider);if(efforts.length&&!efforts.some(item=>item.id===globalCompatibleEfforts[provider]))globalCompatibleEfforts={...globalCompatibleEfforts,[provider]:"default"};if(efforts.length&&!efforts.some(item=>item.id===createCompatibleEfforts[provider]))createCompatibleEfforts={...createCompatibleEfforts,[provider]:globalCompatibleEfforts[provider]};const models=availableCompatibleModels(provider);if(models.length&&!models.some(item=>item.id===globalCompatibleModels[provider]))globalCompatibleModels={...globalCompatibleModels,[provider]:models[0].id};const selected=createCompatibleModel(provider);if(models.length&&!models.some(item=>item.id===selected))setCreateCompatibleModel(provider,globalCompatibleModels[provider]);}if(claudeEfforts.length&&!claudeEfforts.some(item=>item.id===globalClaudeEffort))globalClaudeEffort=claudeEfforts.find(item=>item.id==="default")?.id??claudeEfforts[0].id;if(claude.length&&!claude.some(item=>item.id===delegationSettings.claude.model))delegationSettings={...delegationSettings,claude:{...delegationSettings.claude,model:claude[0].id}};if(codex.length&&!codex.some((item:any)=>item.id===delegationSettings.codex.model))setDelegationCodexModel(codex.find((item:any)=>item.isDefault)?.id??codex[0].id);}
  function applyGlobalDefaultsToCreate(){
    createModel=globalCodexModel;createEffort=globalCodexEffort;createTier=globalCodexTier;createCodexWorkMode=globalCodexWorkMode;createCodexAutomation=globalCodexAutomation;createPermission=permissionForAutomation("codex",createCodexAutomation);
    createClaudeModel=globalClaudeModel;createClaudeEffort=globalClaudeEffort;createClaudeWorkMode=globalClaudeWorkMode;createClaudeAutomation=globalClaudeAutomation;createClaudePermission=permissionForAutomation("claude",createClaudeAutomation);
    createGrokModel=globalCompatibleModels.grok;createAntigravityModel=globalCompatibleModels.antigravity;createDeepseekModel=globalCompatibleModels.deepseek;createOllamaModel=globalCompatibleModels.ollama;createCompatibleEfforts={...globalCompatibleEfforts};createCompatibleWorkModes={...globalCompatibleWorkModes};createCompatibleAutomation={...globalCompatibleAutomation};
    // The saved default may point at a provider that has since been
    // disconnected; fall back to a connected one instead of opening the dialog
    // on an engine that cannot start.
    createProvider=fallbackProvider(globalDefaultProvider,providerConnections);dangerConfirmed=createAutomationFor(createProvider)==="full"&&dangerAcknowledged;
  }
  function applyPlatformDefaults(snapshot:any){
    if(!shouldApplyPlatformAutomationDefault(snapshot?.platform,snapshot?.defaults?.codexAutomation,persistedCodexAutomation)||snapshot?.defaults?.codexAutomation!==platformAutomationDefault("codex","win32"))return;
    globalCodexAutomation="confirm";
    createCodexAutomation="confirm";
    createPermission=permissionForAutomation("codex","confirm");
  }
  let hostDataLoadPromise:Promise<void>|null=null;
  let workspaceCatalogLoadPromise:Promise<Workspace[]>|null=null;
  async function loadWorkspaceCatalog(){
    if(workspaceCatalogLoadPromise)return workspaceCatalogLoadPromise;
    workspaceCatalogLoadPromise=(async()=>{
      const data=await api("/api/workspaces",{}, {caller:"App.loadWorkspaceCatalog"});
      if(!Array.isArray(data?.workspaces))throw new Error("Workspace catalog response is invalid.");
      return mergeWorkspaceRecords(data.workspaces as Workspace[]);
    })();
    try{return await workspaceCatalogLoadPromise;}finally{workspaceCatalogLoadPromise=null;}
  }
  function applyWorkspaceCatalog(catalog:Workspace[]){
    void loadReclaimable();
    workspaces=catalog;
    syncCreateWorkspace();
    if(taskSettingsOpen)syncEditWorkspace();
  }
  // The settings page reloads the catalog after every change it makes; the
  // rest of the app follows without a page refresh.
  function applySettingsCatalog(catalog:{hosts?:any[];workspaces?:any[];projects?:any[]}){
    if(catalog.hosts)hosts=catalog.hosts;
    if(catalog.projects)projects=catalog.projects;
    if(catalog.workspaces)applyWorkspaceCatalog(mergeWorkspaceRecords(catalog.workspaces as Workspace[]));
  }
  async function loadHostData(){
    if(hostDataLoadPromise)return hostDataLoadPromise;
    hostDataLoadPromise=(async()=>{
      let locations:any;
      try{locations=await api("/api/location-options");}
      catch{const[p,w]=await Promise.all([api("/api/projects"),api("/api/workspaces")]);locations={projects:p.projects,workspaces:w.workspaces};}
      const[c,h]=await Promise.all([api("/api/providers/codex/models").catch(()=>({catalog})),api("/api/hosts").catch(()=>({hosts}))]);
      projects=locations.projects??[];catalog=c.catalog??catalog;hosts=h.hosts??hosts;applyWorkspaceCatalog(mergeWorkspaceRecords(locations.workspaces??[]));
      if(!projects.some(item=>item.id===createProject&&item.enabled))createProject=projects.find(item=>item.enabled)?.id??"";
      syncCodexOptions();syncConversationCodexOptions();syncConversationClaudeOptions();syncCreateWorkspace();if(taskSettingsOpen)syncEditWorkspace();
    })();
    try{await hostDataLoadPromise;}finally{hostDataLoadPromise=null;}
  }
  async function loadCreateLocations(){
    createLocationLoading=true;createLocationError="";
    try{await loadHostData();syncCreateWorkspace();}
    catch(value){createLocationError=value instanceof Error?value.message:String(value);}
    finally{createLocationLoading=false;}
  }
  async function openCreate(restartFrom=""){
    if(createOpening){createOpen=true;return;}
    createRestartFrom=restartFrom;
    applyGlobalDefaultsToCreate();
    createGoogleSearchMode="off";
    applyCreateDefaultsForTab(engine);conversationTurnLength="rich";createError="";
    if(isAuthProvider(createProvider)&&accountFor(createProvider)?.state==="connected"){const next={...authFeedback};delete next[createProvider];authFeedback=next;}
    const locationLoad=loadCreateLocations();
    createOpen=true;
    createOpening=true;
    try{
      // Connection state gates every engine choice below, so refresh it with
      // the rest of the dialog data instead of letting the chips flip after the
      // spinner clears.
      await Promise.allSettled([locationLoad,loadAntigravityExecutionSettings(),loadGlobalModelSettings(true),loadClaudeModelCatalog(),loadPromptPresetSettings()]);
      syncAllGlobalModelChoices();syncCreateWorkspace();
      const availability=providerAvailability<ProviderId>(conversationProviders,providerAccounts,providerAccountsLoaded);
      createProvider=fallbackProvider(createProvider,availability);reconcileProviderSelections(availability);
    }finally{createOpening=false;}
  }
  async function openQuickCreate(){await openCreate();chooseCreateKind("single");chooseCreateAutomation("codex","auto");chooseCreateAutomation("claude","auto");}
  async function openOverviewCreate(provider:"codex"|"claude"){await openCreate();chooseCreateKind("single");createProvider=fallbackProvider(provider,providerConnections);}
  // The combinations actually used in recent sessions, most used first. Only
  // models that are still enabled qualify, so a tap always yields a valid pick.
  $: frequentModels=createOpen?frequentModelChoices(tasks):[];
  function frequentModelChoices(rows:Task[]){
    const counts=new Map<string,{provider:ProviderId;model:string;effort:string;label:string;count:number}>();
    for(const task of rows.slice(0,200)){
      const provider=task.provider as ProviderId,model=task.requestedModel;
      if(!model||!creatableProviders.includes(provider))continue;
      const listed=(provider==="codex"?availableCodexModels():provider==="claude"?availableClaudeModels():availableCompatibleModels(provider)) as Array<{id:string;displayName?:string}>,entry=listed.find(item=>item.id===model);
      if(!entry)continue;
      const effort=task.requestedReasoningEffort??"",key=`${provider}:${model}:${effort}`,current=counts.get(key);
      if(current)current.count++;else counts.set(key,{provider,model,effort,label:modelLabel(entry),count:1});
    }
    return[...counts.values()].sort((left,right)=>right.count-left.count).slice(0,4);
  }
  // Home composer. The words typed on the home screen go through the same create
  // form: applied defaults, connection checks and the full-access confirmation
  // all still decide whether the task may start.
  let homePrompt=loadDraft("home"),homeProvider:ProviderId|null=null,homeWorkspace="",homeStarting=false;
  $: saveDraft("home",homePrompt);
  $: saveDraft("create",createPrompt);
  let createDraftChecking=Boolean(createPrompt);
  if(createPrompt)void draftAlreadySent("create").then(sent=>{if(sent)refreshVisibleTaskLists();}).finally(()=>{createDraftChecking=false;});
  if(homePrompt)void draftAlreadySent("home").then(sent=>{if(sent)refreshVisibleTaskLists();});
  $: homeAgent=homeProvider&&providerConnected(providerConnections,homeProvider)?homeProvider:fallbackProvider(globalDefaultProvider,providerConnections);
  $: homeWorkspaceId=workspaces.some(item=>item.id===homeWorkspace)?homeWorkspace:(newestSessionWorkspace(tasks,workspaces)||workspaces[0]?.id||"");
  $: homeModelLabel=(()=>{
    const model=homeAgent==="codex"?globalCodexModel:homeAgent==="claude"?globalClaudeModel:globalCompatibleModels[homeAgent as keyof typeof globalCompatibleModels];
    const effort=homeAgent==="codex"?globalCodexEffort:homeAgent==="claude"?globalClaudeEffort:globalCompatibleEfforts[homeAgent as keyof typeof globalCompatibleEfforts];
    const label=compactModelLabel(model,composerModelCatalog,$t("common.default"));
    return effort&&effort!=="default"?`${label} · ${effortLabel(effort)}`:label;
  })();
  function newestSessionWorkspace(rows:Task[],known:Workspace[]){
    let latest:Task|null=null;
    for(const task of rows)if(task.workspaceId&&known.some(item=>item.id===task.workspaceId)&&(!latest||task.updatedAt>latest.updatedAt))latest=task;
    return latest?.workspaceId??"";
  }
  async function openCreateFromHome(start:boolean){
    if(homeStarting||createOpening)return;
    const text=homePrompt.trim(),workspace=workspaces.find(item=>item.id===homeWorkspaceId),agent=homeAgent;
    const existingDraft=createPrompt;
    if(!start&&text&&existingDraft.trim()&&existingDraft.trim()!==text&&!confirm($t("home.replaceCreateDraft")))return;
    homeStarting=start;
    try{
      if(workspace)setCreateLocation(workspace);
      const revision=createLocationRevision;
      await openCreate();
      chooseCreateKind("single");
      const availability=liveProviderAvailability();
      const agentConnected=providerConnected(availability,agent);
      if(workspace&&revision===createLocationRevision)setCreateLocation(workspace);
      if(!start){
        createProvider=fallbackProvider(agent,availability);
        if(text){createPrompt=homePrompt;createAttachments=[];homePrompt="";}
        return;
      }
      if(!text)return;
      if(!agentConnected){
        createOpen=false;
        error=$t("home.providerDisconnected",{provider:providerDisplayName(agent)});
        return;
      }
      createProvider=agent;
      await tick();
      if(createPermissionFor(createProvider)===":danger-full-access"&&!dangerConfirmed||isConnectionAuthProvider(createProvider)&&attemptIn(authAttempts,createProvider)||Boolean(createLocationBlocked)||createConnectionBlocked){
        if(!existingDraft.trim()||existingDraft.trim()===text||confirm($t("home.replaceCreateDraft"))){
          createPrompt=homePrompt;createAttachments=[];homePrompt="";
        }else{
          createOpen=false;
        }
        return;
      }
      const started=await createTask({prompt:homePrompt,attachments:[],draftKey:"home"});
      if(started){homePrompt="";}
      else if(!existingDraft.trim()||existingDraft.trim()===text||createPcAsked===homePrompt&&confirm($t("home.replaceCreateDraft"))){createPrompt=homePrompt;createAttachments=[];homePrompt="";}
      else{createOpen=false;error=createError||error;createError="";}
    }finally{homeStarting=false;}
  }
  function homePromptKey(event:KeyboardEvent){if(event.key==="Enter"&&(event.metaKey||event.ctrlKey)&&!event.isComposing){event.preventDefault();void openCreateFromHome(true);}}
  async function openOverviewReview(){await openCreate();chooseReviewKind();}
  async function openCreateInWorkspace(workspace:Workspace){setCreateLocation(workspace);const revision=createLocationRevision;await openCreate();chooseCreateKind("single");if(revision===createLocationRevision)setCreateLocation(workspace);}
  function openOverviewWorker(){globalTab="hosts";openGlobalSettings();}
  async function openVscodeContext(){
    const context=vscodeContextFromLocation(location);
    if(!context)return false;
    history.replaceState(null,"",`${location.pathname}${location.search}`);
    const revision=createLocationRevision;
    await openCreate();
    createKind="single";
    vscodeContext=context;
    createPrompt=vscodeContextPrompt(context);
    const workspace=matchingVscodeWorkspace(context,workspaces);
    if(workspace){
      if(revision===createLocationRevision)setCreateLocation(workspace);
    }else createError=$t("vscode.workspaceNotFound",{path:context.workspacePath});
    return true;
  }
  async function openSharedTask(){
    const token=new URLSearchParams(location.search).get("share");
    if(!token)return false;
    deepLinkOpening=true;
    try{
      const payload=await api(`/api/share-target/${encodeURIComponent(token)}`,{}, {caller:"App.shareTarget"});
      history.replaceState(null,"",location.pathname);
      await openCreate();
      createKind="single";createPrompt=sharedTaskPrompt(payload);
      createAttachments=Array.isArray(payload.files)?payload.files.filter((item:any)=>item&&typeof item.path==="string"&&typeof item.name==="string"&&Number.isFinite(Number(item.size))).slice(0,5):[];
      return true;
    }catch(value){
      history.replaceState(null,"",location.pathname);
      error=value instanceof Error?value.message:String(value);
      return false;
    }finally{deepLinkOpening=false;}
  }
  function retryTaskAfterAuth(task:Task){openCreate();createKind="single";createProvider=fallbackProvider(task.provider,providerConnections);setCreateLocation(workspaces.find(item=>item.id===task.workspaceId)??null);if(!createWorkspace)createHost=task.executionHostId??"local";createPrompt=task.prompt??"";}
  async function restartElsewhere(target:SessionMenuTarget){
    if(createOpening)return;
    error="";
    try{
      const first=firstTurn(tasks,target),taskId=first?.id??target.taskId,data=taskId?await api(`/api/tasks/${target.provider}/${encodeURIComponent(taskId)}`):null;
      const source=data?.task as Task|undefined,request=(source?.prompt||first?.prompt||"").trim();
      if(!request){error=$t("session.restartNoRequest");return;}
      if(createPrompt.trim()&&createPrompt.trim()!==request&&!confirm($t("session.restartReplaceDraft")))return;
      const workspace=workspaces.find(item=>item.id===(source?.workspaceId??target.workspaceId));
      createPrompt=request;
      await openCreate([hostName(source?.executionHostId??target.executionHostId),workspace?.displayName].filter(Boolean).join(" · "));
      if(!createOpen)return;
      chooseCreateKind("single");createProvider=fallbackProvider(target.provider as ProviderId,providerConnections);
      const model=source?.requestedModel,effort=source?.requestedReasoningEffort;
      if(createProvider===target.provider&&model){
        await tick();
        if(createPickerModels.some(item=>item.id===model)){setCreateModel(model);if(effort)setCreateEffort(effort);}
      }
      await tick();document.getElementById("create-workspace")?.focus();
    }catch(value){error=value instanceof Error?value.message:String(value);}
  }
  // The session menu works the same from the open session and from any list row.
  let sessionDeletion:ReturnType<typeof SessionDeletion>|null=null,rowMenu:ReturnType<typeof Menu>|null=null;
  let rowMenuEntry:BrowserListItem|null=null,rowMenuTarget:SessionMenuTarget|null=null;
  const sessionHasMoved=(target:Pick<SessionMenuTarget,"provider"|"taskId"|"threadId">)=>tasks.some(item=>sameSession({provider:item.provider,taskId:item.id,threadId:item.threadId},target)&&Boolean(item.metadata?.movedFrom));
  const taskMenuTarget=(task:Task):SessionMenuTarget=>({provider:task.provider,taskId:task.id,threadId:task.threadId??null,title:task.title,status:task.status,executionHostId:task.executionHostId??null,workspaceId:task.workspaceId??null,moved:Boolean(task.metadata?.movedFrom)||sessionHasMoved({provider:task.provider,taskId:task.id,threadId:task.threadId??null})});
  const localCodexSession=(task:Task)=>task.provider==="codex"&&Boolean(task.threadId)&&(!task.executionHostId||task.executionHostId==="local");
  function openRowMenu(entry:BrowserListItem,point:MenuPoint){rowMenuEntry=entry;rowMenuTarget=entry.kind==="task"?taskMenuTarget(entry.task):null;rowMenu?.openAt(point);}
  function openCodexRowMenu(target:SessionMenuTarget,point:MenuPoint){
    const task=tasks.find(item=>sameSession({provider:item.provider,taskId:item.id,threadId:item.threadId},target));
    rowMenuEntry=task?{kind:"task",id:task.id,updatedAt:task.updatedAt,task:latestThreadMember(tasks,task)} as BrowserListItem:null;rowMenuTarget={...target,moved:Boolean(target.moved)||sessionHasMoved(target)};rowMenu?.openAt(point);
  }
  // Fork, handoff and review belong to an open session, so its row opens it first.
  async function rowMenuAction(kind:"fork"|"handoff"|"assist"|"board"){
    const entry=rowMenuEntry;if(entry?.kind!=="task")return;
    await openFromSessionPanel(entry);await tick();
    if(localCodexSession(entry.task)){if(kind!=="board"&&codexDetailOpen)codexRef?.runSessionAction(kind);return;}
    if(!selected||taskSessionKey(selected)!==taskSessionKey(entry.task))return;
    if(kind==="fork")await action("fork");else if(kind==="handoff")handoffOpen=true;else if(kind==="assist")openAssist();else await openOrPromoteSelectedBoard();
  }
  function sessionDeleted(target:SessionMenuTarget){
    const openKey=sessionPanelCurrent,key=target.threadId?`${target.provider}:${target.threadId}`:target.taskId;
    if(target.threadId)taskState.removeSession(target.provider,target.threadId);else if(target.taskId)taskState.remove(target.taskId);
    codexRef?.forgetSession(target);
    if(openKey===key||codexDetailOpen&&codexRef?.showsSession(target))closeCurrentDetail();
    void refresh(true);
  }
  function sessionRestored(){void refresh();void codexRef?.refreshSessions();}
  function deleteConversation(item:Collaboration){conversationBulkSelected=new Map([[item.id,item]]);openConversationBulkDelete();}
  const focusNode = (node:HTMLElement) => { node.focus(); };
  const defaultSettingsSignature=()=>JSON.stringify({globalDefaultProvider,globalCodexModel,globalCodexEffort,globalCodexTier,globalCodexWorkMode,globalCodexAutomation,globalClaudeModel,globalClaudeEffort,globalClaudeWorkMode,globalClaudeAutomation,globalCompatibleModels,globalCompatibleEfforts,globalCompatibleWorkModes,globalCompatibleAutomation,delegationSettings,globalModelSettings,allowPaidCredits,claudeSwitchModelsOnFlag,antigravityExecution});
  const displaySettingsSignature=()=>JSON.stringify({theme,palette,skin,sessionTextSize,conversationTextSize,codexAvatar,showAvatars,showSpeech,collapseCompleted,notifications,vibration,rememberLast,enterToSend,avatarAutoCollapse,avatarCollapseDelayMs,scrollAutoSwitch,immersiveScroll,hideLocalPaths,pushPreferences});
  const characterSettingsSignature=()=>JSON.stringify(characterSettings);
  const defaultsDirty=()=>Boolean(globalBaseline.defaults)&&globalBaseline.defaults!==defaultSettingsSignature();
  const charactersDirty=()=>Boolean(globalBaseline.characters)&&globalBaseline.characters!==characterSettingsSignature();
  const displayDirty=()=>Boolean(globalBaseline.display)&&globalBaseline.display!==displaySettingsSignature();
  const globalTabDirty=(tab:GlobalTab)=>tab==="policy"?defaultsDirty():isProviderPage(tab)?defaultsDirty()||charactersDirty():tab==="general"||tab==="notifications"?displayDirty():false;
  const globalDirty=()=>defaultsDirty()||charactersDirty()||displayDirty();
  const settingsChangeCount=()=>countSettingChanges(globalBaseline,{defaults:defaultSettingsSignature(),characters:characterSettingsSignature(),display:displaySettingsSignature()});
  const settingsDirtyPages=()=>new Set<SettingsPageId>((["general","notifications","policy","provider-claude","provider-codex","provider-antigravity","provider-grok","provider-deepseek","provider-ollama"] as SettingsPageId[]).filter(globalTabDirty));
  const settingsPageUsesSaveBar=(tab:GlobalTab)=>tab==="general"||tab==="notifications"||tab==="policy"||isProviderPage(tab);
  const settingsProviderStates=()=>Object.fromEntries(providerAccounts.map(item=>[item.provider,item.state])) as Partial<Record<ProviderId,"connected"|"disconnected"|"unknown"|"unavailable">>;
  function revertGlobalSettings(){restoreGlobalBaseline();globalSaveNotice="";}
  function captureGlobalBaseline(){globalBaseline={defaults:defaultSettingsSignature(),characters:characterSettingsSignature(),display:displaySettingsSignature()};}
  function restoreGlobalBaseline(){
    try{const value=JSON.parse(globalBaseline.defaults);globalDefaultProvider=value.globalDefaultProvider;globalCodexModel=value.globalCodexModel;globalCodexEffort=value.globalCodexEffort;globalCodexTier=value.globalCodexTier;globalCodexWorkMode=value.globalCodexWorkMode;globalCodexAutomation=value.globalCodexAutomation;globalClaudeModel=value.globalClaudeModel;globalClaudeEffort=value.globalClaudeEffort;globalClaudeWorkMode=value.globalClaudeWorkMode;globalClaudeAutomation=value.globalClaudeAutomation;globalCompatibleModels=value.globalCompatibleModels??globalCompatibleModels;globalCompatibleEfforts=value.globalCompatibleEfforts??globalCompatibleEfforts;globalCompatibleWorkModes=value.globalCompatibleWorkModes??globalCompatibleWorkModes;globalCompatibleAutomation=value.globalCompatibleAutomation??globalCompatibleAutomation;delegationSettings=value.delegationSettings??delegationSettings;globalModelSettings=value.globalModelSettings??globalModelSettings;allowPaidCredits=value.allowPaidCredits===true;claudeSwitchModelsOnFlag=value.claudeSwitchModelsOnFlag!==false;antigravityExecution=structuredClone(value.antigravityExecution??antigravityExecution);}catch{}
    try{characterSettings=JSON.parse(globalBaseline.characters);avatarDisplayMode.set(characterSettings.avatarDisplay);}catch{}
    try{const value=JSON.parse(globalBaseline.display);applyTheme(value.theme);applyPalette(normalizePalette(value.palette));applySkin(normalizeSkin(value.skin));applySessionTextSize(normalizeTextSize(value.sessionTextSize));applyConversationTextSize(normalizeTextSize(value.conversationTextSize));codexAvatar=value.codexAvatar;showAvatars=value.showAvatars;showSpeech=value.showSpeech;collapseCompleted=value.collapseCompleted;notifications=value.notifications;vibration=value.vibration;rememberLast=value.rememberLast;enterToSend=value.enterToSend;avatarAutoCollapse=value.avatarAutoCollapse;avatarCollapseDelayMs=value.avatarCollapseDelayMs;scrollAutoSwitch=value.scrollAutoSwitch;immersiveScroll=value.immersiveScroll!==false;hideLocalPaths=value.hideLocalPaths===true;pushPreferences=value.pushPreferences;}catch{}
  }
  async function loadCharacterSettings(){if(charactersLoading)return;const wasClean=!globalBaseline.characters||globalBaseline.characters===characterSettingsSignature();charactersLoading=true;try{const[data,emotionData]=await Promise.all([api("/api/system-settings/characters"),api("/api/emotion").catch(()=>null)]);const loaded=data.settings??structuredClone(DEFAULT_CHARACTERS);if(emotionData?.outfitsByProvider&&typeof emotionData.outfitsByProvider==="object")providerOutfits={...providerOutfits,...emotionData.outfitsByProvider};const providers={...DEFAULT_CHARACTERS.providers,...loaded.providers};for(const provider of ["codex","claude","grok","antigravity","deepseek","ollama"] as ProviderId[]){const choices=providerOutfits[provider],saved=String(providers[provider]?.avatarOutfit??"");providers[provider]={...providers[provider],avatarOutfit:choices.includes(saved)?saved:choices[0]};}characterSettings={...loaded,avatarDisplay:loaded.avatarDisplay??"character",providers};avatarDisplayMode.set(characterSettings.avatarDisplay);charactersLoaded=true;if(wasClean)globalBaseline.characters=characterSettingsSignature();}catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}finally{charactersLoading=false;}}
  async function loadDelegationSettings(){if(delegationLoading)return;const wasClean=!globalBaseline.defaults||globalBaseline.defaults===defaultSettingsSignature();delegationLoading=true;try{const data=await api("/api/system-settings/delegation"),settings=data.settings??DEFAULT_DELEGATION_SETTINGS;delegationSettings=structuredClone(settings);if(wasClean){const compatible=compatibleUiFromDelegation(delegationSettings,globalCompatibleModels,globalCompatibleEfforts);globalCompatibleModels=compatible.models;globalCompatibleEfforts=compatible.efforts;}delegationLoaded=true;if(wasClean)globalBaseline.defaults=defaultSettingsSignature();}catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}finally{delegationLoading=false;}}
  async function loadGlobalModelSettings(snapshot=false){
    if(globalModelsLoadPromise)return globalModelsLoadPromise;
    globalModelsLoadPromise=(async()=>{
      const wasClean=!globalBaseline.defaults||globalBaseline.defaults===defaultSettingsSignature();globalModelsLoading=true;
      try{const data=await api(`/api/system-settings/models${snapshot?"?snapshot=true":""}`);globalModelSettings=normalizeGlobalModelSettings(data.settings);globalModelCandidates=normalizeModelCandidates(data.candidates);globalModelsLoaded=true;const requestedCodex=globalCodexModel,requestedClaude=globalClaudeModel;syncAllGlobalModelChoices();if(executionDefaultsLoaded){globalCodexModel=requestedCodex;globalClaudeModel=requestedClaude;if((requestedCodex&&!globalModelSettings.codex.models.some(item=>item.id===requestedCodex))||(requestedClaude&&!globalModelSettings.claude.models.some(item=>item.id===requestedClaude)))globalSaveNotice=$t("settings.executionDefaultsUnavailable");}if(wasClean)globalBaseline.defaults=defaultSettingsSignature();}
      catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}
      finally{globalModelsLoading=false;}
    })();
    try{await globalModelsLoadPromise;}finally{globalModelsLoadPromise=null;}
  }
  async function loadCreditUsageSettings(){if(creditUsageLoading)return;const wasClean=!globalBaseline.defaults||globalBaseline.defaults===defaultSettingsSignature();creditUsageLoading=true;try{const data=await api("/api/system-settings/credit-usage");allowPaidCredits=data.settings?.allowPaidCredits===true;creditUsageLoaded=true;if(wasClean)globalBaseline.defaults=defaultSettingsSignature();}catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}finally{creditUsageLoading=false;}}
  async function loadClaudeExecutionSettings(){if(claudeExecutionLoading)return;const wasClean=!globalBaseline.defaults||globalBaseline.defaults===defaultSettingsSignature();claudeExecutionLoading=true;try{const data=await api("/api/system-settings/claude-execution");claudeSwitchModelsOnFlag=data.settings?.switchModelsOnFlag!==false;claudeExecutionLoaded=true;if(wasClean)globalBaseline.defaults=defaultSettingsSignature();}catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}finally{claudeExecutionLoading=false;}}
  async function loadAntigravityExecutionSettings(){if(antigravityExecutionLoading)return;const wasClean=!globalBaseline.defaults||globalBaseline.defaults===defaultSettingsSignature();antigravityExecutionLoading=true;try{const data=await api("/api/system-settings/antigravity-execution");antigravityExecution=structuredClone(data.settings??DEFAULT_ANTIGRAVITY_EXECUTION);antigravityExecutionLoaded=true;if(wasClean)globalBaseline.defaults=defaultSettingsSignature();}catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}finally{antigravityExecutionLoading=false;}}
  async function uploadAntigravityCredentials(event:Event){const input=event.currentTarget as HTMLInputElement,file=input.files?.[0];input.value="";if(!file)return;antigravityCredentialNotice="";if(file.size<1||file.size>1024*1024){antigravityCredentialNotice=$t("antigravityExecution.credentialsSize");return;}antigravityCredentialUploading=true;try{const form=new FormData();form.append("credentials",file,file.name);const response=await fetch(`/api/system-settings/antigravity-execution/credentials?${new URLSearchParams({projectId:antigravityExecution.vertex.projectId,location:antigravityExecution.vertex.location})}`,{method:"POST",headers:{"X-Claudex-Workhouse-Request":"1","Idempotency-Key":uuid(),Accept:"application/json"},body:form}),data=await response.json().catch(()=>({}));if(!response.ok)throw responseFailure(response,data);antigravityExecution=structuredClone(data.settings);antigravityExecutionLoaded=true;antigravityCredentialNotice=$t("antigravityExecution.credentialsUploaded",{type:data.credential?.type??"Google"});await testAntigravityExecution();}catch(e){antigravityCredentialNotice=e instanceof Error?e.message:String(e);}finally{antigravityCredentialUploading=false;}}
  function applyAntigravityCatalog(data:any){const candidates=structuredClone(data.candidates?.antigravity??[]);globalModelCandidates={...globalModelCandidates,antigravity:candidates};const ids=new Set(candidates.map((item:GlobalModelEntry)=>item.id));let models=globalModelSettings.antigravity.models.filter(item=>ids.has(item.id));if(!models.length)models=structuredClone(data.settings?.antigravity?.models??candidates.slice(0,1));globalModelSettings={...globalModelSettings,antigravity:{models}};if(models.length&&!models.some(item=>item.id===globalCompatibleModels.antigravity))globalCompatibleModels={...globalCompatibleModels,antigravity:models[0].id};syncAllGlobalModelChoices();}
  async function testAntigravityExecution(){if(antigravityExecutionTesting)return;antigravityExecutionTesting=true;antigravityExecutionNotice="";try{await api("/api/system-settings/antigravity-execution",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(antigravityExecution)});const result=await api("/api/system-settings/antigravity-execution/test",{method:"POST",headers:{"Idempotency-Key":uuid()}});await loadProviderAccounts(true);geminiCliReadiness=result.geminiCli??null;if(!result.ok)throw new Error(result.error||$t("antigravityExecution.testFailed"));applyAntigravityCatalog(await api("/api/system-settings/models"));antigravityExecutionLoaded=true;geminiCliReadiness=result.geminiCli??null;antigravityExecutionNotice=$t("antigravityExecution.testSuccess",{count:result.models});}catch(e){antigravityExecutionNotice=e instanceof Error?e.message:String(e);}finally{antigravityExecutionTesting=false;}}
  async function loadPathDisplay(){const wasClean=!globalBaseline.display||globalBaseline.display===displaySettingsSignature();try{const data=await api("/api/system-settings/path-display");hideLocalPaths=data.hideLocalPaths===true;if(wasClean)globalBaseline.display=displaySettingsSignature();}catch{/* Keep the last local display preference if the server is temporarily unavailable. */}}
  function selectGlobalTab(tab:GlobalTab){globalTab=tab;localStorage.setItem("deck-global-settings-tab",tab);
    if(tab==="policy"||isProviderPage(tab)){void loadGlobalModelSettings();void loadDelegationSettings();void loadCreditUsageSettings();void loadClaudeExecutionSettings();void loadAntigravityExecutionSettings();}
    if(isProviderPage(tab)){void loadProviderAccounts();void loadCompatibleProviderSettings();void loadCharacterSettings();void loadRuntimes();void loadClaudeModelCatalog();}
    else if(tab==="hosts"||tab==="workspace")void loadHostData();
    else if(tab==="system"){void loadRuntimes();void loadApplicationUpdate();void loadSetupPreferences();}
    else if(tab==="general")void loadPathDisplay();}
  function openProviderSettings(provider:ProviderId,tab:ProviderTab="defaults"){providerSettingsTab=tab;globalTab=providerPage(provider);openGlobalSettings();}
  // "다시 연결" on an agent page: the same login method the connection card
  // offers first, so the header button never differs from the card.
  function reconnectProvider(provider:ProviderId){if(provider==="codex")void startProviderLogin("codex","device");else if(provider==="claude")void startProviderLogin("claude","subscription");else if(provider==="grok")void startProviderLogin("grok","device");else if(provider==="antigravity")void startProviderLogin("antigravity",antigravityUsesVertex?"google-cloud":"google-oauth");}
  $: localStorage.setItem("deck-storage-settings-tab",storageTab);
  function resumeSetup(){if(resumeSetupAfterSettings){resumeSetupAfterSettings=false;setupRequired=true;}}
  async function loadSetupPreferences(){try{const data=await api("/api/system-settings/setup");setupShowOnStartup=data.preferences?.showOnStartup!==false;}catch(value){setupPreferenceNotice=value instanceof Error?value.message:String(value);}}
  async function setSetupStartupVisibility(showOnStartup:boolean){if(setupPreferenceBusy)return;setupShowOnStartup=showOnStartup;setupPreferenceBusy=true;setupPreferenceNotice="";try{const data=await api("/api/system-settings/setup",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({version:1,showOnStartup})});setupShowOnStartup=data.preferences.showOnStartup;setupPreferenceNotice=$t(showOnStartup?"setup.autoShowEnabled":"setup.autoShowDisabled");}catch(value){setupShowOnStartup=!showOnStartup;setupPreferenceNotice=value instanceof Error?value.message:String(value);}finally{setupPreferenceBusy=false;}}
  function reopenSetup(){globalOpen=false;resumeSetupAfterSettings=false;setupRequired=true;}
  function dismissSetup(){setupRequired=false;resumeSetupAfterSettings=false;setupShowOnStartup=false;void setSetupStartupVisibility(false);}
  function closeGlobalSettings(){if(globalDirty()){settingsClosePrompt=true;return false;}globalOpen=false;resumeSetup();return true;}
  function discardAndCloseGlobalSettings(){restoreGlobalBaseline();settingsClosePrompt=false;globalOpen=false;resumeSetup();}
  async function saveAndCloseGlobalSettings(){if(await saveGlobalSettings()){settingsClosePrompt=false;globalOpen=false;resumeSetup();}}
  function updateCharacter(provider:ProviderId,patch:Partial<CharacterSettings["providers"]["codex"]>){characterSettings={...characterSettings,providers:{...characterSettings.providers,[provider]:{...characterSettings.providers[provider],...patch}}};}
  function updateAvatarDisplay(value:CharacterSettings["avatarDisplay"]){characterSettings={...characterSettings,avatarDisplay:value};avatarDisplayMode.set(value);}
  let executionDefaultsLoaded=false,executionDefaultsUpdatedAt:string|null=null;
  function applyServerExecutionDefaults(data:Record<string,any>){
    globalDefaultProvider=data.defaultProvider??globalDefaultProvider;
    globalCodexModel=data.codexModel??globalCodexModel;globalCodexEffort=data.codexEffort??globalCodexEffort;
    if(Object.hasOwn(data,"codexTier"))globalCodexTier=data.codexTier;
    globalCodexWorkMode=data.codexWorkMode??globalCodexWorkMode;globalCodexAutomation=data.codexAutomation??globalCodexAutomation;
    globalClaudeModel=data.claudeModel??globalClaudeModel;globalClaudeEffort=data.claudeEffort??globalClaudeEffort;
    globalClaudeWorkMode=data.claudeWorkMode??globalClaudeWorkMode;globalClaudeAutomation=data.claudeAutomation??globalClaudeAutomation;
    for(const provider of compatibleProviders){
      if(data[`${provider}Model`]!==undefined)globalCompatibleModels={...globalCompatibleModels,[provider]:data[`${provider}Model`]};
      if(data[`${provider}Effort`]!==undefined)globalCompatibleEfforts={...globalCompatibleEfforts,[provider]:data[`${provider}Effort`]};
      if(data[`${provider}WorkMode`]!==undefined)globalCompatibleWorkModes={...globalCompatibleWorkModes,[provider]:data[`${provider}WorkMode`]};
      if(data[`${provider}Automation`]!==undefined)globalCompatibleAutomation={...globalCompatibleAutomation,[provider]:data[`${provider}Automation`]};
    }
    showAvatars=data.showAvatars??showAvatars;showSpeech=data.showSpeech??showSpeech;collapseCompleted=data.collapseCompleted??collapseCompleted;
    notifications=data.notifications??notifications;vibration=data.vibration??vibration;rememberLast=data.rememberLast??rememberLast;enterToSend=data.enterToSend??enterToSend;
    avatarAutoCollapse=data.avatarAutoCollapse??avatarAutoCollapse;avatarCollapseDelayMs=data.avatarCollapseDelayMs??avatarCollapseDelayMs;
    scrollAutoSwitch=data.scrollAutoSwitch??scrollAutoSwitch;immersiveScroll=data.immersiveScroll??immersiveScroll;hideLocalPaths=data.hideLocalPaths??hideLocalPaths;
    codexAvatar=data.codexAvatar??codexAvatar;allowPaidCredits=data.allowPaidCredits??allowPaidCredits;
    localStorage.setItem("deck-global-settings",JSON.stringify(data));
  }
  async function loadExecutionDefaults(){
    try{
      let result=await api("/api/system-settings/execution-defaults");
      if(!result.settings&&Object.keys(globalPrefs).length)result=await api("/api/system-settings/execution-defaults",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({settings:globalPrefs,baseUpdatedAt:null,migrate:true})});
      if(result.settings)applyServerExecutionDefaults(result.settings);
      executionDefaultsUpdatedAt=result.updatedAt;executionDefaultsLoaded=true;
    }catch(error){globalSaveNotice=error instanceof Error?error.message:String(error);}
  }
  async function saveGlobalSettings():Promise<boolean>{
    if(globalSaving)return false;
    globalSaveNotice="";
    if(Object.values(characterSettings.providers).some(character=>!character.nickname.trim())){globalSaveNotice=$t("character.nicknameRequired");return false;}
    globalSaving=true;
    // Persist the dedicated global defaults. A stale automation label must
    // never turn a confirmed full-access permission back into workspace mode.
    pushPreferences={...pushPreferences,completed:notifications,vibration};
    try{
      if(!executionDefaultsLoaded)throw new Error($t("settings.executionDefaultsLoadFailed"));
      if(!charactersLoaded)await loadCharacterSettings();
      if(!charactersLoaded)throw new Error(globalSaveNotice||$t("character.loadFailed"));
      if(!delegationLoaded)await loadDelegationSettings();
      if(!delegationLoaded)throw new Error(globalSaveNotice||$t("delegation.loadFailed"));
      if(!globalModelsLoaded)await loadGlobalModelSettings();
      if(!globalModelsLoaded)throw new Error(globalSaveNotice||$t("model.globalLoadFailed"));
      if(!creditUsageLoaded)await loadCreditUsageSettings();
      if(!creditUsageLoaded)throw new Error(globalSaveNotice||$t("billing.loadFailed"));
      if(!claudeExecutionLoaded)await loadClaudeExecutionSettings();
      if(!claudeExecutionLoaded)throw new Error(globalSaveNotice||$t("claudeExecution.loadFailed"));
      if(!antigravityExecutionLoaded)await loadAntigravityExecutionSettings();
      if(!antigravityExecutionLoaded)throw new Error(globalSaveNotice||$t("antigravityExecution.loadFailed"));
      if((globalCodexModel&&!globalModelSettings.codex.models.some(item=>item.id===globalCodexModel))||(globalClaudeModel&&!globalModelSettings.claude.models.some(item=>item.id===globalClaudeModel)))throw new Error($t("settings.executionDefaultsUnavailable"));
      const requestedDefaults=[globalCodexModel,globalClaudeModel];
      syncAllGlobalModelChoices();
      if(requestedDefaults[0]!==globalCodexModel||requestedDefaults[1]!==globalClaudeModel)throw new Error($t("settings.executionDefaultsUnavailable"));
      delegationSettings=compatibleDefaultsFromUi(delegationSettings,globalCompatibleModels,globalCompatibleEfforts);
      const data={defaultProvider:globalDefaultProvider,codexModel:globalCodexModel,codexEffort:globalCodexEffort,codexTier:globalCodexTier,codexPermission:permissionForAutomation("codex",globalCodexAutomation),codexWorkMode:globalCodexWorkMode,codexAutomation:globalCodexAutomation,claudeModel:globalClaudeModel,claudeEffort:globalClaudeEffort,claudePermission:permissionForAutomation("claude",globalClaudeAutomation),claudeWorkMode:globalClaudeWorkMode,claudeAutomation:globalClaudeAutomation,...Object.fromEntries(compatibleProviders.flatMap(provider=>[[`${provider}Model`,globalCompatibleModels[provider]],[`${provider}Effort`,globalCompatibleEfforts[provider]],[`${provider}WorkMode`,globalCompatibleWorkModes[provider]],[`${provider}Automation`,globalCompatibleAutomation[provider]],[`${provider}Permission`,permissionForAutomation(provider,globalCompatibleAutomation[provider])]])),codexAvatar,showAvatars,showSpeech,collapseCompleted,notifications,vibration,rememberLast,enterToSend,avatarAutoCollapse,avatarCollapseDelayMs,scrollAutoSwitch,immersiveScroll,hideLocalPaths,allowPaidCredits};
      // Cache only after the canonical server save succeeds.

      const pendingDelegation=structuredClone(delegationSettings);
      await api("/api/system-settings/antigravity-execution",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(antigravityExecution)});
      const modelResult=await api("/api/system-settings/models",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({settings:globalModelSettings,compatibleDefaults:compatibleDefaultsPayload(pendingDelegation)})});
      // The model endpoint also returns the delegation value that was stored
      // before this save began. Keep the user's pending selection whenever it
      // is still enabled, or a newly selected Opus can revert to the old model.
      if(modelResult.delegation)delegationSettings=reconcileDelegationAfterModelSave(pendingDelegation,modelResult.delegation,modelResult.settings);
      const defaultsResult=await api("/api/system-settings/execution-defaults",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({settings:data,baseUpdatedAt:executionDefaultsUpdatedAt})});
      executionDefaultsUpdatedAt=defaultsResult.updatedAt;
      applyServerExecutionDefaults(defaultsResult.settings);
      delegationSettings=defaultsResult.delegation;
      const writes=[
        {label:$t("settings.notifications"),promise:api("/api/push/preferences",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(pushPreferences)})},
        {label:$t("character.settings"),promise:api("/api/system-settings/characters",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(characterSettings)})},
        {label:$t("delegation.settings"),promise:api("/api/system-settings/delegation",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(delegationSettings)})},
        {label:$t("billing.settings"),promise:api("/api/system-settings/credit-usage",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({version:1,allowPaidCredits})})},
        {label:$t("claudeExecution.settings"),promise:api("/api/system-settings/claude-execution",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({version:1,switchModelsOnFlag:claudeSwitchModelsOnFlag})})},
        {label:$t("display.pathSettings"),promise:api("/api/system-settings/path-display",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({hideLocalPaths})})}
      ];
      const results=await Promise.allSettled(writes.map(item=>item.promise));
      const failures=results.flatMap((result,index)=>result.status==="rejected"?[`${writes[index].label}: ${result.reason instanceof Error?result.reason.message:String(result.reason)}`]:[]);
      if(failures.length)throw new Error(failures.join(" · "));
      // Every settings write above is already durable. Web Push is a browser
      // capability, not a settings store: a permission prompt the user never
      // answers, or an installation without VAPID keys, must not leave the
      // Save button dimmed and the result unreported.
      codexAvatar=characterSettings.providers.codex.avatarOutfit||"Gpt-Sol";
      captureGlobalBaseline();globalSaveNotice=$t("settings.globalSaved");
      // Settings are durable at this point. Release the Save button and any
      // save-and-close flow immediately; browser notification permission is a
      // separate capability that may remain pending while its prompt is open.
      void applyPushPreference(notifications,{enable:enablePush,disable:disablePush}).then(push=>{if(!push.applied)globalSaveNotice=$t("settings.globalSavedPushSkipped");});
      return true;
    }catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);return false;}finally{globalSaving=false;}
  }
  function urlBase64(value:string){const padding="=".repeat((4-value.length%4)%4),base64=(value+padding).replace(/-/g,"+").replace(/_/g,"/");const raw=atob(base64);return Uint8Array.from([...raw].map(char=>char.charCodeAt(0)));}
  async function registerPushSubscription(subscription:PushSubscription){const agentData=(navigator as Navigator&{userAgentData?:{platform?:string}}).userAgentData;await api("/api/push/subscriptions",{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({subscription:subscription.toJSON(),browserLabel:agentData?.platform??navigator.platform??"Browser"})});}
  async function loadPush(){if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){pushState="unsupported";return;}try{const config=await api("/api/push");pushPreferences={...pushPreferences,...config.preferences};notifications=pushPreferences.completed;vibration=pushPreferences.vibration;const registration=await navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"});const subscription=await registration.pushManager.getSubscription();if(subscription)await registerPushSubscription(subscription);pushState=subscription?"subscribed":Notification.permission==="default"?"permission-needed":"disabled";}catch{pushState="failed";}}
  async function enablePush(){if(pushState==="unsupported")return;const permission=Notification.permission==="default"?await Notification.requestPermission():Notification.permission;if(permission!=="granted"){pushState="permission-needed";return;}const config=await api("/api/push"),registration=await navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"});let subscription=await registration.pushManager.getSubscription();if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64(config.publicKey)});await registerPushSubscription(subscription);pushState="subscribed";}
  async function handleCompletionNotificationsChange(event:Event){notifications=(event.currentTarget as HTMLInputElement).checked;if(!notifications)return;try{await enablePush();}catch{pushState="failed";}}
  async function disablePush(){if(!("serviceWorker" in navigator))return;const registration=await navigator.serviceWorker.getRegistration("/sw.js"),subscription=await registration?.pushManager.getSubscription();if(subscription){await api("/api/push/unsubscribe",{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({endpoint:subscription.endpoint})});await subscription.unsubscribe();}pushState="disabled";}
  async function disableAllPush(){if(!confirm($t("notification.disableAllConfirm")))return;await api("/api/push/unsubscribe-all",{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});const registration=await navigator.serviceWorker.getRegistration("/sw.js"),subscription=await registration?.pushManager.getSubscription();await subscription?.unsubscribe();pushState="disabled";notifications=false;}
  async function sendPresence(){if(document.visibilityState!=="visible"&&pushState!=="subscribed")return;await api("/api/push/presence",{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({browserId,visible:document.visibilityState==="visible"})}).catch(e=>{if(isRateLimited(e))throw e;});}
  function changeCodexAvatar(value:string){
    codexAvatar=value;
    try{const saved=JSON.parse(localStorage.getItem("deck-global-settings")||"{}");localStorage.setItem("deck-global-settings",JSON.stringify({...saved,codexAvatar:value}));}catch{}
  }
  let codexDetailTaskId:string|null=null;
  function changeToneFavorites(provider:ProviderId,toneFavorites:import("./character-settings").TonePreset[]){
    characterSettings={...characterSettings,providers:{...characterSettings.providers,[provider]:{...characterSettings.providers[provider],toneFavorites}}};
    try{const baseline=JSON.parse(globalBaseline.characters);baseline.providers[provider].toneFavorites=toneFavorites;globalBaseline.characters=JSON.stringify(baseline);}catch{}
  }
  function changeAvatarOutfit(provider:ProviderId,outfit:string){
    if(provider==="codex")changeCodexAvatar(outfit);
    if(!charactersLoaded)return;
    characterSettings={...characterSettings,providers:{...characterSettings.providers,[provider]:{...characterSettings.providers[provider],avatarOutfit:outfit}}};
    try{const baseline=JSON.parse(globalBaseline.characters);baseline.providers[provider].avatarOutfit=outfit;globalBaseline.characters=JSON.stringify(baseline);}catch{}
  }

  function requestCreditConsent(providers:PaidCreditProvider[],reasons:Partial<Record<PaidCreditProvider,"exhausted"|"unknown">>={}){
    return new Promise<CreditConsentChoice>((resolve)=>{
      const unique=[...new Set(providers)];
      if(creditConsentPrompt){creditConsentPrompt={providers:[...new Set([...creditConsentPrompt.providers,...unique])],reasons:{...creditConsentPrompt.reasons,...reasons},waiters:[...creditConsentPrompt.waiters,resolve]};return;}
      creditConsentPrompt={providers:unique,reasons,waiters:[resolve]};
    });
  }
  function settleCreditConsent(choice:CreditConsentChoice){const prompt=creditConsentPrompt;if(!prompt)return;creditConsentPrompt=null;for(const resolve of prompt.waiters)resolve(choice);}
  const creditProviderLabel=(providers:PaidCreditProvider[])=>providers.map(provider=>providerName(provider)).join(" · ");
  async function api(path:string, init:RequestInit={}, options:ApiRequestOptions={}) {
    let nextInit=init;
    for(let attempt=0;attempt<3;attempt++){
      try{return await requestJson(path,nextInit,options);}
      catch(error){
        const details=(error as any)?.details,blocked:PaidCreditProvider[]=Array.isArray(details?.providers)?details.providers.filter((item:unknown):item is PaidCreditProvider=>item==="codex"||item==="claude"||item==="grok"):[];
        const headers=new Headers(nextInit.headers);
        const approved=new Set(String(headers.get("X-Claudex-Workhouse-Paid-Credits")??"").split(",").filter((item):item is PaidCreditProvider=>item==="codex"||item==="claude"||item==="grok")),newlyBlocked=blocked.filter(provider=>!approved.has(provider));
        if((error as any)?.code!=="PAID_CREDITS_CONFIRMATION_REQUIRED"||!newlyBlocked.length)throw error;
        const reasons=details?.creditReasons&&typeof details.creditReasons==="object"?details.creditReasons:{};
        const choice=await requestCreditConsent(newlyBlocked,reasons);
        if(choice==="cancel")throw Object.assign(new Error($t("billing.cancelled")),{code:"PAID_CREDITS_CANCELLED"});
        if(choice==="always"){
          const settings={version:1 as const,allowPaidCredits:true};
          await requestJson("/api/system-settings/credit-usage",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(settings)},{caller:"App.paidCreditConsent"});
          allowPaidCredits=true;creditUsageLoaded=true;
        }
        headers.set("X-Claudex-Workhouse-Paid-Credits",[...new Set([...approved,...newlyBlocked])].join(","));
        nextInit={...nextInit,headers};
      }
    }
    throw new Error($t("billing.retryFailed"));
  }
  async function loadProviderAccounts(preserveFeedback=false){
    if(providerAccountsLoading)return;providerAccountsLoading=true;if(!preserveFeedback)providerAuthNotice="";
    try{const data=await api("/api/provider-connections");providerAccounts=data.accounts??[];providerAccountsLoaded=true;const recovered=(data.attempts??[]) as AuthAttempt[];for(const provider of ["codex","claude","grok","antigravity"] as const){const attempt=recovered.find(item=>item.provider===provider),current=authAttempts[provider];if(attempt){applyAuthAttempt(provider,attempt);if(!AUTH_TERMINAL.has(attempt.state)&&(!authStreams[provider]||current?.attemptId!==attempt.attemptId))watchAuthAttempt(provider,attempt);}else if(activeAuthAttempt(provider)){stopAuthStream(provider);const next={...authAttempts};delete next[provider];authAttempts=next;setAuthFeedback(provider,"error",$t("auth.statusDisconnected"));}}}
    catch(e){providerAuthNotice=e instanceof Error?e.message:String(e);}
    finally{providerAccountsLoading=false;syncAuthPolling();}
  }
  async function loadCompatibleProviderSettings(){
    try{const data=await api("/api/system-settings/compatible-providers");if(data?.settings)compatibleProviderSettings=data.settings;}
    catch(e){providerAuthNotice=e instanceof Error?e.message:String(e);}
  }
  function updateCompatibleBaseUrl(provider:"deepseek"|"ollama",baseUrl:string){compatibleProviderSettings={...compatibleProviderSettings,[provider]:{...compatibleProviderSettings[provider],baseUrl}};}
  function updateCompatibleSecret(provider:"deepseek"|"ollama",secret:string){compatibleProviderSecrets={...compatibleProviderSecrets,[provider]:secret};}
  async function saveCompatibleProvider(provider:"deepseek"|"ollama"){
    if(compatibleProviderSaving)return;compatibleProviderSaving=provider;providerAuthNotice="";
    try{
      const current=compatibleProviderSettings[provider],secret=compatibleProviderSecrets[provider].trim(),data=await api(`/api/system-settings/compatible-providers/${provider}`,{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({baseUrl:current.baseUrl,secret:secret||undefined})});
      compatibleProviderSettings={...compatibleProviderSettings,[provider]:data.settings};compatibleProviderSecrets={...compatibleProviderSecrets,[provider]:""};providerAuthNotice=$t("auth.connectionSaved",{name:provider==="deepseek"?"DeepSeek":"Ollama"});await loadProviderAccounts(true);
    }catch(e){providerAuthNotice=e instanceof Error?e.message:String(e);}
    finally{compatibleProviderSaving=null;}
  }
  function openGlobalSettings(){if(!leaveFilesPage())return;globalOpen=true;settingsClosePrompt=false;globalSaveNotice="";captureGlobalBaseline();selectGlobalTab(globalTab);}
  function openProviderConnections(){createOpen=false;openProviderSettings(createProvider,"account");}
  function stopAuthStream(provider:ConnectionAuthProvider){authStreams[provider]?.close();delete authStreams[provider];}
  function openAuthWindow(provider:ConnectionAuthProvider){try{const popup=window.open("about:blank",`claudex-workhouse-auth-${provider}`);if(!popup)return;popup.opener=null;popup.document.title=providerName(provider);popup.document.body.textContent=$t("auth.preparingPage");authWindows[provider]=popup;}catch{/* The inline official link remains available when popups are blocked. */}}
  function closeAuthWindow(provider:ConnectionAuthProvider){const popup=authWindows[provider];if(popup&&!popup.closed){try{popup.close();}catch{}}delete authWindows[provider];}
  function forwardAuthWindow(provider:ConnectionAuthProvider,url:string|null){const popup=authWindows[provider];if(!url||!popup||popup.closed)return;try{popup.location.replace(url);}catch{try{popup.location.href=url;}catch{}}delete authWindows[provider];}
  function syncAuthPolling(){const needed=(["codex","claude","grok","antigravity"] as const).some(provider=>Boolean(activeAuthAttempt(provider)));if(needed&&!authPollTimer)authPollTimer=startPolling(pollAuthAttempts,1500,{immediate:false,whenHidden:true});else if(!needed&&authPollTimer){authPollTimer.stop();authPollTimer=null;}}
  function applyAuthAttempt(provider:ConnectionAuthProvider,attempt:AuthAttempt){const previous=authAttempts[provider],newTerminal=AUTH_TERMINAL.has(attempt.state)&&(!previous||previous.attemptId!==attempt.attemptId||!AUTH_TERMINAL.has(previous.state)),stateChanged=!previous||previous.attemptId!==attempt.attemptId||previous.state!==attempt.state||previous.url!==attempt.url;authAttempts={...authAttempts,[provider]:attempt};forwardAuthWindow(provider,attempt.url);if(stateChanged&&attempt.state==="code_required")setAuthFeedback(provider,"info",$t("auth.codeRequired"));else if(attempt.state==="verifying")setAuthFeedback(provider,"info",$t("auth.verifyingBody"));if(AUTH_TERMINAL.has(attempt.state)){closeAuthWindow(provider);stopAuthStream(provider);authCodes={...authCodes,[provider]:""};if(newTerminal){if(attempt.state==="completed")setAuthFeedback(provider,"success",$t("auth.connectedSuccess",{name:providerName(provider)}));else if(attempt.state==="failed"||attempt.state==="timeout")setAuthFeedback(provider,"error",authErrorLabel(attempt.errorCategory)||$t("auth.error.unknown"));void loadProviderAccounts(true);}}syncAuthPolling();}
  async function pollAuthAttempts(){if(authPollBusy)return;authPollBusy=true;try{const data=await api("/api/provider-connections/attempts"),snapshots=(data.attempts??[]) as AuthAttempt[];for(const provider of ["codex","claude","grok","antigravity"] as const){const current=activeAuthAttempt(provider),snapshot=snapshots.find(item=>item.provider===provider);if(snapshot&&(current?.attemptId===snapshot.attemptId||!authAttempts[provider]||AUTH_TERMINAL.has(authAttempts[provider]!.state)))applyAuthAttempt(provider,snapshot);else if(current&&!snapshot){stopAuthStream(provider);const next={...authAttempts};delete next[provider];authAttempts=next;setAuthFeedback(provider,"error",$t("auth.statusDisconnected"));}}}catch(e){if(isRateLimited(e))throw e;/* SSE remains the primary path; the next bounded poll retries. */}finally{authPollBusy=false;syncAuthPolling();}}
  function watchAuthAttempt(provider:ConnectionAuthProvider,attempt:AuthAttempt){
    stopAuthStream(provider);const source=new EventSource(`/api/provider-connections/${provider}/attempts/${attempt.attemptId}/events`);authStreams[provider]=source;
    const types=["auth/start","auth/url","auth/code-required","auth/verifying","auth/completed","auth/failed","auth/cancelled","auth/timeout"];
    for(const type of types)source.addEventListener(type,(message)=>{try{const event=JSON.parse((message as MessageEvent).data),previous=authAttempts[provider];if(!previous||event.attemptId!==previous.attemptId)return;applyAuthAttempt(provider,{...previous,state:event.state,url:event.url??previous.url,userCode:event.userCode??previous.userCode,codeRequired:event.type==="auth/code-required"?true:previous.codeRequired,errorCategory:event.errorCategory??previous.errorCategory});}catch{}});
    source.onerror=()=>{const current=authAttempts[provider];if(current&&!["completed","failed","cancelled","timeout"].includes(current.state))setAuthFeedback(provider,"error",$t("auth.statusDisconnected"));};
  }
  async function startProviderLogin(provider:ConnectionAuthProvider,method:"device"|"browser"|"subscription"|"console"|"sso"|"setup-token"|"google-oauth"|"google-cloud"){
    if(activeAuthAttempt(provider))return;providerAuthNotice="";setAuthFeedback(provider,"info",$t("auth.startingBody"));openAuthWindow(provider);
    try{const data=await api(`/api/provider-connections/${provider}/login`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({method})});applyAuthAttempt(provider,data.attempt);if(!data.attempt.url&&(AUTH_TERMINAL.has(data.attempt.state)||provider==="claude"&&data.attempt.state==="waiting"))closeAuthWindow(provider);authCodes={...authCodes,[provider]:""};if(!AUTH_TERMINAL.has(data.attempt.state))watchAuthAttempt(provider,data.attempt);}
    catch(e){closeAuthWindow(provider);const message=e instanceof Error?e.message:String(e);setAuthFeedback(provider,"error",message);void loadProviderAccounts(true);}
  }
  async function submitAuthCode(provider:"claude"|"antigravity"){
    const attempt=authAttempts[provider],code=authCodes[provider]?.trim()??"";if(!attempt?.inputNonce||!code)return;
    try{setAuthFeedback(provider,"info",$t("auth.verifyingBody"));const data=await api(`/api/provider-connections/${provider}/attempts/${attempt.attemptId}/code`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({nonce:attempt.inputNonce,code})});authAttempts={...authAttempts,[provider]:{...data.attempt,inputNonce:undefined}};authCodes={...authCodes,[provider]:""};}
    catch(e){setAuthFeedback(provider,"error",e instanceof Error?e.message:String(e));}
  }
  async function cancelProviderLogin(provider:ConnectionAuthProvider){
    const attempt=activeAuthAttempt(provider);if(!attempt)return;
    try{const data=await api(`/api/provider-connections/${provider}/attempts/${attempt.attemptId}/cancel`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});closeAuthWindow(provider);authAttempts={...authAttempts,[provider]:data.attempt};stopAuthStream(provider);authCodes={...authCodes,[provider]:""};const next={...authFeedback};delete next[provider];authFeedback=next;void loadProviderAccounts(true);}
    catch(e){setAuthFeedback(provider,"error",e instanceof Error?e.message:String(e));}
  }
  // Long-lived Claude token actions on the account tab. Responses carry the
  // refreshed account with a masked token only.
  type ClaudeTokenAction={type:"verify"}|{type:"delete"}|{type:"preference";value:"token"|"login"}|{type:"issued-at";value:string|null};
  let claudeTokenBusy=false;
  $: claudeTokenNotice=providerAccounts.find(item=>item.provider==="claude")?.claudeToken;
  async function claudeTokenAction(action:ClaudeTokenAction){
    if(claudeTokenBusy)return;
    if(action.type==="delete"&&!confirm($t("claudeToken.deleteConfirm")))return;
    claudeTokenBusy=true;
    try{
      const base="/api/provider-connections/claude";
      const data=action.type==="verify"?await api(`${base}/long-lived-token/verify`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({})})
        :action.type==="delete"?await api(`${base}/long-lived-token/delete`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})})
        :action.type==="preference"?await api(`${base}/credential-preference`,{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({preference:action.value})})
        :await api(`${base}/long-lived-token/issued-at`,{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({issuedAt:action.value})});
      if(data?.account)providerAccounts=providerAccounts.map(item=>item.provider==="claude"?data.account:item);
      if(action.type==="verify")setAuthFeedback("claude",data?.outcome==="ok"?"success":"error",data?.outcome==="ok"?$t("claudeToken.verifyOk"):authErrorLabel(data?.outcome==="invalid"?"token_invalid_bearer":"token_verification_failed"));
      else if(action.type==="delete")setAuthFeedback("claude","success",$t("claudeToken.deleted"));
    }catch(e){setAuthFeedback("claude","error",e instanceof Error?e.message:String(e));}
    finally{claudeTokenBusy=false;}
  }
  async function logoutProvider(provider:ConnectionAuthProvider){
    const name=providerName(provider);if(!confirm($t("auth.logoutConfirm",{name,warning:$t(provider==="codex"?"auth.logoutCodexWarning":provider==="antigravity"?"auth.logoutAntigravityWarning":"auth.logoutClaudeWarning")})))return;providerAuthNotice="";
    try{const data=await api(`/api/provider-connections/${provider}/logout`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});providerAccounts=providerAccounts.map(item=>item.provider===provider?data.account:item);}
    catch(e){providerAuthNotice=e instanceof Error?e.message:String(e);}
  }
  async function loadRuntimes(){try{const data=await api("/api/runtime-updates");runtimes=data.runtimes??[];if(data.autoUpdate)runtimeAutoUpdate=data.autoUpdate;}catch(e){runtimeNotice=e instanceof Error?e.message:String(e)}}
  async function loadApplicationUpdate(){try{applicationUpdate=await api("/api/application-updates");}catch(e){applicationUpdateNotice=e instanceof Error?e.message:String(e)}}
  // "Up to date" and "this install is not updatable at all" are different
  // answers. Branching on updateAvailable alone reported a source checkout,
  // which the updater deliberately never touches, as already current.
  function applicationUpdateNoticeKey(status:any){
    if(status?.updateAvailable)return"applicationUpdate.available";
    if(status?.state==="unconfigured")return"applicationUpdate.notUpdatable";
    return"applicationUpdate.current";
  }
  async function checkApplicationUpdate(){if(applicationUpdateBusy)return;applicationUpdateBusy="check";applicationUpdateNotice="";try{applicationUpdate=await api("/api/application-updates/check",{method:"POST",body:"{}"});applicationUpdateNotice=$t(applicationUpdateNoticeKey(applicationUpdate));}catch(e){applicationUpdateNotice=e instanceof Error?e.message:String(e)}finally{applicationUpdateBusy=false;}}
  async function applyApplicationUpdate(){const status=applicationUpdate;if(applicationUpdateBusy||!status?.updateAvailable||!status.target||status.blockers.length)return;if(!confirm($t("applicationUpdate.confirm",{current:status.current.version,target:status.target.version})))return;applicationUpdateBusy="apply";applicationUpdateNotice=$t("applicationUpdate.applying");try{const data=await api("/api/application-updates/apply",{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({targetVersion:status.target.version,manifestSha256:status.target.manifestSha256,confirm:true})});applicationUpdate=data.status;applicationUpdateNotice=$t(status.current.installMethod==="source-checkout"?"applicationUpdate.sourceCheckout":"applicationUpdate.restart");}catch(e){applicationUpdateNotice=e instanceof Error?e.message:String(e)}finally{applicationUpdateBusy=false;}}
  async function loadSystemDiagnostic(){diagnosticBusy=true;try{systemDiagnostic=(await api("/api/system/diagnostics")).report;}catch(e){runtimeNotice=e instanceof Error?e.message:String(e)}finally{diagnosticBusy=false;}}
  async function copySystemDiagnostic(){if(systemDiagnostic)await navigator.clipboard.writeText(JSON.stringify(systemDiagnostic,null,2));}
  async function checkUpdates(){if(runtimeBusy)return;runtimeBusy="check";runtimeNotice="";try{const data=await api("/api/runtime-updates/check",{method:"POST",body:"{}"});runtimes=data.runtimes??[];if(data.autoUpdate)runtimeAutoUpdate=data.autoUpdate;runtimeNotice=$t(runtimes.some(item=>item.updateAvailable)?"runtime.updateAvailable":"runtime.upToDate");}catch(e){runtimeNotice=e instanceof Error?e.message:String(e)}finally{runtimeBusy=null;}}
  async function updateRuntime(provider:UpdatableRuntime){
    const item=runtimeFor(provider);if(runtimeBusy||!item?.canUpdate||!item.updateAvailable)return;
    if(!confirm($t("runtime.updateConfirm",{name:item.name,current:item.current??$t("runtime.currentVersion"),latest:item.latest??$t("runtime.latestVersion")})))return;
    runtimeBusy=provider;runtimeNotice=$t("runtime.updating",{name:item.name});
    try{const data=await api(`/api/runtime-updates/${provider}`,{method:"POST",body:JSON.stringify({confirm:true})});runtimes=data.runtimes??[];if(data.autoUpdate)runtimeAutoUpdate=data.autoUpdate;runtimeNotice=$t("runtime.updated",{name:item.name});}
    catch(e){runtimeNotice=e instanceof Error?e.message:String(e)}finally{runtimeBusy=null;}
  }
  async function toggleRuntimeAutoUpdate(provider:UpdatableRuntime,enabled:boolean){
    if(runtimeSettingsBusy)return;runtimeSettingsBusy=provider;runtimeNotice="";const previous=runtimeAutoUpdate;runtimeAutoUpdate={...previous,providers:{...previous.providers,[provider]:enabled}};
    try{const data=await api("/api/runtime-updates/settings",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(runtimeAutoUpdate)});runtimeAutoUpdate=data.autoUpdate;runtimeNotice=$t(enabled?"runtime.autoUpdateEnabled":"runtime.autoUpdateDisabled",{name:provider==="gemini-cli"?"Gemini CLI":providerName(provider)});}
    catch(e){runtimeAutoUpdate=previous;runtimeNotice=e instanceof Error?e.message:String(e);}finally{runtimeSettingsBusy=null;}
  }
  function enqueueAvatarNotice(provider:ProviderId,notice:RuntimeAvatarNotice){
    if(runtimeAvatarNotices[provider]?.key===notice.key||runtimeNoticeQueues[provider]?.some(item=>item.key===notice.key))return;
    if(!runtimeAvatarNotices[provider])runtimeAvatarNotices={...runtimeAvatarNotices,[provider]:notice};
    else runtimeNoticeQueues={...runtimeNoticeQueues,[provider]:[...(runtimeNoticeQueues[provider]??[]),notice].slice(-4)};
    if(!globalOpen&&!quotaOpen&&!createOpen)scheduleRuntimeNoticeClear(provider);
  }
  function scheduleRuntimeNoticeClear(provider:ProviderId){
    if(runtimeNoticeTimers[provider]||!runtimeAvatarNotices[provider])return;
    runtimeNoticeTimers[provider]=setTimeout(()=>{const queue=[...(runtimeNoticeQueues[provider]??[])],visible=queue.shift(),next={...runtimeAvatarNotices},queues={...runtimeNoticeQueues};if(visible)next[provider]=visible;else delete next[provider];if(queue.length)queues[provider]=queue;else delete queues[provider];runtimeAvatarNotices=next;runtimeNoticeQueues=queues;delete runtimeNoticeTimers[provider];if(visible&&!globalOpen&&!quotaOpen&&!createOpen)scheduleRuntimeNoticeClear(provider);},Math.max(7000,avatarCollapseDelayMs+1500));
  }
  $: if(!globalOpen&&!quotaOpen&&!createOpen){for(const provider of conversationProviders)if(runtimeAvatarNotices[provider])scheduleRuntimeNoticeClear(provider);}
  function receiveLiveNotice({name:kind,data:event}:LiveNotice){try{if(kind==="runtime-update")showRuntimeNotice(event);else showModelNotice(event);}catch{}}
  function showRuntimeNotice(event:any){
    const provider=(event.provider==="gemini-cli"?"antigravity":event.provider) as ProviderId;if(!conversationProviders.includes(provider))return;const name=event.name??providerDisplayName(provider),version=event.latest??event.current??$t("common.unavailable"),type=String(event.type);enqueueAvatarNotice(provider,{key:`runtime:${event.sequence}:${type}`,emotion:type==="auto_update_completed"?"happy":type==="auto_update_failed"?"sad":"confused",line:$t(type==="auto_update_completed"?"runtime.toastCompleted":type==="auto_update_failed"?"runtime.toastFailed":"runtime.toastAvailable",{name}),statusLine:$t(type==="auto_update_completed"?"runtime.toastCompletedDetail":type==="auto_update_failed"?"runtime.toastFailedDetail":"runtime.toastAvailableDetail",{version})});if(type==="auto_update_completed")void loadRuntimes();
  }
  function showModelNotice(event:any){
    const provider=event.provider as ProviderId;if(!conversationProviders.includes(provider)||event.type!=="models_discovered")return;const first=event.models?.[0]?.displayName??event.models?.[0]?.id??"",count=Number(event.count)||1;enqueueAvatarNotice(provider,{key:`models:${event.sequence}:${provider}`,emotion:"happy",line:$t(count===1?"model.discoveredOne":"model.discoveredMany",{provider:providerDisplayName(provider),model:first,count}),statusLine:$t("model.discoveredAction"),action:{type:"open-provider-models",provider}});
  }
  function handleAvatarNoticeAction(action:AvatarNoticeAction){if(action.type!=="open-provider-models")return;openProviderSettings(action.provider,"defaults");}
  let refreshRunning=false;
  let refreshQueued=false;
  let taskSynchronizationStartedAt=0;
  let taskSynchronizationRunning=false;
  function scheduleTaskSynchronization(){
    if(taskSynchronizationRunning||Date.now()-taskSynchronizationStartedAt<30000)return;
    taskSynchronizationRunning=true;
    taskSynchronizationStartedAt=Date.now();
    void api("/api/tasks?view=none",{}, {caller:"App.backgroundTaskSynchronization"})
      .then(()=>{void refresh(true);})
      .catch(()=>{})
      .finally(()=>{taskSynchronizationRunning=false;taskSynchronizationStartedAt=Date.now();});
  }
  const taskRefresh=createProviderRefreshCoordinator();
  const taskSnapshotRevisions:Record<"all"|ProviderId,number|null>={all:null,codex:null,claude:null,grok:null,antigravity:null,deepseek:null,ollama:null};
  const avatarRefreshRunning:Record<ProviderId,boolean>={codex:false,claude:false,grok:false,antigravity:false,deepseek:false,ollama:false};
  let snapshotRequest:Promise<void>|null=null;
  function refreshTaskSnapshot(caller:string){
    if(!snapshotRequest)snapshotRequest=loadTaskSnapshot(caller).finally(()=>{snapshotRequest=null;});
    return snapshotRequest;
  }
  async function loadTaskSnapshot(caller:string){
    const refreshProviders:ProviderId[]=["codex","claude","grok","antigravity","deepseek","ollama"],taskGeneration=taskRefresh.reserve(refreshProviders);
    const params=new URLSearchParams({snapshot:"true"});
    if(taskSnapshotRevisions.all!==null)params.set("revision",String(taskSnapshotRevisions.all));
    const data=await api(`/api/tasks?${params}`,{}, {caller});
    if(Number.isInteger(data.revision))taskSnapshotRevisions.all=data.revision;
    if(data.unchanged)return;
    if(data.delta&&Array.isArray(data.mutations)){for(const provider of refreshProviders){const mutations=data.mutations.filter((mutation:any)=>(mutation.kind==="upsert"?mutation.task?.provider:mutation.provider)===provider);if(!mutations.length)continue;taskRefresh.apply(provider,taskGeneration[provider],()=>{for(const mutation of mutations)if(mutation.kind==="upsert"&&mutation.task)taskState.upsert(mutation.task);else if(mutation.kind==="delete-task")taskState.remove(mutation.taskId);else if(mutation.kind==="delete-session")taskState.removeSession(mutation.provider,mutation.threadId);});}return;}
    const rows=Array.isArray(data.tasks)?data.tasks:[],partial=data.partial===true;
    for(const provider of refreshProviders){const incoming=rows.filter((item:Task)=>item.provider===provider),current=tasks.filter(item=>item.provider===provider);if(!shouldApplyProviderSnapshot(partial,incoming.length,current.length))continue;taskRefresh.apply(provider,taskGeneration[provider],()=>taskState.replaceProvider(provider,incoming));}
  }
  async function refresh(silent=false) {
    if(refreshRunning){if(!silent)refreshQueued=true;return;}
    refreshRunning=true;
    if(!silent) loading=true;
    try {
      const regionFailures:LoaderFailure[]=[];
      const region=<T>(label:string,promise:Promise<T>,apply:(value:T)=>void)=>applyIndependentRegion(label,promise,apply,regionFailures);
      const codexRefresh=engine==="codex"&&codexRef
        ? region("codex sessions",codexRef.refreshSessions(),()=>{})
        : Promise.resolve();
      if(silent){
        await Promise.allSettled([
          codexRefresh,
          region("tasks",refreshTaskSnapshot("App.refresh.tasks"),()=>{}),
          region("collaborations",api(collaborationListVersion?`/api/collaborations?version=${collaborationListVersion}`:"/api/collaborations",{}, {caller:"App.refresh.collaborations"}),applyCollaborationList),
          region("conversation documents",api("/api/conversation-documents",{}, {caller:"App.refresh.conversationDocuments"}),documentData=>conversationDocuments=documentData.documents??conversationDocuments),
          region("quota reservations",loadQuotaReservations(),()=>{}),
          region("managed schedules",loadManagedSchedules(),()=>{}),
          region("workspaces",loadWorkspaceCatalog(),workspaceData=>applyWorkspaceCatalog(workspaceData))
        ]);
      }else{
        await Promise.allSettled([
          codexRefresh,
          region("tasks",refreshTaskSnapshot("App.initialLoad.tasks").then(async()=>{await tick();await openInitialDeepLink();}),()=>{}),
          region("projects",api("/api/projects",{}, {caller:"App.initialLoad.projects"}),projectData=>{projects=projectData.projects;if(!projects.some(item=>item.id===createProject&&item.enabled))createProject=projects.find(item=>item.enabled)?.id??"";}),
          region("codex catalog",api("/api/providers/codex/models",{}, {caller:"App.initialLoad.codexCatalog"}),catalogData=>{catalog=catalogData.catalog??catalog;syncCodexOptions();}),
          region("hosts",api("/api/hosts",{}, {caller:"App.initialLoad.hosts"}),hostData=>hosts=hostData.hosts??hosts),
          region("workspaces",loadWorkspaceCatalog(),workspaceData=>applyWorkspaceCatalog(workspaceData)),
          region("collaborations",api(collaborationListVersion?`/api/collaborations?version=${collaborationListVersion}`:"/api/collaborations",{}, {caller:"App.initialLoad.collaborations"}),applyCollaborationList),
          region("conversation documents",api("/api/conversation-documents",{}, {caller:"App.initialLoad.conversationDocuments"}),documentData=>conversationDocuments=documentData.documents??conversationDocuments),
          region("quota reservations",loadQuotaReservations(),()=>{}),
          region("managed schedules",loadManagedSchedules(),()=>{})
        ]);
        syncCreateWorkspace();
      }
      if(selected) {
        const previous=selected;
        const refreshed=tasks.find((item)=>item.id===previous.id);
        const latest=previous.provider==="claude"?latestThreadMember(tasks,previous):refreshed??previous;
        if(latest.id!==previous.id){
          flushLive();stopLive();discardLive();selected={...latest,metadata:{...previous.metadata,...latest.metadata}};lastLiveSequence=0;liveIds.clear();await loadThreadEvents(selected,true,true);startLive();
        }else if(refreshed&&turnAdvanced(previous,refreshed))await followRemoteTurn(refreshed);
        else if(refreshed)applySelectedSnapshot(refreshed);
        // Only re-pull the transcript while the session is still catching up
        // (delayed SSE) or empty. A completed session we're already viewing
        // has its full transcript from the live stream — re-fetching + merging
        // every 4s froze the view right after completion.
        if(liveStatus!=="Live" && (active.has(selected.status) || !events.length))await loadThreadEvents(selected,true,true);
      }
      scheduleTaskSynchronization();
      // Replace only what an earlier refresh reported. The 30 second refresh and
      // the one after a reconnection must not wipe the result of a failed send.
      const refreshFailure=summarizeLoaderFailures(regionFailures.filter(item=>!isReadFailureMessage(item.message)));
      // A refresh that ran by itself never opens the error bar; the next one repeats it.
      if(!silent||!regionFailures.length){
        if(refreshFailure||error===lastRefreshFailure)error=refreshFailure;
        lastRefreshFailure=refreshFailure;
      }
    } catch(e) { if(!silent)error=e instanceof Error?e.message:String(e); }
    finally { loading=false;refreshRunning=false;if(refreshQueued){refreshQueued=false;void refresh(true);} }
  }
  async function refreshAvatarSessions(provider:ProviderId){
    if(avatarRefreshRunning[provider])return;
    avatarRefreshRunning[provider]=true;avatarSessionsLoading={...avatarSessionsLoading,[provider]:true};avatarSessionsError={...avatarSessionsError,[provider]:false};
    const generation=taskRefresh.reserve([provider])[provider],params=new URLSearchParams({provider,snapshot:"true"});
    if(taskSnapshotRevisions[provider]!==null)params.set("revision",String(taskSnapshotRevisions[provider]));
    try{
      const data=await api(`/api/tasks?${params}`);if(Number.isInteger(data.revision))taskSnapshotRevisions[provider]=data.revision;if(data.unchanged)return;if(data.delta&&Array.isArray(data.mutations)){taskRefresh.apply(provider,generation,()=>{for(const mutation of data.mutations)if(mutation.kind==="upsert"&&mutation.task?.provider===provider)taskState.upsert(mutation.task);else if(mutation.provider===provider&&mutation.kind==="delete-task")taskState.remove(mutation.taskId);else if(mutation.provider===provider&&mutation.kind==="delete-session")taskState.removeSession(provider,mutation.threadId);});return;}const rows=(Array.isArray(data.tasks)?data.tasks:[]).filter((item:Task)=>item.provider===provider);
      // A partial empty response means provider synchronization failed. Keep
      // the last good rows visible and retry while the avatar panel is open.
      if(data.partial&&rows.length===0){avatarSessionsError={...avatarSessionsError,[provider]:true};return;}
      taskRefresh.apply(provider,generation,()=>taskState.replaceProvider(provider,rows));
    }catch(e){if(!isRateLimited(e))avatarSessionsError={...avatarSessionsError,[provider]:true};/* Keep the last good provider snapshot; opening/polling retries. */}
    finally{avatarRefreshRunning[provider]=false;avatarSessionsLoading={...avatarSessionsLoading,[provider]:false};}
  }
  function avatarPanelOpen(provider:ProviderId|null){quotaOpen=false;avatarOpenProvider=provider;if(provider)void refreshAvatarSessions(provider);}
  function refreshVisibleTaskLists(){if(avatarOpenProvider)void refreshAvatarSessions(avatarOpenProvider);else void refresh(true).then(()=>void openInitialDeepLink());}
  async function loadEvents(task:Task,silent=false,preserveLive=false) {
    const generation=taskOpenGeneration,turn=turnStartedAt(selected?.id===task.id?selected:task);
    try {
      const transcriptQuery=task.provider==="claude"?`?transcriptTurns=${transcriptTurns}`:"";
      const data=await api(`/api/tasks/${task.provider}/${encodeURIComponent(task.id)}/events${transcriptQuery}`);
      if(generation!==taskOpenGeneration||selected?.id===task.id&&turnStartedAt(selected)>turn)return false;
      if(selected?.id===task.id){
        const snapshot=Array.isArray(data.events)?data.events:[];
        const live=preserveLive?withoutReplacedPieces(liveRowsForTask(events,task.id),snapshot):[];
        if(canApplyLiveSnapshot(lastLiveSequence,data.latestSequence))events=live.length?mergeTerminalSnapshot(snapshot,live):snapshot;
        else if(preserveLive&&snapshot.length)events=mergeTerminalSnapshot(snapshot,live);
        lastLiveSequence=Math.max(lastLiveSequence,liveSnapshotSequence(data.latestSequence));
        transcriptTruncated=task.provider==="claude"&&data.truncated?.before?data.truncated:null;
      }
      if(selected?.id===task.id){
        outputPending=data.outputPending===true?task.id:"";
        if(outputPending&&!lateOutputTimer)collectLateOutput(task.id,turnStartedAt(selected));
      }
      if(selected?.id===task.id&&canApplySnapshotStatus(selected.status,data.status)&&selected.status!==data.status)applySelectedSnapshot({...selected,status:data.status},false);
      return true;
    } catch(e) { if(!silent) error=e instanceof Error?e.message:String(e);return false; }
  }
  // Both providers serve a thread-wide snapshot from the latest task endpoint.
  // Never fan out over historical Claude task rows: long sessions can have
  // dozens of turns and a single refresh would exhaust the global rate limit.
  async function loadThreadEvents(task:Task,silent=false,preserveLive=false){
    return loadEvents(task,silent,preserveLive);
  }
  async function loadTranscriptOutput(outputRef:string){
    const task=selected;if(!task||task.provider!=="claude")return null;
    try{const data=await api(`/api/tasks/${task.provider}/${encodeURIComponent(task.id)}/events/output?outputRef=${encodeURIComponent(outputRef)}&transcriptTurns=${transcriptTurns}`,{}, {caller:"App.loadTranscriptOutput"});return typeof data?.content==="string"?data.content:null;}
    catch(value){error=value instanceof Error?value.message:String(value);return null;}
  }
  async function loadEarlierTranscript(){
    const task=selected;if(!task||task.provider!=="claude"||transcriptTurns>=24||transcriptHistoryLoading)return;
    const previous=transcriptTurns;transcriptTurns=24;transcriptHistoryLoading=true;
    const loaded=await loadThreadEvents(task,false,true);
    if(!loaded&&selected?.id===task.id)transcriptTurns=previous;
    if(selected?.id===task.id)transcriptHistoryLoading=false;
  }
  function flushLive(){if(deltaTimer)clearTimeout(deltaTimer);deltaTimer=null;if(deltaQueue.length)events=mergeLiveEvents(events,deltaQueue);deltaQueue=[];}
  function discardLive(){if(deltaTimer)clearTimeout(deltaTimer);deltaTimer=null;deltaQueue=[];}
  function scheduleTerminalDrainStop(taskId:string){
    if(terminalDrainTimer)clearTimeout(terminalDrainTimer);
    terminalDrainTimer=setTimeout(()=>{terminalDrainTimer=null;if(selected?.id===taskId&&terminal.has(selected.status)){liveStatus="History";stopLive();}},1500);
  }
  function applySelectedSnapshot(next:Task,reloadTerminalEvents=true,terminalFromLive=false){
    if(!selected||selected.id!==next.id||olderTurn(next,selected))return;
    const wasActive=active.has(selected.status),wasAway=selected.status==="unknown";selected={...selected,...next};taskState.upsert(selected);
    if(wasAway&&active.has(next.status)&&!liveUnsubscribe)startLive();
    if(!terminal.has(next.status))return;
    flushLive();liveStatus="History";
    // A terminal task snapshot can beat the SSE connection by a fraction of a
    // second. Keep that stream alive briefly so live-only commentary and hooks
    // can drain before the terminal history snapshot replaces the view.
    if(terminalFromLive)stopLive();else scheduleTerminalDrainStop(next.id);
    if(wasActive){if(vibration&&navigator.vibrate)navigator.vibrate(next.status==="completed"?[80]:[100,80,100]);if(notifications&&document.visibilityState!=="visible")showTaskNotification({title:selected.title,body:$t(next.status==="completed"?"notification.taskCompleted":"notification.checkTask"),kind:next.status==="completed"?"completed":"failed",taskId:selected.id,provider:selected.provider});}
    if(reloadTerminalEvents)void loadThreadEvents(selected,true,true);
    if(wasActive&&keepsTaskAcrossTurns(selected))collectLateOutput(selected.id,turnStartedAt(selected));
  }
  // Another computer sends its output separately from its status, so the last
  // answer can arrive after the turn is already marked finished.
  let outputPending="";
  let lateOutputTimer:ReturnType<typeof setTimeout>|null=null;
  function collectLateOutput(taskId:string,turn:string,attempt=0){
    if(lateOutputTimer)clearTimeout(lateOutputTimer);
    lateOutputTimer=null;
    if(attempt>=LATE_OUTPUT_DELAYS_MS.length&&outputPending!==taskId)return;
    lateOutputTimer=setTimeout(async()=>{
      lateOutputTimer=null;
      const current=()=>selected?.id===taskId&&turnStartedAt(selected)===turn&&terminal.has(selected.status);
      if(!current()||turnOutputComplete(events)&&outputPending!==taskId)return;
      await loadThreadEvents(selected!,true,true);
      if(current())collectLateOutput(taskId,turn,attempt+1);
    },LATE_OUTPUT_DELAYS_MS[Math.min(attempt,LATE_OUTPUT_DELAYS_MS.length-1)]);
  }
  onDestroy(()=>{if(lateOutputTimer)clearTimeout(lateOutputTimer);});
  // The same task row started another turn: a queued message, another tab, or
  // a list refresh that noticed it first.
  async function followRemoteTurn(row:Task){
    const generation=taskOpenGeneration;
    let next=row;
    if(row.listProjection)try{next=(await api(`/api/tasks/${row.provider}/${encodeURIComponent(row.id)}/snapshot`,{}, {caller:"App.followRemoteTurn"})).task??row;}catch{return;}
    if(generation!==taskOpenGeneration||!selected||selected.id!==next.id||!turnAdvanced(selected,next))return;
    flushLive();stopLive();discardLive();
    selected={...selected,...next,metadata:{...selected.metadata,...next.metadata}};taskState.upsert(selected);
    lastLiveSequence=0;liveIds.clear();
    await loadThreadEvents(selected,true);
    if(generation===taskOpenGeneration&&selected?.id===next.id&&!liveUnsubscribe)startLive();
  }
  function syncSelectedCompletion(current:Task|null,rows:Task[]){
    if(!current?.owned||!active.has(current.status))return;
    const row=rows.find(item=>item.id===current.id&&item.provider===current.provider);
    if(row&&!olderTurn(row,current)&&terminalSnapshot(current,row))applySelectedSnapshot({...current,status:row.status,updatedAt:row.updatedAt});
  }
  $: syncSelectedCompletion(selected,tasks);
  // Server-side liveness for the open running task: worker output, workspace
  // file changes and whether the worker process still exists. A lost process
  // is reconciled at once instead of waiting for the next list poll.
  let selectedActivity:ServerTaskActivity|null=null,activityPoller:Poller|null=null,activityLive:LiveWatch|null=null,activityAnswers=0,activityKey="";
  function showSelectedActivity(taskId:string,data:ServerTaskActivity){
    if(selected?.id!==taskId)return;
    selectedActivity=data;
    if(data?.abnormalExit&&selected&&active.has(selected.status))void reconcileSelectedStatus();
  }
  function stopSelectedActivity(){activityPoller?.stop();activityPoller=null;activityLive?.stop();activityLive=null;}
  async function pollSelectedActivity(){
    const current=selected;if(!current?.owned||!active.has(current.status)||document.visibilityState!=="visible")return;
    try{
      const before=activityAnswers,data=await api(`/api/tasks/${current.provider}/${encodeURIComponent(current.id)}/activity`) as ServerTaskActivity;
      if(before===activityAnswers)showSelectedActivity(current.id,data);
    }catch(e){if(isRateLimited(e))throw e;}
  }
  $: {
    const key=selected?.owned&&active.has(selected.status)?`${selected.provider}:${selected.id}`:"";
    if(key!==activityKey){
      activityKey=key;
      stopSelectedActivity();
      if(selectedActivity&&selectedActivity.taskId!==selected?.id)selectedActivity=null;
      if(key){
        const taskId=selected!.id;
        activityLive=watchLive(`activity:${key}`,value=>{activityAnswers++;showSelectedActivity(taskId,value);},()=>activityPoller?.reschedule());
        activityPoller=startPolling(pollSelectedActivity,()=>activityLive?.covered()?null:ACTIVITY_POLL_MS);
      }
    }
  }
  onDestroy(stopSelectedActivity);
  $: selectedActivityAt=selected?latestActivityMs(selected.updatedAt,selectedActivity?.taskId===selected.id?selectedActivity.lastActivityAt:undefined):undefined;
  $: selectedAbnormalExit=Boolean(selected&&(selected.metadata?.interruptionCause==="worker-process-lost"||(selectedActivity?.taskId===selected.id&&selectedActivity.abnormalExit)));
  function confirmStopSelected(){
    const recent=stopNeedsActiveConfirmation(latestActivityMs(selectedActivityAt,lastEventMs(events)));
    return confirm($t(recent?"task.stopActiveConfirm":"task.stopOnlyConfirm"))&&action("stop");
  }
  async function reconcileSelectedStatus(){
    const current=selected;if(!current?.owned||!active.has(current.status))return;
    try{const data=await api(`/api/tasks/${current.provider}/${encodeURIComponent(current.id)}`);if(selected?.id===current.id&&data?.task&&canApplySnapshotStatus(selected.status,data.task.status))applySelectedSnapshot(data.task);}catch{}
  }
  function receiveLive(event:AgentEvent){if(event.eventId&&liveIds.has(event.eventId))return;noticeBuildCommand(event);if(event.eventId){liveIds.add(event.eventId);if(liveIds.size>2000)liveIds.delete(liveIds.values().next().value!);}lastLiveSequence=Math.max(lastLiveSequence,event.sequence??0);deltaQueue.push(event);if(!deltaTimer)deltaTimer=setTimeout(flushLive,100);if(event.terminal&&selected&&keepsTaskAcrossTurns(selected)){void reconcileSelectedStatus();return;}if(event.terminal&&selected){const status=event.type==="task_completed"?"completed":event.type==="task_stopped"?"stopped":"failed";applySelectedSnapshot({...selected,status,updatedAt:new Date().toISOString()},true,true);}}
  function stopLive(){if(terminalDrainTimer){clearTimeout(terminalDrainTimer);terminalDrainTimer=null;}liveScope++;liveUnsubscribe?.();liveUnsubscribe=null;}
  function startLive(){stopLive();if(!selected?.owned){liveStatus="History";return;}if(!active.has(selected.status)||document.visibilityState!=="visible"){liveStatus=active.has(selected.status)?"Delayed":"History";return;}liveStatus="Delayed";const taskId=selected.id,provider=selected.provider,scope=liveScope,current=()=>liveScope===scope&&selected?.id===taskId;const unsubscribe=subscribeTaskLiveness({provider,taskId,after:lastLiveSequence,onChange:()=>{},onStatus:(status)=>{if(current())liveStatus=status==="live"?"Live":"Delayed";},onEvent:(event)=>{if(current())receiveLive(event);},onResync:()=>{if(!current())return;liveStatus="Delayed";if(selected)void loadThreadEvents(selected,true,true);void reconcileSelectedStatus();}});
    // Buffered replay can finish this task synchronously during subscription.
    if(current())liveUnsubscribe=unsubscribe;else unsubscribe();
  }
  let taskOpenGeneration=0;
  async function openRunTask(run:DeviceRunView){
    if(!run.taskId)return;
    try{const{task}=await api(`/api/tasks/${run.provider}/${encodeURIComponent(run.taskId)}/snapshot`);taskState.upsert(task);await openTask(task);}catch(value){error=value instanceof Error?value.message:String(value);}
  }
  async function restoreRunPrompt(run:DeviceRunView){
    const prompt=run.prompt??"";if(!prompt)return;
    if(run.kind==="create"){await openCreate();createPrompt=withReturnedText(createPrompt,prompt);}
    else if(selected?.id===run.sourceTaskId)followup=withReturnedText(followup,prompt);
    else if(!codexRef?.restoreDraft(run.sourceTaskId??"",prompt)){const key=`session:${run.provider}:${run.threadId||run.sourceTaskId}`;saveDraft(key,withReturnedText(loadDraft(key),prompt));}
  }
  async function openTask(task:Task,exact=false) {
    // An old link leads to the session where it continues now.
    if(typeof task.metadata?.movedToTaskId==="string")try{task=(await api(`/api/tasks/${task.provider}/${encodeURIComponent(task.id)}/snapshot`)).continuesIn??task;}catch{}
    if(!leaveFilesPage())return;
    if(globalOpen&&!closeGlobalSettings())return;
    const generation=++taskOpenGeneration;
    collaborationBoardOpen=false;
    // Opening a session keeps the list tab when it already holds the session
    // (전체 stays 전체), so the side panel still reaches every model in one click.
    const narrowTab=engine!=="all"&&engine!==task.provider;
    if(task.provider==="codex"&&task.threadId&&(!task.executionHostId||task.executionHostId==="local")){stopLive();discardLive();selected=null;events=[];if(narrowTab)engine="codex";codexMounted=true;await tick();await codexRef?.openTaskSession(task);return;}
    codexRef?.closeDetail();codexDetailOpen=false;stopLive();discardLive();if(narrowTab)engine=task.provider;
    const latest=exact?task:latestThreadMember(tasks,task);
    // Paint the selected session immediately; detail and history do not depend
    // on each other. A slow prior selection must never reopen itself.
    selected=latest;events=[];lastLiveSequence=0;liveIds.clear();liveStatus=latest.owned&&active.has(latest.status)?"Delayed":"History";
    const current=()=>generation===taskOpenGeneration&&selected?.id===latest.id;
    const detail=latest.listProjection?(async()=>{
      try{
        const data=await api(`/api/tasks/${latest.provider}/${encodeURIComponent(latest.id)}/snapshot`,{}, {caller:"App.openTask.snapshot"});
        if(!current()||!data?.task)return;
        // Live history may have already observed completion while detail was
        // in flight. Keep that newer status when hydrating the full task.
        const hydrated={...data.task,status:canApplySnapshotStatus(selected!.status,data.task.status)?data.task.status:selected!.status};
        selected=hydrated;taskState.upsert(hydrated);
      }catch(value){if(current())error=value instanceof Error?value.message:String(value);}
    })():Promise.resolve();
    // Subscribe from the cursor the history snapshot reports. Subscribing first
    // replays an active session from sequence 0: up to 2,000 events delivered
    // in one synchronous burst, each fanning out to every liveness subscriber.
    const history=loadThreadEvents(latest,true,true).then(()=>{if(current())startLive();});
    await Promise.all([detail,history]);
    // Detail can reveal that a row listed as settled is still running.
    if(current()&&!liveUnsubscribe&&selected&&active.has(selected.status))startLive();
  }
  async function openHistoryResult(result:any){
    searchOpen=false;updateSearchQuery("");
    if(result.taskId){
      try{
        const data=await api(`/api/tasks/${result.provider}/${encodeURIComponent(result.taskId)}/snapshot`,{}, {caller:"App.historySearch.snapshot"});
        if(data?.task){
          taskState.upsert(data.task);await openTask(data.task,true);await tick();
          const selector=result.matchField==="prompt"?".bubble.user":result.matchField==="error"?".bubble.error":".bubble.agent",needle=String(result.match??"").trim();
          const card=[...document.querySelectorAll<HTMLElement>(selector)].find(item=>needle&&item.textContent?.includes(needle))
            ??document.querySelector<HTMLElement>(result.matchField==="result"||result.matchField==="error"?".task-outcome":".conversation");
          card?.classList.add("history-search-target");card?.scrollIntoView({block:"center"});
          setTimeout(()=>card?.classList.remove("history-search-target"),1800);
          return;
        }
      }catch(value){error=value instanceof Error?value.message:String(value);return;}
    }
    if(result.provider==="codex"&&result.threadId){engine="codex";codexMounted=true;await tick();await codexRef?.openSearchResult(result);}
  }
  function relatedWorkspaceSessions(workspaceId:string){const byThread=new Map<string,Task>();for(const task of tasks.filter(item=>item.workspaceId===workspaceId)){const key=task.threadId?`${task.provider}:${task.threadId}`:task.id,current=byThread.get(key);if(!current||task.updatedAt>current.updatedAt)byThread.set(key,task);}return[...byThread.values()].sort((left,right)=>right.updatedAt.localeCompare(left.updatedAt)).slice(0,30);}
  async function loadEmbeddedApps(){try{embeddedApps=normalizeEmbeddedApps(await api("/api/embedded-apps",{},{caller:"App.embeddedApps"}));}catch{embeddedApps=[];}}
  function openEmbeddedApp(app:EmbeddedAppInfo){if(embeddedApp?.id===app.id)return;workspaceViewer=null;workspaceViewerLayout={layout:"window",reversed:false};embeddedApp=app;}
  // The files page is the workspace viewer laid out under the header, so it
  // keeps every editor, conflict and Git path the window already has.
  $: filesPageOpen=Boolean(workspaceViewer)&&workspaceViewerLayout.layout==="page";
  let lastFilesWorkspace="";
  function openFiles(){
    if(filesPageOpen)return;
    const id=selected?.workspaceId??lastFilesWorkspace,workspace=workspaces.find(item=>item.id===id)??workspaces.find(item=>item.id===homeWorkspaceId)??workspaces[0];
    if(workspace)openFilesPage(workspace,selected?.id??null);
  }
  function openFilesPage(workspace:Workspace,sourceTaskId:string|null=null){
    if(viewerInstance&&!viewerInstance.allowReplacement())return;
    embeddedApp=null;lastFilesWorkspace=workspace.id;
    workspaceViewerLayout={layout:"page",reversed:false};
    workspaceViewer={workspace,sourceTaskId,initialEdit:false,review:false,page:true};
  }
  function leaveFilesPage(){
    if(!filesPageOpen)return true;
    if(viewerInstance&&!viewerInstance.allowReplacement())return false;
    workspaceViewer=null;workspaceViewerLayout={layout:"window",reversed:false};
    return true;
  }
  // Lines picked in the viewer become the opening of a request: the open
  // session when it takes follow-ups, otherwise a new task in that workspace.
  async function askAboutLines(request:{path:string;from:number;to:number;text:string}){
    const workspace=workspaceViewer?.workspace,range=request.from===request.to?`${request.from}`:`${request.from}-${request.to}`;
    const quote=`${request.path}:${range}\n\`\`\`\n${request.text}\n\`\`\`\n\n`;
    if(!workspace||viewerInstance&&!viewerInstance.allowReplacement())return;
    workspaceViewer=null;workspaceViewerLayout={layout:"window",reversed:false};
    if(selected?.owned&&selected.workspaceId===workspace.id&&canContinue()){followup=followup.trim()?`${followup.trimEnd()}\n\n${quote}`:quote;await tick();document.querySelector<HTMLTextAreaElement>(".composer-input textarea")?.focus();return;}
    createPrompt=quote;await openCreateInWorkspace(workspace);
  }
  function openWorkspaceFiles(workspace:Workspace,initialFile?:WorkspaceViewerContext["initialFile"],sourceTaskId?:string|null,initialEdit=false,review=false){
    if(viewerInstance&&!viewerInstance.allowReplacement())return;
    embeddedApp=null;
    workspaceViewerLayout={layout:"window",reversed:false};
    workspaceViewer={workspace,initialFile,sourceTaskId,initialEdit,review};
  }
  async function openConversationFile(file:{path:string;pathBase:"workspace"|"task-cwd";sourceTaskId?:string;workspaceId?:string;line?:number;initialEdit?:boolean;review?:boolean}){
    const workspaceId=file.workspaceId??selected?.workspaceId,sourceTaskId=file.sourceTaskId??selected?.id;
    if(!workspaceId)return;
    try{
      const resolved=await resolveViewerWorkspace(workspaceId,workspaces,loadWorkspaceCatalog);
      if(resolved.reloaded)applyWorkspaceCatalog(resolved.catalog);
      if(!resolved.workspace){error=$t("workspace.notFound");return;}
      error="";
      openWorkspaceFiles(resolved.workspace,{path:file.path,pathBase:file.pathBase,...(sourceTaskId?{sourceTaskId}:{}),...(file.line?{line:file.line}:{})},sourceTaskId??null,file.initialEdit??true,file.review);
    }catch(value){error=value instanceof Error?value.message:String(value);}
  }
  function openViewerSession(reference:{id:string}){const task=tasks.find(item=>item.id===reference.id);if(task)void openTask(task);else error=$t("session.notFoundInTasks",{provider:"Agent"});}
  let deepLinkOpening=false;
  async function openInitialDeepLink(){
    if(deepLinkOpening)return false;
    if(await openSharedTask())return true;
    if(await openVscodeContext())return true;
    const params=new URLSearchParams(location.search),fileTarget=workspaceViewTarget(location.href);
    const newRequestTarget=parseNewRequestTarget(location.search);
    if(newRequestTarget){
      const requestedProvider=newRequestTarget.provider,requestedHost=newRequestTarget.hostId,requestedWorkspace=newRequestTarget.workspaceId;
      // Set before the dialog opens, so it never shows another device meanwhile.
      if(requestedWorkspace||requestedHost){createWorkspace=requestedWorkspace??"";createHost=requestedHost??createHost;}
      const revision=createLocationRevision;
      await openCreate();
      createKind="single";
      if(requestedProvider==="codex"||requestedProvider==="claude")createProvider=fallbackProvider(requestedProvider,providerConnections);
      if(revision===createLocationRevision&&requestedHost&&createHost!==requestedHost){createHost=requestedHost;createWorkspace="";syncCreateWorkspace();}
      if(!createWorkspace&&hosts.length&&!hosts.some(item=>item.id===createHost)){createHost="local";syncCreateWorkspace();}
      history.replaceState(null,"",location.pathname);
      return true;
    }
    if(fileTarget){
      deepLinkOpening=true;
      try{
        const resolved=await resolveViewerWorkspace(fileTarget.workspaceId,workspaces,loadWorkspaceCatalog);
        if(resolved.reloaded)applyWorkspaceCatalog(resolved.catalog);
        if(!resolved.workspace){error=$t("workspace.notFound");return false;}
        openWorkspaceFiles(resolved.workspace,{path:fileTarget.path,pathBase:"workspace",...(fileTarget.line?{line:fileTarget.line}:{})},null,false);
        error="";
        history.replaceState(null,"",location.pathname);
        return true;
      }catch(value){
        error=value instanceof Error?value.message:String(value);
        return false;
      }finally{deepLinkOpening=false;}
    }
    const taskId=params.get("task");
    if(taskId){
      deepLinkOpening=true;
      try{
        let task=tasks.find(item=>item.id===taskId);
        const requestedProvider=params.get("provider");
        if(!task&&(requestedProvider==="codex"||requestedProvider==="claude")){
          const data=await api(`/api/tasks/${requestedProvider}/${encodeURIComponent(taskId)}/snapshot`,{}, {caller:"App.deepLink.snapshot"});
          if(data?.task){
            task=data.continuesIn??data.task;
            taskState.upsert(task!);
          }
        }
        if(!task)return false;
        await openTask(task);
        error="";
        history.replaceState(null,"",location.pathname);
        return true;
      }catch(value){
        error=value instanceof Error?value.message:String(value);
        return false;
      }finally{deepLinkOpening=false;}
    }
    const reservationId=params.get("reservation");
    if(params.get("view")==="reservation"&&reservationId){
      if(!quotaReservations.some(item=>item.id===reservationId))await loadQuotaReservations();
      if(!quotaReservations.some(item=>item.id===reservationId))return false;
      selected=null;selectedCollaboration=null;reservationFocusId=reservationId;
      history.replaceState(null,"",location.pathname);
      setTimeout(()=>document.getElementById(`quota-reservation-${reservationId}`)?.scrollIntoView({behavior:"smooth",block:"center"}),0);
      return true;
    }
    if(params.get("view")==="host"){
      globalTab="hosts";
      openGlobalSettings();
      history.replaceState(null,"",location.pathname);
      return true;
    }
    return false;
  }
  async function openChainSession(sessionId:string){const task=tasks.filter(item=>item.id===sessionId||item.threadId===sessionId).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];if(task){chainOpen=false;await openTask(task);}}
  async function openRecentSession(session:AgentRecentSession){
    const task=taskForRecentSession(tasks,session);if(task)await openTask(task);else error=$t("session.notFoundInTasks",{provider:providerDisplayName(session.provider)});
  }
  function updateAvatarTaskStatus(provider:ProviderId,taskId:string,status:"completed"|"failed"|"stopped"){
    taskState.patchStatus(provider,taskId,status);
  }
  function currentCreatePayload(promptText=createPrompt,attachments=createAttachments){
    const workMode=createWorkModeFor(createProvider);
    const automationLevel=createAutomationFor(createProvider);
    const compatibleModel=compatibleCreateProvider(createProvider)?compatibleCreateModel():null;
    return{provider:createProvider,projectId:createProject,executionHostId:createHost,workspaceId:createWorkspace||undefined,prompt:withAttachments(promptText,attachments),workMode,automationLevel,...(createProvider==="claude"&&createClaudeTier==="priority"&&claudeFastModeModel(createClaudeModel)?{serviceTier:"priority"}:{}),...(createProvider==="antigravity"?{googleSearchMode:createGoogleSearchMode}:{}),...(createProvider==="codex"?{model:createModel,reasoningEffort:createEffort,serviceTier:createTier,permissionProfile:createPermission,dangerConfirmation:dangerConfirmed,fullAccessAcknowledged:dangerConfirmed,acknowledgementVersion:dangerConfirmed?1:undefined}:{permissionProfile:createPermissionFor(createProvider),model:createProvider==="claude"?(createClaudeModel==="default"?null:createClaudeModel):compatibleModel,reasoningEffort:createProvider==="claude"?(createClaudeEffort==="default"?null:createClaudeEffort):(createCompatibleEfforts[createProvider as CompatibleExecutionProvider]==="default"?null:createCompatibleEfforts[createProvider as CompatibleExecutionProvider]),dangerConfirmation:dangerConfirmed,fullAccessAcknowledged:dangerConfirmed,acknowledgementVersion:dangerConfirmed?1:undefined})};
  }
  // The sent text already left the prompt; anything typed meanwhile stays a draft.
  function finishCreateForm(files:Attachment[]){createOpen=false;createPcAsked=null;createPcPicked=false;createPcFresh=null;if(alwaysOnPc.includes(createWorkspace)){const{[createWorkspace]:_,...others}=createPcChoice;createPcChoice=others;}createAttachments=createAttachments.filter(file=>!files.includes(file));vscodeContext=null;}
  // Recomputed from raw state rather than the reactive snapshot so a keyboard or
  // programmatic caller cannot slip through on a stale derivation.
  function liveProviderAvailability(){return providerAvailability<ProviderId>(conversationProviders,providerAccounts,providerAccountsLoaded);}
  function reviewParticipantsFor(availability:ProviderAvailability<ProviderId>):ProviderId[]{
    const pool=participantList(conversationProviders,reviewEnabled,availability);
    return[createProvider,...pool.filter(provider=>provider!==createProvider)].filter(provider=>pool.includes(provider));
  }
  function conversationParticipantsFor(availability:ProviderAvailability<ProviderId>):ProviderId[]{
    const pool=participantList(conversationProviders,conversationEnabled,availability);
    return[conversationFirstProvider,...pool.filter(provider=>provider!==conversationFirstProvider)].filter(provider=>pool.includes(provider));
  }
  function createSelectionFor(availability:ProviderAvailability<ProviderId>){
    return{
      kind:createKind,
      provider:createKind==="conversation"?conversationFirstProvider:createProvider,
      participants:createKind==="single"?[createProvider]:createKind==="conversation"?conversationParticipantsFor(availability):reviewParticipantsFor(availability)
    };
  }
  // The invariant enforced immediately before any create request leaves the app.
  function blockCreateOnConnection(availability:ProviderAvailability<ProviderId>=liveProviderAvailability()){
    const reason=creationBlockReason(createSelectionFor(availability),availability);
    if(!reason)return false;
    createError=$t(reason==="connections-loading"?"provider.connectionChecking":reason==="needs-two-participants"?"review.needsTwoConnected":"provider.noneConnectedBody");
    return true;
  }
  async function reserveTask(){
    if(createKind!=="single"||!createPrompt.trim()||!createWorkspace||createOpening||sending||createDraftChecking||createConnectionBlocked)return;
    if(blockCreateOnConnection()||blockCreateOnLocation())return;
    sending=true;createError="";const sendKey=uuid(),files=createAttachments;
    try{
      markDraftSending("create",createPrompt,sendKey);
      const data=await api("/api/quota-reservations",{method:"POST",headers:{"Idempotency-Key":sendKey},body:JSON.stringify(currentCreatePayload())});
      quotaReservations=[data.reservation,...quotaReservations.filter(item=>item.id!==data.reservation.id)];
      quota=data.quota?{...quota,[createProvider]:data.quota}:quota;
      settleDraftSending("create",sendKey,true);finishCreateForm(files);
    }catch(e){createError=e instanceof Error?e.message:String(e);draftSendFailed("create",sendKey,e);}finally{sending=false;}
  }
  async function cancelQuotaReservation(item:QuotaReservation){
    if(reservationBusy)return;reservationBusy=item.id;
    try{const data=await api(`/api/quota-reservations/${item.id}/cancel`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});quotaReservations=quotaReservations.map(row=>row.id===item.id?data.reservation:row);}
    catch(e){error=e instanceof Error?e.message:String(e);}finally{reservationBusy=null;}
  }
  async function startQuotaReservationNow(item:QuotaReservation){
    if(reservationBusy||!confirm($t("quotaReservation.startNowConfirm")))return;reservationBusy=item.id;
    try{const data=await api(`/api/quota-reservations/${item.id}/start-now`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});quotaReservations=quotaReservations.map(row=>row.id===item.id?data.reservation:row);if(data.task){taskState.upsert(data.task);await openTask(data.task);}}
    catch(e){error=e instanceof Error?e.message:String(e);}finally{reservationBusy=null;}
  }
  async function retryQuotaReservation(item:QuotaReservation){
    if(reservationBusy)return;reservationBusy=item.id;
    try{const data=await api(`/api/quota-reservations/${item.id}/retry`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});quotaReservations=quotaReservations.map(row=>row.id===item.id?data.reservation:row);}
    catch(e){error=e instanceof Error?e.message:String(e);}finally{reservationBusy=null;}
  }
  async function createTask(overrides?:{prompt:string;attachments:Attachment[];draftKey:"home"|"create"}) {
    const prompt=overrides?overrides.prompt:createPrompt,files=overrides?overrides.attachments:createAttachments,draftKey=overrides?overrides.draftKey:"create";
    if(!prompt.trim()||!createWorkspace||createOpening||sending||(!overrides&&createDraftChecking)||createConnectionBlocked)return false;
    if(!overrides&&createKind!=="single"){await createCollaboration();return !createOpen;}
    if(blockCreateOnConnection()||blockCreateOnLocation())return false;
    sending=true;createError="";
    let sendKey="";
    try {
      if(!$runOnPc&&createSelectedWorkspace?.hostId==="local"){await readRunOnPc(api).catch(()=>{});await tick();}
      // Only what the owner chose is sent as a folder. Otherwise the server finds it in the very text it gets, or asks.
      let toPc=createOnPc;const chosen=!overrides&&createPcPicked;
      const payload=currentCreatePayload(prompt,files);
      const automationLevel=createAutomationFor(createProvider);
      const submit=()=>{sendKey=uuid();markDraftSending(draftKey,prompt,sendKey);return api(toPc?"/api/run-on-pc/tasks":"/api/tasks",{method:"POST",headers:{"Idempotency-Key":sendKey},body:JSON.stringify(!toPc?payload:chosen?{...payload,folder:createPcFolder,folderPicked:true,...(createPcFresh?{fresh:createPcFresh}:{})}:{...payload,auto:true})});};
      let data:any;
      const send=async()=>{
        try{return await submit();}
        catch(cause){
          if(!toPc||(cause as any)?.code!=="RUN_ON_PC_STAYS")throw cause;
          draftSendFailed(draftKey,sendKey,cause);toPc=false;const started=await submit();taskSettingsNotice=$t("runOnPc.staysNote");return started;
        }
      };
      try{data=await send();}
      catch(cause){
        const recoverable=(cause as any)?.code==="AUTOMATIC_EXECUTION_BLOCKED"&&createProvider==="codex"&&createHost==="local"&&automationLevel==="auto";
        if(!recoverable)throw cause;
        const accepted=confirm($t("host.trustedAutoTaskConfirm"));
        if(!accepted){createError=$t("host.trustedAutoTaskRequired");return false;}
        await api("/api/hosts/local/trusted-auto",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({enabled:true,provider:"codex",confirmNoSandbox:true,version:1})});
        data=await submit();
      }
      settleDraftSending(draftKey,sendKey,true);
      // A new task starts its own spool at sequence 1. Carrying the previously
      // viewed task's high-water mark makes the SSE subscription ask for
      // `after=<old sequence>` and makes canApplyLiveSnapshot reject the first
      // snapshots, so the new session rendered nothing until a reload reset it.
      if(createSelectedWorkspace)rememberWorkspace(createSelectedWorkspace);
      if(data.run){noteRun(data.run);finishCreateForm(files);return true;}
      stopLive();discardLive();lastLiveSequence=0;liveIds.clear();taskState.upsert(data.task);selected=data.task;overviewOpen=false;events=[];finishCreateForm(files);
      if(rememberLast)try{localStorage.setItem("deck-create-prefs",JSON.stringify({provider:createProvider,claudeModel:createClaudeModel,claudeEffort:createClaudeEffort,claudePermission:createClaudePermission,claudeWorkMode:createClaudeWorkMode,claudeAutomation:createClaudeAutomation,codexModel:createModel,codexEffort:createEffort,codexTier:createTier,codexPermission:createPermission,codexWorkMode:createCodexWorkMode,codexAutomation:createCodexAutomation,grokModel:createGrokModel,deepseekModel:createDeepseekModel,ollamaModel:createOllamaModel,antigravityModel:createAntigravityModel,...Object.fromEntries(compatibleProviders.flatMap(provider=>[[`${provider}Effort`,createCompatibleEfforts[provider]],[`${provider}WorkMode`,createCompatibleWorkModes[provider]],[`${provider}Automation`,createCompatibleAutomation[provider]],[`${provider}Permission`,permissionForAutomation(provider,createCompatibleAutomation[provider])]]))}));}catch{}
      startLive();
      await loadThreadEvents(data.task,true,true);
      return true;
    } catch(e) { if((e as any)?.code==="RUN_ON_PC_ASK")createPcAsked=prompt;createError=e instanceof Error?e.message:String(e);draftSendFailed(draftKey,sendKey,e);return false; }
    finally { sending=false; }
  }
  async function createCollaboration(){
    const conversation=createKind==="conversation",review=!conversation;
    const availability=liveProviderAvailability();
    const primaryProvider:ProviderId=conversation?conversationFirstProvider:createProvider;
    // The payload participants come from the connected-only list, never from the
    // raw enabled map, so a disconnected provider cannot re-enter the request.
    const enabled:ProviderId[]=conversation?conversationParticipantsFor(availability):reviewParticipantsFor(availability);
    if(!createPrompt.trim()||!createWorkspace||createOpening||sending||createDraftChecking||createConnectionBlocked||conversation&&(!conversationUserNickname.trim()||debateUnlimited&&!debateUnlimitedConfirmed)||review&&reviewFullAutoSelected()&&!dangerConfirmed)return;
    if(blockCreateOnConnection(availability)||blockCreateOnLocation())return;
    sending=true;const sendKey=uuid();
    try{
      const applyReviewFixes=reviewFixesEnabled();
      const participants=enabled.map((provider)=>{
        const modelSettings=conversation?(provider==="codex"?{model:conversationCodexModel||null,reasoningEffort:conversationCodexEffort||null}:provider==="claude"?{model:conversationClaudeModel==="default"?null:conversationClaudeModel,reasoningEffort:conversationClaudeEffort==="default"?null:conversationClaudeEffort}:{model:conversationCompatibleModels[provider]||null,reasoningEffort:conversationCompatibleEfforts[provider]==="default"?null:conversationCompatibleEfforts[provider]}):(provider==="codex"?{model:createModel||null,reasoningEffort:createEffort||null,serviceTier:createTier}:provider==="claude"?{model:createClaudeModel==="default"?null:createClaudeModel,reasoningEffort:createClaudeEffort==="default"?null:createClaudeEffort}:{model:createCompatibleModel(provider as CompatibleExecutionProvider)||null,reasoningEffort:createCompatibleEfforts[provider as CompatibleExecutionProvider]==="default"?null:createCompatibleEfforts[provider as CompatibleExecutionProvider]});
        const toneOverride=conversation?conversationTonePresets[provider]:reviewTonePresets[provider],toneSettings=toneOverride?{tonePreset:toneOverride,...(toneOverride==="custom"?{customTone:conversation?conversationCustomTone(provider):reviewCustomTone(provider)}:{})}:{};
        return{provider,executionHostId:createHost,workspaceId:createWorkspace,permissionMode:applyReviewFixes&&provider===primaryProvider?"write":"read",...modelSettings,automationLevel:conversation?"read":createAutomationFor(provider),...toneSettings};
      });
      const reviewFull=review&&reviewFullAutoSelected();
      const files=createAttachments;markDraftSending("create",createPrompt,sendKey);
      const data=await api("/api/collaborations",{method:"POST",headers:{"Idempotency-Key":sendKey},body:JSON.stringify({projectId:createProject,title:createPrompt.trim().replace(/\s+/g," ").slice(0,80),mode:createKind,primaryProvider,prompt:withAttachments(createPrompt,createAttachments),participants,reviewDepth:createKind==="review"?reviewDepth:undefined,reviewFinalization:createKind==="review"?reviewFinalization:undefined,applyReviewFixes:createKind==="review"?applyReviewFixes:undefined,maxRounds:conversation?(debateUnlimited?null:Math.min(Math.max(debateMaxTurns,1),100)):undefined,unlimitedConfirmation:conversation&&debateUnlimited&&debateUnlimitedConfirmed,debateKind:conversation?debateKind:undefined,conversationFlow:conversation?conversationFlow:undefined,conversationKind:conversation?(debateKind==="artifact-review"?"artifact-review":"casual"):undefined,conversationTurnLength:conversation?conversationTurnLength:undefined,participantOrder:conversation?enabled:undefined,relationshipPreset:conversation?"adult-friends":undefined,userNickname:conversation?conversationUserNickname.trim():undefined,allowModelUserCall:conversation&&conversationFlow==="automatic"?conversationAllowModelUserCall:undefined,conclusionRequested:conversation?conversationConclusionRequested:undefined,conclusionRelativePath:conversation&&conversationConclusionRequested&&conversationConclusionPath.trim()?conversationConclusionPath.trim().replace(/^\/+/,""):undefined,dangerConfirmation:applyReviewFixes||reviewFull&&dangerConfirmed,fullAccessAcknowledged:reviewFull&&dangerConfirmed,acknowledgementVersion:reviewFull&&dangerConfirmed?1:undefined,timeoutMs:(conversation?conversationTimeoutMinutes:collaborationTimeoutMinutes)*60_000})});
      if(conversation)try{localStorage.setItem("deck-conversation-prefs",JSON.stringify({firstProvider:conversationFirstProvider,enabled:conversationEnabled,flow:conversationFlow,allowModelUserCall:conversationAllowModelUserCall,kind:debateKind,useGlobalTone:conversationProviders.every(provider=>!conversationTonePresets[provider]),tonePresets:Object.fromEntries(conversationProviders.map(provider=>[provider,conversationToneFor(provider)])),maxRounds:Math.min(Math.max(debateMaxTurns,1),100),unlimited:debateUnlimited,timeoutMinutes:Math.min(Math.max(conversationTimeoutMinutes,1),480),userNickname:conversationUserNickname.trim(),codexModel:conversationCodexModel,codexEffort:conversationCodexEffort,claudeModel:conversationClaudeModel,claudeEffort:conversationClaudeEffort,...Object.fromEntries(compatibleProviders.flatMap(provider=>[[`${provider}Model`,conversationCompatibleModels[provider]],[`${provider}Effort`,conversationCompatibleEfforts[provider]]]))}));}catch{}
      else if(rememberLast)try{const current=JSON.parse(localStorage.getItem("deck-create-prefs")||"{}");localStorage.setItem("deck-create-prefs",JSON.stringify({...current,reviewEnabled,codexModel:createModel,codexEffort:createEffort,codexTier:createTier,codexAutomation:createCodexAutomation,codexPermission:permissionForAutomation("codex",createCodexAutomation),claudeModel:createClaudeModel,claudeEffort:createClaudeEffort,claudeAutomation:createClaudeAutomation,claudePermission:permissionForAutomation("claude",createClaudeAutomation),grokModel:createGrokModel,deepseekModel:createDeepseekModel,ollamaModel:createOllamaModel,antigravityModel:createAntigravityModel}));}catch{}
      if(createSelectedWorkspace)rememberWorkspace(createSelectedWorkspace);
      collaborations=[data.session,...collaborations.filter(item=>item.id!==data.session.id)];selectedCollaboration=data.session.id;selected=null;settleDraftSending("create",sendKey,true);finishCreateForm(files);debateUnlimitedConfirmed=false;
    }catch(e){error=e instanceof Error?e.message:String(e);draftSendFailed("create",sendKey,e);}finally{sending=false;}
  }
  function currentAssistSource(){
    const result=terminal.has(selected?.status??"pending")?String(selected?.result??"").trim():"";if(result)return result;
    const rows=events.filter(item=>String(item?.content??"").trim()).slice(-80).map(item=>{const role=item.metadata?.role==="user"?$t("conversation.userDefault"):item.metadata?.role==="agent"||item.type==="message_completed"||item.type==="message_delta"?providerDisplayName(selected?.provider??"codex"):item.type.startsWith("command_")?$t("conversation.command"):item.type.startsWith("file_change_")?$t("conversation.fileChange"):$t("conversation.process");return `[${role}] ${String(item.content).trim()}`;});
    return (rows.join("\n\n")||String(selected?.log??selected?.prompt??"").trim()).slice(-20000);
  }
  function openAssist(){if(!selected)return;assistSourceContent=currentAssistSource();const provider=providerDisplayName(selected.provider),activeSession=active.has(selected.status);assistPrompt=$t(activeSession?"assist.defaultActivePrompt":"assist.defaultCompletedPrompt",{provider,content:assistSourceContent});assistTargetProvider=selected.provider==="codex"?"claude":"codex";assistTargetModel="";assistTargetEffort="default";assistTargetTier=null;assistOpen=true;}
  async function createAssist(){if(!selected||!assistTargetModel||!assistPrompt.trim()||!assistSourceContent.trim()||sessionLocked())return;sending=true;try{const data=await api(`/api/tasks/${selected.provider}/${encodeURIComponent(selected.id)}/assist`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({targetProvider:assistTargetProvider,executionHostId:selected.executionHostId??"local",workspaceId:selected.workspaceId,title:$t("assist.sessionTitle",{title:selected.title}),prompt:assistPrompt,sourceContent:assistSourceContent,model:assistTargetModel,reasoningEffort:assistTargetEffort,serviceTier:assistTargetTier})});selectedAssistId=data.session.id;assists=[data.session,...assists.filter(item=>item.id!==data.session.id)];assistOpen=false;assistPrompt="";assistSourceContent="";}catch(e){error=e instanceof Error?e.message:String(e)}finally{sending=false;}}
  // A row always belongs to the panel's current tab, so openTask keeps it.
  async function openFromSessionPanel(entry:BrowserListItem){
    if(entry.kind==="collaboration"){await openCollaboration(entry.id);return;}
    await openTask(entry.task);await tick();
    if(codexDetailOpen&&!selected)sessionPanelCodexKey=taskSessionKey(entry.task);
  }
  const sessionPanelModel=(task:Task)=>task.provider==="claude"?claudeModelName(task.requestedModel):(task.requestedModel??$t("model.default"));
  // Result details: wide screens open them in place, compact screens use the
  // existing sheet behind the composer badge.
  function showTaskOutcome(){if(viewportWidth<=900){outcomeMobileExpanded=true;outcomeMobileDismissed=false;}else outcomeDesktopOpen=true;}
  $: selectedOutcomeAvailable=Boolean(selected&&!followupStarting&&["completed","failed"].includes(selected.status)&&hasTaskOutcomeDetails(taskOutcomeSummary(selected,visibleConversationEvents)));
  async function openCollaboration(id:string){codexRef?.closeDetail();codexDetailOpen=false;stopLive();discardLive();selected=null;events=[];selectedCollaboration=id;}
  function submitFollowupKey(event:KeyboardEvent){if(!shouldSubmitOnEnter(event,enterToSend)||sessionLocked()||(!followup.trim()&&!msgAttachments.length))return;event.preventDefault();void sendFollowup();}
  // ⌘Enter / Ctrl+Enter always starts; a bare Enter follows the "Enter to send" preference.
  function submitCreateKey(event:KeyboardEvent){const permission=createPermissionFor(createProvider),reviewDanger=(createKind==="parallel"||createKind==="review")&&reviewFullAutoSelected();const modifierEnter=event.key==="Enter"&&(event.metaKey||event.ctrlKey)&&!event.altKey&&!event.isComposing;if(!(modifierEnter||shouldSubmitOnEnter(event,enterToSend))||sending||!createPrompt.trim()||createConnectionBlocked||(createKind==="single"&&permission===":danger-full-access"&&!dangerConfirmed)||(reviewDanger&&!dangerConfirmed))return;event.preventDefault();void createTask();}
  async function action(kind:"message"|"fork"|"stop",retryPrompt?:string) {
    // A message on its way to the queue does not keep the running turn from being stopped.
    if(!selected||(kind==="stop"?sessionBusy:sessionLocked()))return;
    const taskId=selected.id,generation=taskOpenGeneration,draft=followup,files=msgAttachments;
    const draftKey=followupDraftKey,sendKey=uuid(),tracksDraft=kind==="message"&&retryPrompt===undefined;
    if(kind==="message")beginFollowup(draftKey,"start");else sending=true;
    if(kind==="stop")stoppingTask=taskId;
    try {
      const suffix=kind==="message"?"messages":kind;
      const sent=retryPrompt??withAttachments(followup,msgAttachments);
      const body=kind==="message"?JSON.stringify({prompt:sent}):JSON.stringify({});
      if(tracksDraft)markDraftSending(draftKey,draft,sendKey);
      const data=await api(`/api/tasks/${selected.provider}/${encodeURIComponent(selected.id)}/${suffix}`,{method:"POST",headers:{"Idempotency-Key":sendKey},body});
      // First of all: a live notice may have shown the new task already.
      if(tracksDraft){settleDraftSending(draftKey,sendKey,true);dropSentFiles(files);}
      if(taskOpenGeneration!==generation||selected?.id!==taskId){
        if(data.task)taskState.upsert(data.task);
        return;
      }
      if(kind==="message"&&data.run)noteRun(data.run);
      else if(kind==="message"&&data.queued){
        // A turn started between the polled snapshot and this request, so the
        // server queued the message instead of opening a second process on the
        // session. The queue panel owns it now; no optimistic request card.
        await queuedTaskStarted(data.task);
      }else if(kind==="message"){
        // Same session: keep the transcript, append the new user turn, stream the new worker.
        flushLive();stopLive();discardLive();const next={...data.task,metadata:{...selected.metadata,...data.task.metadata}};taskState.upsert(next);selected=next;
        lastLiveSequence=next.id===taskId?turnCursor(next):0;
        // Stamp the optimistic request with the turn it belongs to. An anonymous
        // copy cannot be paired with the same row in the server snapshot, so the
        // turn showed two request cards and the log lost its order around them.
        events=[...events,{type:"message",content:sent,timestamp:turnStartedAt(next),taskId:next.id,metadata:{role:"user",section:"request",...(next.metadata?.turnStartedAt?{remoteTurn:next.metadata.turnStartedAt}:{})}} as AgentEvent];
        startLive();
      }else if(kind==="fork"){taskState.upsert(data.task);selected=data.task;events=[];await loadThreadEvents(data.task,true);}
      else{applySelectedSnapshot(data.task);}
    } catch(e) {
      if(kind==="message")noteSendFailure(draftKey,e);else error=e instanceof Error?e.message:String(e);
      if(tracksDraft&&draftSendFailed(draftKey,sendKey,e))dropSentFiles(files);
    }
    finally { if(kind==="message")endFollowup(draftKey);else sending=false;if(kind==="stop")stoppingTask=""; }
  }
  // Edits an earlier input. "replace" keeps this session and drops the edited
  // input with everything after it; "branch" opens the new forked session.
  async function rewindInput(anchor:InputRewindAnchor,prompt:string,mode:InputRewindMode){
    if(!selected||sessionLocked()||active.has(selected.status))return false;
    const current=selected,draftKey=followupDraftKey;sending=true;if(mode==="replace")beginFollowup(draftKey,"start");
    try{
      const data=await api(`/api/tasks/${current.provider}/${encodeURIComponent(current.id)}/rewind`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({prompt,mode,anchor})});
      if(mode==="branch"){taskState.upsert(data.task);await openTask(data.task);return true;}
      flushLive();stopLive();discardLive();
      const next={...data.task,metadata:{...current.metadata,...data.task.metadata}};taskState.upsert(next);selected=next;
      events=[...eventsBeforeInput(events,anchor,current.provider,current.executionHostId),{type:"message",content:prompt,timestamp:turnStartedAt(next),taskId:next.id,metadata:{role:"user",section:"request",...(next.metadata?.turnStartedAt?{remoteTurn:next.metadata.turnStartedAt}:{})}} as AgentEvent];
      lastLiveSequence=next.id===current.id?turnCursor(next):0;liveIds.clear();startLive();
      return true;
    }catch(e){
      error=e instanceof Error?e.message:String(e);
      return false;
    }finally{sending=false;endFollowup(draftKey);}
  }
  // Reads repeat by themselves; the connection indicator already covers them.
  $: if(error&&isReadFailureMessage(error))error="";
  $: inputEditAvailable=Boolean(selected&&(selected.provider==="codex"||selected.provider==="claude")&&selected.owned&&selected.ownership!=="external"&&selected.threadId&&((selected.executionHostId??"local")==="local"||hosts.find(host=>host.id===selected?.executionHostId)?.capabilities?.commands?.includes?.("provider.session.rewind")));
  async function sendFollowup(){
    if(!selected||sessionLocked()||followupChecking===followupDraftKey||(!followup.trim()&&!msgAttachments.length))return;
    if(!active.has(selected.status))return action("message");
    return queueFollowup();
  }
  async function queueFollowup(){
    if(!selected||sessionLocked()||followupChecking===followupDraftKey||(!followup.trim()&&!msgAttachments.length))return;
    const draft=followup,files=msgAttachments,key=followupDraftKey;
    if(!selected.threadId||!messageQueueRef){failFollowup(key,$t("followup.notReady"));return;}
    beginFollowup(key,"queue");
    try{if(await messageQueueRef.enqueue(withAttachments(draft,files),{key,text:draft}))dropSentFiles(files);}catch(e){noteSendFailure(key,e);}finally{endFollowup(key);}
  }
  async function queuedTaskStarted(task:Task){
    if(!selected||task.threadId!==selected.threadId||task.provider!==selected.provider)return;
    if(task.id===selected.id){if(turnAdvanced(selected,task))await followRemoteTurn(task);return;}
    flushLive();stopLive();discardLive();const previous=selected;taskState.upsert(task);selected={...task,metadata:{...previous.metadata,...task.metadata}};lastLiveSequence=0;liveIds.clear();startLive();await loadThreadEvents(selected,true,true);
  }
  async function recoveredTaskStarted(task:Task){taskState.upsert(task);await openTask(task);}
  async function compactContext(){
    if(!selected?.threadId||!selected.owned||active.has(selected.status)||contextRequestBusy)return;
    contextRequestBusy=true;
    try{
      const current=selected;const data=await api(`/api/tasks/${current.provider}/${encodeURIComponent(current.id)}/compact`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});
      const next={...data.task,metadata:{...current.metadata,...data.task.metadata,operation:"context_compaction"}};
      flushLive();stopLive();discardLive();taskState.upsert(next);selected=next;lastLiveSequence=0;liveIds.clear();startLive();
    }catch(e){error=e instanceof Error?e.message:String(e)}finally{contextRequestBusy=false;}
  }
  async function toggleFollow(){if(!selected||selected.owned||sending)return;sending=true;try{const enabled=selected.metadata?.controlState!=="follow",data=await api(`/api/tasks/${selected.provider}/${encodeURIComponent(selected.id)}/follow`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({enabled})});selected=data.task;taskState.upsert(data.task);}catch(e){error=e instanceof Error?e.message:String(e)}finally{sending=false;}}
  async function takeControl(){if(!selected||selected.owned||sending||!confirm($t("session.takeControlOwnedConfirm")))return;sending=true;try{const data=await api(`/api/tasks/${selected.provider}/${encodeURIComponent(selected.id)}/take-control`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({confirm:true})});taskState.upsert(data.task);await openTask(data.task);}catch(e){error=e instanceof Error?e.message:String(e)}finally{sending=false;}}
  async function copy(value:string|null){if(value)await navigator.clipboard.writeText(value);}
  async function copySelected(kind:"task"|"thread"){if(!selected)return;await copy(kind==="task"?(selected.nativeId??selected.id):selected.threadId);}
  function beginRename(){if(!selected)return;renameTitle=selected.title??"";renameEditing=true;}
  function cancelRename(){renameEditing=false;renameTitle=selected?.title??"";}
  function renameKeydown(event:KeyboardEvent){if(event.isComposing)return;if(event.key==="Escape"){event.preventDefault();cancelRename();}else if(event.key==="Enter"){event.preventDefault();void saveRename();}}
  async function saveRename(){
    const current=selected,title=renameTitle.trim();if(!current||!title||renameSaving)return;
    if(title===current.title){cancelRename();return;}
    const sessionId=current.threadId??current.id;renameSaving=true;
    try{
      const data=await api(`/api/sessions/${current.provider}/${encodeURIComponent(sessionId)}/title`,{method:"PATCH",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({title})});
      for(const task of data.tasks??[])taskState.upsert(task);
      if(selected?.id!==current.id)return;
      const updated=(data.tasks??[]).find((task:Task)=>task.id===current.id);
      selected=updated??{...selected,title:data.title??title,metadata:{...selected.metadata,customTitle:data.title??title}};
      taskState.upsert(selected!);renameEditing=false;
    }catch(e){error=e instanceof Error?e.message:String(e);}finally{renameSaving=false;}
  }
  function statusIcon(status:Status){return status==="completed"?Check:status==="failed"?CircleAlert:status==="running"?Activity:status==="waiting"?Clock3:status==="stopped"?Square:Clock3;}
  function executionBackendLabel(metadata:Record<string,any>|undefined){return metadata?.executionBackend?$t(`execution.${metadata.executionBackend}`):metadata?.executionUiLabel??null;}
  const createModelInfo=()=>allCodexModelOptions().find((x:any)=>x.id===createModel);
  const delegationCodexModelInfo=()=>delegationSettings.codex.model?allCodexModelOptions().find((item:any)=>item.id===delegationSettings.codex.model&&!item.hidden):availableCodexModels().find((item:any)=>item.isDefault&&!item.hidden);
  const delegationCodexEfforts=()=>delegationCodexModelInfo()?.supportedReasoningEfforts??[];
  function setDelegationCodexModel(model:string|null){delegationSettings={...delegationSettings,codex:{...delegationSettings.codex,model}};const info=delegationCodexModelInfo();if(delegationSettings.codex.reasoningEffort&&!info?.supportedReasoningEfforts?.some((item:any)=>item.reasoningEffort===delegationSettings.codex.reasoningEffort))delegationSettings={...delegationSettings,codex:{...delegationSettings.codex,reasoningEffort:null}};if(delegationSettings.codex.serviceTier&&!info?.serviceTiers?.some((item:any)=>item.id===delegationSettings.codex.serviceTier))delegationSettings={...delegationSettings,codex:{...delegationSettings.codex,serviceTier:null}};}
  const delegationClaudeModels=()=>availableClaudeModels();
  function mergeModelCandidates(provider:"codex"|"claude",runtime:GlobalModelEntry[]){const custom=[...globalModelCandidates[provider],...globalModelSettings[provider].models].filter(item=>item.source==="custom"),byId=new Map(runtime.map(item=>[item.id,item]));for(const item of custom)byId.set(item.id,item);const candidates=[...byId.values()],selected=globalModelSettings[provider].models.filter(item=>item.source==="custom"||byId.get(item.id)?.source==="runtime");globalModelCandidates={...globalModelCandidates,[provider]:candidates};globalModelSettings={...globalModelSettings,[provider]:{models:selected.length?selected:candidates.slice(0,1)}};}
  function claudeSelectionSnapshot(){return{create:createClaudeModel,conversation:conversationClaudeModel,delegation:delegationSettings.claude.model};}
  function applyClaudeCatalog(data:any){
    const before=claudeSelectionSnapshot(),oldNames=new Map(allClaudeModelOptions().map(item=>[item.id,item.displayName]));
    claudePermissions=data.permissions??claudePermissions;claudeModels=data.models??data.catalog?.models??claudeModels;claudeEfforts=Array.isArray(data.efforts)&&data.efforts.length?data.efforts:[...COMPATIBLE_REASONING_EFFORTS];claudeCatalogMeta=data.catalog??claudeCatalogMeta;
    mergeModelCandidates("claude",claudeModels.filter(item=>item.id!=="default").map(item=>({id:item.id,displayName:item.displayName,source:item.source??"runtime",validatedAt:null})));
    syncAllGlobalModelChoices();
    claudeModelTransitions=claudeSelectionTransitions(before,claudeSelectionSnapshot()).map(item=>({...item,fromName:oldNames.get(item.from)??item.from,toName:claudeModelName(item.to)}));
  }
  let claudeCatalogLoadPromise:Promise<void>|null=null;
  async function loadClaudeModelCatalog(){
    if(claudeCatalogLoadPromise)return claudeCatalogLoadPromise;
    if(claudeModels.length){claudeCatalogLoading=false;return;}
    claudeCatalogLoadPromise=(async()=>{
      claudeCatalogLoading=true;
      try{applyClaudeCatalog(await api("/api/providers/claude/permissions"));}
      catch{/* The create dialog can still use a previously loaded or custom model. */}
      finally{claudeCatalogLoading=false;}
    })();
    try{await claudeCatalogLoadPromise;}finally{claudeCatalogLoadPromise=null;}
  }
  const claudeModelTransitionText=()=>[...new Set(claudeModelTransitions.map(item=>`${item.fromName} → ${item.toName}`))].join(", ");
  function toggleGlobalModel(provider:ProviderId,item:GlobalModelEntry){const current=globalModelSettings[provider].models,exists=current.some(model=>model.id===item.id),models=exists?current.filter(model=>model.id!==item.id):[...current,item];if(!models.length)return;globalModelSettings={...globalModelSettings,[provider]:{models}};syncAllGlobalModelChoices();}
  function addCustomModel(provider:"codex"|"claude",validatedAt:string|null=null){const draft=customModelDraft[provider],id=draft.id.trim(),displayName=draft.displayName.trim()||id;if(!/^[a-z0-9][a-z0-9._:/-]{0,90}(?:\[1m\])?$/i.test(id)){modelValidation={...modelValidation,[provider]:{busy:false,valid:false,detail:$t("model.invalidId")}};return;}const item:GlobalModelEntry={id,displayName,source:"custom",validatedAt},without=globalModelCandidates[provider].filter(model=>model.id!==id);globalModelCandidates={...globalModelCandidates,[provider]:[...without,item]};const selected=globalModelSettings[provider].models.filter(model=>model.id!==id);globalModelSettings={...globalModelSettings,[provider]:{models:[...selected,item]}};customModelDraft={...customModelDraft,[provider]:{id:"",displayName:""}};syncAllGlobalModelChoices();}
  async function validateCustomModel(provider:"codex"|"claude"){const model=customModelDraft[provider].id.trim();if(!model)return;modelValidation={...modelValidation,[provider]:{busy:true}};try{const result=await api("/api/system-settings/models/validate",{method:"POST",body:JSON.stringify({provider,model})});modelValidation={...modelValidation,[provider]:{busy:false,valid:result.valid,detail:result.detailKey?$t(result.detailKey):result.detail}};if(result.valid)addCustomModel(provider,result.validatedAt??new Date().toISOString());}catch(e){modelValidation={...modelValidation,[provider]:{busy:false,valid:false,detail:e instanceof Error?e.message:String(e)}};}}
  async function refreshClaudeModelCatalog(){if(claudeCatalogRefreshing)return;claudeCatalogRefreshing=true;globalSaveNotice="";try{const data=await api("/api/providers/claude/permissions?refresh=true");applyClaudeCatalog(data);}catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}finally{claudeCatalogRefreshing=false;}}
  async function refreshCodexModelCatalog(){if(codexCatalogRefreshing)return;codexCatalogRefreshing=true;globalSaveNotice="";try{const data=await api("/api/providers/codex/models?refresh=true");catalog=data.catalog??catalog;mergeModelCandidates("codex",(catalog.models??[]).filter((item:any)=>!item.hidden).map((item:any)=>({id:item.id,displayName:item.displayName,source:"runtime",validatedAt:null})));syncAllGlobalModelChoices();}catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}finally{codexCatalogRefreshing=false;}}
  async function refreshCompatibleModelCatalog(provider:CompatibleExecutionProvider){if(providerCatalogRefreshing[provider])return;providerCatalogRefreshing={...providerCatalogRefreshing,[provider]:true};globalSaveNotice="";try{const data=await api(`/api/providers/${provider}/models?refresh=true`),candidates=(data.models??[]).map((item:any)=>({id:item.id,displayName:item.displayName??item.id,source:"runtime" as const,validatedAt:null})),ids=new Set(candidates.map((item:GlobalModelEntry)=>item.id)),selected=globalModelSettings[provider].models.filter(item=>ids.has(item.id));globalModelCandidates={...globalModelCandidates,[provider]:candidates};globalModelSettings={...globalModelSettings,[provider]:{models:selected.length?selected:candidates.slice(0,1)}};syncAllGlobalModelChoices();}catch(e){globalSaveNotice=e instanceof Error?e.message:String(e);}finally{const next={...providerCatalogRefreshing};delete next[provider];providerCatalogRefreshing=next;}}
  const canContinue=()=>Boolean(selected?.threadId);
  function createModelChanged(){const m=createModelInfo();if(!m?.supportedReasoningEfforts?.some((x:any)=>x.reasoningEffort===createEffort))createEffort=m?.defaultReasoningEffort??"medium";if(!m?.serviceTiers?.some((x:any)=>x.id==="priority"))createTier=null;}
  const globalCodexModelInfo=()=>allCodexModelOptions().find((x:any)=>x.id===globalCodexModel);
  function globalCodexModelChanged(){const m=globalCodexModelInfo();if(!m?.supportedReasoningEfforts?.some((x:any)=>x.reasoningEffort===globalCodexEffort))globalCodexEffort=m?.defaultReasoningEffort??"medium";if(!m?.serviceTiers?.some((x:any)=>x.id==="priority"))globalCodexTier=null;}
  async function handoffCompleted(task:Task){handoffOpen=false;taskState.upsert(task);await openTask(task);}

  onMount(()=>{
    let disposed=false;
    let disposeApplication=()=>{};
    void loadEmbeddedApps();
    let ownerCheckRunning=false;
    const colorScheme=window.matchMedia("(prefers-color-scheme: light)");
    const syncSystemTheme=()=>{if(theme==="auto")syncThemeChrome();};
    colorScheme.addEventListener("change",syncSystemTheme);
    syncThemeChrome();
    let applicationStarted=false;
    const startApplication=async()=>{
      if(applicationStarted||disposed)return;
      applicationStarted=true;
      await loadExecutionDefaults();
      const deepLinkOpened=await openInitialDeepLink();
      if(disposed)return;
      const removeKeyboardInset=installKeyboardInset();
      // The immersive reading mode must switch off the moment the layout stops
      // being a phone, and must never hide the composer while the soft keyboard
      // is up.
      const trackViewport=()=>{viewportWidth=window.innerWidth;viewportHeight=window.visualViewport?.height??window.innerHeight;keyboardOpen=document.documentElement.hasAttribute("data-keyboard-open");};
      // focusout also fires synchronously when Svelte removes a focused node
      // (closing the command palette), i.e. mid-teardown, where writing state
      // throws state_unsafe_mutation. Defer focus-driven reads past the flush.
      const trackViewportAfterFocus=()=>queueMicrotask(trackViewport);
      const coarseQuery=window.matchMedia("(pointer:coarse)");
      const trackPointer=(event:MediaQueryListEvent)=>{coarsePointer=event.matches;};
      trackViewport();
      window.addEventListener("resize",trackViewport);
      window.visualViewport?.addEventListener("resize",trackViewport);
      window.addEventListener("focusin",trackViewportAfterFocus);
      window.addEventListener("focusout",trackViewportAfterFocus);
      coarseQuery.addEventListener("change",trackPointer);
      const overflowReposition=()=>{if(overflowOpen)placeOverflow();if(filtersOpen)filtersStyle=placeSheet(filtersTrigger,filtersMenu,360);};
      window.addEventListener("keydown",paletteKey);
      window.addEventListener("resize",overflowReposition);
      window.visualViewport?.addEventListener("resize",overflowReposition);
      window.visualViewport?.addEventListener("scroll",overflowReposition);
      const removeViewportTracking=()=>{
        window.removeEventListener("keydown",paletteKey);
        window.removeEventListener("resize",overflowReposition);
        window.visualViewport?.removeEventListener("resize",overflowReposition);
        window.visualViewport?.removeEventListener("scroll",overflowReposition);
        window.removeEventListener("resize",trackViewport);
        window.visualViewport?.removeEventListener("resize",trackViewport);
        window.removeEventListener("focusin",trackViewportAfterFocus);
        window.removeEventListener("focusout",trackViewportAfterFocus);
        coarseQuery.removeEventListener("change",trackPointer);
      };
      startLiveUpdates(receiveLiveNotice);startRunOnPc(api);
      void (async()=>{
        await refresh();
        // Provider rows update through the shared Svelte store. Let the
        // subscription flush before resolving a task deep link against it.
        await tick();
        if(!deepLinkOpened)await openInitialDeepLink();
        if(disposed)return;
        await Promise.allSettled([loadQuota(true),loadPush().then(sendPresence).catch(()=>{})]);
        if(disposed)return;
        shellReady=true;void loadDevice(api);void loadServer(api);
        await Promise.allSettled([
          loadCharacterSettings(),
          loadProviderAccounts(),
          loadPathDisplay(),
          loadPromptPresetSettings(),
          api("/api/setup").then(data=>{setupRequired=Boolean(data.required);setupShowOnStartup=data.preferences?.showOnStartup!==false;})
        ]);
        if(disposed)return;
        await loadGlobalModelSettings();
        await loadClaudeModelCatalog();
      })();
      const listPoller=startPolling(refreshVisibleTaskLists,30000,{immediate:false});
      // The list refresh already brings the tasks when the page returns.
      const statusPoller=startPolling(reason=>Promise.all([reason==="timer"&&!refreshRunning?refreshTaskSnapshot("App.statusDelta").catch(()=>{}):undefined,selected?reconcileSelectedStatus():undefined]),10000,{immediate:false});
      const presencePoller=startPolling(sendPresence,30000,{immediate:false,whenHidden:true});
      const visibility=()=>{void presencePoller.now();if(document.visibilityState==="hidden")stopLive();else{if(!pollingPaused()){void loadPromptPresetSettings();if(quotaNeedsRetry(quota)||quotaIsStale(quota))void loadQuota();}if(selected)startLive();}};
      document.addEventListener("visibilitychange",visibility);
      const reconnected=()=>{
        if(document.visibilityState==="hidden")return;
        visibility();void listPoller.now();void statusPoller.now();
        if(!providerAccountsLoaded)void loadProviderAccounts();
        if(selected)void loadThreadEvents(selected,true,true);
      };
      addEventListener(RECONNECTED_EVENT,reconnected);
      disposeApplication=()=>{stopBuilds();stopRunOnPc();removeEventListener(RECONNECTED_EVENT,reconnected);removeKeyboardInset();removeViewportTracking();listPoller.stop();statusPoller.stop();presencePoller.stop();authPollTimer?.stop();for(const timer of Object.values(runtimeNoticeTimers))if(timer)clearTimeout(timer);clearQuotaRetry();document.removeEventListener("visibilitychange",visibility);stopLive();discardLive();stopAuthStream("codex");stopAuthStream("claude");stopLiveUpdates();};
    };
    const initialize=async()=>{
      if(disposed||ownerCheckRunning||applicationStarted)return;
      ownerCheckRunning=true;
      ownerClaimChecked=false;
      ownerClaimStatusError="";
      ownerClaimInitial=null;
      try{
        await exchangeLocalEntryFragment(location,history);
        try{applyPlatformDefaults(await requestJson("/api/bootstrap/status",{}, {category:"quick",caller:"App.bootstrap"}));}catch{/* Non-loopback deployments do not expose the launcher snapshot. */}
        ownerClaimInitial=await requestJson("/api/bootstrap/owner-claim/status",{}, {category:"quick",caller:"App.ownerClaim"});
        ownerClaimRequired=ownerClaimInitial?.required===true;
        if(!ownerClaimRequired&&location.pathname==="/claim")history.replaceState(null,"","/");
      }catch(value){
        if((value as any)?.status===404)ownerClaimRequired=false;
        else ownerClaimStatusError=value instanceof Error?value.message:String(value);
      }finally{
        ownerClaimChecked=true;
        ownerCheckRunning=false;
      }
      if(disposed||ownerClaimRequired||ownerClaimStatusError)return;
      await startApplication();
    };
    retryOwnerClaimStatus=()=>void initialize();
    void initialize();
    return()=>{
      disposed=true;
      colorScheme.removeEventListener("change",syncSystemTheme);
      retryOwnerClaimStatus=()=>{};
      disposeApplication();
    };
  });
</script>

<svelte:head><meta name="color-scheme" content="dark light" /></svelte:head>

{#snippet shellUtilities(labelled:boolean)}
  <button type="button" data-popup-trigger="quota" class="icon-button quota-btn {barClass(quotaPeak())}" class:labelled class:active={quotaOpen} aria-label={$t("quota.title")} title={quotaResetTitle?`${$t("quota.title")} · ${quotaResetTitle}`:$t("quota.title")} onclick={()=>{closeOverflow();quotaOpen=!quotaOpen;if(quotaOpen)void loadQuota(true);}}><Gauge size={19}/>{#if labelled}<span>{$t("quota.title")}</span>{:else if headerQuota.length}<span class="quota-lines">{#each headerQuota as item (item.provider)}<small class:high={item.pct>=80}>{providerDisplayName(item.provider)} <b>{quotaPct(item.pct)}%</b></small>{/each}</span>{/if}{#if quotaResetSummary.length}<span class="quota-reset-badges" aria-hidden="true">{#each quotaResetSummary as item (item.provider)}<b class="quota-reset-badge {item.provider}">{item.count}</b>{/each}</span>{/if}</button>
  <button type="button" class="icon-button" class:labelled class:active={globalOpen} aria-label={$t("a11y.openSettings")} title={$t("settings.title")} onclick={()=>{closeOverflow();if(globalOpen)closeGlobalSettings();else openGlobalSettings();}}><Settings size={19}/>{#if labelled}<span>{$t("settings.title")}</span>{/if}</button>
  <button type="button" class="icon-button" class:labelled aria-label={$t("a11y.openSearch")} title={$t("palette.open")} onclick={()=>{closeOverflow();openPalette();}}><Search size={19}/>{#if labelled}<span>{$t("palette.open")}</span>{/if}</button>
  {#if labelled&&workspaces.length}<button type="button" class="icon-button labelled" aria-label={$t("nav.files")} title={$t("nav.files")} onclick={()=>{closeOverflow();openFiles();}}><FolderOpen size={19}/><span>{$t("nav.files")}</span></button>{/if}
  <!-- Lists are live, so the desktop header spends no room on refresh; it stays
       in the phone sheet and the command palette. -->
  {#if labelled}<button type="button" class="icon-button" class:labelled aria-label={$t("common.refresh")} title={$t("common.refresh")} disabled={refreshRunning} onclick={()=>{closeOverflow();void refresh();}}><RefreshCw size={19} class={refreshRunning?"spin":""}/><span>{$t("common.refresh")}</span></button>{/if}
{/snippet}

{#snippet providerConnectionsPending()}
  <div class="create-options-loading provider-connection-pending" role="status"><LoaderCircle class="spin" size={17}/><span>{$t("provider.connectionChecking")}</span></div>
{/snippet}

{#snippet promptRecommendation()}
  {#if createPrompt.trim()}<div class="intake-recommendation"><span><strong>{$t("recommend.title")}</strong><small>{$t(`recommend.${intakeRecommendation.reason}`)} · {intakeRecommendation.kind==="review"?$t("create.review"):(intakeRecommendation.provider==="codex"?"Codex":"Claude")}</small></span><Button size="sm" onclick={applyIntakeRecommendation}>{$t("recommend.apply")}</Button></div>{/if}
{/snippet}

{#snippet providerConnectionsEmpty()}
  <div class="create-connection-banner" role="status">
    <CircleAlert size={17}/>
    <div><strong>{$t("provider.noneConnected")}</strong><small>{$t("provider.noneConnectedBody")}</small></div>
    <Button size="sm" onclick={openProviderConnections}>{$t("provider.openConnections")}</Button>
  </div>
{/snippet}

{#snippet inlineProviderAuth(provider:ConnectionAuthProvider,idPrefix:string)}
  {@const account=providerAccounts.find(item=>item.provider===provider)}
  {@const storedAttempt=authAttempts[provider]}
  {@const attempt=isActiveAuthAttempt(storedAttempt)?storedAttempt!:null}
  {@const feedback=authFeedback[provider]}
  <section class="inline-auth-flow" class:connected={account?.state==="connected"} aria-live="polite">
    <header><span class="provider-mark {provider}">{provider==="codex"?"C":provider==="claude"?"Cl":provider==="grok"?"G":"Ag"}</span><span><strong>{$t("auth.inlineTitle",{name:providerName(provider)})}</strong><small>{accountStatusLabel(provider,attempt,account)}</small></span></header>
    {#if feedback}<p class="auth-feedback {feedback.tone}" role="status">{feedback.message}</p>{/if}
    {#if attempt}
      <div class="auth-progress">
        {#if attempt.url}<a class="auth-open" href={attempt.url} target="_blank" rel="noopener noreferrer">{$t(provider==="codex"?"auth.openOpenAI":provider==="antigravity"?"auth.openGoogle":provider==="grok"?"auth.openXai":"auth.openAnthropic")}</a>{:else}<p class="auth-waiting">{$t("auth.preparingPage")}</p>{/if}
        {#if attempt.userCode}<div class="device-code"><span><small>{$t("auth.oneTimeCode")}</small><code>{attempt.userCode}</code></span><button type="button" onclick={()=>copy(attempt.userCode)}>{$t("auth.copyCode")}</button></div>{/if}
        {#if (provider==="claude"||provider==="antigravity")&&attempt.state==="code_required"}
          <form class="auth-code-form" onsubmit={(event)=>{event.preventDefault();void submitAuthCode(provider);}}><label for={`${idPrefix}-${provider}-auth-code`}>{$t(provider==="antigravity"?"auth.antigravityCode":"auth.claudeCode")}</label><div><input id={`${idPrefix}-${provider}-auth-code`} type="text" autocomplete="one-time-code" maxlength="512" value={authCodes[provider]??""} oninput={(event)=>authCodes={...authCodes,[provider]:(event.currentTarget as HTMLInputElement).value}} placeholder={$t("auth.officialPageCode")}/><button type="submit" disabled={!authCodes[provider]?.trim()}>{$t("auth.submitCode")}</button></div></form>
        {/if}
        <button type="button" class="auth-cancel" onclick={()=>cancelProviderLogin(provider)}>{$t("auth.cancelLogin")}</button>
      </div>
    {:else if account?.state==="disconnected"||account?.reloginRequired}
      <p class="inline-auth-help">{$t("auth.inlineBody")}</p>
      <div class="provider-auth-actions">
        {#if provider==="codex"}<button type="button" onclick={()=>startProviderLogin("codex","device")}>{$t("auth.connectCodex")}</button><button type="button" onclick={()=>startProviderLogin("codex","browser")}>{$t("auth.browserLogin")}</button>
        {:else if provider==="claude"}<button type="button" onclick={()=>startProviderLogin("claude","subscription")}>{$t("auth.connectClaudeSubscription")}</button><button type="button" onclick={()=>startProviderLogin("claude","console")}>{$t("auth.connectConsole")}</button><button type="button" onclick={()=>startProviderLogin("claude","sso")}>{$t("auth.connectSso")}</button>
        {:else if provider==="grok"}<button type="button" onclick={()=>startProviderLogin("grok","device")}>{$t("auth.connectGrok")}</button>
        {:else}<button type="button" onclick={()=>startProviderLogin("antigravity",antigravityUsesVertex?"google-cloud":"google-oauth")}>{$t(antigravityUsesVertex?"antigravityExecution.connectCloud":"auth.connectAntigravity")}</button>{/if}
      </div>
    {:else}<p class="inline-auth-ready">{$t("auth.readyToCreate")}</p>{/if}
  </section>
{/snippet}

{#snippet managedScheduleList()}
    {#if managedSchedules.length}
      <details class="quota-reservation-list" aria-label={$t("managedSchedule.list")}>
        <summary>
          <CalendarClock size={16} aria-hidden="true"/>
          {$t("managedSchedule.list")} ({managedSchedules.length})
          {#if managedSchedules.some(item=>item.status==="failed")}
            <span>{$t("managedSchedule.status.failed")}</span>
          {/if}
          <ChevronDown size={16} aria-hidden="true"/>
        </summary>
        <div class="managed-schedule-cards">
        {#each managedSchedules as item (item.id)}
          <article id={`managed-schedule-${item.id}`} class="quota-reservation-card" class:failed={item.status==="failed"}>
            <header><CalendarClock size={14} aria-hidden="true"/><span class="engine {item.provider}">{providerDisplayName(item.provider)}</span><strong title={item.promptPreview}>{item.title||item.promptPreview||$t("task.untitled")}</strong><span class="reservation-status">{$t(`managedSchedule.status.${item.status}`)}</span></header>
            <div class="reservation-meta">
              <span>{$t("managedSchedule.startAt")}: {formatDateTime(item.startAt,$locale)}</span>
              {#if item.model}<span>{item.model}</span>{/if}
              <span>{workspaces.find(workspace=>workspace.id===item.workspaceId)?.displayName??item.workspaceId}</span>
              {#if tasks.some(row=>row.id===item.sourceTaskId)}<button type="button" class="managed-schedule-source" onclick={()=>openManagedScheduleSource(item)}>{$t("managedSchedule.requestedBy")}: {item.sourceTitle||$t("task.untitled")}</button>{:else if item.sourceTitle}<span>{$t("managedSchedule.requestedBy")}: {item.sourceTitle}</span>{/if}
            </div>
            {#if item.error}<p>{item.error}</p>{/if}
            {#if item.status==="scheduled"}<footer><button type="button" disabled={managedScheduleBusy===item.id} onclick={()=>managedScheduleAction(item,"start-now")}>{$t("managedSchedule.startNow")}</button><button type="button" disabled={managedScheduleBusy===item.id} onclick={()=>managedScheduleAction(item,"cancel")}>{$t("managedSchedule.cancel")}</button></footer>{/if}
            {#if item.status==="failed"}<footer><button type="button" disabled={managedScheduleBusy===item.id} onclick={()=>managedScheduleAction(item,"start-now")}>{$t("managedSchedule.retry")}</button><button type="button" disabled={managedScheduleBusy===item.id} onclick={()=>managedScheduleAction(item,"cancel")}>{$t("managedSchedule.dismiss")}</button></footer>{/if}
          </article>
        {/each}
        </div>
      </details>
    {/if}
{/snippet}

{#snippet browserShell()}
    <section class="browser-shell" class:codex-browser={engine==="codex"&&!codexDetailOpen}>
      <div class="quota-reservation-list" aria-label={$t("quotaReservation.list")}>
        {#each quotaReservations.filter(item=>item.status!=="started"&&item.status!=="cancelled") as item (item.id)}
          {@const reservationQuota=quota?.[item.provider]}
          <article id={`quota-reservation-${item.id}`} class="quota-reservation-card" class:failed={item.status==="failed"} class:focused={reservationFocusId===item.id}>
            <header><span class="engine {item.provider}">{providerDisplayName(item.provider)}</span><strong>{item.title||$t("task.untitled")}</strong><span class="reservation-status">{$t(`quotaReservation.status.${item.status}`)}</span></header>
            <div class="reservation-meta">
              <span>{hosts.find(host=>host.id===item.executionHostId)?.displayName??item.executionHostId}</span>
              <span>{workspaces.find(workspace=>workspace.id===item.workspaceId)?.displayName??item.workspaceId}</span>
              <span>{$t("quotaReservation.nextCheck")}: {formatDateTime(item.nextCheckAt,$locale)}</span>
            </div>
            <div class="reservation-quota">
              <span>{$t("quota.fiveHours")} {quotaPct(reservationQuota?.fiveHour?.pct)}%{#if reservationQuota?.fiveHour?.resetsAt} · {fmtReset(reservationQuota.fiveHour.resetsAt,reservationQuota.fiveHour.resetLabel)}{/if}</span>
              <span>{$t("quota.weekly")} {quotaPct(reservationQuota?.sevenDay?.pct)}%</span>
              <span>{$t("quotaReservation.lastCheck")}: {item.lastQuotaCheckAt?formatDateTime(item.lastQuotaCheckAt,$locale):$t("common.unavailable")} · {item.lastQuotaStatus??$t("common.unknown")}</span>
            </div>
            {#if item.error}<p>{item.error}</p>{/if}
            {#if item.status==="waiting-quota"}<footer><button type="button" disabled={reservationBusy===item.id} onclick={()=>startQuotaReservationNow(item)}>{$t("quotaReservation.startNow")}</button><button type="button" disabled={reservationBusy===item.id} onclick={()=>cancelQuotaReservation(item)}>{$t("quotaReservation.cancel")}</button></footer>{/if}
            {#if item.status==="failed"}<footer><button type="button" disabled={reservationBusy===item.id} onclick={()=>retryQuotaReservation(item)}>{$t("quotaReservation.retry")}</button></footer>{/if}
          </article>
        {/each}
      </div>
    {#if !sessionPanelShown}<WaitingRuns/>{/if}
    {@render managedScheduleList()}
    {#if collaborationBoardOpen}
      <CollaborationBoardPage {api} {workspaces} executionConfig={boardExecutionConfig} sessionCandidates={collaborationBoardSessionCandidates()} initialCardId={collaborationBoardInitialCardId} onclose={openOverview} oncardschange={(ids)=>collaborationBoardCardIds=new Set(ids)} onaction={()=>refreshTaskSnapshot("App.collaborationBoardAction")} onopensession={(kind,id)=>kind==="task"?tasks.find(task=>task.id===id)&&openTask(tasks.find(task=>task.id===id)!):openCollaboration(id)}/>
    {:else if overviewOpen}
      {@const overviewTasks=tasks.filter(task=>sessionMatchesConversationScope(task,"regular",tasks,sessionClassificationContext))}
      {@const overviewActive=latestThreadRows(overviewTasks).filter(task=>active.has(task.status))}
      {@const overviewWaiting=overviewActive.filter(task=>task.status==="waiting")}
      {@const overviewRunning=overviewActive.filter(task=>task.status!=="waiting")}
      {@const overviewFresh=freshTasks(overviewTasks,panelPrefs)}
      {@const overviewCompleted=latestThreadRows(overviewTasks).filter(task=>task.status==="completed"&&!overviewFresh.some(item=>item.entry.id===task.id)).sort((left,right)=>right.updatedAt.localeCompare(left.updatedAt)).slice(0,5)}
      <main class="overview-page home-page" aria-label={$t("nav.home")}>
        {#if claudeTokenNotice&&tokenNeedsAttention(claudeTokenNotice)}
          <div class="token-expiry-banner" class:urgent={claudeTokenNotice.invalid||claudeTokenNotice.level==="expired"||claudeTokenNotice.level==="warn"} role="status">
            <KeyRound size={15}/>
            <span>{claudeTokenNotice.invalid?$t("claudeToken.bannerInvalid"):claudeTokenNotice.level==="expired"?$t("claudeToken.bannerExpired"):$t("claudeToken.bannerSoon",{date:tokenDate(claudeTokenNotice.expiresAt),dday:tokenDdayLabel(claudeTokenNotice.daysLeft)})}</span>
            <Button size="sm" onclick={()=>openProviderSettings("claude","account")}>{$t("claudeToken.bannerAction")}</Button>
          </div>
        {/if}
        <section class="home-ask" data-agent={homeAgent}>
          <header>
            <AgentFace provider={homeAgent} shape="full" emotion={homeStarting?"coding":"happy"}/>
            <h1>{$t("home.askTitle")}</h1>
            {#if creatableProviders.length>1}<div class="home-ask-agents" role="radiogroup" aria-label={$t("home.askAgent")}>
              {#each creatableProviders as provider (provider)}<button type="button" role="radio" aria-checked={homeAgent===provider} aria-label={providerDisplayName(provider)} title={providerDisplayName(provider)} onclick={()=>homeProvider=provider}><AgentFace {provider}/></button>{/each}
            </div>{/if}
          </header>
          <div class="home-ask-box">
            <textarea bind:value={homePrompt} rows="2" maxlength="20000" placeholder={$t("home.askPlaceholder")} aria-label={$t("home.askTitle")} disabled={providerConnectionPhase==="none"||homeStarting} onkeydown={homePromptKey}></textarea>
            <div class="home-ask-bar">
              {#if workspaces.length}<label class="home-ask-workspace" title={homeOnPc?$t("runOnPc.homeAlways"):undefined}>{#if homeOnPc}<Monitor size={15}/>{:else}<FolderGit2 size={15}/>{/if}<select value={homeWorkspaceId} aria-label={$t("home.askWorkspace")} onchange={(event)=>homeWorkspace=event.currentTarget.value}>{#each workspaces as workspace (workspace.id)}<option value={workspace.id}>{workspace.displayName}</option>{/each}</select>{#if homeOnPc}<small>{$t("runOnPc.homeMark")}</small>{/if}</label>{/if}
              <button type="button" class="home-ask-model" title={$t("home.askOptions")} aria-label={`${homeModelLabel}, ${$t("home.askOptions")}`} disabled={homeStarting} onclick={()=>void openCreateFromHome(false)}>{homeModelLabel}<ChevronDown size={14}/></button>
              <button type="button" class="home-ask-start" disabled={!homePrompt.trim()||!homeWorkspaceId||homeStarting||providerConnectionPhase!=="ready"} onclick={()=>void openCreateFromHome(true)}>{#if homeStarting}<LoaderCircle class="spin" size={16}/>{/if}{$t("create.start")}</button>
            </div>
          </div>
        </section>
        <div class="overview-grid">
          <div class="overview-main">
            <section class="overview-panel home-turn">
              <header><h2>{$t("panel.mine")}{#if overviewWaiting.length+overviewFresh.length} <b>{overviewWaiting.length+overviewFresh.length}</b>{/if}</h2>{#if overviewFresh.length}<button class="home-link" type="button" onclick={()=>panelPrefs=markAllSeen(panelPrefs,overviewFresh)}>{$t("home.markRead")}</button>{/if}</header>
              {#each overviewWaiting as task (task.id)}
                <article class="home-turn-item wait" data-agent={task.provider}>
                  <AgentFace provider={task.provider} emotion="confused"/>
                  <div class="home-turn-copy">
                    <button type="button" class="home-turn-open" onclick={()=>openTask(task)}><strong>{task.title||$t("task.untitled")}</strong><time datetime={task.updatedAt}>{ago(task.updatedAt)}</time></button>
                    <p><em>{$t("home.turnWaiting")}</em> · {workspaces.find(item=>item.id===task.workspaceId)?.displayName??projectLabel(task)}</p>
                    <ApprovalPanel {api} {task}/>
                    <UserInputPanel {api} {task}/>
                  </div>
                </article>
              {/each}
              {#each overviewFresh.slice(0,8) as item (item.key)}
                {@const task=item.entry}
                <article class="home-turn-item" class:fail={item.state==="failed"} class:fresh={item.state!=="failed"} data-agent={task.provider}>
                  <AgentFace provider={task.provider} emotion={item.state==="failed"?"sad":"happy"}/>
                  <div class="home-turn-copy">
                    <button type="button" class="home-turn-open" onclick={()=>openTask(task)}><strong>{task.title||$t("task.untitled")}</strong><time datetime={task.updatedAt}>{ago(task.updatedAt)}</time></button>
                    <p><em>{$t(item.state==="failed"?"home.turnFailed":"home.turnNew")}</em> · {workspaces.find(row=>row.id===task.workspaceId)?.displayName??projectLabel(task)}</p>
                  </div>
                </article>
              {/each}
              {#if overviewFresh.length>8}<button type="button" class="home-more" onclick={openSessions}>{$t("panel.showMore",{count:overviewFresh.length-8})}</button>{/if}
              {#if !overviewWaiting.length&&!overviewFresh.length}<p class="home-clear">{$t(loading?"task.loading":"home.turnClear")}</p>{/if}
            </section>
            <section class="overview-panel overview-recent">
              <header><h2>{$t("overview.recent")}</h2><button class="home-link" type="button" onclick={openSessions}>{$t("overview.allSessions")} <ChevronRight size={13}/></button></header>
              <div class="overview-recent-list">
                {#each overviewCompleted as task (task.id)}
                  <button class="home-list-row" type="button" onclick={()=>openTask(task)}>
                    <AgentFace provider={task.provider}/>
                    <span class="home-list-copy">
                      <strong>{task.title||$t("task.untitled")}</strong>
                      <span class="home-list-meta meta">
                        <SessionModelBadges provider={task.provider} modelLabel={task.provider==="claude"?claudeModelName(task.requestedModel):(task.requestedModel??$t("model.default"))} effort={task.requestedReasoningEffort} serviceTier={task.requestedServiceTier}/>
                        <span>· {workspaces.find(item=>item.id===task.workspaceId)?.displayName??projectLabel(task)}</span>
                      </span>
                    </span>
                    <time datetime={task.updatedAt}>{ago(task.updatedAt)}</time>
                  </button>
                {:else}
                  <p class="home-list-row home-list-note">{$t("overview.noRecent")}</p>
                {/each}
              </div>
            </section>
            <CollaborationBoardPanel {api} {workspaces} executionConfig={boardExecutionConfig} onopen={openCollaborationBoard} onopenall={()=>openCollaborationBoard()}/>
          </div>
          <aside class="overview-side">
          <section class="overview-panel overview-active">
            <header><h2>{$t("status.badge.running")}{#if overviewRunning.length} <b>{overviewRunning.length}</b>{/if}</h2><button type="button" class="home-link" onclick={openSessions}>{$t("overview.allSessions")} <ChevronRight size={13}/></button></header>
            {#each overviewRunning as task (task.id)}
              <TaskLivenessPanel {task} {api} density="compact" hostName={hostName(task.executionHostId)} workspaceName={workspaces.find(item=>item.id===task.workspaceId)?.displayName??projectLabel(task)} onopen={()=>openTask(task)}/>
            {:else}
              <p class="home-clear">{$t(loading?"task.loading":"overview.noActive")}</p>
            {/each}
          </section>
            <section class="overview-panel overview-quick">
              <header><h2>{$t("overview.quickCreate")}</h2></header>
              <div class="overview-quick-grid">
                {#snippet quickAction(Icon: typeof Bot, title:string, description:string, action:()=>void)}
                  <button type="button" class="home-list-row" onclick={action}>
                    <span class="home-row-icon"><Icon size={14}/></span>
                    <span class="home-list-copy"><strong>{title}</strong><small>{description}</small></span>
                    <ChevronRight class="home-chevron" size={14}/>
                  </button>
                {/snippet}
                {#if providerConnectionPhase==="none"}
                  <div class="home-list-row home-warning-row">
                    <span class="home-row-icon warn"><TriangleAlert size={14}/></span>
                    <span class="home-list-copy"><strong>{$t("provider.noneConnected")}</strong><small>{$t("home.connectProviderHint")}</small></span>
                    <button type="button" class="home-tonal" onclick={openProviderConnections}>{$t("provider.connectionSettings")}</button>
                  </div>
                {/if}
                {#if providerConnected(providerConnections,"codex")}{@render quickAction(SquareTerminal,$t("overview.newCodex"),$t("overview.newCodexBody"),()=>openOverviewCreate("codex"))}{/if}
                {#if providerConnected(providerConnections,"claude")}{@render quickAction(Bot,$t("overview.newClaude"),$t("overview.newClaudeBody"),()=>openOverviewCreate("claude"))}{/if}
                {#if creatableProviders.length}{@render quickAction(KanbanSquare,$t("collaborationBoard.newCard"),$t("collaborationBoard.quickCreateBody"),()=>openCollaborationBoard())}{/if}
                {#if creatableProviders.length>1}{@render quickAction(GitPullRequest,$t("overview.startReview"),$t("overview.startReviewBody"),openOverviewReview)}{/if}
                {@render quickAction(Server,$t("overview.connectWorker"),$t("home.addRemoteHost"),openOverviewWorker)}
              </div>
            </section>
            <section class="overview-panel home-workspaces">
              <header><h2>{$t("nav.workspaces")}</h2><button class="home-link" type="button" onclick={()=>{globalTab="workspace";openGlobalSettings();}}>{$t("settings.title")} <ChevronRight size={13}/></button></header>
              {#each workspaces.slice(0,8) as workspace (workspace.id)}
                {@const files=fileCountsFor(workspace)}
                <div class="home-list-row home-workspace-row"><button type="button" class="home-workspace-open" title={$t("home.openFilesIn",{name:workspace.displayName})} onclick={()=>openFilesPage(workspace)}>
                  <span class="home-row-icon"><FolderGit2 size={14}/></span>
                  <span class="home-list-copy"><strong>{workspace.displayName}</strong><small>{hostName(workspace.hostId)}{#if workspace.lastGitStatus?.branch} · {workspace.lastGitStatus.branch}{/if}{#if reclaimableBytes[workspace.id]} · {$t("home.reclaimable",{size:formatFileSize(reclaimableBytes[workspace.id],$locale)})}{/if}</small></span>
                  <span class="home-mini" class:warn={Boolean(files?.code)}>{files?.code?$t("session.codeChanges",{count:files.code}):files?.existing?$t("session.existingFiles",{count:files.existing}):$t("home.workspaceClean")}</span>
                </button><button type="button" class="icon-button" aria-label={`${workspace.displayName}, ${$t("home.newTaskIn")}`} title={$t("home.newTaskIn")} onclick={()=>void openCreateInWorkspace(workspace)}><Plus size={17}/></button></div>
              {:else}
                <p class="home-list-row home-list-note">{$t("home.noWorkspaces")}</p>
              {/each}
            </section>
            <section class="overview-panel overview-workers">
              <header><h2>{$t("overview.workers")}</h2><span class="home-list-note">{$t("overview.justUpdated")}</span></header>
              <div class="overview-worker-list">
                {#if $server?.card}{@const running=latestThreadRows(tasks).filter(task=>(task.executionHostId??"local")==="local"&&active.has(task.status)).length}<div class="overview-device"><DeviceCard own name={hostName("local")} detail={running?$t("overview.hostActive",{count:running}):""} onopen={openTaskById}/></div>{/if}
                {#if $device?.enabled}<div class="overview-device"><DeviceCard onopen={openTaskById}/></div>{/if}
                {#each hosts.filter(item=>!isDeviceHost(item,$device)&&!($server?.card&&item.id==="local")) as host}
                  {@const online=host.status==="online"||host.status==="connected"}
                  {@const hostTasks=latestThreadRows(tasks).filter(task=>(task.executionHostId??"local")===host.id)}
                  {@const activeCount=hostTasks.filter(task=>active.has(task.status)).length}
                  {@const providers=[...new Set(hostTasks.map(task=>providerDisplayName(task.provider)))]}
                  <div class="home-list-row">
                    <i class="home-worker-dot" class:online></i>
                    <span class="home-list-copy">
                      <strong>{host.displayName}</strong>
                      <small>{activeCount?$t("overview.hostActive",{count:activeCount}):$t("overview.hostIdle")}{#if providers.length} · {providers.join(" · ")}{/if}</small>
                      <small>{host.lastSeenAt?$t("overview.heartbeat",{time:ago(host.lastSeenAt)}):$t("home.heartbeatPending")}</small>
                    </span>
                    {#if online}<span class="home-mini ok">{$t("status.online")}</span>
                    {:else}<button type="button" class="home-tonal" onclick={openOverviewWorker}>{$t("overview.diagnoseHost")}</button>{/if}
                  </div>
                {:else}
                  {#if !$server?.card}<p class="home-list-row home-list-note">{$t("overview.noWorkers")}</p>{/if}
                {/each}
              </div>
            </section>
          </aside>
        </div>
      </main>
    {:else}
    {#if !codexDetailOpen}
    <div class="sessions-head">
      <div class="sessions-toolbar">
        <label class="sessions-search"><Search size={16}/><input value={query} oninput={(event)=>updateSearchQuery(event.currentTarget.value)} placeholder={$t("sessions.searchPlaceholder")} aria-label={$t("sessions.searchPlaceholder")}/>{#if query}<button type="button" class="icon-button" aria-label={$t("common.clear")} onclick={()=>{updateSearchQuery("");searchOpen=false;}}><X size={15}/></button>{/if}</label>
        {#if query.trim()}<button type="button" class="ui-btn ui-btn-sm" class:active={searchOpen} aria-pressed={searchOpen} onclick={()=>{searchOpen=!searchOpen;}}>{$t("sessions.searchHistory")}</button>{/if}
        <button type="button" bind:this={filtersTrigger} data-popup-trigger="session-filters" class="ui-btn ui-btn-sm sessions-filter-button" class:active={filtersOpen||filterChips.length>0} aria-haspopup="true" aria-expanded={filtersOpen} onclick={toggleFilters}><SlidersHorizontal size={14}/><span>{$t("sessions.filter")}</span>{#if filterChips.length}<b class="nav-count">{filterChips.length}</b>{/if}</button>
        {#if engine==="conversation"||engine==="collaboration-work"}
          {#if engine==="conversation"}<button type="button" class="ui-btn ui-btn-sm ui-btn-ghost" aria-expanded={conversationDocumentsOpen} onclick={()=>conversationDocumentsOpen=!conversationDocumentsOpen} disabled={!conversationDocuments.length}><FileText size={14}/>{$t("conclusion.manage",{count:conversationDocuments.length})}</button>{/if}
          {#if !conversationBulkMode}<button type="button" class="ui-btn ui-btn-sm ui-btn-ghost" onclick={startConversationBulkMode} disabled={!(engine==="conversation"?visibleCollaborations(true):visibleWorkCollaborations()).some(canBulkDeleteConversation)}>{$t("bulk.select")}</button>{/if}
        {:else if !taskBulkMode}
          <button type="button" class="ui-btn ui-btn-sm ui-btn-ghost" onclick={startTaskBulkMode} disabled={!grouped().some(canBulkDeleteTask)}>{$t("bulk.select")}</button>
        {/if}
      </div>
      {#if engine!=="conversation"}
      <!-- One click to another model's sessions, as before the redesign. -->
      <nav class="filters engine-tabs" aria-label={$t("session.engineFilter")}>
        {#each sessionEngineTabs as item}
          <button class:active={engine===item[0]} onclick={()=>selectEngine(item[0])}>{item[1]}</button>
        {/each}
      </nav>
      {/if}
      <nav class="session-view-tabs" aria-label={$t("session.statusFilter")}>
        {#each SESSION_VIEW_TABS as tab (tab)}<button type="button" class:active={viewTab===tab} aria-current={viewTab===tab?"page":undefined} onclick={()=>selectViewTab(tab)}>{$t(`sessions.viewTab.${tab}`)}</button>{/each}
      </nav>
      {#if filterChips.length}
        <div class="filter-chips" role="list" aria-label={$t("sessions.filter")}>
          {#each filterChips as chip (chip.id)}<span class="filter-chip" role="listitem">{chip.label}<button type="button" aria-label={$t("sessions.removeFilter",{label:chip.label})} onclick={chip.clear}><X size={12}/></button></span>{/each}
          <button type="button" class="filter-chips-clear" onclick={clearAllFilters}>{$t("sessions.clearFilters")}</button>
        </div>
      {/if}
    </div>
    <div bind:this={filtersMenu} class="session-filter-pop" popover="manual" role="group" aria-label={$t("sessions.filter")} style={filtersStyle} use:dismissOnOutside={{onDismiss:closeFilters,triggerSelector:'[data-popup-trigger="session-filters"]'}}>
      <label class="session-filter-field">{$t("sessions.filterStatus")}<select value={currentStatus} onchange={(event)=>selectStatus((event.currentTarget as HTMLSelectElement).value as typeof statusFilter)}>{#each [["",$t("common.all")],["active",$t("task.status.running")],["waiting",$t("task.status.waiting")],["done",$t("task.status.completed")],["failed",$t("task.status.failed")]] as item}<option value={item[0]}>{item[1]}</option>{/each}</select></label>
      {#if engine==="codex"}
      <div class="session-select-filters" role="region" aria-label={$t("session.filters")}>
        <label>{$t("session.project")}<select bind:value={codexProjectFilter}><option value="">{$t("common.all")}</option>{#each projects as item}<option value={item.id}>{item.name}</option>{/each}</select></label>
        <label>{$t("session.source")}<select bind:value={codexSourceFilter}><option value="">{$t("common.all")}</option><option value="claudex-workhouse">Claudex Workhouse</option><option value="cx">cx</option><option value="cli">CLI</option><option value="vscode">VS Code</option><option value="appServer">app-server</option></select></label>
        <label>{$t("session.owner")}<select bind:value={codexOwnershipFilter}><option value="">{$t("common.all")}</option><option value="claudex-workhouse">Claudex Workhouse</option><option value="external-cx">{$t("session.ownership.externalCx")}</option><option value="external">{$t("session.ownership.externalCodex")}</option><option value="unknown">{$t("common.unknown")}</option></select></label>
        <label>{$t("session.model")}<select bind:value={codexModelFilter}><option value="">{$t("common.all")}</option>{#each availableCodexModels() as item}<option value={item.id}>{modelLabel(item)}</option>{/each}</select></label>
      </div>
      {:else if engine!=="conversation"&&engine!=="collaboration-work"}
      <div class="session-select-filters" aria-label={$t("session.filters")}>
        <label>{$t("session.host")}<select bind:value={hostFilter}><option value="">{$t("common.all")}</option>{#each hosts as item}<option value={item.id}>{modelLabel(item)}</option>{/each}</select></label>
        <label>{$t("session.workspace")}<select bind:value={workspaceFilter}><option value="">{$t("common.all")}</option>{#each workspaces.filter(item=>!hostFilter||item.hostId===hostFilter) as item}<option value={item.id}>{modelLabel(item)}</option>{/each}</select></label>
        <label>{$t("session.owner")}<select bind:value={ownershipFilter}><option value="">{$t("common.all")}</option><option value="claudex-workhouse">Claudex Workhouse</option><option value="external">{$t("session.ownership.external")}</option><option value="external-cx">{$t("session.ownership.externalCx")}</option><option value="unknown">{$t("common.unknown")}</option></select></label>
        <label>{$t("session.source")}<select bind:value={sourceFilter}><option value="">{$t("common.all")}</option>{#each [...new Set(tasks.map(item=>item.source??"unknown"))] as value}<option {value}>{value}</option>{/each}</select></label>
        <label>{$t("session.workChain")}<select bind:value={chainFilter}><option value="">{$t("common.all")}</option>{#each [...new Set(tasks.map(item=>item.workChainId).filter((value):value is string=>Boolean(value)))] as value}<option {value}>{value.slice(0,8)}…</option>{/each}</select></label>
      </div>
      {/if}
    </div>
    {/if}
    {#if codexMounted}<div class="codex-session-pane" hidden={engine!=="codex"&&!codexDetailOpen}><CodexSessions onresetfilters={resetSessionList} active={engine==="codex"||codexDetailOpen} {compactShell} {api} bind:this={codexRef} bind:status={codexStatus} bind:projectId={codexProjectFilter} bind:source={codexSourceFilter} bind:ownership={codexOwnershipFilter} bind:model={codexModelFilter} sessionScope="regular" classificationContext={sessionClassificationContext} {taskState} {query} {enterToSend} {scrollAutoSwitch} {projects} {workspaces} {hosts} modelOptions={availableCodexModels()} providerQuota={quota?.codex??null} {codexAvatar} onDetail={(o,taskId)=>{codexDetailOpen=o;codexDetailTaskId=taskId??null;}} onRecentStatus={(recent)=>codexSessionRecent=recent} onOpenTask={(task)=>openTask(task)} onOpenFile={openConversationFile} onSessionMenu={openCodexRowMenu} onRestart={restartElsewhere} onDelete={(target)=>void sessionDeletion?.ask(target)}/></div>{/if}
    {#if engine!=="codex"&&!codexDetailOpen}<main class="task-list session-browser-list">
      {#if searchOpen&&query.trim()}
        <HistorySearchResults {api} {query} {workspaces} initialProvider={engine==="claude"?"claude":""} onopen={openHistoryResult}/>
      {:else}
      {#if engine==="conversation"||engine==="collaboration-work"}
      {#if conversationBulkMode}
          {@const selectableOnPage=conversationPageSessions().filter(canBulkDeleteConversation)}
          {@const pageFullySelected=selectableOnPage.length>0&&selectableOnPage.every(item=>conversationBulkSelected.has(item.id))}
      <div class="bulk-session-toolbar active">
          <span>{$t("bulk.selected",{count:conversationBulkSelected.size})}</span>
          <button onclick={toggleConversationPageBulk} disabled={!selectableOnPage.length}>{$t(pageFullySelected?"bulk.unselectPage":"bulk.selectPage")}</button>
          <button onclick={exitConversationBulkMode}>{$t("common.cancel")}</button>
          <button class="destructive" onclick={openConversationBulkDelete} disabled={!conversationBulkSelected.size}><Trash2 size={16}/>{$t("common.delete")}</button>
      </div>
      {/if}
      {#if engine==="conversation"&&conversationDocumentsOpen}<ConversationDocumentManager documents={conversationDocuments} deletingId={conversationDocumentDeleting} onopen={openManagedConversationDocument} ondelete={deleteManagedConversationDocument} onclose={()=>conversationDocumentsOpen=false}/>{/if}
      {:else if taskBulkMode}
          {@const selectableOnPage=taskPageSessions().filter(canBulkDeleteTask)}
          {@const pageFullySelected=selectableOnPage.length>0&&selectableOnPage.every(task=>taskBulkSelected.has(taskSessionKey(task)))}
      <div class="bulk-session-toolbar active">
          <span>{$t("bulk.selected",{count:taskBulkSelected.size})}</span>
          <button onclick={toggleTaskPageBulk} disabled={!selectableOnPage.length}>{$t(pageFullySelected?"bulk.unselectPage":"bulk.selectPage")}</button>
          <button onclick={exitTaskBulkMode}>{$t("common.cancel")}</button>
          <button class="destructive" onclick={openTaskBulkDelete} disabled={!taskBulkSelected.size}><Trash2 size={16}/>{$t("common.delete")}</button>
      </div>
      {/if}
      {#if !browserRows.length}<SessionListState {loading} onreset={resetSessionList}/>
      {:else}
        {@const list = browserRows}
        {@const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE))}
        {@const cur = Math.min(page, pageCount)}
        {@const pageEntries = list.slice((cur-1)*PAGE_SIZE, cur*PAGE_SIZE)}
        <WorkspaceGitOverview items={gitOverviewForAllSessions()}/>
        {#each groupBrowserItems(pageEntries) as group (group.key)}
        <h3 class="session-group-head"><span>{$t(`sessions.group.${group.key}`)}</span><small>{group.items.length}</small></h3>
        {#each group.items as {entry} (`${entry.kind}:${entry.id}`)}
          {#if entry.kind==="collaboration"}
            {@const item=entry.collaboration}
            {@const bulkEligible=canBulkDeleteConversation(item)}
            {@const bulkChecked=conversationBulkSelected.has(item.id)}
            <div class="session-card-row" use:sessionMenuGesture={(point)=>{if(!taskBulkMode&&!conversationBulkMode)openRowMenu(entry,point);}}>
            <button class="task-card session-card collaboration-card" class:failed={item.status==="failed"} class:bulk-selected={conversationBulkMode&&bulkChecked} class:bulk-unavailable={taskBulkMode||conversationBulkMode&&!bulkEligible} disabled={taskBulkMode||conversationBulkMode&&!bulkEligible} aria-pressed={conversationBulkMode?bulkChecked:undefined} title={conversationBulkMode&&!bulkEligible?$t("bulk.cannotDeleteRunningConversation"):undefined} onclick={()=>conversationBulkMode?toggleConversationBulk(item):openCollaboration(item.id)}>
              {#if conversationBulkMode}<span class="bulk-check" class:checked={bulkChecked} aria-hidden="true">{#if bulkChecked}<Check size={17}/>{/if}</span>{:else}<span class="session-card-face" class:pair={collaborationFaces(item).length>1}>{#each collaborationFaces(item).slice(0,3) as provider}<AgentFace {provider}/>{/each}<span class="status-mark s-{item.status}">{#if item.status==="completed"}<Check size={17}/>{:else if item.status==="partial"||item.status==="failed"}<CircleAlert size={17}/>{:else}<Activity size={17}/>{/if}</span></span>{/if}
              <span class="task-copy">
                <strong>{item.title}</strong>
                <span class="meta"><span class="collab-badge">{collaborationModeLabel(item)}</span><span>{$t("collaboration.participantCount",{count:Array.isArray(item.metadata?.enabledProviders)?item.metadata.enabledProviders.length:2})}</span><StatusBadge size="sm" state={taskBadgeState(item.status)}/>{#if conversationBulkMode&&!bulkEligible}<span class="bulk-disabled-reason">{$t("bulk.runningUnavailable")}</span>{/if}<span>{ago(item.updatedAt)}</span></span>
                <span class="preview">{collaborationPreview(item)}</span>
              </span>
            </button>
            {#if !taskBulkMode&&!conversationBulkMode}{@render rowMenuButton(entry)}{/if}
            </div>
          {:else}
          {@const task=entry.task}
          {@const Icon=statusIcon(task.status)}
          {@const bulkEligible=canBulkDeleteTask(task)}
          {@const bulkChecked=taskBulkSelected.has(taskSessionKey(task))}
          {@const searchMatch=taskSearchMatches.get(task.id)}
          <div class="session-card-row" use:sessionMenuGesture={(point)=>{if(!taskBulkMode&&!conversationBulkMode)openRowMenu(entry,point);}}>
          <button class="task-card session-card" data-agent={task.provider} class:terminal-task={!active.has(task.status)} class:active-task={active.has(task.status)} class:failed={task.status==="failed"} class:bulk-selected={taskBulkMode&&bulkChecked} class:bulk-unavailable={taskBulkMode&&!bulkEligible} disabled={taskBulkMode&&!bulkEligible} aria-pressed={taskBulkMode?bulkChecked:undefined} title={taskBulkMode&&!bulkEligible?taskDeleteUnavailableLabel(task):undefined} onclick={()=>taskBulkMode?toggleTaskBulk(task):openTask(task)}>
            {#if taskBulkMode}<span class="bulk-check" class:checked={bulkChecked} aria-hidden="true">{#if bulkChecked}<Check size={17}/>{/if}</span>{:else}<span class="session-card-face"><AgentFace provider={task.provider}/><span class="status-mark s-{task.status}"><Icon size={17}/></span></span>{/if}
            <span class="task-copy">
              <strong>{task.title||$t("task.untitled")}</strong>
              <span class="meta">
                <span class="engine {task.provider}">{providerDisplayName(task.provider)}</span>
                <SessionModelBadges provider={task.provider} modelLabel={task.provider==="claude"?claudeModelName(task.requestedModel):(task.requestedModel??$t("model.default"))} effort={task.requestedReasoningEffort} serviceTier={task.requestedServiceTier}/>
                {#if task.metadata?.collaborationParticipantId}<span class="assist-badge">{$t("collaboration.linked")}</span>{/if}
                {#if fanoutSummary(task)}{@const fanout=fanoutSummary(task)!}<span class="fanout-badge" class:waiting={fanout.waiting>0}><span class="fanout-pips" aria-hidden="true">{#each Array(Math.min(fanout.total,6)) as _pip, pip}<i class:on={pip<fanout.running+fanout.waiting}></i>{/each}</span>{$t(fanout.waiting?"fanout.badgeWaiting":"fanout.badge",{running:fanout.running+fanout.waiting,total:fanout.total,waiting:fanout.waiting})}</span>{/if}
                {#if assists.some(item=>item.sourceTaskId===task.id)}<span class="assist-badge">{$t(task.provider==="codex"?"assist.reviewOnce":"assist.opinionOnce",{name:providerNickname(task.provider==="codex"?"claude":"codex")})}</span>{/if}
                <span class="host-badge">{hostName(task.executionHostId)}</span>
                <span>{projectLabel(task)}</span>
                <StatusBadge size="sm" state={taskBadgeState(task.status)}/>
                {#if turnCount(task)>1}<span>{$t("conversation.turnCount",{count:turnCount(task)})}</span>{/if}
                {#if taskBulkMode&&!bulkEligible}<span class="bulk-disabled-reason">{taskDeleteUnavailableLabel(task)}</span>{/if}
                <span>{ago(task.updatedAt)}</span>
              </span>
              <span class="preview" class:search-hit-card={Boolean(taskSearchQuery&&searchMatch)}>
                {#if taskSearchQuery&&searchMatch}
                  <span class="search-hit-label">{searchMatchLabel(searchMatch)}</span>
                  <span class="search-hit-text">{searchMatch.leading?"…":""}{searchMatch.before}{searchMatch.before?" ":""}<mark>{searchMatch.match}</mark>{searchMatch.after?" ":""}{searchMatch.after}{searchMatch.trailing?"…":""}</span>
                {:else}
                  {task.preview||task.result||task.error||task.log?.split("\n").filter(Boolean).at(-1)||task.prompt||$t("task.waitingOutput")}
                {/if}
              </span>
              <BuildMini taskId={task.id}/>
              <SessionActivityStrip provider={task.provider} taskId={task.id} status={task.status} updatedAt={task.updatedAt} startedAt={turnStartedAt(task)||null} activity={task.metadata?.activity??labels[task.status]} workerOnline={workerOnline(task.executionHostId)} streamEnabled={task.owned&&(!task.ownership||task.ownership==="claudex-workhouse")}/>
            </span>
          </button>
          {#if !taskBulkMode&&!conversationBulkMode}{@render rowMenuButton(entry)}{/if}
          </div>
          {/if}
        {/each}
        {/each}
        {#if pageCount > 1}
          {@const blk = pageBlock(cur, pageCount)}
          <nav class="pager" aria-label={$t("pagination.label")}>
            {#if blk.hasPrev}<button aria-label={$t("pagination.previousBlock")} onclick={()=>page=blk.pages[0]-1}>‹</button>{/if}
            {#each blk.pages as p}<button class:cur={p===cur} onclick={()=>page=p}>{p}</button>{/each}
            {#if blk.hasNext}<button aria-label={$t("pagination.nextBlock")} onclick={()=>page=blk.pages[blk.pages.length-1]+1}>›</button>{/if}
          </nav>
        {/if}
      {/if}
      {/if}
    </main>{/if}
    {/if}
    </section>
{/snippet}

{#snippet sessionMenuEnd(target:SessionMenuTarget,close:()=>void)}
  <hr/>
  <button type="button" role="menuitem" title={$t("session.restartElsewhereBody")} onclick={()=>{close();void restartElsewhere(target);}}><MapPinned size={16}/>{$t("session.restartElsewhere")}</button>
  <hr/>
  <button type="button" role="menuitem" class="danger" onclick={()=>{close();void sessionDeletion?.ask(target);}}><Trash2 size={16}/>{$t("common.delete")}</button>
{/snippet}

{#snippet sessionRowMenu()}
  <Menu label={$t("session.controls")} id="session-row-menu" trigger={false} bind:this={rowMenu}>
    {#snippet children({close})}
      {#if rowMenuEntry?.kind==="collaboration"}
        {@const item=rowMenuEntry.collaboration}
        <button type="button" role="menuitem" class="danger" disabled={!canBulkDeleteConversation(item)} title={canBulkDeleteConversation(item)?undefined:$t("bulk.cannotDeleteRunningConversation")} onclick={()=>{close();deleteConversation(item);}}><Trash2 size={16}/>{$t("common.delete")}</button>
      {:else if rowMenuTarget}
        {#if rowMenuEntry?.kind==="task"}
          {@const task=rowMenuEntry.task}
          {#if task.threadId}<button type="button" role="menuitem" onclick={()=>{close();void rowMenuAction("fork");}}><GitBranch size={16}/>{$t("session.fork")}</button>{/if}
          {#if task.owned}<button type="button" role="menuitem" onclick={()=>{close();void rowMenuAction("handoff");}}><ArrowRightLeft size={16}/>{$t("handoff.title")}</button>
          <button type="button" role="menuitem" disabled={!task.workspaceId} onclick={()=>{close();void rowMenuAction("assist");}}><Bot size={16}/>{$t("assist.chooseReviewer")}</button>{/if}
          {#if !localCodexSession(task)}<button type="button" role="menuitem" onclick={()=>{close();void rowMenuAction("board");}}><KanbanSquare size={16}/>{$t(task.workChainId?"collaborationBoard.openLinkedCard":"collaborationBoard.addToBoard")}</button>{/if}
        {/if}
        {@render sessionMenuEnd(rowMenuTarget,close)}
      {/if}
    {/snippet}
  </Menu>
{/snippet}

{#snippet rowMenuButton(entry:BrowserListItem)}
  <button type="button" class="row-menu-button" data-popup-trigger="session-row-menu" aria-haspopup="menu" aria-label={$t("session.rowMenu")} title={$t("session.rowMenuFor",{title:entry.kind==="task"?entry.task.title||$t("task.untitled"):entry.collaboration.title})} onclick={(event)=>openRowMenu(entry,event.currentTarget.getBoundingClientRect())}><EllipsisVertical size={16}/></button>
{/snippet}

{#snippet sessionActionsMenu(task:Task)}
  <!-- The former right rail's 작업 메뉴: every action keeps its old condition. -->
  <Menu label={$t("session.controls")} size="sm" class="task-heading-menu">
    {#snippet children({close})}
      {#if compactShell}<ChangedFilesChip files={detailFileEntries} canOpen={detailFileCanOpen} onopen={(file)=>{close();openDetailFile(file);}}/>{#if task.provider==="claude"||task.provider==="codex"}{#key task.provider}<BillingToggle provider={task.provider}/>{/key}{/if}{/if}
      {#if selectedOutcomeAvailable}<button type="button" role="menuitem" onclick={()=>{close();showTaskOutcome();}}><FileText size={16}/>{$t("outcome.viewDetails")}</button>{/if}
      {#if canContinue()}<button type="button" role="menuitem" title={$t("session.fork")} onclick={()=>{close();action("fork");}} disabled={sessionBusy}><GitBranch size={16}/>{$t("session.fork")}</button>{/if}
      {#if task.owned}<button type="button" role="menuitem" title={$t("handoff.newSessionTitle")} onclick={()=>{close();handoffOpen=true;}} disabled={sessionBusy}><ArrowRightLeft size={16}/>{$t("handoff.title")}</button>{/if}
      {#if task.owned}<button type="button" role="menuitem" title={$t(!task.workspaceId?"assist.noWorkspace":active.has(task.status)?"assist.otherRunningTitle":"assist.otherTitle")} onclick={()=>{close();openAssist();}} disabled={sessionBusy||!task.workspaceId}><Bot size={16}/>{$t("assist.chooseReviewer")}</button>{/if}
      {#if task.workChainId}<button type="button" role="menuitem" title={$t("handoff.workChain")} onclick={()=>{close();chainOpen=!chainOpen;}}><Link2 size={16}/>{$t("handoff.workChain")}</button>{/if}
      <button type="button" role="menuitem" title={$t(task.workChainId?"collaborationBoard.openLinkedCard":"collaborationBoard.promoteBody")} onclick={()=>{close();openOrPromoteSelectedBoard();}} disabled={sessionBusy}><KanbanSquare size={16}/>{$t(task.workChainId?"collaborationBoard.openLinkedCard":"collaborationBoard.addToBoard")}</button>
      {#if task.status==="completed"&&task.workspaceId}<button type="button" role="menuitem" title={$t("pr.title")} onclick={()=>{close();pullRequestOpen=true;}} disabled={sessionBusy}><GitPullRequest size={16}/>{$t("pr.action")}</button>{/if}
      {@render sessionMenuEnd(taskMenuTarget(task),close)}
    {/snippet}
  </Menu>
{/snippet}

{#snippet sessionPanelRow(row:{entry:BrowserListItem;key:string;state:BadgeState;favorite:boolean;unread:boolean})}
          {@const {entry,key,state,favorite,unread}=row}
          {@const pinLabel=$t(favorite?"panel.unpin":"panel.pin")}
          {@const faces=entry.kind==="task"?[entry.task.provider]:collaborationFaces(entry.collaboration)}
          <div class="panel-entry" use:sessionMenuGesture={(point)=>openRowMenu(entry,point)}>
          <button type="button" class="session-panel-row" data-agent={faces[0]??null} class:done={state==="completed"&&!unread} class:current={key===sessionPanelCurrent} aria-current={key===sessionPanelCurrent?"page":undefined} onclick={()=>void openFromSessionPanel(entry)}>
            <span class="session-panel-faces" class:pair={faces.length>1}>
              {#each faces.slice(0,2) as face}<AgentFace provider={face}/>{:else}<span class="session-panel-talk"><MessagesSquare size={16}/></span>{/each}
              <i class="session-panel-dot tone-{BADGE_TONE[state]}" class:running={state==="running"} class:unread class:seen={state==="completed"&&!unread} role="img" aria-label={unread?$t("panel.unread"):$t(badgeLabelKey(state))} title={unread?$t("panel.unread"):$t(badgeLabelKey(state))}></i>
            </span>
            <span class="session-panel-copy">
              <span class="session-panel-title"><strong>{entry.kind==="task"?entry.task.title||$t("task.untitled"):entry.collaboration.title}</strong><small>{ago(entry.updatedAt)}</small></span>
              <small class="session-panel-meta">{#if unread||state!=="completed"}<span class="panel-status" class:unread class:failure={state==="failed"} class:wait={state==="attention"}>{unread?$t("panel.unread"):$t(badgeLabelKey(state))}</span>{/if}{#if entry.kind==="task"}{#if sidebarWorkspace===ALL_WORKSPACES&&panelPrefs.mode!=="project"}<span>{projectLabel(entry.task)}</span>{/if}<span class="session-panel-model">{sessionPanelModel(entry.task)}</span>{:else}<span>{collaborationModeLabel(entry.collaboration)}</span>{/if}</small>
              {#if entry.kind==="task"}<BuildMini taskId={entry.task.id}/>{/if}
            </span>
          </button>
          <button type="button" class="panel-star" aria-pressed={favorite} aria-label={pinLabel} title={pinLabel} onclick={()=>toggleFavorite(key)}><Star size={15} fill={favorite?"currentColor":"none"}/></button>
          {@render rowMenuButton(entry)}
          {#if state==="attention"&&entry.kind==="task"&&entry.task.provider==="codex"&&key!==sessionPanelCurrent}<div class="panel-quick"><ApprovalPanel {api} task={entry.task}/></div>{/if}
          </div>
{/snippet}

{#snippet sessionPanel()}
  <aside class="session-panel" aria-label={$t("session.panelLabel")}>
    <div class="session-panel-head">
      <label class="sessions-search session-panel-search"><Search size={15}/><input value={query} oninput={(event)=>updateSearchQuery(event.currentTarget.value)} placeholder={$t("sessions.searchPlaceholder")} aria-label={$t("sessions.searchPlaceholder")}/>{#if query}<button type="button" class="icon-button" aria-label={$t("common.clear")} onclick={()=>updateSearchQuery("")}><X size={14}/></button>{/if}</label>
      <button type="button" class="icon-button session-panel-filter-toggle" class:active={panelFiltersShown} aria-expanded={panelFiltersShown} aria-label={$t("sessions.filter")} title={$t("sessions.filter")} onclick={()=>{if(sidebarFilterCount){resetSessionList();panelFiltersOpen=false;}else panelFiltersOpen=!panelFiltersOpen;}}><SlidersHorizontal size={17}/></button>
      {#if panelFiltersShown}
      <nav class="session-panel-views" aria-label={$t("session.statusFilter")}>
        {#each sidebarStatuses as status}
          <button type="button" class:active={currentStatus===status} aria-pressed={currentStatus===status} onclick={()=>selectStatus(status)}>{$t(sidebarStatusLabels[status])}</button>
        {/each}
      </nav>
      <div class="session-panel-filters">
        <SessionFilterPill provider label={$t("sessions.providerFilter")} value={sidebarProvider} options={sidebarProviderOptions} onselect={(value)=>applySidebarFilters(value,sidebarScope)}/>
        <SessionFilterPill label={$t("sessions.collabFilter")} value={sidebarScope} options={sidebarScopeOptions} onselect={(value)=>applySidebarFilters(sidebarProvider,value)}/>
      </div>
      {#if sidebarFilterCount}
        <div class="session-panel-applied"><span>{$t("sessions.appliedCount",{count:sidebarFilterCount})}</span><button type="button" onclick={resetSessionList}>{$t("sessions.resetApplied")}</button></div>
      {/if}
      <div class="panel-switch">
        {#each panelModes as mode}
          <button type="button" aria-pressed={panelPrefs.mode===mode} onclick={()=>panelPrefs={...panelPrefs,mode}}>{$t(panelModeLabels[mode])}</button>
        {/each}
      </div>
      {/if}
    </div>
    <div class="panel-switch-row">
      {#if sidebarScopeUnread}
        {@const readAllLabel=$t("panel.markAllRead",{count:sidebarScopeUnread})}
        <button type="button" class="panel-read-all" aria-label={readAllLabel} title={readAllLabel} onclick={markPanelScopeRead}><CheckCheck size={15}/><b>{sidebarScopeUnread}</b></button>
      {/if}
    </div>
    {#if readAllUndo}
      <div class="panel-read-undo" role="status"><span>{$t("panel.markedRead",{count:readAllUndo.count})}</span><button type="button" onclick={undoPanelScopeRead}>{$t("panel.undo")}</button></div>
    {/if}
    {#if sidebarChips.length>1}
      <WorkspaceChips chips={sidebarChips} value={sidebarWorkspace} onselect={selectPanelWorkspace} onpin={togglePanelWorkspacePin}/>
    {/if}
    <WaitingRuns/>
    <div class="session-panel-list" bind:this={sessionPanelList}>
      {#if !sidebarRows.length}<SessionListState {loading} onreset={resetSessionList}/>
      {:else}
        {@const pinFirst=(rows:BrowserListItem[])=>panelPrefs.favorites.length?[...rows.filter(row=>panelPrefs.favorites.includes(panelKey(row))),...rows.filter(row=>!panelPrefs.favorites.includes(panelKey(row)))]:rows}
        {@const visibleRows=sidebarPreview?pinFirst(sidebarRows):pinFirst(sidebarWorkspaceRows).slice(0,SESSION_PANEL_ROW_LIMIT)}
        {#each panelGroups(visibleRows,panelPrefs) as group (group.id)}
          {@const shown=sidebarPreview&&group.id!=="favorites"?previewRows(group.rows):group.rows}
          {#if !sidebarPreview&&panelPrefs.mode==="project"&&group.id!=="favorites"}
            {#each shown as row (`${row.entry.kind}:${row.entry.id}`)}{@render sessionPanelRow(row)}{/each}
          {:else}
          <details class="panel-group" open={!panelPrefs.collapsed.includes(group.id)} ontoggle={(event)=>setPanelGroupOpen(group.id,event.currentTarget.open)}>
            <summary><ChevronRight size={14}/><span>{panelGroupLabel(group)}</span>{#if group.rows.some(row=>row.unread)}{@const unreadCount=group.rows.filter(row=>row.unread).length}<b class="panel-group-unread" title={$t("panel.unread")} aria-label={`${$t("panel.unread")} ${unreadCount}`}>{unreadCount}</b>{/if}<small>{group.rows.length}</small></summary>
            {#each shown as row (`${row.entry.kind}:${row.entry.id}`)}{@render sessionPanelRow(row)}{/each}
            {#if shown.length<group.rows.length}<button type="button" class="panel-group-more" onclick={()=>selectPanelWorkspace(group.id.slice("project:".length))}>{$t("panel.showMore",{count:group.rows.length-shown.length})}</button>{/if}
          </details>
          {/if}
        {/each}
        {#if !sidebarPreview&&sidebarWorkspaceRows.length>SESSION_PANEL_ROW_LIMIT}<button type="button" class="ui-btn ui-btn-ghost ui-btn-sm session-panel-more" onclick={openSessions}>{$t("session.panelShowAll",{count:sidebarRows.length})}</button>{/if}
      {/if}
    </div>
  </aside>
{/snippet}

{#snippet sessionDetail()}
    {#if selected}
    <main class="detail">
      <div class="detail-main">
      <section class="task-heading" class:collapsed={headingCollapsed} inert={chromeHidden} use:chromeCollapse>
        <div class="detail-heading-layout">
          <div class="detail-heading-copy">
            <div class="task-heading-top">
              {#if headingCollapsed}<strong class="collapsed-title">{selected.title}</strong>{:else if renameEditing}<div class="session-title-editor"><input bind:value={renameTitle} aria-label={$t("session.rename")} maxlength="100" onkeydown={renameKeydown} use:focusNode/><button type="button" class="save" aria-label={$t("common.save")} title={$t("common.save")} disabled={!renameTitle.trim()||renameSaving} onclick={saveRename}>{#if renameSaving}<LoaderCircle class="spin" size={17}/>{:else}<Check size={17}/>{/if}</button><button type="button" aria-label={$t("common.cancel")} title={$t("common.cancel")} disabled={renameSaving} onclick={cancelRename}><X size={17}/></button></div>{:else}<div class="session-title-row"><h1>{selected.title}</h1><button type="button" class="session-title-edit" aria-label={$t("session.rename")} title={$t("session.rename")} onclick={beginRename}><Pencil size={14}/></button></div>{/if}
              <SessionBadges provider={selected.provider} status={selected.status} liveMode={liveStatus} ownership={selected.ownership}/>
            </div>
            {#if !headingCollapsed}
              <div class="detail-heading-meta">
                <span class="detail-project" title={[hostName(selected.executionHostId),executionBackendLabel(selected.metadata),ago(selected.updatedAt)].filter(Boolean).join(" · ")}>{(compactShell&&workspaces.find(item=>item.id===selected?.workspaceId)?.displayName)||projectLabel(selected)}{#if workerOnline(selected.executionHostId)===false} · <span class="err-text">{$t("status.offline")}</span>{/if}</span>
                <button type="button" class="inline-copy" onclick={()=>copySelected("task")} aria-label={$t("task.copyId")} title={`${$t("task.copyId")} · ${selected.nativeId??selected.id}`}>{#if !compactShell}{$t("task.label")} {/if}<code>{shortId(selected.nativeId??selected.id,compactShell)}</code><Clipboard size={12}/></button>
                {#if selected.threadId}<button type="button" class="inline-copy" onclick={()=>copySelected("thread")} aria-label={$t("session.copyThreadId")} title={`${$t("session.copyThreadId")} · ${selected.threadId}`}>{$t("session.thread")}{#if !compactShell} <code>{shortId(selected.threadId)}</code>{/if}<Clipboard size={12}/></button>{/if}
                <ContextMeter compact={compactShell} provider={selected.provider} usage={contextUsage} canCompact={Boolean(selected.owned&&selected.threadId)} busy={active.has(selected.status)} compacting={contextRequestBusy||Boolean(selected.metadata?.operation==="context_compaction"&&active.has(selected.status))} oncompact={compactContext}/>
              </div>
            {/if}
          </div>
          <div class="detail-heading-actions"><span class="task-heading-tools">{#if !compactShell}<ChangedFilesChip files={detailFileEntries} canOpen={detailFileCanOpen} onopen={openDetailFile}/>{#if selected.provider==="claude"||selected.provider==="codex"}{#key selected.provider}<BillingToggle provider={selected.provider}/>{/key}{/if}{/if}{@render sessionActionsMenu(selected)}</span><button class="heading-toggle" aria-label={$t(headingCollapsed?"session.expandTitle":"session.collapseTitle")} title={$t(headingCollapsed?"session.expandTitle":"session.collapseTitle")} onclick={()=>headingCollapsed=!headingCollapsed}>{#if headingCollapsed}<ChevronDown size={18}/>{:else}<ChevronUp size={18}/>{/if}</button></div>
        </div>
      </section>
      <!-- Board membership is an action, not news: promoting a session or opening
           its card lives in the session controls below. Only an inbound handoff
           still earns a banner, because its origin is not reachable elsewhere. -->
      {#if selected.sourceSessionId}<div class="handoff-banner"><span><strong>{$t("handoff.received")}</strong><small>{$t("handoff.sourceSession",{id:shortId(selected.sourceSessionId)})}</small></span><button type="button" onclick={()=>openChainSession(selected!.sourceSessionId!)}>{$t("handoff.openSource")}</button></div>{/if}
      <ApprovalPanel {api} task={selected}/>
      <TaskRecoveryCard {api} task={selected} onstarted={recoveredTaskStarted} sending={sessionBusy}
        showFailure={!taskNeedsProviderAuth(selected)}
        onretry={selected.owned&&selected.prompt&&selected.threadId?()=>action("message",selected!.prompt!):null}/>
      {#if taskNeedsProviderAuth(selected)}
        <div class="session-auth-recovery">
          <div><strong>{$t("auth.sessionInterruptedTitle")}</strong><small>{$t("auth.sessionInterruptedBody")}</small></div>
          {@render inlineProviderAuth(selected.provider as ConnectionAuthProvider,"session")}
          {#if isConnectionAuthProvider(selected.provider)&&providerAccounts.find(item=>item.provider===selected!.provider)?.state==="connected"&&!isActiveAuthAttempt(authAttempts[selected.provider])}<button type="button" class="primary" onclick={()=>retryTaskAfterAuth(selected!)}>{$t("auth.retryOriginalTask")}</button>{/if}
        </div>
      {/if}
      {#if !followupStarting}<TaskOutcomeSummary {api} task={selected} events={visibleConversationEvents} mobileCollapsible={canContinue()&&selected.owned} mobileExpanded={outcomeMobileExpanded} mobileDismissed={outcomeMobileDismissed} hideOnWide onclose={()=>{outcomeMobileExpanded=false;outcomeMobileDismissed=true;}}/>{/if}
      {#if outcomeDesktopOpen&&selectedOutcomeAvailable}<div class="outcome-in-place"><TaskOutcomeSummary {api} task={selected} events={visibleConversationEvents} onclose={()=>outcomeDesktopOpen=false}/></div>{/if}
      {#key selected.threadId??selected.id}<Conversation startingAt={followupStarting?followupSend?.since:undefined} taskFailed={selected?.status==="failed"} lastActivityAt={selectedActivityAt} abnormalExit={selectedAbnormalExit} turnBreak={turnBreak(selected,outputPending===selected.id)} onstop={selected.owned&&active.has(selected.status)?confirmStopSelected:null} provider={selected.provider} providerModel={selected.effectiveModel??selected.requestedModel??selected.metadata?.model??null} events={visibleConversationEvents} request={selected.prompt} requestTimestamp={turnStartedAt(selected)} responseTimestamp={selected.updatedAt} busy={followupStarting||conversationBusy(selected,liveStatus)} liveMode={followupStarting?"Delayed":liveStatus} rootThreadId={selected.provider==="codex"?selected.threadId??null:null} providerQuota={quota?.[selected.provider]??null} persistedOutputUsage={selected.metadata?.outputUsage} hostNameOf={hostName} {scrollAutoSwitch} onScrollDirection={handleConversationScroll} onRevealChrome={revealChrome} onScrollActivity={handleScrollActivity} runningHistoryVisible={Boolean(selected.provider==="claude"&&active.has(selected.status)&&selected.threadId)} runningHistoryExpanded={showRunningHistory} ontogglerunninghistory={()=>setShowRunningHistory(!showRunningHistory)} {transcriptTruncated} {transcriptHistoryLoading} transcriptCanLoadMore={transcriptTurns<24} onloadoutput={loadTranscriptOutput} onloadtranscripthistory={loadEarlierTranscript} workspaceId={selected.workspaceId??null} workspacePath={conversationWorkspacePath(selected)} executionHostId={selected.executionHostId??"local"} workspaceTargets={workspaces} sourceTaskId={selected.id} onopenfile={openConversationFile} onviewoutcome={selectedOutcomeAvailable?showTaskOutcome:null} oneditinput={inputEditAvailable?rewindInput:null}/>{/key}
      {#if selectedAssistId}<CollaborationTimeline collaborationId={selectedAssistId} {api} {codexAvatar} quotaByProvider={quota} {enterToSend} embedded onopen={(task)=>openTask(task)} onclose={()=>selectedAssistId=null}/>{/if}
      <div class="bottom-chrome-drawer" inert={bottomChromeHidden} use:chromeSlide>
      {#if chainOpen&&selected.workChainId}<WorkChainTimeline {api} chainId={selected.workChainId} onopen={openChainSession}/>{/if}
      {#if selected.owned&&selected.threadId}{#key selected.threadId}<MessageQueue bind:this={messageQueueRef} {api} provider={selected.provider} taskId={selected.id} threadId={selected.threadId} active={active.has(selected.status)} turnStart={selected.metadata?.turnStartedAt??""} onstarted={queuedTaskStarted}/>{/key}{/if}
      <UserInputPanel {api} task={selected}/>
      <BuildBar taskId={selected.id}/>
      {#if canContinue()&&selected.owned}
        {@const detailTask=selected}
        <ComposerNote {api} draftKey={followupDraftKey} workspaceId={selected.workspaceId} checking={followupChecking===followupDraftKey} busyElsewhere={sending} hasDraft={Boolean(followup.trim()||msgAttachments.length)}/>
        <SharedComposer id="task-followup" agent={selected.provider} agentStatus={selected.status} inert={bottomChromeHidden}
          model={compactModelLabel(selected.requestedModel,composerModelCatalog,$t("common.default"),selected.effectiveModel??selected.metadata?.model)}
          effort={selected.requestedReasoningEffort?effortLabel(selected.requestedReasoningEffort):$t("common.default")}
          permission={automationLevelOf(selected.permissionProfile,selected.metadata)} running={active.has(selected.status)}
          hasDraft={Boolean(followup.trim()||msgAttachments.length)} busy={sessionBusy} sendPending={Boolean(followupSend)} sendBlocked={followupChecking===followupDraftKey} stopping={stoppingTask===selected.id} canQueue={Boolean(selected.threadId)}
          canPlan={!active.has(selected.status)} settingsDisabled={!canEditSettings()} shortcut={enterToSend?"Enter":""}
          shortcutAction={active.has(selected.status)?"queue":workModeOf(selected.provider,selected.permissionProfile,selected.metadata)}
          onsettings={openTaskSettings} onsend={sendFollowup} onmode={sendWithWorkMode} onqueue={queueFollowup}
          onstop={confirmStopSelected}>
          {#snippet input()}
            <div class="composer-input" class:with-outcome={!outcomeMobileDismissed&&selectedOutcomeAvailable}>
              <textarea bind:value={followup} placeholder={$t(active.has(detailTask.status)?"conversation.followupQueuedPlaceholder":"conversation.followupPlaceholder")} rows="1" maxlength="20000" onkeydown={submitFollowupKey} onpaste={(event)=>void msgAttachRef?.handlePaste(event)}></textarea>
              {#if !outcomeMobileDismissed&&selectedOutcomeAvailable}
                <button type="button" class="outcome-badge" class:failed={detailTask.status==="failed"} aria-expanded={outcomeMobileExpanded} aria-controls="mobile-task-outcome" aria-label={$t(outcomeMobileExpanded?"outcome.hide":"outcome.show")} title={$t(outcomeMobileExpanded?"outcome.hide":"outcome.show")} onclick={()=>{if(outcomeMobileExpanded){outcomeMobileExpanded=false;outcomeMobileDismissed=true;}else outcomeMobileExpanded=true;}}>
                  {#if detailTask.status==="failed"}<CircleAlert size={14}/>{:else}<FileText size={14}/>{/if}
                  <span>{$t(detailTask.status==="failed"?"outcome.badgeFailed":"outcome.badgeSummary")}</span>
                  {#if outcomeMobileExpanded}<ChevronDown size={13}/>{:else}<ChevronUp size={13}/>{/if}
                </button>
              {/if}
            </div>
          {/snippet}
          {#snippet attach()}
            <AttachBar mobileMenuId="task-attach-menu" bind:this={msgAttachRef} bind:attachments={msgAttachments} disabled={sending||Boolean(followupSend)}/>
          {/snippet}
        </SharedComposer>
      {:else if selected.threadId}
        <div class="external-control-card"><span><strong>{$t(selected.metadata?.controlState==="follow"?"session.following":"session.history")}</strong><small>{$t("session.externalOwnershipNoTakeover")}</small></span><div><button type="button" onclick={toggleFollow}>{$t(selected.metadata?.controlState==="follow"?"session.stopFollowing":"session.followSafely")}</button><button type="button" class="primary" disabled={!terminal.has(selected.status)} onclick={takeControl}>{$t("session.takeControl")}</button></div>{#if !terminal.has(selected.status)}<small>{$t("session.takeControlAfterExit")}</small>{/if}</div>
      {/if}
      </div>
      </div>
    </main>
    {/if}
{/snippet}

{#if !ownerClaimChecked}
<main class="claim-bootstrap" aria-live="polite"><LoaderCircle class="spin" size={30}/><strong>{$t("ownerClaim.scanning")}</strong></main>
{:else if ownerClaimStatusError}
<main class="claim-bootstrap" role="alert"><CircleAlert size={30}/><strong>{ownerClaimStatusError}</strong><button type="button" onclick={retryOwnerClaimStatus}>{$t("common.retry")}</button></main>
{:else if ownerClaimRequired}
<OwnerClaim {api} initialStatus={ownerClaimInitial} onclaimed={retryOwnerClaimStatus}/>
{:else}
<div class="shell" class:session-panel-open={sessionPanelShown} inert={viewerOpen&&(workspaceViewerLayout.layout==="window"||workspaceViewerLayout.layout==="fullscreen")} class:settings-open={globalOpen} class:detail-open={!globalOpen&&(selected||selectedCollaboration||codexDetailOpen)} class:session-detail-open={!globalOpen&&(selected||codexDetailOpen)} class:chrome-drawer-enabled={immersiveActive} class:chrome-immersive={chromeHidden} style={immersiveActive?`--chrome-progress:${$bottomChromeProgress}`:""} class:overview-open={!globalOpen&&overviewOpen&&!selected&&!selectedCollaboration&&!codexDetailOpen} class:viewer-columns={viewerOpen&&workspaceViewerLayout.layout==="columns"} class:viewer-rows={viewerOpen&&workspaceViewerLayout.layout==="rows"} class:viewer-layout-reversed={viewerOpen&&workspaceViewerLayout.reversed}>
{#snippet brandBlock()}
    <div class="brand" aria-label={$t("brand.name")}>
      <span class="brand-nav-slot">
        {#if globalOpen}<button class="brand-back" aria-label={$t("settings.close")} onclick={()=>closeGlobalSettings()}><ChevronLeft size={22}/></button>
        {:else if selectedCollaboration}<button class="brand-back" aria-label={$t("common.back")} onclick={()=>{selectedCollaboration=null;revealImmersiveChrome();}}><ChevronLeft size={22}/></button>
        {:else if selected}<button class="brand-back" aria-label={$t("common.back")} onclick={()=>{stopLive();discardLive();selected=null;selectedAssistId=null;events=[];liveStatus="History";revealImmersiveChrome();}}><ChevronLeft size={22}/></button>
        {:else if codexDetailOpen}<button class="brand-back" aria-label={$t("session.title")} onclick={()=>{codexRef?.closeDetail();revealImmersiveChrome();}}><ChevronLeft size={22}/></button>
        {:else}<img class="brand-app-icon" src="/icons/favicon.svg" alt="" aria-hidden="true"/>{/if}
      </span>
      <span class="brand-copy"><strong><span class="brand-full">{$t("brand.name")}</span><span class="brand-short">{$t("brand.shortName")}</span></strong><small>{$t("brand.subtitle")}</small></span>
    </div>
{/snippet}

{#snippet agentDock()}
  <!-- One dock instance: it owns avatar status streams, notices and vibration,
       so it renders in the sidebar or, on phones, in the top bar - never both. -->
  <AgentAvatarDock codex={codexRecent} claude={claudeRecent} grok={grokRecent} deepseek={deepseekRecent} ollama={ollamaRecent} antigravity={antigravityRecent} connectedProviders={connectedAvatarProviders} activeByProvider={avatarActive} completedByProvider={avatarCompleted} viewingTaskId={selected?.id??null} toneTask={selected?{id:selected.id,provider:selected.provider}:codexDetailOpen&&codexDetailTaskId?{id:codexDetailTaskId,provider:"codex"}:null} onToneFavorites={changeToneFavorites} sessionsLoading={avatarSessionsLoading} sessionsError={avatarSessionsError} onSelect={openRecentSession} onStatusChange={updateAvatarTaskStatus} onOpen={avatarPanelOpen} {showAvatars} {showSpeech} {codexAvatar} {avatarAutoCollapse} {avatarCollapseDelayMs} {avatarTrayShape} statusSuspended={quotaOpen||globalOpen||createOpen} streamSuspendedProviders={collaborationStreamOwners} onCodexAvatarChange={changeCodexAvatar} onAvatarOutfitChange={changeAvatarOutfit} onNoticeAction={handleAvatarNoticeAction} backgroundNotifications={notifications} {vibration} runtimeNotices={runtimeAvatarNotices}/>
{/snippet}

{#snippet primaryNavButtons(withCounts:boolean)}
  <button type="button" class:active={!globalOpen&&!filesPageOpen&&(overviewOpen)} onclick={openOverview} aria-label={$t("nav.home")} title={$t("nav.home")}><House size={18}/><span class="nav-label">{$t("nav.home")}</span></button>
  <button type="button" class:active={!globalOpen&&!filesPageOpen&&(!overviewOpen&&!collaborationBoardOpen&&!overlayViewOpen&&engine!=="conversation")} onclick={openSessions} aria-label={$t("nav.sessions")} title={$t("nav.sessions")}><SquareTerminal size={18}/><span class="nav-label">{$t("nav.sessions")}</span>{#if withCounts&&activeTaskCount}<b class="nav-count">{activeTaskCount}</b>{/if}</button>
  {#if workspaces.length}<button type="button" class:active={filesPageOpen} aria-pressed={filesPageOpen} onclick={openFiles} aria-label={$t("nav.files")} title={$t("nav.files")}><FolderOpen size={18}/><span class="nav-label">{$t("nav.files")}</span></button>{/if}
  <button type="button" class:active={!globalOpen&&!filesPageOpen&&(!overviewOpen&&!collaborationBoardOpen&&!overlayViewOpen&&engine==="conversation")} onclick={openConversations} aria-label={$t("nav.conversation")} title={$t("nav.conversation")}><MessagesSquare size={18}/><span class="nav-label">{$t("nav.conversation")}</span>{#if withCounts&&activeConversationCount}<b class="nav-count">{activeConversationCount}</b>{/if}</button>
  <button type="button" class:active={!globalOpen&&!filesPageOpen&&(collaborationBoardOpen)} onclick={()=>openCollaborationBoard()} aria-label={$t("collaborationBoard.title")} title={$t("collaborationBoard.title")}><KanbanSquare size={18}/><span class="nav-label">{$t("collaborationBoard.title")}</span></button>
  {#each embeddedApps as item (item.id)}<button type="button" class:active={embeddedApp?.id===item.id} aria-pressed={embeddedApp?.id===item.id} onclick={()=>openEmbeddedApp(item)} aria-label={item.title} title={item.title}><EmbeddedAppIcon icon={item.icon} size={18}/><span class="nav-label">{item.title}</span></button>{/each}
{/snippet}

  <!-- One header at every width keeps brand, views, the agent dock, the
       utilities and 작업 생성 in a single row so sessions get the full width.
       Phones move the views to a bottom tab bar and the utilities behind ⋮. -->
  <header class="mobile-topbar app-topbar">
    {#if !compactShell}<button type="button" class="icon-button session-panel-toggle" class:active={sessionPanelShown} aria-pressed={sessionPanelShown} disabled={!sessionPanelUsable} aria-label={$t(sessionPanelOpen?"session.panelClose":"session.panelOpen")} title={$t(!sessionPanelUsable&&sessionsListView?"session.panelOnListPage":sessionPanelOpen?"session.panelClose":"session.panelOpen")} onclick={toggleSessionPanel}>{#if sessionPanelOpen}<PanelLeftClose size={19}/>{:else}<PanelLeftOpen size={19}/>{/if}</button>{/if}
    {@render brandBlock()}
    {#if !compactShell}<nav class="primary-nav topbar-nav" aria-label={$t("nav.primary")}>{@render primaryNavButtons(true)}</nav>{/if}
    <div class="top-actions">
      {#if showAvatars}{@render agentDock()}{:else if !compactShell}
        <div class="sidebar-agent-list topbar-agent-list" aria-label={$t("nav.agents")}>
          {#each conversationProviders.filter(provider=>connectedAvatarProviders[provider]) as provider (provider)}
            {@const recent=recentFor(provider)}
            <button type="button" class="sidebar-agent" title={recent?.title??providerDisplayName(provider)} onclick={()=>{if(recent&&active.has(recent.status)){const task=tasks.find(item=>item.id===recent.taskId);if(task){void openTask(task);return;}}selectEngine(provider);}}>
              <i class="sidebar-agent-dot tone-{agentStateTone(recent)}" aria-hidden="true"></i>
              <span class="sidebar-agent-name">{providerDisplayName(provider)}</span>
              <small class="sidebar-agent-state">{$t(agentStateKey(recent))}</small>
            </button>
          {/each}
        </div>
      {/if}
      {#if compactShell}
      <button type="button" bind:this={overflowTrigger} data-popup-trigger="overflow" class="icon-button" class:active={overflowOpen} aria-label={$t("nav.moreActions")} title={$t("nav.moreActions")} aria-haspopup="menu" aria-expanded={overflowOpen} onclick={toggleOverflow}><EllipsisVertical size={19}/></button>
      {:else}
        {@render shellUtilities(false)}
      {/if}
      <button class="new-button" aria-label={$t("task.create")} title={$t("task.create")} onclick={()=>void openCreate()}>{#if createOpening}<LoaderCircle class="spin" size={19}/>{:else}<Plus size={19}/>{/if}<span>{$t("task.create")}</span></button>
    </div>
    {#if deviceChipShown}<DeviceChip serverName={hostName("local")} onopen={openTaskById}/>{/if}
  </header>
  {#if sessionPanelShown}{@render sessionPanel()}{/if}
  {#if compactShell}
  <!-- The views only; 작업 생성 lives at the right end of the header. -->
  <nav class="primary-nav mobile-tabbar" aria-label={$t("nav.primary")}>
    <button type="button" class:active={!globalOpen&&(overviewOpen)} onclick={openOverview} aria-label={$t("nav.home")} title={$t("nav.home")}><House size={19}/><span class="nav-label">{$t("nav.home")}</span></button>
    <button type="button" class:active={!globalOpen&&(collaborationBoardOpen)} onclick={()=>openCollaborationBoard()} aria-label={$t("collaborationBoard.title")} title={$t("collaborationBoard.title")}><KanbanSquare size={19}/><span class="nav-label">{$t("collaborationBoard.title")}</span></button>
    <button type="button" class:active={!globalOpen&&(!overviewOpen&&!collaborationBoardOpen&&!overlayViewOpen&&engine!=="conversation")} onclick={openSessions} aria-label={$t("nav.sessions")} title={$t("nav.sessions")}><SquareTerminal size={19}/><span class="nav-label">{$t("nav.sessions")}</span></button>
    <button type="button" class:active={!globalOpen&&(!overviewOpen&&!collaborationBoardOpen&&!overlayViewOpen&&engine==="conversation")} onclick={openConversations} aria-label={$t("nav.conversation")} title={$t("nav.conversation")}><MessagesSquare size={19}/><span class="nav-label">{$t("nav.conversation")}</span></button>
    {#each embeddedApps as item (item.id)}<button type="button" class:active={embeddedApp?.id===item.id} aria-pressed={embeddedApp?.id===item.id} onclick={()=>openEmbeddedApp(item)} aria-label={item.title} title={item.title}><EmbeddedAppIcon icon={item.icon} size={19}/><span class="nav-label">{item.title}</span></button>{/each}
  </nav>
  <div bind:this={overflowMenu} class="topbar-overflow more-sheet" popover="manual" role="menu" aria-label={$t("nav.moreActions")} style={overflowStyle} use:dismissOnOutside={{onDismiss:closeOverflow,triggerSelector:'[data-popup-trigger="overflow"]'}}>
    {@render shellUtilities(true)}
  </div>
  {/if}
  <CommandPalette bind:open={paletteOpen} commands={paletteCommands()}/>
  {#if providerAccountsLoaded&&providerAccounts.filter(item=>item.provider==="codex"||item.provider==="claude").length===2&&providerAccounts.filter(item=>item.provider==="codex"||item.provider==="claude").every(item=>item.state==="disconnected")&&!selected&&!codexDetailOpen}
    <div class="provider-setup-notice"><span><strong>{$t("provider.connectionRequired")}</strong><small>{$t("provider.connectionRequiredBody")}</small></span><button type="button" onclick={openGlobalSettings}>{$t("provider.connectionSettings")}</button></div>
  {/if}
  {#if (claudeCatalogLoading||claudeCatalogRefreshing||isClaudeCatalogFallback(claudeCatalogMeta)||claudeModelTransitions.length)&&!selected&&!selectedCollaboration&&!codexDetailOpen}
    <div class="model-filter-notice" role="status" aria-live="polite">
      {#if claudeCatalogLoading||claudeCatalogRefreshing}<LoaderCircle class="spin" size={18}/>{:else}<CircleAlert size={18}/>{/if}<span><strong>{$t(claudeCatalogLoading||claudeCatalogRefreshing?"model.catalogCheckingTitle":claudeModelTransitions.length?"model.catalogTransitionTitle":"model.catalogDelayTitle")}</strong><small>{$t(claudeCatalogLoading||claudeCatalogRefreshing?"model.catalogCheckingBody":claudeModelTransitions.length?(isClaudeCatalogFallback(claudeCatalogMeta)?"model.catalogTransitionFallbackBody":"model.catalogTransitionBody"):"model.catalogFallbackBody",{models:claudeModelTransitionText()})}</small></span>
      <button type="button" disabled={claudeCatalogLoading||claudeCatalogRefreshing} onclick={refreshClaudeModelCatalog}><RefreshCw size={14} class={claudeCatalogRefreshing?"spin":""}/>{$t(claudeCatalogLoading||claudeCatalogRefreshing?"model.loading":"model.catalogRetry")}</button>
    </div>
  {/if}
  {#if quotaOpen}
    <div class="quota-pop" role="status" use:dismissOnOutside={{onDismiss:()=>quotaOpen=false,triggerSelector:'[data-popup-trigger="quota"]'}}>
      <header><strong>{$t("quota.title")}</strong><span class="quota-actions"><button class="icon-button" aria-label={$t("common.refresh")} title={$t("common.refresh")} disabled={quotaLoading} onclick={()=>void loadQuota(true)}><RefreshCw size={15} class={quotaLoading||quota?.refreshing?"spin":""}/></button></span></header>
      {#if quotaLoading&&!quota}<p class="quota-note">{$t("common.loading")}</p>{/if}
      {#if quotaResetSummary.length}<div class="quota-reset-summary" aria-label={$t("quota.resetCredits")}>{#each quotaResetSummary as item (item.provider)}<span class="quota-reset-chip {item.provider}" class:urgent={item.urgent>0}><strong>{item.name}</strong> {$t("quota.resetCreditsCount",{count:item.count})} · {fmtResetShort(item.nearest)}{#if item.urgent}{" · "}<em>{$t("quota.resetCreditsUrgent",{count:item.urgent})}</em>{/if}</span>{/each}</div>{/if}
      {#each [["codex","Codex",quota?.codex],["claude","Claude",quota?.claude],["grok","Grok",quota?.grok],["antigravity","Gemini",quota?.antigravity],["deepseek","DeepSeek",quota?.deepseek],["ollama","Ollama Cloud",quota?.ollama]] as [cls,name,q]}
        <section>
          <span class="engine {cls}">{name}</span>{#if q?.plan}<em class="plan">{q.plan}</em>{/if}
          {#if q?.fiveHour}
            <div class="quota-line"><span>{$t("quota.fiveHours")}</span><div class="qbar"><i class={barClass(q.fiveHour.pct)} style={`width:${Math.min(100,q.fiveHour.pct??0)}%`}></i></div><span class="pct">{quotaPct(q.fiveHour.pct)}%</span></div>
            {@const fiveHourReset=fmtReset(q.fiveHour.resetsAt,q.fiveHour.resetLabel)}
            {#if fiveHourReset}<p class="reset">{fiveHourReset}</p>{/if}
          {/if}
          {#if q?.sevenDay}
            <div class="quota-line"><span>{$t("quota.weekly")}</span><div class="qbar"><i class={barClass(q.sevenDay.pct)} style={`width:${Math.min(100,q.sevenDay.pct??0)}%`}></i></div><span class="pct">{quotaPct(q.sevenDay.pct)}%</span></div>
            {@const sevenDayReset=fmtReset(q.sevenDay.resetsAt,q.sevenDay.resetLabel)}
            {#if sevenDayReset}<p class="reset">{sevenDayReset}</p>{/if}
          {/if}
          {#each q?.modelPools??[] as pool (pool.limitId)}
            <div class="quota-model-pool">
              <strong>{pool.label}</strong>
              {#if pool.fiveHour}
                <div class="quota-line"><span>{$t("quota.fiveHours")}</span><div class="qbar"><i class={barClass(pool.fiveHour.pct)} style={`width:${Math.min(100,pool.fiveHour.pct??0)}%`}></i></div><span class="pct">{quotaPct(pool.fiveHour.pct)}%</span></div>
                {@const poolFiveReset=fmtReset(pool.fiveHour.resetsAt,pool.fiveHour.resetLabel)}
                {#if poolFiveReset}<p class="reset">{poolFiveReset}</p>{/if}
              {/if}
              {#if pool.sevenDay}
                <div class="quota-line"><span>{$t("quota.weekly")}</span><div class="qbar"><i class={barClass(pool.sevenDay.pct)} style={`width:${Math.min(100,pool.sevenDay.pct??0)}%`}></i></div><span class="pct">{quotaPct(pool.sevenDay.pct)}%</span></div>
                {@const poolWeeklyReset=fmtReset(pool.sevenDay.resetsAt,pool.sevenDay.resetLabel)}
                {#if poolWeeklyReset}<p class="reset">{poolWeeklyReset}</p>{/if}
              {/if}
            </div>
          {/each}
          {#if q?.balance}
            <div class="quota-balance" class:depleted={!q.balance.available}>
              <strong>{$t("quota.balance")}</strong>
              <span>{formatCurrency(q.balance.total,q.balance.currency,$locale)}</span>
              <small>{$t("quota.balanceSplit",{toppedUp:formatCurrency(q.balance.toppedUp,q.balance.currency,$locale),granted:formatCurrency(q.balance.granted,q.balance.currency,$locale)})}</small>
            </div>
            {#if !q.balance.available}<p class="quota-note warn-text">{$t("quota.balanceDepleted")}</p>{/if}
          {/if}
          {#if q?.resetCredits}
            {@const resets=q.resetCredits}
            {@const listed=resets.credits.reduce((sum:number,credit:any)=>sum+credit.count,0)}
            {@const urgent=urgentResetCount(q)}
            {@const nearest=nearestResetExpiry(q)}
            <details class="quota-resets" class:urgent={urgent>0}>
              <summary>
                <span class="quota-resets-head"><strong>{$t("quota.resetCredits")}</strong><span class="count" class:none={!resets.available}>{$t("quota.resetCreditsCount",{count:resets.available})}</span><ChevronDown size={14} class="quota-resets-chevron"/></span>
                {#if resets.available&&nearest}<span class="quota-reset-nearest">{$t("quota.resetCreditsNearest",{expiry:fmtResetCreditExpiry(nearest)})}</span>{/if}
                {#if urgent}<span class="quota-reset-urgent"><CircleAlert size={13}/>{$t("quota.resetCreditsUrgentDetail",{count:urgent})}</span>{/if}
              </summary>
              {#each resets.credits as credit (credit.id)}
                <p class="quota-reset-credit" class:urgent={typeof credit.expiresAt==="string"&&Date.parse(credit.expiresAt)-Date.now()<RESET_CREDIT_URGENT_MS}><span>{credit.title??$t("quota.resetCredits")}{#if credit.count>1} ×{credit.count}{/if}</span><small>{fmtResetCreditExpiry(credit.expiresAt)}{#if credit.usableNow===false} · {$t("quota.resetCreditWaiting")}{/if}</small></p>
              {/each}
              {#if resets.available>listed}<p class="quota-reset-credit"><small>{$t("quota.resetCreditsMore",{count:resets.available-listed})}</small></p>{/if}
              {#if resets.available}<p class="quota-reset-credit"><small>{$t("quota.resetCreditsRedeemHint")}</small></p>{:else}<p class="quota-reset-credit"><small>{$t("quota.resetCreditsNone")}</small></p>{/if}
            </details>
          {/if}
          {#if q?.quotaMode==="api-credit"&&q.apiCredit}
            {@const credit=q.apiCredit}
            {@const creditPct=credit.monthlyCreditUsd>0?Math.min(100,credit.spentUsd/credit.monthlyCreditUsd*100):0}
            <div class="quota-balance" class:depleted={credit.remainingUsd<=0}>
              <strong>{$t("claudeBilling.remaining")}</strong>
              <span>{formatCurrency(credit.remainingUsd,"USD",$locale)}</span>
              <small>{$t("claudeBilling.quotaSpent",{spent:formatCurrency(credit.spentUsd,"USD",$locale),total:formatCurrency(credit.monthlyCreditUsd,"USD",$locale)})}</small>
            </div>
            <div class="quota-line"><span>{$t("claudeBilling.quotaCycle")}</span><div class="qbar"><i class={barClass(creditPct)} style={`width:${creditPct}%`}></i></div><span class="pct">{quotaPct(creditPct)}%</span></div>
            <p class="quota-note">{$t(`${cls==="codex"?"codexBilling":"claudeBilling"}.${credit.source==="organization"?"sourceOrganization":credit.error?"sourceFallback":"sourceLocal"}`)}</p>
          {/if}
          {#if q?.quotaMode==="api-credit"}{:else if q?.quotaMode==="vertex-credit"}<p class="quota-note vertex-quota-note"><strong>{$t("antigravityExecution.vertexCreditTitle")}</strong><span>{$t("antigravityExecution.vertexQuotaScope",{project:q.projectId,location:q.location})}</span><small>{$t("antigravityExecution.vertexCreditBody")}</small><a href={q.creditsUrl||`https://console.cloud.google.com/billing?project=${encodeURIComponent(String(q.projectId??""))}`} target="_blank" rel="noopener noreferrer">{$t("antigravityExecution.vertexCreditOpen")}</a></p>
          {:else if q?.limitsAvailable===false}<p class="quota-note">{$t(q?.balance?"quota.prepaidLimits":"quota.accountLimitsUnavailable")}</p>{:else if !quotaLoading && !q?.fiveHour && !q?.sevenDay && !q?.modelPools?.length}<p class="quota-note">{$t("quota.noData")}</p>{/if}
          {#if q?.error === "rate_limited"}<p class="quota-note warn-text">{$t("quota.rateLimited")}</p>
          {:else if q?.error}<p class="quota-note warn-text">{$t("quota.unavailable")} · {$t("quota.retrying")}</p>
          {:else if q?.status === "partial"&&q?.limitsAvailable!==false}<p class="quota-note">{$t("quota.partial")}</p>{/if}
        </section>
      {/each}
      {#if quota?.fetchedAt}<p class="fetched">{formatDateTime(quota.fetchedAt,$locale)}</p>{/if}
    </div>
  {/if}

  {#if searchOpen && !globalOpen && !selected && !selectedCollaboration && !codexDetailOpen}
    <div class="searchbar"><Search size={18}/><input value={query} oninput={(event)=>updateSearchQuery(event.currentTarget.value)} placeholder={$t("historySearch.placeholder")} use:focusNode/>{#if query}<button class="icon-button" aria-label={$t("common.clear")} onclick={()=>updateSearchQuery("")}><X size={18}/></button>{/if}</div>
  {/if}

  {#if error}<button class="error-band" title={$t("fatal.close")} onclick={()=>error=""}><CloudOff size={18}/><span role="alert">{error}</span><X size={17}/></button>{/if}
  {#if taskSettingsNotice}<button class="settings-save-band" aria-live="polite" onclick={()=>taskSettingsNotice=""}><Check size={18}/><span>{taskSettingsNotice}</span><X size={17}/></button>{/if}

  {#if globalOpen}
    <SettingsView bind:page={globalTab} providerStates={settingsProviderStates()} dirtyPages={settingsDirtyPages()} changeCount={settingsChangeCount()} saving={globalSaving} saveDisabled={delegationLoading||((globalCodexAutomation==="full"||globalClaudeAutomation==="full")&&!dangerConfirmed)} notice={globalSaveNotice} noticeError={Boolean(globalSaveNotice)&&globalSaveNotice!==$t("settings.globalSaved")&&globalSaveNotice!==$t("settings.globalSavedPushSkipped")} showSaveBar={settingsPageUsesSaveBar(globalTab)} onselect={selectGlobalTab} onsave={()=>void saveGlobalSettings()} onrevert={revertGlobalSettings} onclose={()=>closeGlobalSettings()}>
      {#if globalTab==="general"}
        <GeneralDisplayPage {theme} {palette} {skin} {sessionTextSize} {conversationTextSize} {applyTheme} {applyPalette} {applySkin} {applySessionTextSize} {applyConversationTextSize} {paletteSwatches} {localeSaving} {localeNotice} {chooseLocale} avatarDisplay={characterSettings.avatarDisplay} {updateAvatarDisplay} bind:showAvatars bind:showSpeech bind:avatarAutoCollapse bind:avatarCollapseDelayMs {avatarTrayShape} {changeAvatarTrayShape} bind:scrollAutoSwitch bind:immersiveScroll bind:enterToSend bind:rememberLast bind:hideLocalPaths/>
        <DeviceStatusSection {api} {hosts}/>
        <PcFoldersSection {api} onworkspace={async()=>applyWorkspaceCatalog(await loadWorkspaceCatalog())}/>
        <PcProjectsSection {api} workspaces={workspaces}/>
      {:else if globalTab==="notifications"}
        <NotificationsPage {notifications} bind:pushPreferences {pushState} bind:vibration {handleCompletionNotificationsChange} {disableAllPush}/>
      {:else if globalTab==="policy"}
        <ExecutionPolicyPage providers={conversationProviders} bind:globalDefaultProvider bind:allowPaidCredits {creditUsageLoading} bind:globalCodexEffort bind:globalClaudeEffort bind:globalCompatibleEfforts {globalCodexAutomation} {globalClaudeAutomation} {globalCompatibleAutomation} codexEfforts={globalCodexModelInfo()?.supportedReasoningEfforts??[]} {claudeEfforts} {compatibleEffortOptions} {chooseGlobalAutomation} {dangerAcknowledged} bind:dangerConfirmed {recordDangerAcknowledgement} bind:delegationSettings {delegationLoading} {delegationLoaded} {globalCodexModel} {globalClaudeModel} {globalCodexTier}/>
      {:else if isProviderPage(globalTab)}
        {@const settingsProvider=providerOfPage(globalTab) as ProviderId}
        {#await import("./settings/ProviderPage.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const ProviderPage=module.default}
          <ProviderPage provider={settingsProvider} bind:tab={providerSettingsTab} onrefreshaccounts={()=>loadProviderAccounts()} account={accountIn(providerAccounts,settingsProvider as ConnectionAuthProvider)} {providerAccountsLoading} runtime={runtimeCards.find(item=>item.provider===settingsProvider)} extraRuntimes={settingsProvider==="antigravity"?runtimes.filter(item=>item.provider==="gemini-cli"):[]} {planLabel} {accountStatusLabel} runningAttempt={isConnectionAuthProvider(settingsProvider)?attemptIn(authAttempts,settingsProvider):null} onreconnect={reconnectProvider}
            {globalModelSettings} {globalModelCandidates} {toggleGlobalModel} {dangerAcknowledged} bind:dangerConfirmed {recordDangerAcknowledgement} {chooseGlobalWorkMode} {chooseGlobalAutomation}
            bind:globalCodexWorkMode bind:globalCodexModel bind:globalCodexEffort bind:globalCodexTier {globalCodexAutomation} codexModels={availableCodexModels()} codexModelInfo={globalCodexModelInfo()} {globalCodexModelChanged} {refreshCodexModelCatalog} {codexCatalogRefreshing}
            bind:globalClaudeWorkMode bind:globalClaudeModel bind:globalClaudeEffort {globalClaudeAutomation} claudeModels={availableClaudeModels()} {claudeEfforts} bind:claudeSwitchModelsOnFlag {claudeExecutionLoading} {refreshClaudeModelCatalog} {claudeCatalogRefreshing} {claudeCatalogMeta}
            bind:globalCompatibleModels bind:globalCompatibleEfforts {globalCompatibleWorkModes} {globalCompatibleAutomation} compatibleModels={compatibleCreateProvider(settingsProvider)?availableCompatibleModels(settingsProvider):[]} compatibleEfforts={compatibleCreateProvider(settingsProvider)?compatibleEffortOptions(settingsProvider):[]} {refreshCompatibleModelCatalog} {providerCatalogRefreshing}
            bind:customModelDraft {modelValidation} {addCustomModel} {validateCustomModel}
            bind:antigravityExecution {antigravityUsesVertex} {antigravityExecutionLoading} {antigravityExecutionTesting} {antigravityCredentialUploading} {antigravityExecutionNotice} {antigravityCredentialNotice} {geminiCliReadiness} {testAntigravityExecution} {uploadAntigravityCredentials}
            {authAttempts} {authCodes} {authFeedback} {providerName} {authErrorLabel} {startProviderLogin} {submitAuthCode} {cancelProviderLogin} {logoutProvider} {claudeTokenAction} {claudeTokenBusy} {copy} onauthcode={(authProvider,value)=>authCodes={...authCodes,[authProvider]:value}} {compatibleProviderSettings} {compatibleProviderSecrets} {compatibleProviderSaving} {updateCompatibleBaseUrl} {updateCompatibleSecret} {saveCompatibleProvider} loadProviderAccounts={()=>loadProviderAccounts()} {providerAuthNotice}
            {characterSettings} {updateCharacter} {providerOutfits} {charactersLoading} {charactersLoaded}
            {runtimeAutoUpdate} {runtimeBusy} {runtimeSettingsBusy} {runtimeNotice} {checkUpdates} {updateRuntime} {toggleRuntimeAutoUpdate}
            bind:delegationSettings {delegationLoading}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {:else if globalTab==="workspace"}
        {#await import("./ProjectWorkspaceSettings.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const ProjectWorkspaceSettings=module.default}
          <ProjectWorkspaceSettings {api} {projects} oncatalog={applySettingsCatalog} onviewworkspace={(workspace)=>openWorkspaceFiles(workspace)}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
        <ClaudeCloudSessions {api}/>
      {:else if globalTab==="hosts"}
        {#await import("./InfrastructureSettings.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const InfrastructureSettings=module.default}
          <InfrastructureSettings {api} showAccessActivity={false} showParticipants={false} showExternalAccess={false} onopenworkspace={()=>selectGlobalTab("workspace")} onopensettings={(section)=>{if(section==="provider-connections")openProviderSettings(createProvider,"account");else selectGlobalTab(normalizeSettingsPage(section,"hosts"));}}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {:else if globalTab==="git"}
        {#await import("./GitSettings.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const GitSettings=module.default}
          <GitSettings {api}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {:else if globalTab==="mcp"}
        {#await import("./McpServerSettings.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const McpServerSettings=module.default}
          <McpServerSettings {api}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {:else if globalTab==="participants"}
        {#await import("./ExternalParticipantSettings.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const ExternalParticipantSettings=module.default}
          <ExternalParticipantSettings {api}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {:else if globalTab==="storage"}
        {#await import("./settings/StoragePage.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const StoragePage=module.default}
          <StoragePage {api} bind:tab={storageTab}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {:else if globalTab==="access"}
        {#await import("./settings/AccessSecurityPage.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const AccessSecurityPage=module.default}
          <AccessSecurityPage {api}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {:else if globalTab==="system"}
        {#await import("./settings/SystemUpdatePage.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const SystemUpdatePage=module.default}
          <SystemUpdatePage {setupShowOnStartup} {setupPreferenceBusy} {setupPreferenceNotice} {setSetupStartupVisibility} {reopenSetup} {systemDiagnostic} {diagnosticBusy} {loadSystemDiagnostic} {copySystemDiagnostic} {applicationUpdate} {applicationUpdateBusy} {applicationUpdateNotice} {checkApplicationUpdate} {applyApplicationUpdate} {runtimeCards} {runtimeBusy} {runtimeNotice} {checkUpdates} {updateRuntime} onopenprovider={(provider)=>openProviderSettings(provider,"runtime")}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {:else if globalTab==="about"}
        {#await import("./AboutLicenses.svelte")}
          <span role="status">{$t("common.loading")}</span>
        {:then module}
          {@const AboutLicenses=module.default}
          <AboutLicenses {api}/>
        {:catch}
          <span role="alert">{$t("common.error")}</span>
        {/await}
      {/if}
    </SettingsView>
  {:else if !selected&&!selectedCollaboration}
    {@render browserShell()}
  {:else if selectedCollaboration}
    <main class="detail collaboration-detail"><CollaborationTimeline collaborationId={selectedCollaboration} {api} {codexAvatar} quotaByProvider={quota} {enterToSend} onproviderstatus={(statuses)=>collaborationRecent=statuses} onopen={(task)=>openTask(task)} onopenfile={openConversationFile}/></main>
  {:else if selected}
    {@render managedScheduleList()}
    {@render sessionDetail()}
  {/if}
</div>

{#if creditConsentPrompt}
  <div class="credit-consent-toast" role="alertdialog" aria-modal="true" aria-labelledby="credit-consent-title" aria-describedby="credit-consent-body">
    <div class="credit-consent-icon"><CircleAlert size={22}/></div>
    <div class="credit-consent-content">
      <strong id="credit-consent-title">{$t(creditConsentPrompt.providers.some(provider=>creditConsentPrompt?.reasons[provider]==="unknown")?"billing.promptUnknownTitle":"billing.promptTitle",{provider:creditProviderLabel(creditConsentPrompt.providers)})}</strong>
      <p id="credit-consent-body">{$t(creditConsentPrompt.providers.some(provider=>creditConsentPrompt?.reasons[provider]==="unknown")?"billing.promptUnknownBody":"billing.promptBody")}</p>
      <small>{$t("billing.promptNote")}</small>
      <div class="credit-consent-actions"><button type="button" onclick={()=>settleCreditConsent("cancel")}>{$t("common.cancel")}</button><button type="button" class="primary" onclick={()=>settleCreditConsent("once")}>{$t("billing.useOnce")}</button><button type="button" class="primary paid-always" onclick={()=>settleCreditConsent("always")}>{$t("billing.alwaysUse")}</button></div>
    </div>
  </div>
{/if}

{#if settingsClosePrompt}
  <div class="modal-backdrop settings-close-backdrop" role="presentation">
    <div class="modal settings-close-dialog" role="alertdialog" aria-modal="true" aria-labelledby="settings-close-title" aria-describedby="settings-close-body">
      <header><h2 id="settings-close-title">{$t("settings.closeTitle")}</h2></header>
      <p id="settings-close-body">{$t("settings.closeBody")}</p>
      <div class="settings-close-actions">
        <button type="button" onclick={()=>settingsClosePrompt=false}>{$t("settings.keepEditing")}</button>
        <button type="button" class="discard" onclick={discardAndCloseGlobalSettings}>{$t("settings.discardClose")}</button>
        <button type="button" class="primary" disabled={globalSaving} onclick={saveAndCloseGlobalSettings}>{globalSaving?$t("common.saving"):$t("settings.saveClose")}</button>
      </div>
    </div>
  </div>
{/if}

{#if workspaceViewer}{#key workspaceViewer}<WorkspaceViewer bind:this={viewerInstance} codeFiles={recordedCodeFiles(tasks,workspaces,workspaceViewer.workspace.id)} initialReview={workspaceViewer.review??false} {api} workspace={workspaceViewer.workspace} initialFile={workspaceViewer.initialFile??null} initialEdit={workspaceViewer.initialEdit??false} page={workspaceViewer.page??false} workspaces={workspaceViewer.page?workspaces:[]} onworkspace={(id)=>{const next=workspaces.find(item=>item.id===id);if(next)openFilesPage(next);}} onask={askAboutLines} sourceTaskId={workspaceViewer.sourceTaskId??null} relatedSessions={relatedWorkspaceSessions(workspaceViewer.workspace.id)} onopensession={openViewerSession} onlayoutchange={(state)=>workspaceViewerLayout=state} onclose={()=>{workspaceViewer=null;workspaceViewerLayout={layout:"window",reversed:false};}}/>{/key}{/if}
{#if embeddedApp}<EmbeddedAppViewer app={embeddedApp} onlayoutchange={(state)=>workspaceViewerLayout=state} onclose={()=>{embeddedApp=null;workspaceViewerLayout={layout:"window",reversed:false};}}/>{/if}

{#snippet createDangerBand()}
  <div class="create-danger-strip">
    <TriangleAlert size={16}/><span>{$t("create.dangerBand")}</span>
    {#if !dangerAcknowledged}<label><input type="checkbox" bind:checked={dangerConfirmed} onchange={()=>dangerConfirmed&&recordDangerAcknowledgement()}/>{$t("permission.fullAutoRiskAcknowledge")}</label>{/if}
  </div>
{/snippet}

{#snippet participantModel(provider:ProviderId,fieldId:string)}
  {#if createKind==="conversation"}
    {#if provider==="codex"}
      <ModelPicker fields={["model","effort"]} layout="row" size="sm" provider="codex" models={availableCodexModels()} efforts={conversationCodexModelInfo()?.supportedReasoningEfforts??[]} model={conversationCodexModel} effort={conversationCodexEffort} idPrefix={fieldId} onmodel={(value)=>{conversationCodexModel=value;conversationCodexModelChanged();}} oneffort={(value)=>conversationCodexEffort=value}/>
    {:else if provider==="claude"}
      <ModelPicker fields={["model","effort"]} layout="row" size="sm" provider="claude" models={availableClaudeModels()} efforts={claudeEfforts} model={conversationClaudeModel} effort={conversationClaudeEffort} idPrefix={fieldId} onmodel={(value)=>conversationClaudeModel=value} oneffort={(value)=>conversationClaudeEffort=value}/>
    {:else}
      <ModelPicker fields={["model","effort"]} layout="row" size="sm" {provider} models={availableCompatibleModels(provider)} efforts={compatibleEffortOptions(provider)} model={conversationCompatibleModels[provider]} effort={conversationCompatibleEfforts[provider]} idPrefix={fieldId} onmodel={(value)=>conversationCompatibleModels={...conversationCompatibleModels,[provider]:value}} oneffort={(value)=>conversationCompatibleEfforts={...conversationCompatibleEfforts,[provider]:value}}/>
    {/if}
  {:else}
    {#if provider==="codex"}
      <ModelPicker fields={["model","effort","tier"]} layout="row" size="sm" provider="codex" models={availableCodexModels()} efforts={createModelInfo()?.supportedReasoningEfforts??[]} model={createModel} effort={createEffort} hasPriority={Boolean(createModelInfo()?.serviceTiers?.some((item:any)=>item.id==="priority"))} tier={createTier} idPrefix={fieldId} onmodel={(value)=>{createModel=value;createModelChanged();}} oneffort={(value)=>createEffort=value} ontier={(value)=>createTier=value}/>
    {:else if provider==="claude"}
      <ModelPicker fields={["model","effort"]} layout="row" size="sm" provider="claude" models={availableClaudeModels()} efforts={claudeEfforts} model={createClaudeModel} effort={createClaudeEffort} idPrefix={fieldId} onmodel={(value)=>createClaudeModel=value} oneffort={(value)=>createClaudeEffort=value}/>
    {:else}
      {@const compatible=provider as CompatibleExecutionProvider}
      <ModelPicker fields={["model","effort"]} layout="row" size="sm" provider={compatible} models={availableCompatibleModels(compatible)} efforts={compatibleEffortOptions(compatible)} model={createCompatibleModel(compatible)} effort={createCompatibleEfforts[compatible]} idPrefix={fieldId} onmodel={(value)=>setCreateCompatibleModel(compatible,value)} oneffort={(value)=>createCompatibleEfforts={...createCompatibleEfforts,[compatible]:value}}/>
    {/if}
  {/if}
{/snippet}

{#if createOpen}
  <div class="modal-backdrop create-backdrop" role="presentation"
    onpointerdown={(event)=>createBackdropPointer=beginBackdropPointer(event.target===event.currentTarget,event.clientX,event.clientY)}
    onpointermove={(event)=>{if(createBackdropPointer)createBackdropPointer=moveBackdropPointer(createBackdropPointer,event.clientX,event.clientY);}}
    onpointercancel={()=>createBackdropPointer=null}
    onclick={(event)=>{const dismiss=shouldDismissBackdrop(createBackdropPointer,event.target===event.currentTarget);createBackdropPointer=null;if(dismiss){createOpen=false;vscodeContext=null;}}}>
    <div class="modal create-panel create-composer" role="dialog" aria-modal="true" aria-labelledby="new-title">
      <header class="create-head">
        <div class="create-head-title">
          <h2 id="new-title">{createKind==="parallel"||createKind==="review"?$t("create.newReview"):createKind==="conversation"?$t("create.newConversation"):$t("create.newTask")}</h2>
          <small>{createTarget||$t("create.chooseWorkspace")}{createBranchName?` · ${createBranchName}`:""}</small>
        </div>
        <div class="create-kinds" role="group" aria-label={$t("create.sessionType")}>
          {#each ["single","review","conversation"] as kind}
            {@const active=createKind===kind||(kind==="review"&&createKind==="parallel")}
            <Button size="sm" aria-pressed={active} class={active?"active":""} onclick={()=>kind==="review"?chooseReviewKind():chooseCreateKind(kind==="single"?"single":"conversation")}>
              {#if active}<Check size={13}/>{/if}{$t(`create.${kind}`)}
            </Button>
          {/each}
        </div>
        <button type="button" class="icon-button" aria-label={$t("a11y.closeDialog")} title={$t("a11y.closeDialog")} onclick={()=>{createOpen=false;vscodeContext=null;}}><X size={16}/></button>
      </header>
      <div class="create-body">
      {#if providerConnectionPhase==="none"}{@render providerConnectionsEmpty()}{/if}
      {#if promptPresetConflict}<PromptPresetSyncNotice serverCount={promptPresetConflict.server.length} localCount={promptPresetConflict.local.length} mergedCount={promptPresetConflict.merged.length} droppedCount={promptPresetConflict.dropped.length} deletedCount={new Set([...promptPresetConflict.deletedOnServer,...promptPresetConflict.deletedOnLocal]).size} recovered={promptPresetConflict.degraded} busy={promptPresetSyncBusy} onuseserver={useServerPromptPresets} onmerge={mergePromptPresetConflict}/>{:else if promptPresetSyncNotice}<p class:preset-sync-info={promptPresetSyncNotice===$t("preset.serverRecovered")} class:preset-sync-error={promptPresetSyncNotice!==$t("preset.serverRecovered")}>{promptPresetSyncNotice}</p>{/if}
      <SharedComposer id="create-prompt" modal={true} disabledOnly={providerConnectionPhase==="none"}
        model={createSummaryModel} effort={createKind==="single"&&createPickedEffort?effortLabel(createPickedEffort):createKind==="conversation"?(debateUnlimited?$t("conversation.unlimited"):$t("collaboration.round",{count:debateMaxTurns})):""}
        providers={createKind==="single"?[]:createSummaryProviders}
        permission={createKind==="single"?createAutomationNow:createKind==="conversation"?"read":reviewHasFullAuto?"full":null}
        showConfig={false}>
        {#snippet input()}
          <textarea class="composer-textarea" aria-label={createKind==="parallel"||createKind==="review"?$t("create.reviewTarget"):$t("conversation.request")}
            bind:value={createPrompt} rows="4" maxlength="20000" disabled={providerConnectionPhase==="none"}
            placeholder={$t(providerConnectionPhase==="none"?"polishCreate.disconnectedPrompt":createKind==="conversation"?"rev4Composer.conversationPlaceholder":createKind==="single"?"create.requestPlaceholder":"create.reviewPlaceholder")}
            onkeydown={submitCreateKey} onpaste={(event)=>void createAttachRef?.handlePaste(event)}></textarea>
        {/snippet}
        {#snippet attach()}<AttachBar mobileMenuId="create-attach-menu" bind:this={createAttachRef} bind:attachments={createAttachments} disabled={sending}/>{/snippet}
        {#snippet presets()}
            <div class="create-presets" role="group" aria-label={$t("preset.title")}>
              {#each allPromptPresets(customPromptPresets,$t) as preset (preset.id)}
                <span>
                  <Button size="sm" onclick={()=>createPrompt=preset.prompt}>{preset.label}</Button>
                  {#if customPromptPresets.some(item=>item.id===preset.id)}
                    <Button size="sm" variant="ghost" disabled={promptPresetSyncBusy||Boolean(promptPresetConflict)} aria-label={$t("preset.delete",{name:preset.label})} title={$t("preset.delete",{name:preset.label})} onclick={()=>deletePromptPreset(preset.id)}><X size={13}/></Button>
                  {/if}
                </span>
              {/each}
            </div>
          <Button size="sm" variant="ghost" disabled={!createPrompt.trim()||promptPresetSyncBusy||Boolean(promptPresetConflict)} onclick={savePromptPreset}>{$t("preset.saveCurrent")}</Button>
        {/snippet}
      </SharedComposer>
      {#if providerConnectionPhase!=="none"}
      {#if providerConnectionPhase==="ready"}
        <section class="create-settings" aria-label={$t("session.settings")}>
          {#if createKind==="single"}
            <div class="create-settings-row">
              <ModelPicker fields={["provider","model","effort","tier"]} rich often={frequentModels} onoften={(choice)=>{createProvider=choice.provider;setCreateModel(choice.model);if(choice.effort)setCreateEffort(choice.effort);}} layout="row" size="sm" providers={creatableProviders} provider={createProvider} models={createPickerModels} model={createPickedModel} efforts={createPickerEfforts} effort={createPickedEffort} hasPriority={createPriorityAvailable} tier={createSelectedTier} disabled={createOpening} idPrefix="create" onprovider={(value)=>createProvider=value} onmodel={setCreateModel} oneffort={setCreateEffort} ontier={(value)=>{if(createProvider==="claude")createClaudeTier=value;else createTier=value;}}/>
            </div>
            <SpeedCostNotice provider={createProvider} tier={createPriorityAvailable?createSelectedTier:null}/>
          {/if}
          <div class="create-settings-row">
            <label class="create-settings-field create-settings-workspace"><span>{$t("create.workLocation")}</span><span class="ui-select ui-select-sm"><select id="create-workspace" aria-label={$t("create.workLocation")} title={createSelectedWorkspace?.canonicalPath??""} value={createWorkspace} disabled={createLocationLoading&&!workspaces.length} onchange={(event)=>pickCreateWorkspace((event.currentTarget as HTMLSelectElement).value)}>{#if !createSelectedWorkspace}<option value={createWorkspace} disabled>{$t(createLocationLoading&&!workspaces.length?"create.loadingLocations":"create.chooseWorkspace")}</option>{/if}{#each createLocationGroups as group (group.id)}<optgroup label={group.available?group.name:`${group.name} · ${$t(`status.${group.status}`)}`}>{#each group.workspaces as workspace (workspace.id)}<option value={workspace.id} disabled={!group.available}>{workspace.displayName||projectName(workspace.projectId)}</option>{:else}<option disabled>{$t("create.noWorkspaceOnDevice")}</option>{/each}</optgroup>{/each}</select><ChevronDown class="ui-select-chevron" size={14}/></span></label>
            {#if createKind==="single"}
              <label class="create-settings-field" class:danger={createAutomationNow==="full"}><span>{$t("automation.level")}</span><span class="ui-select ui-select-sm"><select id="create-automation" aria-label={$t("automation.level")} value={createAutomationNow} onchange={(event)=>chooseCreateAutomation(createProvider,(event.currentTarget as HTMLSelectElement).value as AutomationLevel)}>{#each AUTOMATION_ORDER as level}<option value={level} disabled={createProvider==="claude"&&level==="confirm"}>{automationLabel(level)}</option>{/each}</select><ChevronDown class="ui-select-chevron" size={14}/></span></label>
            {/if}
          </div>
          {#if createOnPcOffered}<div class="create-on-pc"><span><strong>{$t("runOnPc.title")}</strong><small>{createOnPcReason?$t(`runOnPc.reason.${createOnPcReason}`):$t("runOnPc.createBody")}</small></span><Switch checked={createOnPc} onchange={(on)=>createPcChoice={...createPcChoice,[createWorkspace]:on}} disabled={Boolean(createOnPcReason)||createOpening||sending} label={$t("runOnPc.title")}/></div>{#if createOnPc}<div class="create-on-pc"><span><small>{$t("runOnPc.always")}</small></span><Switch checked={alwaysOnPc.includes(createWorkspace)} onchange={(on)=>void saveAlwaysOnPc(on)} disabled={createAlwaysSaving||createOpening||sending} label={$t("runOnPc.always")}/></div><PcFolderChooser {api} workspaceId={createWorkspace} bind:folder={createPcFolder} bind:picked={createPcPicked} bind:fresh={createPcFresh} bind:stays={createPcStays} always={alwaysOnPc.includes(createWorkspace)} onanswer={createPcAsked!==null&&createPcAsked===createPrompt?async()=>{await tick();void createTask();}:undefined} canFresh prompt={createPrompt} disabled={sending}/>{/if}{/if}
          {#if createRestartFrom}<small class="create-restart-from">{$t("session.restartFrom",{place:createRestartFrom})}</small>{/if}
          <small class="composer-path">{createSelectedWorkspace?.canonicalPath??""}{#if createKind==="single"} · {automationDescription(createAutomationNow)}{/if}</small>
          {#if createKind==="single"&&createAutomationNow==="full"}{@render createDangerBand()}{/if}
          <details class="create-settings-more">
            <summary><SlidersHorizontal size={14}/>{$t("create.advanced")}<small>{createBranchName??""}</small></summary>
            <div class="create-settings-more-body">
              {#if createKind==="single"}
                <div class="cf" id="create-workmode"><span class="cf-n">{$t("workMode.label")}</span><WorkModeChips inline provider={createProvider} value={createWorkModeNow} onchange={(mode)=>chooseCreateWorkMode(createProvider,mode)}/></div>
              {/if}
              <div class="cf" id="create-branch"><span class="cf-n">{$t("create.branch")}</span><span class="composer-branch">{createBranchName??$t("common.unknown")}</span><small>{$t("create.branchHelp")}</small></div>
            </div>
          </details>
        </section>
      {/if}
          {#if createLocationLoading}<div class="create-location-loading" role="status"><LoaderCircle class="spin" size={18}/><span><strong>{$t("create.loadingLocations")}</strong><small>{$t("create.loadingLocationsBody")}</small></span></div>{:else if createLocationError}<div class="create-location-error"><small class="field-warning" title={createLocationError}>{$t("create.locationLoadFailed")}</small><button type="button" onclick={loadCreateLocations}>{$t("common.retry")}</button></div>{/if}
      {#if createKind==="single"}
        <section class="cblk composer-block" id="create-config">
          {#if providerConnectionPhase==="loading"}{@render providerConnectionsPending()}{/if}
          {#if providerConnectionPhase==="ready"}
          {#if isConnectionAuthProvider(createProvider)&&(providerAccounts.find(item=>item.provider===createProvider)?.state==="disconnected"||isActiveAuthAttempt(authAttempts[createProvider])||authFeedback[createProvider]?.tone==="success")}{@render inlineProviderAuth(createProvider,"create")}{/if}
          {#if createOpening}
            <div class="create-options-loading" role="status"><LoaderCircle class="spin" size={17}/><span>{$t("model.loading")}</span></div>
          {:else if createProvider==="grok"&&!availableCompatibleModels("grok").length}
            <p class="field-warning">{$t("provider.grokUnavailable")}</p>
          {:else if createProvider==="deepseek"}
            <p class="field-help">{$t("provider.deepseekApiHelp")}</p>
          {:else if createProvider==="ollama"&&!availableCompatibleModels("ollama").length}
            <p class="field-warning">{$t("provider.ollamaUnavailable")}</p>
          {:else if createProvider==="antigravity"}
            <p class="field-help"><strong>{$t(antigravityExecution.backend==="vertex-agent"?"antigravityExecution.createVertexAgent":antigravityExecution.backend==="vertex"?"antigravityExecution.createVertex":"antigravityExecution.createConsumer",{project:antigravityExecution.vertex.projectId,location:antigravityExecution.vertex.location})}</strong>{#if antigravityUsesVertex}<br/>{$t("antigravityExecution.vertexCreditBody")}{/if}</p>
            {#if antigravityExecution.backend==="vertex"}<div class="cf" role="group" aria-label={$t("vertexSearch.label")}><span class="cf-n">{$t("vertexSearch.label")}</span><div class="chips" role="group" aria-label={$t("vertexSearch.label")}><button type="button" class:active={createGoogleSearchMode==="off"} onclick={()=>createGoogleSearchMode="off"}>{$t("vertexSearch.off")}</button><button type="button" class:active={createGoogleSearchMode==="auto"} onclick={()=>createGoogleSearchMode="auto"}>{$t("vertexSearch.auto")}</button><button type="button" class:active={createGoogleSearchMode==="always"} onclick={()=>createGoogleSearchMode="always"}>{$t("vertexSearch.always")}</button></div></div><p class="field-help">{$t("vertexSearch.retentionNotice")}</p>{/if}
            {#if !availableCompatibleModels("antigravity").length}<p class="field-warning">{$t("provider.antigravityUnavailable")}</p>{/if}
          {/if}
                    {/if}
        </section>

        {@render promptRecommendation()}
      {:else}
        {@render promptRecommendation()}
        <div class="collaboration-create-options">

          {#if createKind==="conversation"}
            <section class="cblk" id="create-provider">
              <h4 class="cover">{$t("conversation.participants")}<span class="r">{$t("create.participantCount",{count:conversationParticipants.length})}</span></h4>
              {#if providerConnectionPhase==="loading"}
                {@render providerConnectionsPending()}
              {:else}
                <div class="chips">{#each creatableProviders as provider}<button type="button" class:active={conversationEnabled[provider]} onclick={()=>toggleConversationProvider(provider)}><i class="create-participant-dot" aria-hidden="true" style:background={`var(--provider-${provider})`}></i>{providerDisplayName(provider)}</button>{/each}</div>
                <p class="debate-readonly">{$t("conversation.readOnlyBody")}</p>
                <div class="cf" role="group" aria-label={$t("create.firstResponder")}><span class="cf-n">{$t("create.firstResponder")}</span><div class="sel">{#each conversationParticipants as provider}<button type="button" aria-label={providerDisplayName(provider)} class:active={conversationFirstProvider===provider} onclick={()=>conversationFirstProvider=provider}>{providerDisplayName(provider)}</button>{/each}</div></div>
              {/if}

              {#each conversationParticipants as provider}
                <div class="cwho" data-provider={provider}>
                  <h5><i class="create-participant-dot" aria-hidden="true" style:background={`var(--provider-${provider})`}></i>{providerDisplayName(provider)}{#if conversationFirstProvider===provider}<em>{$t("create.firstResponderBadge")}</em>{/if}</h5>
                  {@render participantModel(provider, `conversation-${provider}`)}
                  <div class="cf">
                    <span class="cf-n">{$t("character.toneLabel")}</span>
                    <button type="button" class="cpick-field" aria-label={$t("character.toneLabel")} onclick={(event)=>{event.stopPropagation();openToneSheet(provider,"conversation");}}>
                      <span class="cpick-value">{conversationToneRows[provider].name}</span>
                      <span class="cpick-tag" class:override={conversationToneRows[provider].override}>{conversationToneRows[provider].scope}</span>
                      <ChevronDown size={16}/>
                    </button>
                  </div>
                </div>
              {/each}
              <label class="cf">{$t("conversation.userNickname")}<span class="cinp"><span>@</span><input bind:value={conversationUserNickname} maxlength="40" placeholder={$t("conversation.userDefault")}/></span><small class="field-help">{$t("conversation.userNicknameBody")}</small></label>
            </section>

            <section class="cblk" id="create-flow">
              <h4 class="cover">{$t("create.sectionProgress")}</h4>
              <div class="cf" role="group" aria-label={$t("conversation.flow")}><span class="cf-n">{$t("conversation.flow")}</span><div class="sel"><button type="button" aria-label={$t("collaboration.flow.guided")} class:active={conversationFlow==="guided"} onclick={()=>conversationFlow="guided"}>{$t("collaboration.flow.guided")}</button><button type="button" aria-label={$t("collaboration.flow.automatic")} class:active={conversationFlow==="automatic"} onclick={()=>conversationFlow="automatic"}>{$t("collaboration.flow.automatic")}</button></div></div>
              {#if conversationFlow==="automatic"}<div class="cf" role="group" aria-label={$t("conversation.modelUserCall")}><span class="cf-n">{$t("conversation.modelUserCall")}</span><div class="sel" role="group" aria-label={$t("conversation.modelUserCallPolicy")}><button type="button" class:active={!conversationAllowModelUserCall} aria-pressed={!conversationAllowModelUserCall} onclick={()=>conversationAllowModelUserCall=false}>{$t("common.disallow")}</button><button type="button" class:active={conversationAllowModelUserCall} aria-pressed={conversationAllowModelUserCall} onclick={()=>conversationAllowModelUserCall=true}>{$t("common.allow")}</button></div><small class="field-help">{$t("conversation.modelUserCallBody")}</small></div>{/if}
              <div class="cf" role="group" aria-label={$t("conversation.length")}><span class="cf-n">{$t("conversation.length")}</span><div class="sel" role="group" aria-label={$t("conversation.length")}><button type="button" class:active={conversationTurnLength==="compact"} aria-pressed={conversationTurnLength==="compact"} onclick={()=>conversationTurnLength="compact"}>{$t("collaboration.length.compact")}</button><button type="button" class:active={conversationTurnLength==="rich"} aria-pressed={conversationTurnLength==="rich"} onclick={()=>conversationTurnLength="rich"}>{$t("collaboration.length.rich")}</button></div><small class="field-help">{$t("conversation.lengthBody")}</small></div>
              <label class="cf" id="create-turns">{$t(conversationFlow==="automatic"?"conversation.maxRoundsPerModel":"conversation.maxRounds")}
                <span class="cstep">
                  <button type="button" aria-label="−" disabled={debateUnlimited} onclick={()=>setCreateTurns(debateMaxTurns-1)}>−</button>
                  <input type="text" inputmode="numeric" disabled={debateUnlimited} aria-label={$t("conversation.maxRounds")} value={debateMaxTurns} onchange={(event)=>{setCreateTurns(Number((event.currentTarget as HTMLInputElement).value.replace(/[^0-9]/g,"")));(event.currentTarget as HTMLInputElement).value=String(debateMaxTurns);}}/>
                  <button type="button" aria-label="+" disabled={debateUnlimited} onclick={()=>setCreateTurns(debateMaxTurns+1)}>+</button>
                  <button type="button" class="cstep-flag" class:active={debateUnlimited} aria-pressed={debateUnlimited} onclick={()=>debateUnlimited=!debateUnlimited}>{$t("conversation.unlimited")}</button>
                </span>
                <small class="field-help">{$t("create.turnLimitHint")}</small>
              </label>
              {#if debateUnlimited}<div class="chaz"><div class="chaz-stripe"></div><div class="chaz-body"><span><strong>{$t("conversation.unlimitedCostWarning")}</strong> {$t("conversation.unlimitedLimitBody")}</span><label class="danger-confirm"><input type="checkbox" bind:checked={debateUnlimitedConfirmed}/>{$t("conversation.unlimitedAcknowledge")}</label></div></div>{/if}
            </section>

            <section class="cblk">
              <h4 class="cover">{$t("create.sectionOptions")}<span class="r">{$t("create.optional")}</span></h4>
              <label class="cswitch"><span><b>{$t("conversation.reviewTools")}</b><small>{$t("conversation.reviewToolsBody")}</small></span><input type="checkbox" checked={debateKind==="artifact-review"} onchange={(event)=>debateKind=(event.currentTarget as HTMLInputElement).checked?"artifact-review":"discussion"}/></label>
              <label class="cswitch"><span><b>{$t("conclusion.requestAtCreation")}</b><small>{$t("conclusion.creationBody")}</small></span><input type="checkbox" bind:checked={conversationConclusionRequested}/></label>
              {#if conversationConclusionRequested}<label class="cf">{$t("conclusion.path")}<input bind:value={conversationConclusionPath} maxlength="1024" placeholder={$t("conclusion.pathPlaceholder")}/></label>{/if}
              <label class="cf">{$t("common.totalTimeoutMinutes")}<input type="number" min="1" max="480" bind:value={conversationTimeoutMinutes}/></label>
            </section>
          {:else}
            <section class="cblk" id="create-method">
              <h4 class="cover">{$t("review.method")}</h4>
              <div class="review-method-options" role="radiogroup" aria-label={$t("review.method")}><button type="button" role="radio" aria-checked={createKind==="parallel"} class:active={createKind==="parallel"} onclick={()=>chooseCreateKind("parallel")}><strong>{$t("collaboration.mode.independentReview")}</strong><small>{$t("review.independentBody")}</small></button><button type="button" role="radio" aria-checked={createKind==="review"} class:active={createKind==="review"} onclick={()=>chooseCreateKind("review")}><strong>{$t("collaboration.mode.crossReview")}</strong><small>{$t("review.crossBody")}</small></button></div>
              {#if createKind==="review"}<div class="cf" role="group" aria-label={$t("review.depth")}><span class="cf-n">{$t("review.depth")}</span><div class="sel"><button type="button" class:active={reviewDepth==="basic"} onclick={()=>reviewDepth="basic"}>{$t("review.basic")}</button><button type="button" class:active={reviewDepth==="deep"} onclick={()=>reviewDepth="deep"}>{$t("review.deep")}</button></div><small class="field-help">{$t(reviewDepth==="basic"?"review.basicBody":"review.deepBody")}</small></div>{/if}
            </section>

            <section class="cblk" id="create-provider">
              <h4 class="cover">{$t("conversation.participants")}<span class="r">{$t("create.participantCount",{count:activeReviewParticipants.length})}</span></h4>
              {#if providerConnectionPhase==="loading"}
                {@render providerConnectionsPending()}
              {:else}
                <div class="chips">{#each creatableProviders as provider}<button type="button" class:active={reviewEnabled[provider]} onclick={()=>toggleReviewProvider(provider)}><i class="create-participant-dot" aria-hidden="true" style:background={`var(--provider-${provider})`}></i>{providerDisplayName(provider)}</button>{/each}</div>
                <small class="field-help">{$t("review.participantsBody")}</small>
                {#if creatableProviders.length<2}<p class="field-warning">{$t("review.needsTwoConnected")}</p>{/if}
                <div class="cf" role="group" aria-label={$t(createKind==="review"?"create.finalPrimary":"create.firstDisplay")}><span class="cf-n">{$t(createKind==="review"?"create.finalPrimary":"create.firstDisplay")}</span><div class="sel">{#each activeReviewParticipants as provider}<button type="button" aria-label={providerDisplayName(provider)} class:active={createProvider===provider} onclick={()=>createProvider=provider}>{providerDisplayName(provider)}</button>{/each}</div></div>
              {/if}

              {#each activeReviewParticipants as provider}
                <div class="cwho" data-provider={provider}>
                  <h5><i class="create-participant-dot" aria-hidden="true" style:background={`var(--provider-${provider})`}></i>{providerDisplayName(provider)}{#if createProvider===provider}<em>{$t("create.finalPrimaryBadge")}</em>{/if}</h5>
                  {@render participantModel(provider, `review-${provider}`)}
                  <div class="cf">
                    <span class="cf-n">{$t("character.toneLabel")}</span>
                    <button type="button" class="cpick-field" aria-label={$t("character.toneLabel")} onclick={(event)=>{event.stopPropagation();openToneSheet(provider,"review");}}>
                      <span class="cpick-value">{reviewToneRows[provider].name}</span>
                      <span class="cpick-tag" class:override={reviewToneRows[provider].override}>{reviewToneRows[provider].scope}</span>
                      <ChevronDown size={16}/>
                    </button>
                  </div>
                  <label class="ui-select ui-select-sm"><select aria-label={$t("automation.level")} value={createAutomations[provider]} onchange={(event)=>chooseReviewAutomation(provider,event.currentTarget.value as AutomationLevel)}>
                    {#each AUTOMATION_ORDER as level}<option value={level} disabled={provider!=="codex"&&level==="confirm"}>{automationLabel(level)}</option>{/each}
                  </select><ChevronDown class="ui-select-chevron" size={14}/></label>
                </div>
              {/each}
            </section>

            <section class="cblk" id="create-finish">
              <h4 class="cover">{$t("review.finalization")}</h4>
              {#if createKind==="review"}
                <div class="review-method-options"><button type="button" class:active={reviewFinalization==="primary"} onclick={()=>reviewFinalization="primary"}><strong>{$t("review.primaryTitle")}</strong><small>{$t("review.primaryBody")}</small></button><button type="button" class:active={reviewFinalization==="side-by-side"} onclick={()=>reviewFinalization="side-by-side"}><strong>{$t("review.sideBySideTitle")}</strong><small>{$t("review.sideBySideBody")}</small></button><button type="button" class:active={reviewFinalization==="raw"} onclick={()=>reviewFinalization="raw"}><strong>{$t("review.rawTitle")}</strong><small>{$t("review.rawBody")}</small></button></div>
                {#if reviewFinalization==="primary"}<label class="cswitch"><span><b>{$t("review.applyFixes")}</b>{#if reviewPrimaryReadOnly}<small class="field-warning">{$t("review.readOnlyFixWarning")}</small>{/if}</span><input type="checkbox" bind:checked={reviewApplyFixes} disabled={reviewPrimaryReadOnly}/></label>{/if}
              {/if}
              <div class="cplan">
                <p class="cplan-title">{$t("create.runPlan")}</p>
                {#each activeReviewParticipants as provider,index}<p class="cplan-step"><i>{index+1}</i><b>{providerDisplayName(provider)}</b><span>{$t("create.review")} · {automationLabel(createAutomations[provider])}</span></p>{/each}
                {#if createKind==="review"&&reviewFinalization==="primary"}<p class="cplan-step"><i>{activeReviewParticipants.length+1}</i><b>{providerDisplayName(createProvider)}</b><span>{$t(reviewFixesNow?"create.sayFinishFix":"create.sayFinishReport")}</span></p>{/if}
                <p class="cplan-foot">{$t("review.executionSummary",{result:$t(reviewFixesNow?"review.primaryFixesLast":"review.resultsOnly"),count:reviewCallCountNow})}</p>
              </div>
              {#if reviewHasFullAuto}<div class="chaz"><div class="chaz-stripe"></div><div class="chaz-body"><span>{$t(reviewFixesNow&&createAutomations[createProvider]==="full"?"review.fullAutoExternalBody":"review.fullAutoWorkspaceBody")}</span>{#if !dangerAcknowledged}<label class="danger-confirm"><input type="checkbox" bind:checked={dangerConfirmed} onchange={()=>dangerConfirmed&&recordDangerAcknowledgement()}/>{$t("review.fullAutoAcknowledge")}</label>{/if}</div></div>{/if}
              <label class="cf">{$t("common.totalTimeoutMinutes")}<input type="number" min="1" max="480" bind:value={collaborationTimeoutMinutes}/></label>
            </section>
          {/if}
        </div>
      {/if}

      {#if vscodeContext}
        <section class="vscode-context-preview">
          <header><strong>{$t("vscode.contextTitle")}</strong><span>{vscodeContext.languageId||"text"} · {vscodeContext.startLine+1}:{vscodeContext.startColumn+1}–{vscodeContext.endLine+1}:{vscodeContext.endColumn+1}</span></header>
          <code>{vscodeContext.filePath}</code>
          <small>{$t("vscode.contextSummary",{selection:vscodeContext.selectedText.length,diagnostics:vscodeContext.diagnostics.length})}</small>
        </section>
      {/if}
      {#if createKind==="single"}
        {@const selectedQuota=quotaForProviderModel(quota?.[createProvider],createProvider,createProvider==="codex"?createModel:null).quota}
        <div class="create-quota-strip">
          <span><Gauge size={13}/>{providerDisplayName(createProvider)} {$t("quotaReservation.currentUsage")}</span>
          {#if selectedQuota?.quotaMode==="vertex-credit"}
            <span>{$t("antigravityExecution.vertexCreditTitle")} · {$t("antigravityExecution.vertexQuotaScope",{project:selectedQuota.projectId??"",location:selectedQuota.location??""})}</span>
          {:else if selectedQuota?.fiveHour||selectedQuota?.sevenDay}
            {#each [{label:"quota.fiveHours",window:selectedQuota.fiveHour},{label:"quota.weekly",window:selectedQuota.sevenDay}] as usage}
              {#if usage.window}
                <span class="create-quota-item" title={usage.window.resetsAt?fmtReset(usage.window.resetsAt,usage.window.resetLabel):undefined}>
                  {$t(usage.label)} <b>{quotaPct(usage.window.pct)}%</b>
                  <i aria-hidden="true"><i style:width={`${Math.min(100,Math.max(0,usage.window.pct??0))}%`}></i></i>
                </span>
              {/if}
            {/each}
          {:else if selectedQuota?.balance}
            <span>{$t("quota.balance")} {formatCurrency(selectedQuota.balance.total,selectedQuota.balance.currency,$locale)}</span>
          {:else}
            <span>{$t("quota.noData")}</span>
          {/if}
        </div>
      {/if}
      {/if}
      {#if createError}<p class="create-error" role="alert">{createError}</p>{/if}{#if createSelectedWorkspace&&createLocationBlocked==="offline"}<p class="create-error" role="alert">{$t("create.deviceOffline",{device:hostName(createSelectedWorkspace.hostId)})}</p>{/if}
      </div>
      <footer class="create-footer">
        {#if providerConnectionPhase==="none"}
          <small>{$t("auth.connectionRequired")}</small>
        {:else if createKind==="single"&&(createProvider==="claude"||createProvider==="codex")}
          <Button variant="ghost" size="sm" onclick={reserveTask} disabled={createOnPc||!createPrompt.trim()||Boolean(createLocationBlocked)||createOpening||sending||createConnectionBlocked||(isConnectionAuthProvider(createProvider)&&Boolean(attemptIn(authAttempts,createProvider)))||createPermissionFor(createProvider)===":danger-full-access"&&!dangerConfirmed||(createProvider==="codex"&&!quotaForProviderModel(quota?.codex,"codex",createModel).quota?.fiveHour)}><Clock3 size={14}/>{$t("quotaReservation.afterReset")}</Button>
        {/if}
        <small class="create-target" class:unset={createLocationBlocked} title={createTarget} aria-live="polite">{createTarget||$t("create.chooseWorkspace")}{createLocationBlocked==="offline"?` · ${$t("status.offline")}`:""}</small>
        <div class="create-footer-actions">
          {#if providerConnectionPhase!=="none"}<Button size="sm" variant="ghost" onclick={()=>{createOpen=false;vscodeContext=null;}}>{$t("common.cancel")}</Button>{/if}
          <Button size="sm" variant="primary" title={$t("create.submitShortcut")} aria-keyshortcuts="Meta+Enter Control+Enter" onclick={()=>createTask()} disabled={!createPrompt.trim()||Boolean(createLocationBlocked)||createOpening||sending||createConnectionBlocked||(createKind==="single"&&isConnectionAuthProvider(createProvider)&&Boolean(attemptIn(authAttempts,createProvider)))||(createKind==="single"&&createPermissionFor(createProvider)===":danger-full-access"&&!dangerConfirmed)||((createKind==="parallel"||createKind==="review")&&reviewFullAutoSelected()&&!dangerConfirmed)||(createKind==="conversation"&&(!conversationUserNickname.trim()||debateUnlimited&&!debateUnlimitedConfirmed||compatibleProviders.some(provider=>conversationEnabled[provider]&&!conversationCompatibleModels[provider])))||(createProvider==="grok"&&!createGrokModel)||(createProvider==="ollama"&&!createOllamaModel)||(createProvider==="antigravity"&&!createAntigravityModel)}><Plus size={14}/>{sending?$t("task.creating"):createKind==="single"?$t("create.start"):createKind==="conversation"?$t("conversation.start"):$t("collaboration.startReview")}</Button>
        </div>
      </footer>
    </div>
  </div>
{/if}

{#if toneSheetProvider}
  {@const toneProvider=toneSheetProvider}
  <TonePresetSheet
    title={$t("conversation.toneSheetTitle",{name:providerDisplayName(toneProvider)})}
    nickname={characterSettings.providers[toneProvider].nickname}
    globalTone={characterSettings.providers[toneProvider].tonePreset}
    selected={toneSheetMode==="conversation"?conversationTonePresets[toneProvider]:reviewTonePresets[toneProvider]}
    customTone={toneSheetMode==="conversation"?conversationCustomTone(toneProvider):reviewCustomTone(toneProvider)}
    onchoose={(tone)=>toneSheetMode==="conversation"?chooseConversationTone(toneProvider,tone):chooseReviewTone(toneProvider,tone)}
    oncustom={(value)=>toneSheetMode==="conversation"?setConversationCustomTone(toneProvider,value):setReviewCustomTone(toneProvider,value)}
    onclose={()=>toneSheetProvider=null}/>
{/if}

{@render sessionRowMenu()}
<SessionDeletion bind:this={sessionDeletion} {api} deviceName={hostName} deviceOnline={(id)=>!id||id==="local"||hosts.find(item=>item.id===id)?.status==="online"} ondeleted={sessionDeleted} onrestored={sessionRestored}/>

{#if taskBulkDeleteOpen}
  <div class="modal-backdrop"><div class="modal delete-dialog bulk-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="task-bulk-delete-title" aria-busy={taskBulkDeleting}>
    <header><h2 id="task-bulk-delete-title">{$t("bulk.deleteProviderTitle",{scope:$t(engine==="all"?"bulk.scopeAll":engine==="conversation-linked"?"bulk.scopeLinked":"bulk.scopeClaude"),count:taskBulkSelected.size})}</h2><button class="icon-button" aria-label={$t("a11y.closeDialog")} onclick={closeTaskBulkDelete} disabled={taskBulkDeleting}>×</button></header>
    <ul class="bulk-delete-list">{#each [...taskBulkSelected.values()].slice(0,5) as task}<li><span class="engine {task.provider}">{providerDisplayName(task.provider)}</span> {task.title||$t("session.untitled")}</li>{/each}{#if taskBulkSelected.size>5}<li>{$t("bulk.moreCount",{count:taskBulkSelected.size-5})}</li>{/if}</ul>
    <p>{$t("bulk.deleteProviderBody")}</p><p><strong>{$t("session.deleteFilesWarning")}</strong></p>
    {#if taskBulkDeleting}<p class="bulk-delete-progress"><LoaderCircle class="spin" size={18}/>{taskBulkProgress}</p>{/if}
    <label class="delete-check"><input type="checkbox" bind:checked={taskBulkAcknowledged} disabled={taskBulkDeleting}/>{$t("bulk.deleteAcknowledge")}</label>
    <div class="delete-actions"><button onclick={closeTaskBulkDelete} disabled={taskBulkDeleting}>{$t("common.cancel")}</button><button class="destructive" onclick={permanentlyDeleteTaskBulk} disabled={taskBulkDeleting||!taskBulkAcknowledged}>{taskBulkDeleting?taskBulkProgress:$t("bulk.deleteCount",{count:taskBulkSelected.size})}</button></div>
  </div></div>
{/if}

{#if conversationBulkDeleteOpen}
  <div class="modal-backdrop"><div class="modal delete-dialog bulk-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="conversation-bulk-delete-title" aria-busy={conversationBulkDeleting}>
    <header><h2 id="conversation-bulk-delete-title">{$t(engine==="collaboration-work"?"bulk.deleteCollaborationWorkTitle":"bulk.deleteConversationTitle",{count:conversationBulkSelected.size})}</h2><button class="icon-button" aria-label={$t("a11y.closeDialog")} onclick={closeConversationBulkDelete} disabled={conversationBulkDeleting}>×</button></header>
    <ul class="bulk-delete-list">{#each [...conversationBulkSelected.values()].slice(0,5) as item}<li>{item.title||$t("conversation.untitled")}</li>{/each}{#if conversationBulkSelected.size>5}<li>{$t("bulk.moreCount",{count:conversationBulkSelected.size-5})}</li>{/if}</ul>
    <p>{$t(engine==="collaboration-work"?"bulk.deleteCollaborationWorkBody":"bulk.deleteConversationBody")}</p><p><strong>{$t("session.deleteFilesWarning")}</strong></p>
    {#if conversationBulkDeleting}<p class="bulk-delete-progress"><LoaderCircle class="spin" size={18}/>{conversationBulkProgress}</p>{/if}
    <label class="delete-check"><input type="checkbox" bind:checked={conversationBulkAcknowledged} disabled={conversationBulkDeleting}/>{$t(engine==="collaboration-work"?"bulk.deleteCollaborationWorkAcknowledge":"bulk.deleteConversationAcknowledge")}</label>
    <div class="delete-actions"><button onclick={closeConversationBulkDelete} disabled={conversationBulkDeleting}>{$t("common.cancel")}</button><button class="destructive" onclick={permanentlyDeleteConversationBulk} disabled={conversationBulkDeleting||!conversationBulkAcknowledged}>{conversationBulkDeleting?conversationBulkProgress:$t("bulk.deleteCount",{count:conversationBulkSelected.size})}</button></div>
  </div></div>
{/if}

{#if assistOpen&&selected}
  <div class="modal-backdrop" role="presentation" onclick={(event)=>event.target===event.currentTarget&&(assistOpen=false)}><div class="modal" role="dialog" aria-modal="true" aria-labelledby="assist-title"><header><h2 id="assist-title">{$t("assist.dialogTitle")}</h2><button class="icon-button" aria-label={$t("a11y.closeDialog")} onclick={()=>assistOpen=false}><X size={20}/></button></header><p class="assist-note">{$t(active.has(selected.status)?"assist.otherRunningBody":"assist.otherBody")}</p><ProviderExecutionPicker {api} sourceProvider={selected.provider} hostId={selected.executionHostId??"local"} selectionKey="assist" bind:provider={assistTargetProvider} bind:model={assistTargetModel} bind:effort={assistTargetEffort} bind:tier={assistTargetTier}/><label>{$t("assist.request")}<textarea bind:value={assistPrompt} rows="7" maxlength="20000"></textarea></label><button class="primary" onclick={createAssist} disabled={!assistTargetModel||!assistPrompt.trim()||!assistSourceContent.trim()||sending}>{$t(sending?"assist.requesting":"assist.start")}</button></div></div>
{/if}

<DeviceRunDialog {api} {hostName} onopen={openRunTask} onrestore={restoreRunPrompt}/>
{#if handoffOpen&&selected}<HandoffDialog {api} source={selected} onclose={()=>handoffOpen=false} oncomplete={handoffCompleted}/>{/if}
{#if pullRequestOpen&&selected}<PullRequestDialog {api} task={selected} events={visibleConversationEvents} onclose={()=>pullRequestOpen=false} oncreated={(task)=>{taskState.upsert(task);selected=task;}}/>{/if}

{#if taskSettingsOpen && selected}
  <ComposerSettings title={$t("session.settings")} provider={selected.provider} anchor={taskSettingsAnchor} onclose={()=>taskSettingsOpen=false}>
      <SessionSettingsFields composer provider={selected.provider} models={selected.provider==="claude"?availableClaudeModels():compatibleCreateProvider(selected.provider)?availableCompatibleModels(selected.provider):availableCodexModels()} permissions={selected.provider==="claude"?claudePermissions:(catalog.permissions??[])} efforts={selected.provider==="claude"?claudeEfforts:compatibleCreateProvider(selected.provider)?compatibleEffortOptions(selected.provider):[]} bind:model={editModel} bind:effort={editEffort} bind:tier={editTier} bind:permission={editPermission} bind:danger={editDanger} showPermission={false}/>
      <div class="composer-field"><strong>{$t("workMode.label")}</strong><WorkModeChips inline provider={selected.provider} value={editWorkMode} onchange={(mode)=>{editWorkMode=mode;editPermission=permissionForWorkMode(selected!.provider,mode,editPermission);if(mode==="plan")chooseEditAutomation("read");}}/></div>
      <div class="composer-field"><strong>{$t("permission.level")}</strong><AutomationLevelChips inline provider={selected.provider} value={editAutomation} onchange={chooseEditAutomation}/></div>
      {#if editAutomation==="full"}
        <div class="composer-danger"><strong>{$t("permission.fullAccess")}</strong><small>{$t("permission.unrestrictedDescription")}</small>
          <label class="danger-confirm"><input type="checkbox" checked={editDanger} disabled={dangerAcknowledged} onchange={(event)=>{editDanger=event.currentTarget.checked;if(editDanger)recordDangerAcknowledgement();}}/>{$t("permission.fullAccessAcknowledge")}</label>
        </div>
      {/if}
      {#if selected.provider==="antigravity"&&selected.metadata?.modelBackend==="vertex-api"}<label>{$t("vertexSearch.label")}<div class="chips" role="group" aria-label={$t("vertexSearch.label")}><button type="button" class:active={editGoogleSearchMode==="off"} onclick={()=>editGoogleSearchMode="off"}>{$t("vertexSearch.off")}</button><button type="button" class:active={editGoogleSearchMode==="auto"} onclick={()=>editGoogleSearchMode="auto"}>{$t("vertexSearch.auto")}</button><button type="button" class:active={editGoogleSearchMode==="always"} onclick={()=>editGoogleSearchMode="always"}>{$t("vertexSearch.always")}</button></div><small>{$t("vertexSearch.nextTurnNotice")}</small></label>{/if}
      <label class="composer-field"><strong>{$t("workspace.nextRequest")}</strong>
        <select aria-label={$t("workspace.nextRequest")} value={editWorkspace} onchange={(event)=>{
          const id=event.currentTarget.value;
          const workspace=editLocations.find(item=>item.id===id);
          if(workspace){editWorkspace=workspace.id;editProject=workspace.projectId;}
        }}>
          {#each editLocations as workspace}<option value={workspace.id}>{projectName(workspace.projectId)} · {workspace.canonicalPath}</option>{/each}
        </select>
        {#if !editLocations.length}<small class="field-warning">{$t("workspace.noRegistered")}</small>{/if}
      </label>
      <RunOnPcField {api} provider={selected.provider} taskId={selected.id}/>
      <div class="composer-settings-footer">
      {#if active.has(selected.status)}<small class="field-warning">{$t("workspace.activeRequestUnchanged")}</small>{:else}<small>{$t("workspace.resumeNextRequestWithHandoff")}</small>{/if}
      <button class="primary" onclick={saveTaskSettings} disabled={sessionBusy||!editWorkspace||(editPermission===":danger-full-access"&&!editDanger)}>{sending?$t("common.saving"):$t("workspace.applyNextRequest")}</button>
      </div>
  </ComposerSettings>
{/if}
{#if setupRequired}<SetupWizard {api} onsettings={(tab)=>{setupRequired=false;resumeSetupAfterSettings=true;if(tab==="account")providerSettingsTab="account";globalTab=normalizeSettingsPage(tab,"general");openGlobalSettings();}} oncomplete={()=>setupRequired=false} onskip={dismissSetup}/>{/if}
{/if}
