<script lang="ts">
  import {taskProgressHeartbeat} from "./task-progress";
  import type {TaskPhase} from "./liveness";
  import {clock,stoppedClock} from "./progress-clock";
  import {t} from "./i18n";
  export let busy:boolean, progressStartedAt:number|undefined, liveMode:string,quotaTone:string,quotaBadge:string,quiet=false;
  export let statusVisibility:{phase:TaskPhase;activityType:string;lastEventAtMs:number;eventCount:number;commandCount:number;fileCount:number;toolCount:number};
  $: activeClock=busy?clock:stoppedClock;
  $: progressNow=busy?$activeClock:Date.now();
  $: progress=taskProgressHeartbeat({
    status:busy?"running":"completed",
    phase:statusVisibility.phase,
    activity:statusVisibility.activityType,
    startedAt:progressStartedAt,
    now:progressNow,
    lastEventAt:statusVisibility.lastEventAtMs,
    eventCount:statusVisibility.eventCount,
    commandCount:statusVisibility.commandCount,
    fileCount:statusVisibility.fileCount,
    toolCount:statusVisibility.toolCount
  });
  $: progressElapsedText=$t(progress.elapsedLabel.key,progress.elapsedLabel.params);
  $: progressHeartbeatLabel=$t("progress.heartbeatLabel",{stage:$t(progress.stageKey),elapsed:$t("progress.elapsed",{time:progressElapsedText})})+(progress.quiet?` · ${$t("progress.quiet")}`:"");
  $: statusWarnings=[
    liveMode==="Delayed"?$t("conversation.connectionDelayed"):"",
    progress.quiet?$t("progress.quiet"):"",
    quotaTone!=="normal"?quotaBadge:""
  ].filter(Boolean).join(" · ");
  $: quiet=progress.quiet;
</script>
{#if progress.visible}
        <span class="work-progress-heartbeat" class:quiet={progress.quiet} title={progressHeartbeatLabel} aria-label={progressHeartbeatLabel}>
          {#if progress.elapsedKnown}<b>· {progressElapsedText}</b>{/if}
        </span>
      {/if}
      {#if busy&&(liveMode==="Delayed"||progress.quiet)}<span class="live-delay" title={statusWarnings}>{$t("status.badge.delayed")}</span>{/if}
