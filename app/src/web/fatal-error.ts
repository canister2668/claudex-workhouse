import { get } from "svelte/store";
import { t } from "./i18n";

// Visible crash reporter: a blank screen on mobile gives no console, so
// uncaught errors open a panel. Plain DOM, because it must also work when the
// Svelte app itself failed to mount.
const MAX_CHARS=4_000;

function button(label:string,run:(target:HTMLButtonElement)=>void){
  const element=document.createElement("button");
  element.type="button";element.textContent=label;element.addEventListener("click",()=>run(element));
  return element;
}
async function copy(text:string,source:HTMLElement){
  try{await navigator.clipboard.writeText(text);return true;}catch{/* Plain HTTP has no clipboard API. */}
  const selection=getSelection(),range=document.createRange();range.selectNodeContents(source);
  selection?.removeAllRanges();selection?.addRange(range);
  let copied=false;try{copied=document.execCommand("copy");}catch{}
  if(copied)selection?.removeAllRanges();
  return copied;
}

export function showFatal(message:string){
  const existing=document.querySelector<HTMLPreElement>("#fatal-error pre");
  if(existing){existing.textContent=`${existing.textContent}\n\n${message}`.slice(-MAX_CHARS);return;}
  const say=get(t),box=document.createElement("section"),header=document.createElement("header"),title=document.createElement("strong"),actions=document.createElement("div"),details=document.createElement("pre");
  box.id="fatal-error";box.setAttribute("role","alert");
  title.textContent=say("fatal.title");details.textContent=message.slice(-MAX_CHARS);details.tabIndex=0;
  actions.append(
    button(say("fatal.copy"),target=>{void copy(details.textContent??"",details).then(copied=>{target.textContent=say(copied?"fatal.copied":"fatal.copyFailed");setTimeout(()=>{target.textContent=say("fatal.copy");},1_500);});}),
    button(say("fatal.reload"),()=>location.reload()),
    button(say("fatal.close"),()=>box.remove())
  );
  header.append(title,actions);box.append(header,details);document.body.append(box);
}
