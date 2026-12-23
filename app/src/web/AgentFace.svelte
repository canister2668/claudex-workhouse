<script lang="ts">
  import { agentAppearance, agentFaceUrls } from "./agent-face";
  import { agentCutout } from "./agent-cutout";
  import type { EmotionProvider } from "./emotion-stream";
  import { avatarDisplayMode, providerNameMark } from "./provider-name-mark";
  import { locale } from "./i18n";

  // Decorative portrait of an agent in the outfit the user picked. The name is
  // always written next to it, so the picture itself stays out of the a11y tree.
  export let provider: EmotionProvider;
  export let emotion = "neutral";
  // "face" crops to a round portrait; "full" shows the whole standing character.
  export let shape: "face" | "full" = "face";
  let step = 0, source = "", wanted = "";
  $: urls = agentFaceUrls($agentAppearance, provider, emotion);
  $: restart(urls.join("\n"));
  $: void show(urls[step] ?? "", $avatarDisplayMode);
  function restart(_key: string) { step = 0; }
  async function show(url: string, mode: string) {
    wanted = url;
    if (!url || mode === "name-mark") { source = url; return; }
    if (shape === "face") source = url;
    const cut = await agentCutout(url);
    if (wanted === url) source = cut;
  }
</script>

<span class="agent-face agent-face-{shape}" data-agent={provider} aria-hidden="true">
  {#if $avatarDisplayMode === "name-mark" || step >= urls.length}<b class="agent-face-mark">{providerNameMark(provider, $locale)}</b>
  {:else if source}<img src={source} data-asset={urls[step]} alt="" loading={shape === "face" ? "lazy" : "eager"} decoding="async" draggable="false" onerror={() => step += 1}/>{/if}
</span>
