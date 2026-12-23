// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Claudex Workhouse.

// Serves a workspace HTML file as written, scripts included, for the viewer.
// The page is contained instead of cleaned: the CSP `sandbox` directive gives it
// an opaque origin (no Workhouse cookies, storage, API or parent page access)
// and nothing may be fetched, so every local file it needs is embedded here.
import path from "node:path";
import {HTML_PREVIEW_FILE_BYTES as FILE_BYTES,HTML_PREVIEW_TOTAL_BYTES as TOTAL_BYTES,localHtmlPreviewFiles,type HtmlPreviewFiles} from "./html-preview-files.js";
import {workspaceImageMime} from "./workspace-image-preview.js";

export const HTML_RUN_SANDBOX="allow-scripts allow-forms";
const FOLDER_BYTES=24*1024*1024,FOLDER_FILES=300;
const TYPES:Record<string,string>={css:"text/css",js:"text/javascript",mjs:"text/javascript",svg:"image/svg+xml",woff2:"font/woff2",woff:"font/woff",ttf:"font/ttf",otf:"font/otf"};
const IMAGE=/\.(?:png|jpe?g|gif|webp|avif|svg)$/i;
const REMOTE_OR_ROOT=/^(?:[a-z][a-z\d+.-]*:|[/\\#])/i;

export function htmlRunCsp(allowExternal:boolean){
  const external=allowExternal?" https:":"";
  return`sandbox ${HTML_RUN_SANDBOX}; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob:${external}; style-src 'unsafe-inline' data:${external}; img-src data: blob:${external}; font-src data:${external}; media-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'`;
}

// Runs before the page's own scripts. Pages often build <img src="img/..."> at
// run time, so relative paths are swapped for the embedded files as they appear.
const SHIM=`(function(files){
var base=function(v){try{v=decodeURIComponent(v)}catch(e){}return v.split(/[?#]/)[0].replace(/^(\\.\\/)+/,"")};
var get=function(v){if(typeof v!=="string"||!v||/^([a-z][a-z\\d+.-]*:|[\\/#])/i.test(v))return null;v=base(v);return Object.prototype.hasOwnProperty.call(files,v)?files[v]:null};
var css=function(v){return v.replace(/url\\(\\s*(["']?)([^"')]+)\\1\\s*\\)/gi,function(m,q,u){var d=get(u);return d?"url("+d+")":m})};
var html=function(v){return typeof v==="string"?css(v.replace(/\\b(src|poster)=(["'])([^"']+)\\2/gi,function(m,a,q,u){var d=get(u);return d?a+"="+q+d+q:m})):v};
var wrap=function(p,n,f){var d=Object.getOwnPropertyDescriptor(p,n);if(d&&d.set)Object.defineProperty(p,n,{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){d.set.call(this,f(v))}})};
var src=function(v){return get(String(v))||v};
wrap(HTMLImageElement.prototype,"src",src);wrap(Element.prototype,"innerHTML",html);wrap(Element.prototype,"outerHTML",html);
var insert=Element.prototype.insertAdjacentHTML;Element.prototype.insertAdjacentHTML=function(p,v){return insert.call(this,p,html(v))};
var set=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){return set.call(this,n,/^(src|poster)$/i.test(n)?src(v):/^style$/i.test(n)?css(String(v)):v)};
var fix=function(e){if(e.nodeType!==1)return;["src","poster"].forEach(function(n){var v=e.getAttribute(n),d=v&&get(v);if(d)set.call(e,n,d)});var s=e.getAttribute("style");if(s&&/url\\(/i.test(s)){var c=css(s);if(c!==s)set.call(e,"style",c)}};
new MutationObserver(function(rows){rows.forEach(function(r){if(r.type==="attributes")return fix(r.target);r.addedNodes.forEach(function(n){fix(n);if(n.querySelectorAll)n.querySelectorAll("[src],[poster],[style]").forEach(fix)})})}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:["src","poster","style"]});
["localStorage","sessionStorage"].forEach(function(n){try{window[n];return}catch(e){}var m=new Map;Object.defineProperty(window,n,{value:{getItem:function(k){k=String(k);return m.has(k)?m.get(k):null},setItem:function(k,v){m.set(String(k),String(v))},removeItem:function(k){m.delete(String(k))},clear:function(){m.clear()},key:function(i){return Array.from(m.keys())[i]||null},get length(){return m.size}}})});
document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(a&&a.getAttribute("href").charAt(0)!=="#")e.preventDefault()});
})`;

export function buildHtmlRunDocument(root:string,htmlPath:string,content:string){return buildHtmlRun(localHtmlPreviewFiles(root),path.dirname(htmlPath),content);}

export function buildHtmlRun(source:HtmlPreviewFiles,directory:string,content:string){
  let remaining=TOTAL_BYTES;
  const loaded=new Map<string,string|null>();
  const locate=(ref:string,directory:string)=>{
    if(!ref||ref.length>1024||REMOTE_OR_ROOT.test(ref)||ref.includes("\\"))return null;
    try{
      const requested=decodeURIComponent(ref.split(/[?#]/,1)[0]!),target=source.locate(directory,requested);
      return target&&target.size<=FILE_BYTES?target:null;
    }catch{return null;}
  };
  const dataUrl=(ref:string,directory:string,allowed:RegExp):string|null=>{
    const target=locate(ref,directory);if(!target||!allowed.test(target.relative))return null;
    const known=loaded.get(target.id);if(known!==undefined)return known;
    loaded.set(target.id,null);// A stylesheet that imports itself ends here.
    if(target.size>remaining)return null;
    let value:Buffer;try{value=target.read();}catch{return null;}
    remaining-=value.length;
    const extension=path.extname(target.relative).slice(1).toLowerCase(),mime=TYPES[extension]??workspaceImageMime(value.subarray(0,32));if(!mime)return null;
    if(extension==="css")value=Buffer.from(inlineCss(value.toString("utf8"),target.directory),"utf8");
    const url=`data:${mime}${/^text\//.test(mime)?";charset=utf-8":""};base64,${value.toString("base64")}`;
    loaded.set(target.id,url);return url;
  };
  const inlineCss=(text:string,directory:string)=>text
    .replace(/@import\s+(["'])([^"']+)\1/gi,(match,_quote,ref)=>{const url=dataUrl(ref,directory,/\.css$/i);return url?`@import "${url}"`:match;})
    .replace(/url\(\s*(["']?)([^"')\s]+)\1\s*\)/gi,(match,_quote,ref)=>{const url=dataUrl(ref,directory,/\.(?:png|jpe?g|gif|webp|avif|svg|woff2?|ttf|otf|css)$/i);return url?`url(${url})`:match;});

  let scripts="";
  let body=content
    .replace(/<script\b[^>]*>/gi,tag=>tag.replace(/(\ssrc\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,(match,name,a,b,c)=>{
      const ref=a??b??c,url=dataUrl(ref,directory,/\.m?js$/i);
      if(url)scripts+=`\n${Buffer.from(url.slice(url.indexOf(",")+1),"base64").toString("utf8")}`;
      return url?`${name}"${url}"`:match;
    }))
    .replace(/<link\b[^>]*>/gi,tag=>/\brel\s*=\s*["']?[^"'>]*stylesheet/i.test(tag)?tag.replace(/(\shref\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,(match,name,a,b,c)=>{const url=dataUrl(a??b??c,directory,/\.css$/i);return url?`${name}"${url}"`:match;}):tag);
  body=inlineCss(body,directory).replace(/(\s(?:src|poster)\s*=\s*)(["'])([^"'<>]+)\2/gi,(match,name,quote,ref)=>{const url=dataUrl(ref,directory,IMAGE);return url?`${name}${quote}${url}${quote}`:match;});

  // What scripts may ask for later: file names written out in the source, and
  // whole folders when the name is put together at run time.
  const files:Record<string,string>=Object.create(null),searched=content+scripts;
  for(const match of searched.matchAll(/["'`(]([^"'`()\s<>${}]{1,300}\.(?:png|jpe?g|gif|webp|avif|svg))\b/gi)){
    // The page looks files up by decoded name, whatever way the source spells it.
    let name=match[1]!;try{name=decodeURIComponent(name);}catch{/* keep as written */}
    const url=dataUrl(match[1]!,directory,IMAGE);if(url)files[name.replace(/^(?:\.\/)+/,"")]=url;
  }
  const folders=new Set([...searched.matchAll(/["'`(]((?:\.{1,2}\/)*(?:[^"'`()\s<>${}/\\:]+\/)+)[^"'`()\s<>${}/\\]*(?:\$\{|["'`]\s*\+)/g)].map(match=>match[1]!));
  let folderBudget=FOLDER_BYTES,folderFiles=0;
  for(const folder of folders){
    const names=source.list(directory,folder).filter(name=>IMAGE.test(name)).sort();
    for(const name of names){
      if(folderFiles>=FOLDER_FILES)break;
      const ref=`${folder}${name}`,target=locate(encodeURIComponentPath(ref),directory);
      if(!target||target.size>folderBudget)continue;
      folderBudget-=target.size;folderFiles++;
      const url=dataUrl(encodeURIComponentPath(ref),directory,IMAGE);if(url)files[ref.replace(/^(?:\.\/)+/,"")]=url;
    }
  }
  const shim=`<script>${SHIM}(${JSON.stringify(files).replace(/</g,"\\u003c")});document.currentScript.remove()</script>`;
  const doctype=/^\s*(?:<!--[\s\S]*?-->\s*)*<!doctype[^>]*>/i.exec(body)?.[0]??"";
  // The page keeps its own doctype, or its lack of one, so layout is unchanged.
  return`${doctype}${shim}${body.slice(doctype.length)}`;
}
function encodeURIComponentPath(value:string){return value.split("/").map(encodeURIComponent).join("/");}
