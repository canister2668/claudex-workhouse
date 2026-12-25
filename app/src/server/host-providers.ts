/** The providers a session on another computer can use, as its Worker reported them. */
export function workerHostProviders(capabilities:Record<string,any>|null|undefined):string[]{
  if(Array.isArray(capabilities?.providers))return capabilities.providers.map(String);
  const gemini=Array.isArray(capabilities?.providerCapabilities)&&capabilities.providerCapabilities.some((item:any)=>item?.provider==="antigravity"&&item.runnable);
  return["codex","claude",...(gemini?["antigravity"]:[])];
}
