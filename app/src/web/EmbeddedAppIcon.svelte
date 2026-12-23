<script lang="ts">
  import { AppWindow, BookOpen, Image, Palette, Sparkles, WandSparkles } from "@lucide/svelte";
  import type { EmbeddedAppIconName } from "./embedded-apps";

  export let icon:EmbeddedAppIconName="app-window";
  export let size=18;
</script>

{#if icon==="sparkles"}<Sparkles {size}/>{:else if icon==="wand"}<WandSparkles {size}/>{:else if icon==="palette"}<Palette {size}/>{:else if icon==="book-open"}<BookOpen {size}/>{:else if icon==="image"}<Image {size}/>{:else}<AppWindow {size}/>{/if}
