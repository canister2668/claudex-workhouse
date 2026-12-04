import { currentViewportBand, popoverPlacement } from "./mobile-viewport";

// On phones CSS pins the panel to the visible viewport. On desktop its anchor
// may move as the conversation, modal or browser viewport scrolls.
export function anchorComposerPanel(panel:HTMLElement, getAnchor:()=>HTMLElement|null){
  function place(){
    const anchor=getAnchor();
    if(!anchor || !panel.getClientRects().length || window.matchMedia("(max-width:760px)").matches)return;
    const band=currentViewportBand();
    const spot=popoverPlacement(anchor.getBoundingClientRect(),{width:panel.offsetWidth,height:panel.scrollHeight},band);
    panel.style.setProperty("--panel-left",spot.left+"px");
    panel.style.setProperty("--panel-top",spot.top+"px");
    panel.style.setProperty("--panel-height",spot.maxHeight+"px");
  }
  const observer=new ResizeObserver(place);
  observer.observe(panel);
  panel.addEventListener("toggle",place);
  window.addEventListener("resize",place);
  window.addEventListener("scroll",place,true);
  window.visualViewport?.addEventListener("resize",place);
  window.visualViewport?.addEventListener("scroll",place);
  place();
  return {destroy(){
    observer.disconnect();
    panel.removeEventListener("toggle",place);
    window.removeEventListener("resize",place);
    window.removeEventListener("scroll",place,true);
    window.visualViewport?.removeEventListener("resize",place);
    window.visualViewport?.removeEventListener("scroll",place);
  }};
}
