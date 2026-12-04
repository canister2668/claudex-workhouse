<script lang="ts">
  import {clock,stoppedClock} from "./progress-clock";
  import {t} from "./i18n";
  export let startedAt:number|null|undefined,busy:boolean;
  $: activeClock=busy?clock:stoppedClock;
  $: now=busy?$activeClock:Date.now();
  $: seconds=Math.max(0,Math.floor((now-(startedAt??now))/1000));
</script>
{seconds<60?$t("liveness.durationSeconds",{seconds}):$t("liveness.durationMinutes",{minutes:Math.floor(seconds/60),seconds:seconds%60})}
