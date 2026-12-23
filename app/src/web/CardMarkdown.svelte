<script lang="ts">
  import {onDestroy} from "svelte";
  import {cardMarkdownRenderer,type MarkdownLinkContext} from "./markdown";
  export let source:string, context:MarkdownLinkContext, streaming:boolean;
  let html="";
  const renderer=cardMarkdownRenderer(value=>html=value);
  $: renderer.render(source,context,streaming);
  onDestroy(renderer.cancel);
</script>
{@html html}
