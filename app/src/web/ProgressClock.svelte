<script lang="ts">
  import {taskProgressHeartbeat} from "./task-progress";
  import type {TaskPhase} from "./liveness";
  import {clock,stoppedClock} from "./progress-clock";
  import {t} from "./i18n";
  import {activityAgeLabel} from "./task-activity";
  export let busy:boolean, progressStartedAt:number|undefined, liveMode:string,quotaTone:string,quotaBadge:string,quiet=false;
  // Newest of provider events, worker output and workspace changes (ms).
  export let lastActivityAt:number|undefined=undefined;
  /** The request is still on its way: nothing of this turn exists that could be late. */
  export let starting=false;
  // What happened before this turn began says nothing about this turn.
  $: turnEventAt=progressStartedAt!==undefined&&statusVisibility.lastEventAtMs<progressStartedAt?undefined:statusVisibility.lastEventAtMs;
  $: turnActivityAt=starting||progressStartedAt!==undefined&&lastActivityAt!==undefined&&lastActivityAt<progressStartedAt?undefined:lastActivityAt;
  export let statusVisibility:{phase:TaskPhase;activityType:string;lastEventAtMs:number;eventCount:number;commandCount:number;fileCount:number;toolCount:number};
  $: activeClock=busy?clock:stoppedClock;
  $: progressNow=busy?$activeClock:Date.now();
  $: progress=taskProgressHeartbeat({
    status:busy?"running":"completed",
    phase:statusVisibility.phase,
    activity:statusVisibility.activityType,
    startedAt:progressStartedAt,
    now:progressNow,
    lastEventAt:turnEventAt,
    eventCount:statusVisibility.eventCount,
    commandCount:statusVisibility.commandCount,
    fileCount:statusVisibility.fileCount,
    toolCount:statusVisibility.toolCount
  });
  $: progressElapsedText=$t(progress.elapsedLabel.key,progress.elapsedLabel.params);
  $: progressHeartbeatLabel=$t("progress.heartbeatLabel",{stage:$t(progress.stageKey),elapsed:$t("progress.elapsed",{time:progressElapsedText})})+(progress.quiet&&!starting?` · ${$t("progress.quiet")}`:"");
  $: statusWarnings=[
    liveMode==="Delayed"?$t("conversation.connectionDelayed"):"",
    progress.quiet&&!starting?$t("progress.quiet"):"",
    quotaTone!=="normal"?quotaBadge:""
  ].filter(Boolean).join(" · ");
  $: quiet=progress.quiet&&!starting;
  $: activityAge=busy&&turnActivityAt?activityAgeLabel(progressNow-turnActivityAt):null;
  $: activityText=activityAge?$t(activityAge.key,activityAge.params):"";
</script>
{#if progress.visible}
        <span class="work-progress-heartbeat" class:quiet={quiet} title={progressHeartbeatLabel} aria-label={progressHeartbeatLabel}>
          {#if progress.elapsedKnown}<b>· {progressElapsedText}</b>{/if}
          {#if activityText}<small class="work-last-activity">· {activityText}</small>{/if}
        </span>
      {/if}
      {#if busy&&!starting&&liveMode==="Delayed"}<span class="live-delay" title={statusWarnings}>{$t("status.badge.delayed")}</span>{/if}
