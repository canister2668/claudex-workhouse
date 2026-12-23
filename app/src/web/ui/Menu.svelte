<script lang="ts">
  // A "⋯" trigger that opens a small action sheet in the top layer, placed
  // inside the visible viewport band so it never clips under a scrolling row.
  import type { Snippet } from "svelte";
  import { EllipsisVertical } from "@lucide/svelte";
  import { currentViewportBand, popoverPlacement } from "../mobile-viewport";
  import type { MenuPoint } from "../session-menu";
  import { dismissOnOutside } from "../outside-dismiss";

  type Props = { label: string; size?: "sm" | "md"; class?: string; id?: string; trigger?: boolean; onclose?: () => void; children?: Snippet<[{ close: () => void }]> };
  const ownId = `ui-menu-${Math.random().toString(36).slice(2, 9)}`;
  let { label, size = "md", class: className = "", id = ownId, trigger: ownTrigger = true, onclose, children }: Props = $props();

  let open = $state(false);
  let style = $state("");
  let trigger: HTMLButtonElement | undefined = $state();
  let sheet: HTMLDivElement | undefined = $state();
  // Set while a shared menu is opened from a row or a pointer position.
  let anchor: MenuPoint | null = null;

  function place() {
    const rect = anchor ?? trigger?.getBoundingClientRect();
    if (!rect || !sheet) return;
    const band = currentViewportBand();
    const width = Math.min(260, Math.max(180, band.width - 16));
    // Opened from a row or the pointer, it drops down like any context menu when there is room.
    const below = anchor !== null && rect.bottom + sheet.scrollHeight + 14 <= band.top + band.height;
    const spot = popoverPlacement({ top: below ? band.top : rect.top, bottom: rect.bottom, left: anchor && anchor.left === anchor.right ? anchor.left : rect.right - width }, { width, height: sheet.scrollHeight }, band);
    style = `left:${spot.left}px;top:${spot.top}px;width:${width}px;max-height:${spot.maxHeight}px`;
  }
  function close() { if (!open) return; open = false; try { sheet?.hidePopover(); } catch {} onclose?.(); }
  export function openAt(point: MenuPoint) { anchor = point; show(); }
  function toggle() { if (open) return close(); show(); }
  function show() {
    open = true;
    requestAnimationFrame(() => { try { sheet?.showPopover(); } catch {} place(); });
  }
</script>

{#if ownTrigger}<button bind:this={trigger} type="button" class="ui-btn ui-btn-ghost ui-menu-trigger {size === 'sm' ? 'ui-btn-sm' : ''} {className}" data-popup-trigger={id} aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} onclick={toggle}><EllipsisVertical size={size === "sm" ? 15 : 17}/></button>{/if}
<div bind:this={sheet} class="ui-menu-sheet" popover="manual" role="menu" aria-label={label} {style} use:dismissOnOutside={{ onDismiss: close, triggerSelector: `[data-popup-trigger="${id}"]` }}>
  {#if children}{@render children({ close })}{/if}
</div>
