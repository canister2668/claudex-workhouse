import { readable } from "svelte/store";
import { emotionAssetUrl } from "./collaboration-assets";
import { currentEmotionSnapshot, subscribeEmotionStream, type EmotionAsset, type EmotionProvider, type EmotionStreamSnapshot } from "./emotion-stream";
import { emotionAssetFile } from "./emotion-state";

export type AgentAppearance={outfits:Record<EmotionProvider,string>;assets:Record<string,EmotionAsset[]>;base:string};

// List rows, home cards and the composer all draw the same character. One
// subscription feeds every face, and it only emits when an outfit or the asset
// catalog changes, so emotion traffic never re-renders a long session list.
export function appearanceOf(value:EmotionStreamSnapshot):AgentAppearance{
  const pick=(provider:EmotionProvider,outfit:string)=>{
    const installed=value.outfitsByProvider[provider]??[];
    return !installed.length||installed.includes(outfit)?outfit:installed[0]!;
  };
  return{outfits:{
    claude:pick("claude",value.state.outfit),codex:pick("codex",value.codexState.outfit),grok:pick("grok",value.grokState.outfit),
    deepseek:pick("deepseek",value.deepseekState.outfit),ollama:pick("ollama",value.ollamaState.outfit),antigravity:pick("antigravity",value.antigravityState.outfit)
  },assets:value.assets,base:value.assetBaseUrl};
}

export const agentAppearance=readable<AgentAppearance>(appearanceOf(currentEmotionSnapshot()),set=>{
  let key="";
  return subscribeEmotionStream(value=>{
    const next=appearanceOf(value),nextKey=JSON.stringify([next.outfits,next.base,Object.keys(next.assets).length]);
    if(nextKey!==key){key=nextKey;set(next);}
  });
});

export function agentFaceUrls(appearance:AgentAppearance,provider:EmotionProvider,emotion="neutral"){
  const outfit=appearance.outfits[provider];
  return[...new Set([emotionAssetUrl(outfit,emotionAssetFile(appearance.assets,outfit,emotion,`${emotion}.webp`)),emotionAssetUrl(outfit,"neutral.webp")])];
}
