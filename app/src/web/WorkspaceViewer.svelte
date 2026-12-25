<script lang="ts">
  import { uuid } from "./uuid";
  import { providerDisplayName } from "./provider-display";
  import { AlertTriangle, ArrowLeft, ArrowLeftRight, ArrowUpDown, Check, Clipboard, ClipboardCopy, TextSelect, Columns2, Download, ExternalLink, File, Folder, GitCompare, Maximize2, Minimize2, MoreHorizontal, PanelLeft, Rows2, Save, Search, WrapText, X } from "@lucide/svelte";
  import { onMount, tick } from "svelte";
  import GitWorkspacePanel from "./GitWorkspacePanel.svelte";
  import HtmlPreview from "./HtmlPreview.svelte";
  import { formatFileSize, locale, t } from "./i18n";
  import { statusLabel } from "./session-ui";
  import { formatByteLimit, MAX_HTML_PREVIEW_BYTES } from "../server/workspace-limits.js";
  import { highlightCode, matchingBracketOffsets, positionedHighlightCode, type PositionedSyntaxToken, type SyntaxToken } from "./syntax-highlight";
  import { filterWorkspaceEntries, forgetWorkspaceDraft, lineChangeCount, rememberWorkspaceDraft, workspaceDraft, previewableImage, workspaceFileDownloadHref, workspaceFilePreviewHref, workspaceLineDiff, type WorkspaceEditorSnapshot } from "./workspace-viewer-state";
  import { explainFailedImage } from "./file-failure";
  import { selectWorkspaceViewerLayout, type WorkspaceViewerLayout, type WorkspaceViewerLayoutState } from "./workspace-viewer-layout";

  export let api:(path:string,init?:RequestInit)=>Promise<any>;
  export let workspace:{id:string;displayName:string;hostId?:string;lastGitStatus?:any};
  export let codeFiles:Set<string>|null=null;
  export let initialFile:{path:string;pathBase:"workspace"|"task-cwd";sourceTaskId?:string;line?:number}|null=null;
  export let initialEdit=false;
  export let initialReview=false;
  export function allowReplacement(){
    if(saving||!discardPrompt())return false;
    resetEditor();
    return true;
  }
  export let sourceTaskId:string|null=null;
  export let relatedSessions:Array<{id:string;provider:"codex"|"claude"|"deepseek"|"ollama"|"antigravity"|"grok";title:string;status:string;updatedAt:string}>=[];
  export let onopensession:(task:{id:string})=>void=()=>{};
  export let onlayoutchange:(state:WorkspaceViewerLayoutState)=>void=()=>{};
  export let onclose:()=>void;
  // The 파일 page: the same viewer laid out under the app header.
  export let page=false;
  export let workspaces:Array<{id:string;displayName:string}>=[];
  export let onworkspace:(id:string)=>void=()=>{};
  export let onask:((request:{path:string;from:number;to:number;text:string})=>void)|null=null;

  type Entry={id:string;name:string;type:"directory"|"file"|"other";size:number|null;modifiedAt:string;sensitive:boolean;relativePath?:string};
  type Mode="view"|"edit"|"compare"|"conflict";
  let dialog:HTMLDialogElement,editorTextarea:HTMLTextAreaElement,editorBackdrop:HTMLPreElement,searchInput:HTMLInputElement,fileMoreEl:HTMLDetailsElement|undefined;
  let listing:any=null,stack:string[]=[],active:Entry|null=null,file:any=null,diff="",diffHasChanges=false,diffRequest=0,loading=false,saving=false,error="",search="",section:"files"|"git"="files",mode:Mode="view",compareReturnMode:"view"|"edit"="view",contentTab:"source"|"preview"="source";
  let fileToolsOpen=false;
  let visibleEntries:Entry[]=[],highlightedLines:SyntaxToken[][]=[],editorHighlightedLines:PositionedSyntaxToken[][]=[],matchingBrackets=new Set<number>(),base:WorkspaceEditorSnapshot|null=null,draft="",latest:WorkspaceEditorSnapshot|null=null,mergeLatest:WorkspaceEditorSnapshot|null=null,conflictTab:"base"|"latest"|"draft"="latest",sessionPicker=false,searchOpen=false,fileListCollapsed=false,windowFileListCollapsed=false,lineWrap=false,dirty=false,htmlPreviewAvailable=false,referencedLine:number|null=null,cursorOffset=0,cursorLine=1,cursorColumn=1,selectionLength=0,locationLabel=".";
  let layoutState:WorkspaceViewerLayoutState={layout:page?"page":"window",reversed:false};
  let picked:{from:number;to:number;text:string}|null=null;
  function readPicked(){
    const selection=document.getSelection();picked=null;
    if(!onask||mode!=="view"||!dialog||!selection||selection.isCollapsed||!selection.rangeCount)return;
    const lineOf=(node:Node|null)=>(node instanceof Element?node:node?.parentElement)?.closest<HTMLElement>("[data-code-line]")??null;
    const range=selection.getRangeAt(0),first=lineOf(range.startContainer),last=lineOf(range.endContainer);
    if(!first||!last||!dialog.contains(first))return;
    const from=Number(first.dataset.codeLine),to=Math.max(from,Number(last.dataset.codeLine)-(range.endOffset===0&&last!==first?1:0));
    picked={from,to,text:String(file?.content??"").split("\n").slice(from-1,to).join("\n").slice(0,8000)};
  }
  function askPicked(){const path=active?.relativePath??file?.relativePath??active?.name;if(picked&&path)onask?.({path,...picked});}
  $: visibleEntries=filterWorkspaceEntries((listing?.entries??[]) as Entry[],search,$locale);
  $: highlightedLines=highlightCode(String(file?.content??""));
  $: editorHighlightedLines=positionedHighlightCode(draft);
  $: matchingBrackets=new Set(matchingBracketOffsets(draft,cursorOffset,editorHighlightedLines));
  $: dirty=Boolean(base&&draft!==base.content);
  $: changedLineCount=base?lineChangeCount(base.content,draft):0;
  $: locationLabel=section==="files"?(active?.relativePath??file?.relativePath??listing?.current?.relativePath??"."):$t("git.title");
  $: downloadHref=workspaceFileDownloadHref(workspace.id,file?.relativePath??active?.relativePath);
  $: imagePath=file?.binary?String(file.relativePath??active?.relativePath??active?.name??""):"";
  $: imageHref=imagePath&&previewableImage(imagePath)?workspaceFilePreviewHref(workspace.id,imagePath,"workspace"):null;
  $: htmlPreviewAvailable=Boolean(active&&active.type==="file"&&(active.size??0)<=MAX_HTML_PREVIEW_BYTES&&/\.html?$/i.test(active.relativePath??active.name)&&!file?.binary);
  $: orderedSessions=[...relatedSessions].sort((left,right)=>Number(right.id===sourceTaskId)-Number(left.id===sourceTaskId)||right.updatedAt.localeCompare(left.updatedAt));
  $: activeSessionCount=relatedSessions.filter(item=>["pending","queued","running","waiting","unknown"].includes(item.status)).length;
  $: canEditActive=Boolean(active&&!active.sensitive&&!file?.binary&&(active.size??0)<=262144);

  const message=(value:unknown)=>value instanceof Error?value.message:String(value);
  const code=(value:unknown)=>(value as any)?.code;

  function remember(){if(base&&dirty)rememberWorkspaceDraft(workspace.id,{base,content:draft});}
  function forget(){if(base)forgetWorkspaceDraft(workspace.id,base.relativePath);}
  function discardPrompt(){return !dirty||confirm($t("workspace.editorDiscardConfirm"));}
  function resetEditor(clearDraft=true){diffRequest+=1;if(clearDraft)forget();mode="view";compareReturnMode="view";base=null;draft="";latest=null;mergeLatest=null;diff="";diffHasChanges=false;referencedLine=null;cursorOffset=0;cursorLine=1;cursorColumn=1;selectionLength=0;}
  function setDraft(value:string){draft=value;if(base&&value!==base.content)rememberWorkspaceDraft(workspace.id,{base,content:value});else if(base)forgetWorkspaceDraft(workspace.id,base.relativePath);}
  function updateEditorCursor(){
    if(!editorTextarea)return;
    const start=editorTextarea.selectionStart??0,end=editorTextarea.selectionEnd??start,before=draft.slice(0,start),lineStart=before.lastIndexOf("\n");
    cursorOffset=start;cursorLine=before.split("\n").length;cursorColumn=start-lineStart;selectionLength=Math.max(0,end-start);
  }
  function syncEditorScroll(){if(!editorTextarea||!editorBackdrop)return;editorBackdrop.scrollTop=editorTextarea.scrollTop;editorBackdrop.scrollLeft=editorTextarea.scrollLeft;}
  function editorInput(event:Event){setDraft((event.currentTarget as HTMLTextAreaElement).value);requestAnimationFrame(()=>{updateEditorCursor();syncEditorScroll();});}
  function editorActivity(){requestAnimationFrame(updateEditorCursor);}
  async function editorReady(){await tick();updateEditorCursor();syncEditorScroll();}

  async function browse(entryId?:string,push=true){
    if(!discardPrompt())return;resetEditor();loading=true;error="";fileToolsOpen=false;
    try{const params=new URLSearchParams();if(entryId)params.set("entryId",entryId);const next=await api(`/api/workspaces/${workspace.id}/files${params.size?`?${params}`:""}`);if(push&&listing)stack.push(listing.current.id);listing=next;active=null;file=null;diff="";}
    catch(value){error=message(value);}finally{loading=false;}
  }
  async function back(){const id=stack.at(-1);if(!id||!discardPrompt())return;stack.pop();resetEditor();await browse(id,false);}
  async function resolveFile(path:string,pathBase:"workspace"|"task-cwd"="workspace",taskId?:string){return api(`/api/workspaces/${workspace.id}/files/resolve`,{method:"POST",body:JSON.stringify({path,pathBase,...(taskId?{sourceTaskId:taskId}:{})})});}
  async function read(item:Entry,confirmSensitive=false,skipGuard=false){
    if(!skipGuard&&!discardPrompt())return;if(!skipGuard)resetEditor();if(active?.id!==item.id)contentTab="source";active=item;diff="";loading=true;error="";fileToolsOpen=false;
    try{file=await api(`/api/workspaces/${workspace.id}/files/read`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({fileId:item.id,offset:0,limit:131072,confirmSensitive})});}
    catch(value){error=message(value);}finally{loading=false;}
  }
  async function openPath(path:string,pathBase:"workspace"|"task-cwd"="workspace",taskId?:string){
    if(!discardPrompt())return;resetEditor();const html=/\.html?$/i.test(path);fileListCollapsed=html;loading=true;error="";section="files";
    try{const resolved=await resolveFile(path,pathBase,taskId);await read(resolved.entry,false,true);contentTab=html?"preview":"source";if(html&&!error&&resolved.entry.size>MAX_HTML_PREVIEW_BYTES)error=$t("error.HTML_PREVIEW_TOO_LARGE",{limit:formatByteLimit(MAX_HTML_PREVIEW_BYTES)});}
    catch(value){error=message(value);}finally{loading=false;}
  }
  async function readMore(){if(!active||file?.nextOffset==null)return;loading=true;try{const next=await api(`/api/workspaces/${workspace.id}/files/read`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({fileId:active.id,offset:file.nextOffset,limit:131072,confirmSensitive:Boolean(file.sensitive)})});file={...next,content:String(file.content??"")+String(next.content??""),offset:0};}catch(value){error=message(value)}finally{loading=false;}}
  async function editableSnapshot(relativePath:string){const resolved=await resolveFile(relativePath);return api(`/api/workspaces/${workspace.id}/files/edit/read`,{method:"POST",body:JSON.stringify({fileId:resolved.entry.id})}) as Promise<WorkspaceEditorSnapshot>;}
  async function startEdit(){
    if(!active||active.sensitive)return;loading=true;error="";fileToolsOpen=false;
    try{
      diff="";
      const relative=active.relativePath??file?.relativePath;if(!relative)throw new Error($t("workspace.editorPathUnavailable"));
      const current=await editableSnapshot(relative),stored=workspaceDraft(workspace.id,current.relativePath);
      if(stored&&stored.content!==stored.base.content){base=stored.base;draft=stored.content;if(stored.base.revision!==current.revision){latest=current;mode="conflict";}else mode="edit";}
      else{base=current;draft=current.content;mode="edit";}
      await editorReady();
    }catch(value){error=message(value);}finally{loading=false;}
  }
  async function save(expectedCurrentRevision?:string){
    if(!base||saving)return;saving=true;error="";
    try{
      const resolved=await resolveFile(base.relativePath),result=await api(`/api/workspaces/${workspace.id}/files/write`,{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({fileId:resolved.entry.id,content:draft,expectedRevision:base.revision,...(expectedCurrentRevision?{expectedCurrentRevision}:{})})});
      if(result.status)workspace.lastGitStatus=result.status;
      const saved=await editableSnapshot(base.relativePath);forgetWorkspaceDraft(workspace.id,base.relativePath);base=saved;draft=saved.content;latest=null;mergeLatest=null;mode="view";active=resolved.entry;await read(resolved.entry,false,true);
    }catch(value){
      if(code(value)==="FILE_VERSION_CONFLICT"){
        try{latest=await editableSnapshot(base.relativePath);conflictTab="latest";mode="conflict";remember();}catch(refreshError){error=message(refreshError);}
      }else error=message(value);
    }finally{saving=false;}
  }
  function useLatest(){if(!latest)return;forget();base=latest;draft=latest.content;latest=null;mergeLatest=null;mode="edit";void editorReady();}
  function manualMerge(){if(!latest)return;mergeLatest=latest;mode="edit";void editorReady();}
  function cancelEdit(){if(!discardPrompt())return;resetEditor();}
  function showViewer(){diffRequest+=1;loading=false;mode="view";compareReturnMode="view";diff="";fileToolsOpen=false;}
  async function showEditor(){diffRequest+=1;loading=false;fileToolsOpen=false;if(base){mode="edit";compareReturnMode="edit";diff="";await editorReady();}else await startEdit();}
  async function showDiff(item:Entry){
    searchOpen=false;search="";error="";fileToolsOpen=false;
    if(mode==="compare"){
      diffRequest+=1;loading=false;
      mode=compareReturnMode;diff="";diffHasChanges=false;
      if(mode==="edit")await editorReady();
      return;
    }
    compareReturnMode=mode==="edit"?"edit":"view";
    // A session changed-file opens directly in the editor. Until the person
    // changes that draft, comparing it with its own freshly loaded base would
    // always be empty and hide the real Git change that brought them here.
    // Use the local draft comparison only once there is an unsaved edit;
    // otherwise compare the working-tree file with Git.
    if(base&&dirty){diff=workspaceLineDiff(base.content,draft);diffHasChanges=Boolean(diff);if(!diff)diff=$t("workspace.noChanges");mode="compare";return;}
    const request=++diffRequest;loading=true;mode="compare";diff=$t("common.loading");diffHasChanges=false;
    try{const data=await api(`/api/workspaces/${workspace.id}/git-diff`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({fileId:item.id})});if(request!==diffRequest)return;diff=String(data.diff??"");diffHasChanges=Boolean(diff);if(!diff)diff=$t("workspace.noChanges");}
    catch(value){if(request===diffRequest){error=message(value);mode=compareReturnMode;diff="";}}finally{if(request===diffRequest)loading=false;}
  }
  let codeCopyState:"idle"|"copied"|"failed"="idle",codeCopyTimer:ReturnType<typeof setTimeout>|undefined;
  $: canCopyCode=(mode==="edit"&&Boolean(base))||(mode==="view"&&typeof file?.content==="string"&&!file?.binary&&!file?.requiresConfirmation);
  $: active,codeCopyState="idle";
  // The viewer pages large files in 128 KiB chunks; copy the whole file, not just the loaded part.
  async function fullFileText(){
    if(mode==="edit"&&base)return draft;
    let text=String(file?.content??""),offset=file?.nextOffset??null;
    while(active&&offset!=null){const next=await api(`/api/workspaces/${workspace.id}/files/read`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({fileId:active.id,offset,limit:131072,confirmSensitive:Boolean(file?.sensitive)})});text+=String(next.content??"");offset=next.nextOffset??null;}
    return text;
  }
  function writeClipboardText(text:string){
    if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text);
    const holder=document.createElement("textarea");holder.value=text;holder.style.position="fixed";holder.style.left="-10000px";document.body.append(holder);holder.select();const copied=document.execCommand("copy");holder.remove();
    return copied?Promise.resolve():Promise.reject(new Error("copy rejected"));
  }
  async function copyCode(){
    clearTimeout(codeCopyTimer);
    try{await writeClipboardText(await fullFileText());codeCopyState="copied";}catch{codeCopyState="failed";}
    codeCopyTimer=setTimeout(()=>codeCopyState="idle",1800);
  }
  let editorCopyState:"idle"|"copied"|"failed"="idle",editorCopyTimer:ReturnType<typeof setTimeout>|undefined;
  function selectAllEditor(){if(!editorTextarea)return;editorTextarea.focus();editorTextarea.select();editorActivity();}
  // Copies the selection when there is one, otherwise the whole draft.
  async function copyEditor(){
    clearTimeout(editorCopyTimer);
    const start=editorTextarea?.selectionStart??0,end=editorTextarea?.selectionEnd??start;
    try{await writeClipboardText(end>start?draft.slice(start,end):draft);editorCopyState="copied";}catch{editorCopyState="failed";}
    editorCopyTimer=setTimeout(()=>editorCopyState="idle",1800);
  }
  async function copyPath(){const relative=active?.relativePath??file?.relativePath;if(relative)await writeClipboardText(relative);fileToolsOpen=false;}
  async function toggleSearch(){searchOpen=!searchOpen;if(!searchOpen){search="";return;}await tick();searchInput?.focus();searchInput?.select();}
  function searchKeydown(event:KeyboardEvent){if(event.key!=="Escape")return;event.preventDefault();event.stopPropagation();searchOpen=false;search="";}
  function chooseSection(next:"files"|"git"){if(next===section)return;if(!discardPrompt())return;resetEditor();searchOpen=false;search="";fileToolsOpen=false;section=next;}
  function chooseLayout(next:WorkspaceViewerLayout){
    const previous=layoutState,nextState=selectWorkspaceViewerLayout(previous,next);
    if(nextState===previous)return;
    if(previous.layout==="window")windowFileListCollapsed=fileListCollapsed;
    if(nextState.layout==="window")fileListCollapsed=windowFileListCollapsed;
    else if(nextState.layout==="page")fileListCollapsed=false;
    else if(previous.layout!==nextState.layout)fileListCollapsed=true;
    layoutState=nextState;onlayoutchange(layoutState);
  }
  function close(){if(!discardPrompt())return;resetEditor();if(dialog.open)dialog.close();else onclose();}
  function openSession(task:{id:string}){remember();if(dialog.open)dialog.close();onopensession(task);}
  function keydown(event:KeyboardEvent){if(event.key==="Tab"){event.preventDefault();const target=event.currentTarget as HTMLTextAreaElement,start=target.selectionStart,end=target.selectionEnd,next=`${draft.slice(0,start)}  ${draft.slice(end)}`;setDraft(next);requestAnimationFrame(()=>{target.selectionStart=target.selectionEnd=start+2;updateEditorCursor();syncEditorScroll();});}}
  function viewerKeydown(event:KeyboardEvent){
    if(event.key!=="Escape"||!dialog?.open)return;
    if(fileToolsOpen){event.preventDefault();fileToolsOpen=false;return;}
    event.preventDefault();close();
  }
  function handleDocumentPointer(event:PointerEvent){
    if(!fileToolsOpen||!fileMoreEl)return;
    if(!fileMoreEl.contains(event.target as Node))fileToolsOpen=false;
  }

  import { PanelTop, WandSparkles } from "@lucide/svelte";
  onMount(()=>{
    const syncViewport=()=>dialog.style.setProperty("--viewer-vh",`${Math.round(window.visualViewport?.height??window.innerHeight)}px`);
    dialog.show();syncViewport();
    if(initialReview)chooseLayout(window.innerWidth>760?"columns":"fullscreen");
    window.visualViewport?.addEventListener("resize",syncViewport);
    window.visualViewport?.addEventListener("scroll",syncViewport);
    document.addEventListener("pointerdown",handleDocumentPointer);
    void (async()=>{
      await browse(undefined,false);
      if(!initialFile||!dialog.open)return;
      await openPath(initialFile.path,initialFile.pathBase,initialFile.sourceTaskId);
      if(!dialog.open||!active||!file||file.requiresConfirmation)return;
      if(initialFile.line&&!file.binary){
        referencedLine=initialFile.line;
        await tick();
        dialog.querySelector(`[data-code-line="${initialFile.line}"]`)?.scrollIntoView({block:"center"});
      }
      if(initialReview)fileListCollapsed=true;
      if(active.sensitive||file.sensitive||file.binary||(active.size??0)>262144)return;
      if(initialReview){
        contentTab="source";
        await showDiff(active);
      }else if(initialEdit)await startEdit();
    })();
    return()=>{
      window.visualViewport?.removeEventListener("resize",syncViewport);
      window.visualViewport?.removeEventListener("scroll",syncViewport);
      document.removeEventListener("pointerdown",handleDocumentPointer);
      diffRequest+=1;
      if(dialog.open)dialog.close();
    };
  });
</script>

<svelte:window onkeydown={viewerKeydown}/>
<svelte:document onselectionchange={readPicked}/>

{#snippet draftEditor()}
  <div class="editor-shell" class:wrap-lines={lineWrap}>
    <pre class="editor-backdrop" bind:this={editorBackdrop} aria-hidden="true">{#each editorHighlightedLines as line,index}<span class:cursor-line={cursorLine===index+1}><i>{index+1}</i><code>{#each line as token}<b class={token.kind} class:matching-bracket={matchingBrackets.has(token.offset)}>{token.text}</b>{/each}</code></span>{/each}</pre>
    <textarea bind:this={editorTextarea} class="editor editor-input" value={draft} oninput={editorInput} onkeydown={keydown} onkeyup={editorActivity} onclick={editorActivity} onselect={editorActivity} onscroll={syncEditorScroll} spellcheck="false" autocapitalize="off" autocomplete="off" wrap={lineWrap?"soft":"off"} aria-label={active?.name??"Code editor"}></textarea>
  </div>
{/snippet}

{#snippet commitDock(showTools:boolean)}
  <div class="editor-actions" role="toolbar" aria-label={$t("workspace.editor")}>
    {#if showTools}
      <div class="dock-mobile-meta">
        {#if dirty}
          <span class="unsaved-label"><i class="dot-warn" aria-hidden="true"></i>{changedLineCount?$t("workspace.editorChangedLines",{count:changedLineCount}):$t("workspace.editorUnsaved")}</span>
          <span class="dock-pos-sep" aria-hidden="true">·</span>
        {/if}
        <span class="editor-position">{$t("workspace.editorPosition",{line:cursorLine,column:cursorColumn})}{#if selectionLength} · ↔ {selectionLength}{/if}</span>
        <span class="dock-spacer"></span>
        <button class="editor-tool" aria-label={$t("workspace.selectAll")} title={$t("workspace.selectAll")} onclick={selectAllEditor}><TextSelect size={15}/></button>
        <button class="editor-tool" class:copied={editorCopyState==="copied"} class:failed={editorCopyState==="failed"} aria-label={$t(selectionLength?"workspace.copySelection":"common.copy")} title={$t(selectionLength?"workspace.copySelection":"common.copy")} onmousedown={(event)=>event.preventDefault()} onclick={copyEditor}>{#if editorCopyState==="copied"}<Check size={15}/>{:else}<ClipboardCopy size={15}/>{/if}</button>
      </div>
    {:else if dirty}
      <div class="dock-mobile-meta">
        <span class="unsaved-label"><i class="dot-warn" aria-hidden="true"></i>{changedLineCount?$t("workspace.editorChangedLines",{count:changedLineCount}):$t("workspace.editorUnsaved")}</span>
      </div>
    {/if}
    {#if dirty}
      <span class="dock-desktop-meta unsaved-label"><i class="dot-warn" aria-hidden="true"></i>{changedLineCount?$t("workspace.editorChangedLines",{count:changedLineCount}):$t("workspace.editorUnsaved")}</span>
    {/if}
    <div class="dock-buttons">
      <button class="editor-cancel" onclick={cancelEdit}>{$t("common.cancel")}</button>
      <button class="primary" disabled={!dirty||saving} onclick={()=>save()}><Save size={15}/>{saving?$t("common.saving"):$t("common.save")}</button>
    </div>
  </div>
{/snippet}

<dialog bind:this={dialog} class="viewer-dialog layout-{layoutState.layout}" class:layout-reversed={layoutState.reversed} onclose={onclose} oncancel={(event)=>{event.preventDefault();close();}} onclick={(event)=>layoutState.layout==="window"&&event.target===event.currentTarget&&close()}>
  <div class="viewer" class:html-preview-open={contentTab==="preview"&&htmlPreviewAvailable} role="dialog" aria-modal={layoutState.layout==="window"||layoutState.layout==="fullscreen"} aria-labelledby="viewer-title">
    <header>
      {#if section==="files"&&stack.length&&mode==="view"}<button class="icon-action" aria-label={$t("common.back")} title={$t("common.back")} onclick={back}><ArrowLeft size={16}/></button>{/if}
      {#if section==="files"}<button class="viewer-tree-toggle" class:active={!fileListCollapsed} aria-label={$t(fileListCollapsed?"workspace.expandFileList":"workspace.collapseFileList")} title={$t(fileListCollapsed?"workspace.expandFileList":"workspace.collapseFileList")} aria-pressed={!fileListCollapsed} onclick={()=>fileListCollapsed=!fileListCollapsed}><PanelLeft size={16}/></button>{/if}
      <span class="viewer-location">
        {#if searchOpen}
          <label class="header-search"><Search size={15}/><input bind:this={searchInput} type="search" bind:value={search} placeholder={$t("workspace.fileSearch")} aria-label={$t("workspace.fileSearch")} onkeydown={searchKeydown}/></label>
        {:else}
          {#if page&&workspaces.length>1}<h2 id="viewer-title" class="viewer-workspace"><select value={workspace.id} aria-label={$t("home.askWorkspace")} onchange={(event)=>{const id=event.currentTarget.value;event.currentTarget.value=workspace.id;onworkspace(id);}}>{#each workspaces as item (item.id)}<option value={item.id}>{item.displayName}</option>{/each}</select></h2>
          {:else}<h2 id="viewer-title" title={locationLabel}>{workspace.displayName}</h2>{/if}
          <small class="header-path" title={locationLabel}>{locationLabel}</small>
        {/if}
      </span>
      <nav class="viewer-tabs" aria-label={$t("workspace.viewTabs")}>
        <button class:active={section==="files"} onclick={()=>chooseSection("files")}>{$t("workspace.files")}</button>
        <button class:active={section==="git"} onclick={()=>chooseSection("git")}>{$t("git.title")}</button>
      </nav>
      <span class="header-spacer"></span>
      {#if orderedSessions.length}
        <button class="session-button" class:has-active={activeSessionCount>0} title={activeSessionCount?$t("workspace.editorActiveSessions",{count:activeSessionCount}):$t("workspace.relatedSessions")} onclick={()=>sessionPicker=!sessionPicker}>
          {#if activeSessionCount}<i class="dot-warn" aria-hidden="true"></i>{:else}<ExternalLink size={14}/>{/if}
          <span>{$t("workspace.relatedSessions")}{#if activeSessionCount} {activeSessionCount}{/if}</span>
        </button>
      {:else if activeSessionCount}
        <em class="active-session"><AlertTriangle size={14}/>{$t("workspace.editorActiveSessions",{count:activeSessionCount})}</em>
      {/if}
      {#if section==="files"}
        <button class="header-search-toggle icon-action" class:active={searchOpen} aria-label={$t("common.search")} title={$t("common.search")} aria-expanded={searchOpen} onclick={toggleSearch}><Search size={16}/></button>
      {/if}
      <nav class="viewer-layout-controls" aria-label={$t("workspace.viewerLayout")}>
        {#if page}<button class:active={layoutState.layout==="page"} aria-label={$t("workspace.layoutPage")} title={$t("workspace.layoutPage")} aria-pressed={layoutState.layout==="page"} onclick={()=>chooseLayout("page")}><PanelTop size={16}/></button>{/if}
        <button class:active={layoutState.layout==="window"} aria-label={$t("workspace.layoutWindow")} title={$t("workspace.layoutWindow")} aria-pressed={layoutState.layout==="window"} onclick={()=>chooseLayout("window")}><Minimize2 size={16}/></button>
        <button class:active={layoutState.layout==="columns"} aria-label={$t(layoutState.layout==="columns"?"workspace.reverseColumns":"workspace.layoutColumns")} title={$t(layoutState.layout==="columns"?"workspace.reverseColumns":"workspace.layoutColumns")} aria-pressed={layoutState.layout==="columns"} onclick={()=>chooseLayout("columns")}>{#if layoutState.layout==="columns"}<ArrowLeftRight size={16}/>{:else}<Columns2 size={16}/>{/if}</button>
        <button class:active={layoutState.layout==="rows"} aria-label={$t(layoutState.layout==="rows"?"workspace.reverseRows":"workspace.layoutRows")} title={$t(layoutState.layout==="rows"?"workspace.reverseRows":"workspace.layoutRows")} aria-pressed={layoutState.layout==="rows"} onclick={()=>chooseLayout("rows")}>{#if layoutState.layout==="rows"}<ArrowUpDown size={16}/>{:else}<Rows2 size={16}/>{/if}</button>
        <button class:active={layoutState.layout==="fullscreen"} aria-label={$t("workspace.layoutFullscreen")} title={$t("workspace.layoutFullscreen")} aria-pressed={layoutState.layout==="fullscreen"} onclick={()=>chooseLayout("fullscreen")}><Maximize2 size={16}/></button>
      </nav>
      <button class="icon-action" aria-label={$t("a11y.closeDialog")} title={$t("common.close")} onclick={close}><X size={18}/></button>
    </header>
    {#if sessionPicker}<div class="session-picker">{#each orderedSessions as task}<button onclick={()=>openSession(task)}><strong>{providerDisplayName(task.provider)} · {task.title}</strong><small>{statusLabel(task.status)}{task.id===sourceTaskId?` · ${$t("workspace.sourceSession")}`:""}</small></button>{/each}</div>{/if}
    {#if section==="git"}<div class="git-area"><GitWorkspacePanel {api} {workspace} {codeFiles} onopenfile={(path)=>openPath(path)}/></div>
    {:else}
      <div class="viewer-body" class:editing={mode!=="view"} class:file-list-collapsed={fileListCollapsed}>
        <nav aria-label={$t("workspace.fileList")}>
          {#each visibleEntries as item (item.id)}
            <button class:active={active?.id===item.id} class:folder={item.type==="directory"} class:file={item.type==="file"} title={item.name} onclick={()=>item.type==="directory"?browse(item.id):item.type==="file"&&read(item)}>
              {#if item.type==="directory"}<Folder size={16}/>{:else}<File size={16}/>{/if}
              <span><strong>{item.name}</strong><small>{item.type==="file"?formatFileSize(item.size??0,$locale):$t("workspace.folder")}</small></span>
            </button>
          {/each}
          {#if loading&&!listing}<p>{$t("common.loading")}</p>{/if}
        </nav>
        <main>
          {#if active}{@const selectedFile=active}
            <div class="file-heading">
              <div class="file-identity">
                <strong title={selectedFile.name}>{selectedFile.name}</strong>
                <small title={selectedFile.relativePath??locationLabel}>{selectedFile.relativePath??selectedFile.name}{#if selectedFile.size!=null} · {formatFileSize(selectedFile.size,$locale)}{/if}</small>
              </div>
              <div class="file-primary-actions">
                {#if mode!=="conflict"}
                  <nav class="mode-segments" aria-label={$t("workspace.viewTabs")}>
                    <button class:active={mode==="view"} aria-pressed={mode==="view"} onclick={showViewer}>{#if mode==="view"}<Check size={13}/>{/if}{$t("workspace.viewer")}</button>
                    {#if canEditActive}
                      <button class:active={mode==="edit"} aria-pressed={mode==="edit"} onclick={showEditor}>{#if mode==="edit"}<Check size={13}/>{/if}{$t("workspace.editor")}</button>
                      <button class:active={mode==="compare"} aria-pressed={mode==="compare"} onclick={()=>showDiff(selectedFile)}>{#if mode==="compare"}<Check size={13}/>{/if}{$t("workspace.diff")}</button>
                    {/if}
                  </nav>
                {/if}
                {#if mode==="view"&&canCopyCode}
                  <button class="copy-code tonal-action" class:copied={codeCopyState==="copied"} class:failed={codeCopyState==="failed"} aria-label={$t("workspace.copyCode")} title={$t("workspace.copyCode")} onclick={copyCode}>
                    {#if codeCopyState==="copied"}<Check size={15}/><span>{$t("common.copied")}</span>{:else}<ClipboardCopy size={15}/><span>{codeCopyState==="failed"?$t("workspace.copyCodeFailed"):$t("common.copy")}</span>{/if}
                  </button>
                {/if}
                <details class="file-more" bind:this={fileMoreEl} bind:open={fileToolsOpen}>
                  <summary aria-label={$t("nav.moreActions")} title={$t("nav.moreActions")}><MoreHorizontal size={17}/></summary>
                  <div class="file-more-sheet">
                    <strong>{$t("nav.moreActions")}</strong>
                    <button class:active={lineWrap} aria-pressed={lineWrap} aria-label={$t("workspace.lineWrap")} title={$t("workspace.lineWrap")} onclick={()=>{lineWrap=!lineWrap;}}>
                      <WrapText size={15}/><span>{$t("workspace.lineWrap")}</span>{#if lineWrap}<Check size={14} class="menu-check"/>{/if}
                    </button>
                    <button onclick={copyPath}><Clipboard size={15}/><span>{$t("workspace.copyPath")}</span></button>
                    {#if mode==="view"&&downloadHref}
                      <a class="file-action" href={downloadHref} download={selectedFile.name} onclick={()=>{fileToolsOpen=false;}}><Download size={15}/><span>{$t("attachment.download")}</span></a>
                    {/if}
                  </div>
                </details>
              </div>
            </div>
          {/if}
          {#if mode==="view"&&htmlPreviewAvailable}
            <nav class="html-tabs" aria-label={$t("htmlPreview.controls")}>
              <button class:active={contentTab==="source"} aria-pressed={contentTab==="source"} onclick={()=>contentTab="source"}>{$t("htmlPreview.source")}</button>
              <button class:active={contentTab==="preview"} aria-pressed={contentTab==="preview"} onclick={()=>{contentTab="preview";fileListCollapsed=true;}}>{$t("htmlPreview.preview")}</button>
            </nav>
          {/if}
          {#if mode==="edit"&&base}
            <div class="editor-stage">
              {#if mergeLatest}
                <div class="merge-grid">
                  <section><strong>{$t("workspace.editorLatest")}</strong><pre>{mergeLatest.content}</pre></section>
                  <section><strong>{$t("workspace.editorMine")}</strong>{@render draftEditor()}</section>
                </div>
              {:else}
                {@render draftEditor()}
              {/if}
              <div class="editor-float-tools" role="toolbar" aria-label={$t("workspace.editor")}>
                <span class="editor-position">{$t("workspace.editorPosition",{line:cursorLine,column:cursorColumn})}{#if selectionLength} · ↔ {selectionLength}{/if}</span>
                <span class="v-sep" aria-hidden="true"></span>
                <button class="editor-tool" aria-label={$t("workspace.selectAll")} title={$t("workspace.selectAll")} onclick={selectAllEditor}><TextSelect size={15}/></button>
                <button class="editor-tool" class:copied={editorCopyState==="copied"} class:failed={editorCopyState==="failed"} aria-label={$t(selectionLength?"workspace.copySelection":"common.copy")} title={$t(selectionLength?"workspace.copySelection":"common.copy")} onmousedown={(event)=>event.preventDefault()} onclick={copyEditor}>{#if editorCopyState==="copied"}<Check size={15}/>{:else}<ClipboardCopy size={15}/>{/if}</button>
              </div>
              {@render commitDock(true)}
            </div>
          {:else if mode==="compare"}
            <div class="editor-stage">
              <section class="diff-shell" aria-label={$t("workspace.diff")}>
                <header>
                  <strong><GitCompare size={15}/>{$t("workspace.diff")}</strong>
                  <span class="diff-legend removed">− {$t("workspace.diffRemoved")}</span>
                  <span class="diff-legend added">+ {$t("workspace.diffAdded")}</span>
                </header>
                {#if diffHasChanges}
                  <pre class="diff" class:has-dock={Boolean(base)}>{#each diff.split("\n") as line}<span class:added={line.startsWith("+")&&!line.startsWith("+++")} class:removed={line.startsWith("-")&&!line.startsWith("---")} class:hunk={line.startsWith("@@")} class:metadata={line.startsWith("+++")||line.startsWith("---")}>{line}{"\n"}</span>{/each}</pre>
                {:else}
                  <div class="diff-empty"><GitCompare size={24}/><strong>{diff}</strong></div>
                {/if}
              </section>
              {#if base}{@render commitDock(false)}{/if}
            </div>
          {:else if mode==="conflict"&&base&&latest}{@const currentLatest=latest}
            <section class="conflict-editor">
              <header><AlertTriangle size={20}/><span><strong>{$t("workspace.editorConflictTitle")}</strong><small>{$t("workspace.editorConflictBody")}</small></span></header>
              <div class="conflict-summary">
                <span>{$t("workspace.editorLatestChanged",{count:lineChangeCount(base.content,currentLatest.content)})}</span>
                <span>{$t("workspace.editorMineChanged",{count:lineChangeCount(base.content,draft)})}</span>
              </div>
              <nav>
                <button class:active={conflictTab==="base"} onclick={()=>conflictTab="base"}>{$t("workspace.editorBase")}</button>
                <button class:active={conflictTab==="latest"} onclick={()=>conflictTab="latest"}>{$t("workspace.editorLatest")}</button>
                <button class:active={conflictTab==="draft"} onclick={()=>conflictTab="draft"}>{$t("workspace.editorMine")}</button>
              </nav>
              <pre>{conflictTab==="base"?base.content:conflictTab==="latest"?currentLatest.content:draft}</pre>
              <footer>
                <button onclick={useLatest}>{$t("workspace.editorUseLatest")}</button>
                <button onclick={manualMerge}>{$t("workspace.editorManualMerge")}</button>
                {#if orderedSessions.length}<button onclick={()=>sessionPicker=true}><ExternalLink size={15}/>{$t("workspace.relatedSessions")}</button>{/if}
                <button class="danger" disabled={saving} onclick={()=>save(currentLatest.revision)}>{$t("workspace.editorOverwriteMine")}</button>
              </footer>
            </section>
          {:else if contentTab==="preview"&&htmlPreviewAvailable&&active}
            <HtmlPreview {api} workspaceId={workspace.id} file={{id:active.id,name:active.name,sensitive:active.sensitive}}/>
          {:else if file?.requiresConfirmation}
            <div class="sensitive"><strong>{$t("workspace.sensitive")}</strong><p>{$t("workspace.sensitiveBody")}</p><button onclick={()=>active&&read(active,true)}>{$t("workspace.openSensitive")}</button></div>
          {:else if file?.binary}
            {#if imageHref}{#key imageHref}<div class="image-view"><img src={imageHref} alt={active?.name??""} onerror={(event)=>void explainFailedImage(event.currentTarget as HTMLImageElement)}/></div>{/key}
            {:else}<div class="empty">{$t("workspace.binary")}</div>{/if}
          {:else if file?.content!==undefined&&file?.content!==null}
            <pre class="code" class:wrap-lines={lineWrap}>{#each highlightedLines as line,index}<span data-code-line={index+1} class:referenced-line={referencedLine===index+1}><i>{index+1}</i><code>{#each line as token}<b class={token.kind}>{token.text}</b>{/each}</code></span>{/each}</pre>
            {#if picked&&onask}<button type="button" class="ask-lines" onmousedown={(event)=>event.preventDefault()} onclick={askPicked}><WandSparkles size={15}/>{$t("workspace.askLines",{range:picked.from===picked.to?String(picked.from):`${picked.from}–${picked.to}`})}</button>{/if}
            {#if file.nextOffset!==null}<button class="more" disabled={loading} onclick={readMore}>{$t("workspace.loadNext")}</button>{/if}
          {:else}
            <div class="empty">{$t("workspace.selectFile")}</div>
          {/if}
        </main>
      </div>
    {/if}
    {#if error}<p class="viewer-error">{error}</p>{/if}
  </div>
</dialog>

<style>
  .viewer-dialog{position:fixed;inset:0;z-index:60;width:100%;max-width:none;height:100%;max-height:none;margin:0;padding:var(--space-4);border:0;background:transparent;color:var(--text)}
  .viewer-dialog[open]{display:grid;place-items:center}
  .viewer-dialog::backdrop{background:var(--overlay-strong)}
  .viewer-dialog.layout-window{background:var(--overlay-strong)}
  .viewer-dialog.layout-columns{width:50vw;height:100dvh;left:auto;right:0;padding:var(--space-2) 0 var(--space-2) var(--space-2)}
  .viewer-dialog.layout-columns.layout-reversed{left:0;right:auto;padding:var(--space-2) var(--space-2) var(--space-2) 0}
  .viewer-dialog.layout-rows{width:100vw;height:50dvh;top:auto;bottom:0;padding:var(--space-2) var(--space-2) 0}
  .viewer-dialog.layout-rows.layout-reversed{top:0;bottom:auto;padding:0 var(--space-2) var(--space-2)}
  .viewer-dialog.layout-page{top:var(--viewer-page-top,58px);height:auto;z-index:20;padding:0;background:var(--bg)}
  .viewer-dialog.layout-page .viewer{width:100%;height:100%;border:0;border-radius:0;box-shadow:none}
  .viewer-dialog.layout-fullscreen{padding:0}
  .viewer{width:min(1160px,100%);height:min(820px,calc(100dvh - 2rem));background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-lg);display:flex;flex-direction:column;overflow:hidden;box-shadow:var(--shadow-lg)}
  .viewer.html-preview-open{width:min(1480px,100%);height:calc(100dvh - 2rem)}
  .viewer-dialog.layout-columns .viewer,.viewer-dialog.layout-rows .viewer,.viewer-dialog.layout-fullscreen .viewer,.viewer-dialog.layout-columns .viewer.html-preview-open,.viewer-dialog.layout-rows .viewer.html-preview-open,.viewer-dialog.layout-fullscreen .viewer.html-preview-open{width:100%;height:100%;max-width:none;border-radius:0}

  .viewer button,.viewer a,.viewer summary{transition:background .15s,color .15s,border-color .15s}
  .viewer button:focus-visible,.viewer a:focus-visible,.viewer summary:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
  .dot-warn{display:inline-block;width:7px;height:7px;border-radius:var(--radius-pill);background:var(--warn);flex:none}

  /* Quiet utility header */
  .viewer>header{flex:none;display:flex;align-items:center;gap:var(--space-2);min-height:48px;padding:var(--space-1) var(--space-3);border-bottom:1px solid var(--line);background:var(--bg)}
  .viewer-dialog.layout-columns .viewer>header,.viewer-dialog.layout-rows .viewer>header{flex-wrap:wrap}
  .viewer-location{display:flex;align-items:center;min-width:0;max-width:340px;gap:var(--space-2)}
  .viewer h2{margin:0;font-size:var(--text-md);font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .header-path{display:none;color:var(--muted);font-size:var(--text-xs);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .header-spacer{flex:1;min-width:var(--space-2)}
  .header-search{display:flex;align-items:center;gap:var(--space-2);width:min(360px,100%);min-height:36px;padding:0 var(--space-2);border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--surface);color:var(--muted)}
  .header-search input{min-width:0;flex:1;border:0;outline:0;background:transparent;color:var(--text);font:inherit;font-size:var(--text-sm)}
  .icon-action,.viewer-tree-toggle{display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;min-width:36px;min-height:36px;padding:0;border:1px solid transparent;border-radius:var(--radius-sm);background:transparent;color:var(--muted)}
  .icon-action:hover,.viewer-tree-toggle:hover{background:var(--surface-2);color:var(--text)}
  .icon-action.active,.viewer-tree-toggle.active{background:var(--surface-2);border-color:var(--line);color:var(--text)}
  .viewer-tabs{display:inline-flex;flex:none;align-items:center;gap:var(--space-1)}
  .viewer-tabs button{min-height:36px;padding:0 var(--space-3);border:0;border-radius:var(--radius-sm);background:transparent;color:var(--muted);font-size:var(--text-sm);font-weight:600;white-space:nowrap}
  .viewer-tabs button:hover{background:var(--surface-2);color:var(--text)}
  .viewer-tabs button.active{background:var(--surface-2);color:var(--text)}
  .session-button{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 var(--space-3);border:1px solid transparent;border-radius:var(--radius-sm);background:transparent;color:var(--muted);font-size:var(--text-xs);font-weight:600;white-space:nowrap;flex:none}
  .session-button:hover{background:var(--surface-2);color:var(--text)}
  .session-button.has-active{color:var(--text)}
  .active-session{display:inline-flex;align-items:center;gap:var(--space-1);color:var(--warn);font-size:var(--text-xs);font-style:normal;white-space:nowrap}
  .viewer-layout-controls{display:flex;flex:none;gap:2px;padding:2px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--surface-2)}
  .viewer-layout-controls button{display:inline-flex;align-items:center;justify-content:center;min-width:32px;min-height:32px;padding:0;border:1px solid transparent;border-radius:var(--radius-sm);background:transparent;color:var(--muted)}
  .viewer-layout-controls button:hover{background:var(--surface-3);color:var(--text)}
  .viewer-layout-controls button.active{border-color:var(--line-strong);background:var(--surface);color:var(--text);box-shadow:var(--shadow)}

  .session-picker{display:flex;flex:none;gap:var(--space-2);padding:var(--space-2) var(--space-3);overflow:auto;border-bottom:1px solid var(--line);background:var(--surface-2)}
  .session-picker button{min-width:190px;min-height:44px;padding:var(--space-1) var(--space-3);display:grid;text-align:left;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--surface);color:var(--text)}
  .session-picker button:hover{border-color:var(--accent);background:var(--surface-3)}
  .session-picker strong{font-size:var(--text-sm);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .session-picker small{font-size:var(--text-xs);color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .git-area{min-height:0;flex:1;overflow:auto}

  /* Body and quiet file tree */
  .viewer-body{display:grid;grid-template-columns:240px minmax(0,1fr);min-height:0;flex:1}
  .viewer-body.file-list-collapsed{grid-template-columns:0 minmax(0,1fr)}
  .viewer-body.file-list-collapsed>nav{visibility:hidden;padding:0;border:0;overflow:hidden}
  .viewer-body>nav{display:flex;flex-direction:column;gap:2px;border-right:1px solid var(--line);overflow:auto;padding:var(--space-2);background:var(--surface)}
  .viewer-body>nav>button{display:inline-flex;align-items:center;gap:var(--space-2);width:100%;min-height:40px;padding:var(--space-1) var(--space-2);flex:none;text-align:left;border:1px solid transparent;border-radius:var(--radius-sm);background:transparent;color:var(--text)}
  .viewer-body>nav>button:hover{background:var(--surface-2)}
  .viewer-body>nav>button.active{border-color:color-mix(in srgb,var(--accent) 42%,var(--line));background:var(--accent-soft);color:var(--text)}
  .viewer-body>nav>button.folder :global(svg){color:var(--accent-strong);flex:none}
  .viewer-body>nav>button.file :global(svg){color:var(--muted);flex:none}
  .viewer-body>nav>button.active :global(svg){color:var(--accent-strong)}
  .viewer-body>nav span{display:grid;min-width:0;gap:1px}
  .viewer-body>nav strong{font-size:var(--text-sm);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .viewer-body>nav small{font-size:var(--text-xs);color:var(--muted)}
  .viewer main{min-width:0;min-height:0;overflow:hidden;padding:var(--space-3) var(--space-4);background:var(--surface);display:flex;flex-direction:column;gap:var(--space-3)}

  /* Direction C: File identity + Material 3 Connected Segmented Button + Tonal Action + Overflow */
  .file-heading{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);flex:none}
  .file-identity{display:flex;flex-direction:column;min-width:0;flex:1;gap:2px}
  .file-identity>strong{font-size:var(--text-md);font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .file-identity>small{font-size:var(--text-xs);color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .file-primary-actions{display:flex;flex:none;align-items:center;gap:var(--space-2)}

  .mode-segments{display:inline-flex;align-items:stretch;border:1px solid var(--line-strong);border-radius:var(--radius-pill);overflow:hidden;background:var(--surface);flex:none}
  .mode-segments>button{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:36px;padding:0 var(--space-3);border:0;border-right:1px solid var(--line);background:transparent;color:var(--muted);font-size:var(--text-sm);font-weight:600;white-space:nowrap}
  .mode-segments>button:last-child{border-right:0}
  .mode-segments>button:hover{background:var(--surface-2);color:var(--text)}
  .mode-segments>button.active{background:var(--accent-soft);color:var(--accent-strong)}

  .tonal-action{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 var(--space-3);border:1px solid transparent;border-radius:var(--radius-pill);background:var(--surface-2);color:var(--text);font-size:var(--text-sm);font-weight:600;white-space:nowrap;flex:none}
  .tonal-action:hover{background:var(--surface-3);border-color:var(--line-strong)}
  .copy-code.copied,.editor-tool.copied{border-color:var(--ok);color:var(--ok)}
  .copy-code.failed,.editor-tool.failed{border-color:var(--err);color:var(--err)}

  .file-more{position:relative;flex:none}
  .file-more>summary{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:36px;height:36px;min-width:36px;min-height:36px;padding:0;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--surface-2);color:var(--text);cursor:pointer;list-style:none}
  .file-more>summary::-webkit-details-marker{display:none}
  .file-more>summary:hover,.file-more[open]>summary{background:var(--surface-3);border-color:var(--accent)}
  .file-more-sheet{position:absolute;z-index:20;top:calc(100% + 6px);right:0;display:none;min-width:190px;padding:6px;border:1px solid var(--line-strong);border-radius:var(--radius-md);background:var(--surface);box-shadow:var(--shadow-lg);flex-direction:column;gap:2px}
  .file-more[open]>.file-more-sheet{display:flex}
  .file-more-sheet>strong{display:none;padding:var(--space-1) var(--space-2) var(--space-2);font-size:var(--text-xs);font-weight:600;color:var(--muted)}
  .file-more-sheet>button,.file-more-sheet>.file-action{display:flex;box-sizing:border-box;align-items:center;gap:var(--space-2);width:100%;min-height:36px;padding:0 var(--space-2);border:0;border-radius:var(--radius-sm);background:transparent;color:var(--text);font-size:var(--text-sm);font-weight:600;text-align:left;text-decoration:none;white-space:nowrap}
  .file-more-sheet>button:hover,.file-more-sheet>.file-action:hover{background:var(--surface-2)}
  .file-more-sheet>button.active{background:var(--accent-soft);color:var(--accent-strong)}
  .file-more-sheet>button :global(svg),.file-more-sheet>.file-action :global(svg){color:var(--muted);flex:none}
  .file-more-sheet>button.active :global(svg){color:var(--accent-strong)}
  .file-more-sheet>button>span,.file-more-sheet>.file-action>span{flex:1}
  .file-more-sheet :global(.menu-check){margin-left:auto;color:var(--accent-strong)}

  /* HTML preview Source / Preview switcher */
  .html-tabs{display:inline-flex;align-self:flex-start;flex:none;gap:2px;padding:2px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--surface-2)}
  .html-tabs button{min-height:32px;padding:0 var(--space-3);border:1px solid transparent;border-radius:var(--radius-sm);background:transparent;color:var(--muted);font-size:var(--text-sm);font-weight:600}
  .html-tabs button:hover{color:var(--text)}
  .html-tabs button.active{border-color:var(--line-strong);background:var(--surface);color:var(--text);box-shadow:var(--shadow)}

  /* Code viewer, diff, and editor stage */
  .code,.diff,.conflict-editor pre,.merge-grid pre{margin:0;font:400 13px/1.62 var(--font-mono);white-space:pre;overflow:auto}
  .code{min-height:0;flex:1;padding:var(--space-2) 0;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--syntax-bg);color:var(--syntax-fg);tab-size:2}
  .code>span{display:grid;grid-template-columns:3.5rem 1fr}
  .code i{font-style:normal;color:var(--syntax-line-number);text-align:right;padding-right:var(--space-3);user-select:none}
  .code code{white-space:pre}
  .code b,.editor-backdrop b{font-weight:400}
  .code .comment,.editor-backdrop .comment{color:var(--syntax-comment);font-style:italic}
  .code .string,.editor-backdrop .string{color:var(--syntax-string)}
  .code .number,.editor-backdrop .number{color:var(--syntax-number)}
  .code .keyword,.editor-backdrop .keyword{color:var(--syntax-keyword);font-weight:600}
  .code .literal,.editor-backdrop .literal{color:var(--syntax-literal);font-weight:600}
  .code .type,.editor-backdrop .type{color:var(--syntax-type);font-weight:600}
  .code .function,.editor-backdrop .function{color:var(--syntax-function);font-weight:600}
  .code .property,.editor-backdrop .property{color:var(--syntax-property)}
  .code .operator,.editor-backdrop .operator{color:var(--syntax-operator);font-weight:600}
  .code .punctuation,.editor-backdrop .punctuation{color:var(--syntax-punctuation)}
  .code .bracket-0,.editor-backdrop .bracket-0{color:var(--syntax-bracket-0)}
  .code .bracket-1,.editor-backdrop .bracket-1{color:var(--syntax-bracket-1)}
  .code .bracket-2,.editor-backdrop .bracket-2{color:var(--syntax-bracket-2)}
  .code .bracket-3,.editor-backdrop .bracket-3{color:var(--syntax-bracket-3)}
  .code .bracket-4,.editor-backdrop .bracket-4{color:var(--syntax-bracket-4)}
  .code .bracket-5,.editor-backdrop .bracket-5{color:var(--syntax-bracket-5)}
  .code [class^="bracket-"],.editor-backdrop [class^="bracket-"]{font-weight:700}
  .code>span:hover{background:color-mix(in srgb,var(--accent) 7%,transparent)}
  .code>span.referenced-line{background:color-mix(in srgb,var(--blue) 16%,transparent);box-shadow:inset 3px 0 0 var(--blue)}

  .editor-stage{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0;flex:1}
  .editor-shell{position:relative;isolation:isolate;min-width:0;min-height:0;flex:1;overflow:hidden;border:1px solid var(--line-strong);border-radius:var(--radius-md);background:var(--syntax-bg)}
  .editor-shell:focus-within{border-color:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 18%,transparent)}
  .editor-backdrop,.editor-input{position:absolute;inset:0;box-sizing:border-box;width:100%;height:100%;margin:0;padding:var(--space-2) var(--space-3) 4.5rem 4.25rem;overflow:auto;white-space:pre;font:400 13px/1.62 var(--font-mono);tab-size:2}
  .editor-backdrop{z-index:0;pointer-events:none;color:var(--syntax-fg);scrollbar-width:none}
  .editor-backdrop::-webkit-scrollbar{width:0;height:0}
  .editor-backdrop>span{display:block;position:relative;min-width:max-content;min-height:1.62em}
  .editor-backdrop>span.cursor-line{background:color-mix(in srgb,var(--accent) 11%,transparent);box-shadow:-4.25rem 0 0 color-mix(in srgb,var(--accent) 11%,transparent),inset 2px 0 0 var(--accent)}
  .editor-backdrop i{position:absolute;left:-4rem;width:3.2rem;color:var(--syntax-line-number);font-style:normal;text-align:right;user-select:none}
  .editor-backdrop code,.editor-backdrop b{font:inherit}
  .editor-backdrop .matching-bracket{border-radius:2px;background:var(--syntax-match-bg);box-shadow:0 0 0 1px var(--syntax-match-outline);color:var(--syntax-match-fg)!important}
  .editor-input{z-index:1;resize:none;border:0;border-radius:0;outline:0;background:transparent;color:transparent;-webkit-text-fill-color:transparent;caret-color:var(--syntax-caret)}
  .editor-input::selection{background:color-mix(in srgb,var(--accent) 32%,transparent);color:transparent;-webkit-text-fill-color:transparent}

  /* Direction C: Floating left tool pill & right commit dock */
  .editor-float-tools{position:absolute;left:var(--space-3);bottom:var(--space-3);z-index:6;display:inline-flex;align-items:center;gap:var(--space-1);height:38px;padding:0 var(--space-2) 0 var(--space-3);border:1px solid var(--line-strong);border-radius:var(--radius-pill);background:var(--surface);box-shadow:var(--shadow-lg)}
  .editor-position{color:var(--muted);font:600 var(--text-xs)/1.2 var(--font-mono);white-space:nowrap}
  .v-sep{width:1px;height:16px;margin:0 4px;background:var(--line);flex:none}
  .editor-tool{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:var(--radius-pill);background:transparent;color:var(--muted)}
  .editor-tool:hover{background:var(--surface-2);color:var(--text)}

  .editor-actions{position:absolute;right:var(--space-3);bottom:var(--space-3);z-index:6;display:inline-flex;align-items:center;gap:var(--space-2);padding:5px 6px 5px var(--space-3);border:1px solid var(--line-strong);border-radius:var(--radius-pill);background:var(--surface);box-shadow:var(--shadow-lg)}
  .dock-mobile-meta{display:none}
  .dock-spacer{flex:1}
  .dock-pos-sep{color:var(--muted);font-size:var(--text-xs)}
  .unsaved-label{display:inline-flex;align-items:center;gap:6px;color:var(--warn);font-size:var(--text-xs);font-weight:600;white-space:nowrap}
  .dock-buttons{display:inline-flex;align-items:center;gap:var(--space-1)}
  .editor-actions .editor-cancel{width:auto;min-height:36px;margin:0;padding:0 var(--space-3);display:inline-flex;align-items:center;justify-content:center;border:1px solid transparent;border-radius:var(--radius-pill);background:transparent;color:var(--muted);font-size:var(--text-sm);font-weight:600;white-space:nowrap}
  .editor-actions .editor-cancel:hover{background:var(--surface-2);color:var(--text)}
  .editor-actions button.primary{width:auto;min-height:36px;margin:0;padding:0 var(--space-4);display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--accent);border-radius:var(--radius-pill);background:var(--accent);color:var(--on-accent);font-size:var(--text-sm);font-weight:600;white-space:nowrap}
  .editor-actions button.primary:hover:not(:disabled){border-color:var(--accent-strong);background:var(--accent-strong)}
  .editor-actions button.primary:disabled{opacity:.5;cursor:not-allowed}

  /* Diff, merge, conflict, and empty states */
  .diff-shell{display:flex;min-width:0;min-height:0;flex:1;flex-direction:column;overflow:hidden;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--syntax-bg)}
  .diff-shell>header{display:flex;align-items:center;gap:var(--space-2);min-height:40px;padding:var(--space-1) var(--space-3);border-bottom:1px solid var(--line);background:var(--surface-2)}
  .diff-shell>header strong{display:inline-flex;align-items:center;gap:6px;margin-right:auto;font-size:var(--text-sm);font-weight:600}
  .diff-legend{padding:2px var(--space-2);border:1px solid currentColor;border-radius:var(--radius-pill);font-size:var(--text-xs);font-weight:600}
  .diff-legend.added{background:var(--diff-add-bg);color:var(--diff-add-fg)}
  .diff-legend.removed{background:var(--diff-del-bg);color:var(--diff-del-fg)}
  .diff-shell>.diff{min-height:0;flex:1;padding:var(--space-2) 0;background:var(--syntax-bg);color:var(--syntax-fg)}
  .diff-shell>.diff.has-dock{padding-bottom:4.5rem}
  .diff>span{display:block;box-sizing:border-box;width:max-content;min-width:100%;min-height:1.62em;padding:0 var(--space-3);border-left:4px solid transparent}
  .diff>span.added{border-left-color:var(--diff-add-fg);background:color-mix(in srgb,var(--diff-add-bg) 78%,var(--syntax-bg));color:var(--diff-add-fg);font-weight:600}
  .diff>span.removed{border-left-color:var(--diff-del-fg);background:color-mix(in srgb,var(--diff-del-bg) 78%,var(--syntax-bg));color:var(--diff-del-fg);font-weight:600}
  .diff>span.hunk{border-block:1px solid color-mix(in srgb,var(--blue) 40%,var(--line));background:color-mix(in srgb,var(--blue) 13%,var(--syntax-bg));color:var(--blue);font-weight:700}
  .diff>span.metadata{color:var(--muted);font-weight:600}
  .diff-empty{display:grid;place-content:center;justify-items:center;gap:var(--space-2);min-height:180px;flex:1;color:var(--muted)}
  .diff-empty :global(svg){color:var(--accent-strong)}

  .merge-grid{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-2);min-height:0;flex:1}
  .merge-grid section{display:grid;grid-template-rows:auto 1fr;min-height:0;gap:var(--space-1)}
  .merge-grid section>strong{font-size:var(--text-sm);font-weight:600}
  .merge-grid pre{min-height:0;margin:0;padding:var(--space-2) var(--space-3);border:1px solid var(--line);border-radius:var(--radius-md);background:var(--syntax-bg);color:var(--syntax-fg)}
  .merge-grid .editor-shell{height:100%}

  .conflict-editor{display:grid;grid-template-rows:auto auto auto minmax(0,1fr) auto;min-height:0;flex:1;gap:var(--space-2)}
  .conflict-editor>header,.conflict-editor footer,.conflict-editor nav,.conflict-summary{display:flex;align-items:center;gap:var(--space-2);flex-wrap:wrap}
  .conflict-editor>header{color:var(--warn)}
  .conflict-editor>header span{display:grid}
  .conflict-editor>header small{color:var(--muted);font-size:var(--text-sm)}
  .conflict-summary span{padding:3px var(--space-2);border-radius:var(--radius-pill);background:var(--surface-2);font-size:var(--text-xs);font-weight:600}
  .conflict-editor nav button,.conflict-editor footer button{min-height:36px;padding:0 var(--space-3);display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--surface-2);color:var(--text);font-size:var(--text-sm);font-weight:600}
  .conflict-editor nav button.active{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-strong)}
  .conflict-editor footer button.danger{border-color:var(--err);background:var(--err-soft);color:var(--err)}
  .conflict-editor pre{padding:var(--space-3);border:1px solid var(--line);border-radius:var(--radius-md);background:var(--syntax-bg)}
  .conflict-editor footer{justify-content:flex-end}

  .more{align-self:center;min-height:36px;padding:0 var(--space-4);border:1px solid var(--line);border-radius:var(--radius-pill);background:var(--surface-2);color:var(--text);font-size:var(--text-sm);font-weight:600}
  .image-view{display:grid;grid-template-columns:minmax(0,1fr);place-items:center;min-height:0;padding:var(--space-3)}
  .image-view img{display:block;max-width:100%;max-height:75dvh;object-fit:contain}
  .sensitive,.empty{padding:var(--space-4);border:1px solid var(--line);border-radius:var(--radius-md);background:var(--surface-2);color:var(--muted);font-size:var(--text-sm)}
  .sensitive strong{color:var(--text)}
  .sensitive button{min-height:36px;padding:0 var(--space-3);border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--surface);color:var(--text);font-weight:600}
  .viewer-error{flex:none;margin:0;padding:var(--space-2) var(--space-4);color:var(--err);font-size:var(--text-sm)}

  .code.wrap-lines>span{grid-template-columns:3.5rem minmax(0,1fr)}
  .code.wrap-lines code{min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}
  .editor-shell.wrap-lines .editor-backdrop,.editor-shell.wrap-lines .editor-input{white-space:pre-wrap;overflow-wrap:anywhere}
  .editor-shell.wrap-lines .editor-backdrop>span{min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}

  @media(max-height:700px) and (min-width:761px){
    .viewer-dialog{padding:var(--space-2)}
    .viewer.html-preview-open{height:calc(100dvh - 1rem)}
  }

  /* Mobile (<=760px per DESIGN.md) */
  @media(max-width:760px){
    .viewer-dialog{padding:0;align-items:start}
    .viewer,.viewer.html-preview-open{height:var(--viewer-vh,100dvh);border-radius:0;border:0}
    .viewer>header{min-height:48px;padding:var(--space-1) var(--space-2);gap:var(--space-1);background:var(--surface)}
    .viewer-location{flex:1;max-width:none;flex-direction:column;align-items:flex-start;gap:0}
    .header-path{display:block;max-width:100%}
    .header-spacer{display:none}
    .viewer-layout-controls{display:none}
    .session-button>span{display:none}
    .session-button{width:36px;padding:0;justify-content:center}
    .viewer-tabs button{padding:0 var(--space-2);font-size:var(--text-xs)}

    .viewer-body{grid-template-columns:1fr;grid-template-rows:minmax(110px,28%) minmax(0,1fr)}
    .viewer-body.file-list-collapsed,.viewer-body.editing{grid-template-columns:1fr;grid-template-rows:0 minmax(0,1fr)}
    .viewer-body.file-list-collapsed>nav,.viewer-body.editing>nav{visibility:hidden;padding:0;border:0}
    .viewer-body>nav{border-right:0;border-bottom:1px solid var(--line)}
    .viewer-dialog:not(.layout-window) .viewer-body.editing:not(.file-list-collapsed){grid-template-rows:minmax(110px,28%) minmax(0,1fr)}
    .viewer-dialog:not(.layout-window) .viewer-body.editing:not(.file-list-collapsed)>nav{visibility:visible;padding:var(--space-2);border-bottom:1px solid var(--line)}

    .viewer main{padding:var(--space-2);gap:var(--space-2)}
    .file-heading{flex-direction:column;align-items:stretch;gap:var(--space-2)}
    .file-identity>small{display:none}
    .file-primary-actions{width:100%;gap:var(--space-2)}
    .mode-segments{flex:1;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
    .mode-segments>button{min-width:0;padding:0 var(--space-2);font-size:var(--text-sm);min-height:38px}
    .tonal-action{width:38px;min-height:38px;padding:0}
    .tonal-action>span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .file-more>summary{width:38px;height:38px;min-width:38px;min-height:38px}
    .file-more-sheet{position:fixed;z-index:90;top:auto;left:var(--space-2);right:var(--space-2);bottom:max(var(--space-2),env(safe-area-inset-bottom));min-width:0;padding:var(--space-3);border-radius:var(--radius-lg);gap:var(--space-1)}
    .file-more-sheet>strong{display:block}
    .file-more-sheet>button,.file-more-sheet>.file-action{min-height:44px;padding:0 var(--space-3)}

    .html-tabs{width:100%;display:grid;grid-template-columns:1fr 1fr}
    .html-tabs button{min-height:36px}

    .merge-grid{grid-template-columns:1fr;grid-template-rows:minmax(120px,35%) 1fr}
    .conflict-editor footer{position:sticky;bottom:0;background:var(--surface);padding:var(--space-2) 0}

    /* Mobile floating bottom dock inside editor stage */
    .editor-float-tools{display:none}
    .editor-backdrop,.editor-input{padding-bottom:7.5rem}
    .diff-shell>.diff.has-dock{padding-bottom:7.5rem}
    .editor-actions{left:var(--space-2);right:var(--space-2);bottom:var(--space-2);display:flex;flex-direction:column;align-items:stretch;gap:var(--space-2);padding:var(--space-2) var(--space-3);border-radius:var(--radius-lg)}
    .dock-desktop-meta{display:none}
    .dock-mobile-meta{display:flex;align-items:center;gap:var(--space-1);min-width:0}
    .dock-mobile-meta .editor-position{overflow:hidden;text-overflow:ellipsis}
    .dock-buttons{display:grid;grid-template-columns:1fr 1.4fr;gap:var(--space-2);width:100%}
    .editor-actions .editor-cancel,.editor-actions button.primary{width:100%;height:40px;min-height:40px;margin:0;border-radius:var(--radius-pill)}
    .editor-actions .editor-cancel{border-color:var(--line);background:var(--surface-2);color:var(--text)}

    /* Keep the mode controls stationary when tapping out of the editor. */
  }
</style>
