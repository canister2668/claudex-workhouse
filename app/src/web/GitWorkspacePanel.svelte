<script lang="ts">
  import { uuid } from "./uuid";
  import { ArrowDown, ArrowUp, Check, EllipsisVertical, FileCode2, GitBranch, GitCommitHorizontal, RefreshCw, ShieldAlert, TriangleAlert } from "@lucide/svelte";
  import { onMount } from "svelte";
  import { locale, t as i18n, formatDateTime } from "./i18n";
  export let api:(path:string,init?:RequestInit)=>Promise<any>;
  export let workspace:{id:string;displayName:string;lastGitStatus?:any};
  /** Files an AI task changed; null shows every change in one list. */
  export let codeFiles:Set<string>|null=null;
  export let onopenfile:(path:string)=>void=()=>{};
  type View="changes"|"branches"|"remotes"|"log";
  let status:any=workspace.lastGitStatus??null,view:View="changes",branches:any[]=[],commits:any[]=[],selected=new Set<string>(),diff="",activePath="",message="",busy=false,notice="",pullStrategy=(localStorage.getItem("claudex-workhouse-git-pull-strategy")||"ff-only") as "ff-only"|"merge"|"rebase",branchName="",remoteName="origin",remoteUrl="",cloneUrl="",cloneBranch="",cloneShallow=false;
  let menu:HTMLDetailsElement;
  let diffRequest=0;
  let t:(key:string)=>string;
  $: t=(key:string)=>$i18n(`git.${key}`);

  function closeMenuOutside(event:PointerEvent){
    if(menu?.open && !menu.contains(event.target as Node))menu.open=false;
  }
  function closeMenuOnEscape(event:KeyboardEvent){
    if(event.key==="Escape" && menu?.open){
      event.preventDefault();
      event.stopImmediatePropagation();
      menu.open=false;
      menu.querySelector("summary")?.focus();
    }
  }

  // Git headers precede the first hunk. Inside a hunk every leading +/- is a changed line.
  function diffRows(patch:string){
    let inHunk=false;
    return patch.split("\n").map(text=>{
      if(text.startsWith("diff --git "))inHunk=false;
      if(text.startsWith("@@"))inHunk=true;
      const kind=inHunk&&text.startsWith("+")?"added":inHunk&&text.startsWith("-")?"removed":"context";
      return {text,kind};
    });
  }
  // Staged and conflicted files stay in view, whoever changed them.
  let showExisting=false;
  $: changes=(status?.changes??[]) as any[];
  $: mainChanges=codeFiles?changes.filter(change=>change.staged||change.conflict||codeFiles!.has(change.path)):changes;
  $: mainPaths=new Set(mainChanges.map(change=>change.path));
  $: existingChanges=codeFiles?changes.filter(change=>!mainPaths.has(change.path)):[];
  $: existingTotal=existingChanges.length+Math.max(0,Number(status?.changedTotal??0)-changes.length);
  $: lines=diffRows(diff);
  $: added=lines.filter(line=>line.kind==="added").length;
  $: removed=lines.filter(line=>line.kind==="removed").length;
  async function refresh(){busy=true;notice="";try{status=(await api(`/api/workspaces/${workspace.id}/git-status`)).status;workspace.lastGitStatus=status;selected=new Set([...selected].filter(item=>status.changedFiles?.includes(item)));}catch(error){notice=error instanceof Error?error.message:String(error)}finally{busy=false;}}
  async function operation(action:any):Promise<boolean>{
    busy=true;
    notice="";
    try{
      const result=await api(`/api/workspaces/${workspace.id}/git/operation`,{
        method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(action)
      });
      status=result.status??status;
      workspace.lastGitStatus=status;
      selected=new Set();
      notice=t("operationDone");
      if(view==="branches")await loadBranches();
      if(view==="log")await loadLog();
      return true;
    }catch(error){
      const text=error instanceof Error?error.message:String(error);
      if(action.type==="push"&&!action.confirmDanger&&/protected branch/i.test(text)&&confirm(t("protectedPushConfirm"))){
        return await operation({...action,confirmDanger:true});
      }
      notice=text;
      return false;
    }finally{busy=false;}
  }
  async function showDiff(path:string,staged=false){
    const request=++diffRequest;
    activePath=path;
    diff="";
    try{
      const data=await api(`/api/workspaces/${workspace.id}/git/diff`,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({path,staged})});
      if(request===diffRequest)diff=data.diff||t("noChanges");
    }catch(error){if(request===diffRequest)notice=error instanceof Error?error.message:String(error);}
  }
  async function loadBranches(){try{branches=(await api(`/api/workspaces/${workspace.id}/git/branches`)).branches??[];}catch(error){notice=error instanceof Error?error.message:String(error)}}
  async function loadLog(){try{commits=(await api(`/api/workspaces/${workspace.id}/git/log?limit=100`)).commits??[];}catch(error){notice=error instanceof Error?error.message:String(error)}}
  function chooseView(next:View){view=next;if(next==="branches")void loadBranches();if(next==="log")void loadLog();}
  function toggle(path:string){const next=new Set(selected);next.has(path)?next.delete(path):next.add(path);selected=next;}
  function checkedPaths(){return [...selected];}
  async function commit(push=false){if(!await operation({type:"commit",message}))return;message="";if(push)await operation({type:"push",force:"none"});}
  async function publish(){if(!status?.branch||!confirm($i18n("git.publishConfirm",{branch:status.branch})))return;await operation({type:"push",remote:"origin",branch:status.branch,setUpstream:true,force:"none",confirmDanger:true});}
  function setStrategy(value:string){pullStrategy=value as typeof pullStrategy;localStorage.setItem("claudex-workhouse-git-pull-strategy",value);}
  onMount(refresh);
</script>
<svelte:window onpointerdown={closeMenuOutside} onkeydowncapture={closeMenuOnEscape}/>
<section class="git-panel">
  {#if !status}<p>{t("loading")}</p>
  {:else if !status.repository}<div class="not-repo"><GitBranch size={32}/><strong>{t("notRepository")}</strong><button disabled={busy} onclick={()=>operation({type:"init",branch:"main"})}>{t("init")}</button><form onsubmit={(event)=>{event.preventDefault();void operation({type:"clone",url:cloneUrl,branch:cloneBranch||undefined,shallow:cloneShallow});}}><input bind:value={cloneUrl} maxlength="2048" inputmode="url" placeholder="https://github.com/owner/repository.git" required/><input bind:value={cloneBranch} maxlength="200" placeholder={t("optionalBranch")}/><label><input type="checkbox" bind:checked={cloneShallow}/>{t("shallowClone")}</label><button disabled={busy}>{t("clone")}</button></form><small>{t("cloneEmptyOnly")}</small></div>
  {:else}
    <header class="git-header">
      <div class="branch-line">
        <span class="branch-chip" title={status.root}><GitBranch/>{status.detached?t("detached"):status.branch}</span>
        <span class="upstream" title={status.upstream}>{status.upstream??t("noUpstream")}</span>
        {#if status.ahead || status.behind}
          <span class="sync-stat">
            {#if status.ahead}<span title={t("ahead")}>↑{status.ahead}</span>{/if}
            {#if status.ahead && status.behind} · {/if}
            {#if status.behind}<span title={t("behind")}>↓{status.behind}</span>{/if}
          </span>
        {/if}
        {#if status.conflicts>0}<span class="badge err">{t("conflicts")} {status.conflicts}</span>{/if}
      </div>
      <div class="sync-actions">
        {#snippet syncButtons()}
          <button onclick={()=>operation({type:"fetch",remote:"origin",prune:true,tags:false,all:false})} disabled={busy||!status.remotes?.length}><RefreshCw/>{t("fetch")}</button>
          <button onclick={()=>operation({type:"pull",strategy:pullStrategy,autoStash:false})} disabled={busy||status.dirty||status.detached}><ArrowDown/>{t("pull")}</button>
          {#if status.upstream}
            <button onclick={()=>operation({type:"push",force:"none"})} disabled={busy}><ArrowUp/>{t("push")}</button>
          {:else}
            <button onclick={publish} disabled={busy||status.detached||!status.remotes?.length}><ArrowUp/>{t("publishBranch")}</button>
          {/if}
        {/snippet}
        {#if status.operation}
          <button onclick={()=>operation({type:"continue",operation:status.operation})} disabled={busy||status.conflicts>0}>{t("continue")}</button>
          <button class="danger" disabled={busy} onclick={()=>confirm($i18n("git.abortConfirm",{operation:status.operation}))&&operation({type:"abort",operation:status.operation,confirmDanger:true})}>{t("abort")}</button>
        {:else}
          {@render syncButtons()}
        {/if}
        <details class="more" bind:this={menu}>
          <summary aria-label={t("polishGitMore")} title={t("polishGitMore")}><EllipsisVertical/></summary>
          <div class="menu">
            <label>{t("strategy")}
              <select value={pullStrategy} onchange={(event)=>setStrategy(event.currentTarget.value)}>
                <option value="ff-only">{t("fastForwardOnly")}</option>
                <option value="merge">{t("merge")}</option>
                <option value="rebase">{t("rebase")}</option>
              </select>
            </label>
            {#if status.upstream}
              <button class="danger" disabled={busy} onclick={()=>{menu.open=false;if(confirm(t("forcePushConfirm")))void operation({type:"push",force:"force-with-lease",confirmDanger:true});}}><ShieldAlert/>{t("forceWithLease")}</button>
            {/if}
            {#if status.operation}{@render syncButtons()}{/if}
            <button disabled={busy} onclick={()=>{menu.open=false;void refresh();}}><RefreshCw/>{t("refresh")}</button>
          </div>
        </details>
      </div>
    </header>
    {#if status.operation}
      <div class="conflict-banner"><ShieldAlert/><div><strong>{$i18n("git.polishGitOperation",{operation:status.operation,count:status.conflicts})}</strong><small>{t("polishGitConflictHint")}</small></div></div>
    {:else if status.dirty}
      <div class="dirty-hint"><TriangleAlert/><span>{t("dirtyPull")}</span></div>
    {/if}
    <div class="nav-row">
      <nav aria-label={t("polishGitViews")}>
        <button class:active={view==="changes"} aria-pressed={view==="changes"} onclick={()=>chooseView("changes")}>{t("changes")} <b>{mainChanges.length}</b></button>
        <button class:active={view==="branches"} aria-pressed={view==="branches"} onclick={()=>chooseView("branches")}>{t("branch")}</button>
        <button class:active={view==="remotes"} aria-pressed={view==="remotes"} onclick={()=>chooseView("remotes")}>{t("remote")}</button>
        <button class:active={view==="log"} aria-pressed={view==="log"} onclick={()=>chooseView("log")}>{t("polishGitLog")}</button>
      </nav>
      <div class="counts"><span class="badge ok">{t("staged")} {status.staged??0}</span><span class="badge">{t("untracked")} {status.untracked??0}</span></div>
    </div>
    {#if view==="changes"}
      <div class="changes-layout">
        <section class="change-list">
          <div class="stage-actions">
            <strong>{$i18n("git.polishGitSelected",{count:selected.size})}</strong>
            <button disabled={!status.changes?.length} onclick={()=>selected=new Set((showExisting?changes:mainChanges).map((item:any)=>item.path))}>{t("all")}</button>
            <button disabled={busy||!selected.size} onclick={()=>operation({type:"stage",paths:checkedPaths()})}>{t("stage")}</button>
            <button disabled={busy||!selected.size} onclick={()=>operation({type:"unstage",paths:checkedPaths()})}>{t("unstage")}</button>
          </div>
          {#snippet changeRow(change:any)}
            <article class="file-row" class:conflicted={change.conflict} class:active={selected.has(change.path)}>
              <label class="check">
                <input type="checkbox" checked={selected.has(change.path)} onchange={()=>toggle(change.path)} aria-label={$i18n("git.selectPath",{path:change.path})}/>
                {#if selected.has(change.path)}<Check/>{/if}
              </label>
              <button class="file-diff" title={change.path} onclick={()=>showDiff(change.path,change.staged&&!change.unstaged)}>
                <code class:untracked={change.untracked} title={change.index+change.worktree}>{change.untracked?"?":(change.index+change.worktree).trim()}</code>
                <span>{change.path}</span>
              </button>
              {#if change.staged && !change.conflict}<span class="badge ok">{t("staged")}</span>{/if}
              <button class="open-file" onclick={()=>onopenfile(change.path)} title={$i18n("workspace.openFile")} aria-label={$i18n("workspace.openFile")}><FileCode2/></button>
            </article>
          {/snippet}
          {#each mainChanges as change (change.path)}{@render changeRow(change)}{:else}
            <p>{existingChanges.length?$i18n("session.noCodeChanges"):t("noChanges")}</p>
          {/each}
          {#if existingChanges.length}
            <details class="existing-files" bind:open={showExisting}>
              <summary>{$i18n("session.existingFiles",{count:existingTotal})}</summary>
              <small>{$i18n("session.existingFilesDetail")}</small>
              {#if showExisting}{#each existingChanges as change (change.path)}{@render changeRow(change)}{/each}{/if}
            </details>
          {/if}
          <form class="commit-card" onsubmit={(event)=>{event.preventDefault();void commit(false);}}>
            <textarea bind:value={message} maxlength="10000" rows="2" aria-label={t("message")} placeholder={t("message")} required></textarea>
            <div class="commit-actions">
              <button type="button" disabled={busy||!message.trim()||!status.staged} onclick={()=>commit(true)}>{t("commitPush")}</button>
              <button class="commit-submit" disabled={busy||!message.trim()||!status.staged}><GitCommitHorizontal/>{t("commit")}</button>
            </div>
          </form>
        </section>
        <section class="diff-pane" class:empty={!activePath} aria-label={$i18n("workspace.diff")}>
          {#if activePath}
            <div class="diff-heading"><strong>{activePath}</strong><span class="diff-count"><b>+{added}</b> <b>−{removed}</b></span></div>
            <pre class="diff">{#each lines as line}<span class:added={line.kind==="added"} class:removed={line.kind==="removed"} class:hunk={line.text.startsWith("@@")}>{line.text}{"\n"}</span>{/each}</pre>
          {:else}
            <p>{t(status.changes?.length?"polishGitSelectDiff":"noChanges")}</p>
          {/if}
        </section>
      </div>
    {:else if view==="branches"}<section class="branch-view"><form onsubmit={(event)=>{event.preventDefault();void operation({type:"branch-create",branch:branchName,checkout:true});branchName="";}}><input bind:value={branchName} maxlength="200" placeholder={t("createBranch")} required/><button>{t("createBranch")}</button></form>{#each branches as item}<article class:current={item.name===status.branch}><span><strong>{item.name}{item.merged?` · ${t("merged")}`:""}</strong><small>{item.commit} · {item.upstream??"—"} {item.track??""}</small></span>{#if item.remote&&item.name&&!item.name.endsWith("/HEAD")}<button onclick={()=>operation({type:"branch-switch",branch:item.name.split("/").slice(1).join("/"),track:item.name})}>{t("checkout")}</button>{:else if !item.remote&&item.name!==status.branch}<button onclick={()=>operation({type:"branch-switch",branch:item.name})}>{t("switchBranch")}</button><button class="danger" onclick={()=>confirm($i18n("git.deleteLocalBranchConfirm",{name:item.name}))&&operation({type:"branch-delete",branch:item.name,force:false,confirmDanger:true})}>{$i18n("common.delete")}</button>{/if}</article>{/each}</section>
    {:else if view==="remotes"}<section class="remote-view"><form onsubmit={(event)=>{event.preventDefault();void operation({type:"remote-add",name:remoteName,url:remoteUrl});remoteUrl="";}}><input bind:value={remoteName} maxlength="100" placeholder="origin" required/><input bind:value={remoteUrl} maxlength="2048" inputmode="url" placeholder="https://github.com/owner/repo.git" required/><button>{t("addRemote")}</button></form>{#each status.remotes??[] as item}<article><span><strong>{item.name}</strong><code>{item.fetchUrl}</code></span><button onclick={()=>{remoteName=item.name;remoteUrl=item.fetchUrl??""}}>{$i18n("common.edit")}</button><button class="danger" onclick={()=>confirm($i18n("git.removeRemoteConfirm",{name:item.name}))&&operation({type:"remote-remove",name:item.name,confirmDanger:true})}>{$i18n("common.delete")}</button></article>{/each}{#if status.remotes?.some((item:any)=>item.name===remoteName)&&remoteUrl}<button onclick={()=>operation({type:"remote-update",name:remoteName,url:remoteUrl})}>{$i18n("common.update")} {remoteName}</button>{/if}</section>
    {:else}<section class="log-view">{#each commits as item}<article><code>{item.shortSha}</code><span><strong>{item.subject}</strong><small>{item.author} · {formatDateTime(item.authoredAt,$locale)}</small></span></article>{/each}</section>{/if}
    <footer><span>{t("lastCommit")}: {status.lastCommit?`${status.lastCommit.shortSha} ${status.lastCommit.subject}`:"—"}</span><span>{t("lastFetch")}: {status.lastFetchAt?formatDateTime(status.lastFetchAt,$locale):"—"}</span></footer>
  {/if}
  {#if notice}<p class="notice">{notice}</p>{/if}
</section>
<style>
  .existing-files { min-width:0; color:var(--muted); font-size:var(--text-xs); }
  .existing-files summary { justify-content:flex-start; margin:var(--space-1) 0; }
  .existing-files small { display:block; padding:0 var(--space-3) var(--space-2); }
  .git-panel { display:flex; flex-direction:column; min-width:0; min-height:100%; background:var(--surface); font-size:var(--text-sm); }
  .git-panel :global(svg) { flex:none; width:var(--space-4); height:var(--space-4); }
  .git-panel button, summary {
    display:inline-flex; align-items:center; justify-content:center; gap:var(--space-1);
    width:auto; min-height:var(--space-6); margin:0; padding:var(--space-1) var(--space-3);
    border:1px solid transparent; border-radius:var(--radius-pill); background:var(--surface-2);
    color:var(--text); line-height:1.3; font-family:inherit; font-size:var(--text-xs); font-weight:600; cursor:pointer;
  }
  .git-panel button:disabled { opacity:.48; cursor:default; }
  .git-panel button:hover:enabled, summary:hover { background:var(--surface-3); }
  .git-panel :is(button, summary, select, textarea, input):focus-visible { outline:2px solid var(--accent); }
  .git-header, .nav-row, .branch-line, .sync-actions, .counts, .commit-actions, .stage-actions, .file-row, .dirty-hint, .conflict-banner, .diff-heading, footer {
    display:flex; align-items:center; gap:var(--space-2); min-width:0;
  }
  .git-header, .nav-row { justify-content:space-between; flex-wrap:wrap; padding:var(--space-2) var(--space-3); border-bottom:1px solid var(--line); }
  .git-header { background:var(--bg); }
  .branch-line { flex-wrap:wrap; }
  .branch-chip, .badge { display:inline-flex; align-items:center; gap:var(--space-1); padding:var(--space-1) var(--space-2); border-radius:var(--radius-pill); background:var(--surface-2); color:var(--muted); font-size:var(--text-xs); }
  .branch-chip { padding-inline:var(--space-3); background:var(--accent-soft); color:var(--accent-strong); font-weight:700; overflow-wrap:anywhere; }
  .upstream, .sync-stat, .git-panel small, footer { font-size:var(--text-xs); color:var(--muted); }
  .upstream { overflow-wrap:anywhere; }
  .sync-stat { font-family:var(--font-mono); white-space:nowrap; }
  .badge.ok { color:var(--ok); background:var(--ok-soft); }
  .badge.err, .git-panel .danger, .file-row.conflicted { color:var(--err); background:var(--err-soft); }
  .sync-actions, .counts { gap:var(--space-1); }
  .more { position:relative; }
  .more summary { width:var(--space-6); padding:0; list-style:none; }
  .more summary::-webkit-details-marker { display:none; }
  .more[open] summary { border-color:var(--accent); }
  .menu {
    position:absolute; top:calc(100% + var(--space-1)); right:0; z-index:2; display:grid; gap:var(--space-1);
    padding:var(--space-1); border:1px solid var(--line-strong); border-radius:var(--radius-md); background:var(--surface); box-shadow:var(--shadow-lg);
  }
  .menu label, .menu button { display:flex; gap:var(--space-2); align-items:center; justify-content:flex-start; padding:var(--space-1) var(--space-2); font-size:var(--text-xs); white-space:nowrap; }
  .menu button { border-radius:var(--radius-sm); }
  .git-panel select, .git-panel textarea, .git-panel input:not([type="checkbox"]) { min-width:0; padding:var(--space-2); border:1px solid var(--line); border-radius:var(--radius-sm); background:var(--surface); color:var(--text); }
  .dirty-hint { padding:var(--space-1) var(--space-3); color:var(--warn); background:var(--warn-soft); font-size:var(--text-xs); }
  .dirty-hint span { white-space:normal; overflow-wrap:anywhere; }
  .conflict-banner { margin:var(--space-3); padding:var(--space-3); background:var(--err-soft); border:1px solid var(--err); border-radius:var(--radius-md); color:var(--err); }
  .conflict-banner small { display:block; margin-top:var(--space-1); }
  .nav-row nav { display:inline-flex; max-width:100%; overflow:auto; padding:var(--space-1); border:1px solid var(--line); border-radius:var(--radius-pill); background:var(--surface-2); }
  .nav-row button { flex:none; min-height:var(--space-5); background:transparent; color:var(--muted); white-space:nowrap; }
  .nav-row button.active { background:var(--surface); color:var(--text); border-color:var(--line-strong); }
  .nav-row b, .stage-actions strong { color:var(--accent-strong); }
  .changes-layout { flex:1; display:grid; grid-template-columns:minmax(0,1.05fr) minmax(0,1fr); }
  .change-list { display:flex; flex-direction:column; gap:var(--space-1); min-width:0; padding:var(--space-2) var(--space-3); border-right:1px solid var(--line); }
  .stage-actions, .commit-card { padding:var(--space-1) var(--space-2); border:1px solid var(--line); background:var(--surface-2); border-radius:var(--radius-sm); }
  .stage-actions { gap:var(--space-1); margin-bottom:var(--space-1); }
  .stage-actions strong { margin-right:auto; font-size:var(--text-xs); font-weight:600; }
  .stage-actions button, .commit-actions button:not(.commit-submit), .file-row button { padding-inline:var(--space-2); background:transparent; color:var(--muted); }
  .file-row { padding:var(--space-1) var(--space-2); border-radius:var(--radius-md); }
  .file-row.active { background:var(--accent-soft); }
  .file-row.conflicted { border:1px solid var(--err); }
  .check { position:relative; flex:none; display:grid; place-items:center; cursor:pointer; }
  .check input { appearance:none; margin:0; width:var(--space-4); height:var(--space-4); border-radius:var(--radius-pill); border:1px solid var(--line-strong); cursor:pointer; }
  .check input:checked { background:var(--accent); border-color:var(--accent); }
  .check :global(svg) { position:absolute; pointer-events:none; color:var(--on-accent); width:var(--space-3); }
  .file-row .file-diff { justify-content:flex-start; flex:1; gap:var(--space-2); min-width:0; padding:0; border-radius:var(--radius-sm); color:var(--text); }
  .file-diff span, .diff-heading strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .file-row code { font-family:var(--font-mono); color:var(--warn); }
  .file-row .untracked { color:var(--ok); }
  .file-row.conflicted code { color:var(--err); }
  .file-row .open-file { padding:var(--space-1); }
  .commit-card { display:grid; gap:var(--space-2); margin-top:auto; padding:var(--space-2); border-radius:var(--radius-md); }
  .commit-card textarea { width:100%; resize:vertical; font-size:var(--text-sm); }
  .commit-actions, .diff-heading { justify-content:space-between; }
  .git-panel button.commit-submit { background:var(--accent); color:var(--on-accent); }
  .git-panel button.commit-submit:hover:enabled { background:var(--accent-strong); }
  .diff-pane { min-width:0; background:var(--syntax-bg); color:var(--syntax-fg); }
  .diff-pane p, .change-list p { margin:var(--space-3); color:var(--muted); }
  .diff-heading { padding:var(--space-1) var(--space-3); border-bottom:1px solid var(--line); background:var(--surface-2); color:var(--text); font:600 var(--text-xs)/1.5 var(--font-mono); }
  .diff-count { white-space:nowrap; }
  .diff-count b:first-child { color:var(--ok); }
  .diff-count b:last-child { color:var(--err); }
  .diff { margin:0; padding:0; border:0; background:transparent; font:var(--text-xs)/1.5 var(--font-mono); }
  .diff span { display:block; padding-inline:var(--space-3); white-space:pre-wrap; overflow-wrap:anywhere; }
  .diff .added { background:var(--diff-add-bg); color:var(--diff-add-fg); }
  .diff .removed { background:var(--diff-del-bg); color:var(--diff-del-fg); }
  .diff .hunk { color:var(--syntax-function); }
  .branch-view, .remote-view, .log-view, .not-repo { display:grid; align-content:start; gap:var(--space-2); padding:var(--space-3); }
  .branch-view form, .remote-view form, .not-repo form { display:flex; flex-wrap:wrap; gap:var(--space-2); }
  .branch-view article, .remote-view article, .log-view article { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-2); padding:var(--space-2); border:1px solid var(--line); border-radius:var(--radius-md); }
  .branch-view article.current { border-color:var(--accent); }
  .branch-view article span, .remote-view article span, .log-view article span { display:grid; min-width:0; flex:1; }
  .remote-view code { overflow:hidden; text-overflow:ellipsis; }
  .not-repo { justify-items:center; text-align:center; }
  .notice, footer { margin:0; padding:var(--space-2) var(--space-3); }
  .notice { color:var(--warn); }
  footer { justify-content:space-between; flex-wrap:wrap; overflow-wrap:anywhere; }
  @media(max-width:760px) {
    .git-header { flex-direction:column; align-items:stretch; }
    .sync-actions > button { flex:1; }
    .git-panel button, summary, .nav-row button, .menu select { min-height:calc(var(--space-6) + var(--space-1)); }
    .more summary { width:calc(var(--space-6) + var(--space-1)); }
    .counts, .diff-pane.empty { display:none; }
    .changes-layout { grid-template-columns:minmax(0,1fr); }
    .change-list { border-right:0; }
    .branch-view form, .remote-view form, .not-repo form { display:grid; grid-template-columns:minmax(0,1fr); }
    .check { min-height:calc(var(--space-6) + var(--space-1)); }
  }
</style>
