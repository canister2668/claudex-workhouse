import {latestUpdate} from "./latest-update";
import DOMPurify from "dompurify";
import { marked, Renderer, Tokenizer } from "marked";
import type { AgentEvent } from "./events";
import { currentLocale, translate } from "./i18n";
import { previewableImageExtensions, workspaceFilePreviewHref } from "./workspace-viewer-state";

const markdownOptions = {
  async: false as const,
  breaks: true,
  gfm: true
};

// Marked accepts a single tilde as GFM deletion markup. That turns ordinary
// Korean range notation such as `30~200ms, cold 100~700ms` into one long
// strike-through. Keep deletion support, but require the standard `~~pair~~`.
class DoubleTildeTokenizer extends Tokenizer {
  override del(src:string,maskedSrc:string,prevChar?:string){
    if(!src.startsWith("~~"))return;
    const token=super.del(src,maskedSrc,prevChar);
    return token?.raw.startsWith("~~")?token:undefined;
  }
  // Markdown ends a plain link target at the first space, so a file in a folder
  // such as "My work" stayed literal text. File paths are accepted with spaces.
  override link(src:string){
    const token=super.link(src);
    if(token)return token;
    const found=spacedFileLink(src);
    if(!found)return;
    const{raw,label,href,title}=found,text=label.replace(/\\([\[\]\\])/g,"$1");
    if(raw.startsWith("!"))return{type:"image" as const,raw,href,title,text,tokens:[]};
    const outer=this.lexer.state.inLink;this.lexer.state.inLink=true;
    const tokens=this.lexer.inlineTokens(label);this.lexer.state.inLink=outer;
    return{type:"link" as const,raw,href,title,text:label,tokens};
  }
}

function spacedFileLink(src:string){
  const label=/^!?\[((?:\\.|[^\\[\]\n]|\[[^[\]\n]*\])*)\]\(/.exec(src);
  if(!label)return null;
  let end=label[0].length,depth=1;
  for(;end<src.length&&src[end]!=="\n";end++){if(src[end]==="(")depth++;else if(src[end]===")"&&--depth===0)break;}
  if(depth||src[end]!==")")return null;
  const inner=src.slice(label[0].length,end).trim(),titled=/^(.*\S)\s+(?:"([^"]*)"|'([^']*)')$/.exec(inner),href=titled?.[1]??inner;
  const name=splitSuffix(href)[0];
  if(!/\s/.test(href)||/[<>"]/.test(href)||!/^(?:\/(?!\/)|file:\/\/)/i.test(href)&&!relativeFileLink(href))return null;
  if(!/\.[\p{L}\d]{1,12}(?::\d+){0,2}$/u.test(name))return null;
  return{raw:src.slice(0,end+1),label:label[1]!,href,title:titled?titled[2]??titled[3]??"":null};
}

/** A `#` or `?` that is followed by more folders belongs to the path itself. */
function splitSuffix(href:string):[string,string]{
  const last=href.lastIndexOf("/")+1,mark=href.slice(last).search(/[?#]/);
  return mark<0?[href,""]:[href.slice(0,last+mark),href.slice(last+mark)];
}

/** A target without a scheme or a leading slash names a file below the working folder. */
function relativeFileLink(href:string){
  if(!href||/^(?:[a-z][a-z\d+.-]*:(?!\d)|[/\\?#])/i.test(href))return false;
  const name=splitSuffix(href)[0];
  return /[/\\]/.test(name)||/\.[\p{L}\d]{1,12}(?::\d+){0,2}$/u.test(name);
}

function decodePath(value:string){
  // A name such as "100% done" holds a percent sign that encodes nothing.
  return value.replace(/(?:%[\da-f]{2})+/gi,part=>{try{return decodeURIComponent(part);}catch{return part;}});
}

const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[character]!));

export type MarkdownLinkContext = {
  workspaceId?: string | null;
  workspacePath?: string | null;
  executionHostId?: string | null;
  workspaces?: Array<{id:string;canonicalPath:string;hostId:string}>;
  inlineImages?: boolean;
};

const sanitizeOptions = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ["style"],
  FORBID_ATTR: ["style"],
  ADD_ATTR: ["target", "loading", "decoding"],
  ALLOW_UNKNOWN_PROTOCOLS: false
};

export function isMarkdownEvent(event: AgentEvent) {
  return event.type === "message_completed"
    || event.type === "message_delta"
    || (event.type === "message" && event.metadata?.role !== "user");
}

function slashPath(value: string) {
  return value.replace(/\\/g, "/").replace(/\/+$/, "");
}

// Keep reviewable output in the workspace viewer, whose toolbar already offers
// an explicit download action. Only artifacts whose primary purpose is
// installation, extraction, or binary distribution bypass the viewer.
const directDownloadExtensions=new Set([
  "7z","apk","appimage","bin","bz2","cab","deb","dmg","exe","gz","iso","msi","msix","pkg","rar","risum","rpm","tar","tgz","txz","xz","zip","zst"
]);
const MAX_INLINE_LINKED_IMAGES=12;

// Some agents (Gemini/Antigravity) write `file:///abs/path` links. Browsers
// refuse to open them from a web page, so treat them as the absolute path
// they name. Only an empty or `localhost` authority is accepted.
export function localFileUrlPath(href:string){
  const match=/^file:\/\/(?:localhost)?(\/.*)$/i.exec(href.trim());
  return match?match[1]!:href;
}

function wantsDownload(suffix:string){return /[?&]download=(?:1|true)(?:[&#]|$)/.test(suffix);}

function workspaceFileTarget(rawHref:string,context:MarkdownLinkContext){
  // A path names a file on the computer the session runs on, so only that
  // computer's workspaces may claim it: the same path can exist on both.
  const hostId=context.executionHostId||"local";
  const href=localFileUrlPath(rawHref),[withoutQuery,suffix]=splitSuffix(href);
  const forceDownload=wantsDownload(suffix);
  if(!withoutQuery.startsWith("/")||withoutQuery.startsWith("//"))return null;
  let decoded=decodePath(withoutQuery);
  const lineMatch=decoded.match(/:(\d+)(?::\d+)?$/),line=lineMatch?Number(lineMatch[1]):null;
  if(lineMatch)decoded=decoded.slice(0,-lineMatch[0].length);
  // A session may work in a subfolder. Paths are still counted from the root of
  // its workspace when that is known.
  const folder=slashPath(context.workspacePath??""),rooted=(context.workspaces??[]).some(item=>item.id===context.workspaceId&&item.hostId===hostId&&`${folder}/`.startsWith(`${slashPath(item.canonicalPath)}/`));
  const target=slashPath(decoded),candidates=[
    ...(context.workspaceId&&context.workspacePath&&!rooted?[{id:context.workspaceId,canonicalPath:context.workspacePath,hostId}]:[]),
    ...(context.workspaces??[]),
  ].filter(item=>item.hostId===hostId).map(item=>({...item,root:slashPath(item.canonicalPath)}))
    .filter(item=>item.root.startsWith("/")&&target!==item.root&&target.startsWith(`${item.root}/`))
    .sort((left,right)=>right.root.length-left.root.length);
  const owner=candidates[0];
  if(!owner)return null;
  const relative=target.slice(owner.root.length+1);
  if(!relative||relative.includes("\0")||relative.split("/").some(part=>part===".."))return null;
  return{workspaceId:owner.id,relative,line:typeof line==="number"&&Number.isSafeInteger(line)&&line>0?line:null,forceDownload};
}

function downloadCandidate(relative:string){
  const name=relative.split("/").at(-1)?.toLocaleLowerCase()??"",extension=name.split(".").at(-1)??"";
  return directDownloadExtensions.has(extension);
}

function promotableImageLink(href:string,context:MarkdownLinkContext){
  if(!context.inlineImages)return null;
  const target=workspaceFileTarget(absoluteFilePath(href,context)??href,context);
  if(!target||target.forceDownload)return null;
  const extension=target.relative.split("/").at(-1)?.toLocaleLowerCase().split(".").at(-1)??"";
  if(!previewableImageExtensions.has(extension))return null;
  const source=workspaceFilePreviewHref(target.workspaceId,target.relative,"workspace");
  return source?{source,path:target.relative}:null;
}

function externalWebsiteLink(href:string){
  return /^https?:\/\//i.test(href);
}

function unresolvedLocalFileLink(rawHref:string){
  const href=localFileUrlPath(rawHref);
  if(!href.startsWith("/")||href.startsWith("//"))return false;
  const[name,suffix]=splitSuffix(href);
  if(wantsDownload(suffix))return true;
  const segments=name.split("/").filter(Boolean),last=segments.at(-1)??"";
  return segments.length>=2&&last.includes(".");
}

export function workspaceDownloadHref(href: string, context: MarkdownLinkContext = {}) {
  const target=workspaceFileTarget(absoluteFilePath(href,context)??href,context);
  if(!target)return href;
  const action=target.forceDownload||downloadCandidate(target.relative)?"download":"view",params=new URLSearchParams({path:target.relative});
  if(action==="view"&&target.line)params.set("line",String(target.line));
  if(action==="download")return `/api/workspaces/${encodeURIComponent(target.workspaceId)}/files/download?${params}`;
  params.set("workspace",target.workspaceId);
  params.set("view","file");
  return `/open-file?${params}`;
}

function relativeImagePath(href:string){
  const name=splitSuffix(href)[0];
  return relativeFileLink(href)&&previewableImageExtensions.has(name.split(".").at(-1)!.toLowerCase());
}

// `![](shots/a.png)` and `[a](mock/a.html)` start in the folder the session works in.
function absoluteFilePath(href:string,context:MarkdownLinkContext){
  const root=slashPath(context.workspacePath??"");
  if(!root.startsWith("/")||!relativeFileLink(href))return null;
  const[name,suffix]=splitSuffix(href),parts=root.replaceAll("%","%25").split("/");
  // The folder is a real path, not an address: its own percent signs stay.
  for(const part of decodePath(name).replace(/\\/g,"/").split("/")){if(part==="..")parts.pop();else if(part&&part!==".")parts.push(part.replaceAll("%","%25"));}
  return parts.join("/")+suffix;
}

// Markdown images point at real paths on the execution host, so `<img src>` has
// to be rewritten to the workspace preview route the same way links are. Without
// this an absolute path renders as a broken image with no way to recover it.
export function workspaceImageHref(href:string,context:MarkdownLinkContext={}){
  const target=workspaceFileTarget(relativeImagePath(href)?absoluteFilePath(href,context)??href:href,context);
  return target?workspaceFilePreviewHref(target.workspaceId,target.relative,"workspace"):null;
}

export function workspaceViewTarget(href:string){
  let url:URL;
  try{url=new URL(href,"http://claudex-workhouse.local");}catch{return null;}
  let workspaceId:string;
  const legacy=url.pathname.match(/^\/api\/workspaces\/([^/]+)\/files\/view$/);
  if(legacy){
    try{workspaceId=decodeURIComponent(legacy[1]!);}catch{return null;}
  }else{
    if(!["/","/open-file"].includes(url.pathname)||url.searchParams.get("view")!=="file")return null;
    workspaceId=url.searchParams.get("workspace")??"";
  }
  const path=url.searchParams.get("path")??"",line=Number(url.searchParams.get("line"));
  if(!workspaceId||!path||path.includes("\0")||path.startsWith("/")||path.split("/").some(part=>part===".."))return null;
  return{workspaceId,path,line:Number.isSafeInteger(line)&&line>0?line:null};
}

export function parseMarkdown(source: string, context: MarkdownLinkContext = {}) {
  const renderer=new Renderer(),renderLink=renderer.link.bind(renderer),renderCode=renderer.code.bind(renderer),unresolvedLocalFiles=new WeakSet<object>(),unresolvedLocalImages=new WeakSet<object>(),promotedImages=new WeakMap<object,{source:string;path:string}>();
  const imageFigure=(source:string,alt:string,caption:string)=>{
    const safeSource=escapeHtml(source),safeAlt=escapeHtml(alt),safeCaption=escapeHtml(caption),open=escapeHtml(translate("workspace.openFile"));
    return `<figure class="markdown-image"><a href="${safeSource}" target="_blank" rel="noopener noreferrer" title="${open}"><img src="${safeSource}" alt="${safeAlt}" loading="lazy" decoding="async"></a>${safeCaption?`<figcaption>${safeCaption}</figcaption>`:""}</figure>`;
  };
  renderer.link=(token)=>{
    const promoted=promotedImages.get(token);
    if(promoted)return imageFigure(promoted.source,token.text||promoted.path,token.text||promoted.path);
    if(unresolvedLocalFiles.has(token))return`<code>${escapeHtml(token.href)}</code>`;
    const html=renderLink(token);
    return externalWebsiteLink(token.href)
      ?html.replace("<a ", '<a target="_blank" rel="noopener noreferrer" ')
      :html;
  };
  renderer.image=(token)=>{
    if(unresolvedLocalImages.has(token))return`<code>${escapeHtml(token.href)}</code>`;
    return imageFigure(token.href,token.text??"",token.title??"");
  };
  renderer.code=(token)=>{
    const language=String(token.lang??"").trim().split(/\s+/,1)[0]??"";
    const copy=escapeHtml(translate("common.copy"));
    return `<div class="markdown-code-block"><div class="markdown-code-toolbar"><span>${escapeHtml(language)}</span><button type="button" data-copy-code aria-label="${copy}" title="${copy}"><i aria-hidden="true"></i><b data-copy-label>${copy}</b></button></div>${renderCode(token)}</div>`;
  };
  let promotedImageCount=0;
  return marked.parse(source, {
    ...markdownOptions,
    renderer,
    tokenizer:new DoubleTildeTokenizer(),
    walkTokens(token) {
      if (token.type === "image") {
        const preview = workspaceImageHref(token.href, context);
        if (preview) token.href = preview;
        else if (unresolvedLocalFileLink(token.href)||relativeImagePath(token.href)) unresolvedLocalImages.add(token);
        return;
      }
      if (token.type !== "link") return;
      const promoted=promotedImageCount<MAX_INLINE_LINKED_IMAGES?promotableImageLink(token.href,context):null;
      if(promoted){promotedImages.set(token,promoted);promotedImageCount++;return;}
      const next = workspaceDownloadHref(token.href, context);
      if (next === token.href) {
        if(unresolvedLocalFileLink(token.href)||relativeFileLink(token.href))unresolvedLocalFiles.add(token);
        return;
      }
      token.href = next;
      token.title ??= workspaceViewTarget(next)?translate("workspace.openFile"):translate("attachment.download");
    }
  }) as string;
}

// A live session re-renders every card whenever one event arrives, and each
// card's HTML is a pure function of its text, link context and locale. Parsing
// and sanitizing hundreds of unchanged messages on every stream flush is what
// made long sessions freeze the browser, so memoize the finished HTML.
// Bounded by characters as well as entries: a streaming answer produces a new
// (larger) source on every flush, and those drafts must not pile up in memory.
const RENDER_CACHE_LIMIT=1000,RENDER_CACHE_CHAR_LIMIT=8_000_000;
const renderCache=new Map<string,string>();
let renderCacheChars=0;
const workspaceKeys=new WeakMap<object,string>();
function workspaceListKey(workspaces:MarkdownLinkContext["workspaces"]){
  if(!workspaces?.length)return "";
  let key=workspaceKeys.get(workspaces);
  if(key===undefined){key=JSON.stringify(workspaces.map(item=>[item.id,item.canonicalPath,item.hostId]));workspaceKeys.set(workspaces,key);}
  return key;
}

export function cardMarkdownRenderer(publish:(html:string)=>void){
  const updates=latestUpdate(200);
  return {
    render(text:string,context:MarkdownLinkContext,streaming:boolean){
      updates.schedule(()=>publish(renderMarkdown(text,context,!streaming)),!streaming);
    },
    cancel:updates.cancel
  };
}

export function renderMarkdown(source: string, context: MarkdownLinkContext = {}, cache=true) {
  if(!cache)return DOMPurify.sanitize(parseMarkdown(source,context),sanitizeOptions);
  const key=JSON.stringify([currentLocale(),context.workspaceId??null,context.workspacePath??null,context.executionHostId??null,Boolean(context.inlineImages),workspaceListKey(context.workspaces)])+"\u0000"+source;
  const cached=renderCache.get(key);
  if(cached!==undefined){renderCache.delete(key);renderCache.set(key,cached);return cached;}
  const html=DOMPurify.sanitize(parseMarkdown(source, context), sanitizeOptions);
  renderCache.set(key,html);renderCacheChars+=key.length+html.length;
  while(renderCache.size>RENDER_CACHE_LIMIT||(renderCacheChars>RENDER_CACHE_CHAR_LIMIT&&renderCache.size>1)){
    const [oldestKey,oldestHtml]=renderCache.entries().next().value!;
    renderCache.delete(oldestKey);renderCacheChars-=oldestKey.length+oldestHtml.length;
  }
  return html;
}
