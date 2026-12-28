# Claudex Workhouse guidebook

[README](../README.md) · [한국어](guide.ko.md) · [日本語](guide.ja.md)

Follow the pages in order. Platform-specific pages are branches that return to
this main route.

1. [Introduction](introduction.en.md) — understand the product and personal-operator boundary.
2. [Installation](install/index.en.md) — consider the recommended Linux/NAS Docker host first and complete first start.
3. Choose external access: [Tailscale](install/tailscale.en.md) or [Cloudflare Tunnel and Access](install/cloudflare.en.md).
4. [Connectivity troubleshooting](install/connectivity-troubleshooting.en.md) — verify health, DNS, TLS, authentication, and streaming.
5. [Provider authentication](provider-authentication.en.md) — connect Codex, Claude, Gemini, DeepSeek, Ollama, and Grok safely.
6. [Security](security.en.md) — review trust boundaries, secrets, and remote-access assumptions.
7. [Manage durable work](#manage-durable-work) — coordinate implementation, review, revision, and approval on the Collaboration Board.
8. [Create tasks and move files](#create-tasks-and-move-files) — use the redesigned task panel and Proton Drive safely.
9. [Deployment and operations](deployment.en.md) — build, start, restart, update, and recover the service.
10. [Testing](testing.en.md) — run checks and browser verification.
11. [Known limitations](known-limitations.en.md) — understand what remains manual or unsupported.
12. [License](license.en.md) — licensing and corresponding-source information.

## Manage durable work

The **Collaboration Board** keeps a work item separate from any one provider session. Create a card, choose its Workspace and target branch, assign implementer and reviewer roles, and either start new sessions or attach existing ones. The card keeps its state, linked sessions, and timeline across restarts. Manual controls cover implementation, review, revision, resume, completion, reopen, and archive.

Optional board automation advances only through the configured implementation and review stages. It can pause after a stage, stop when a reviewer requests changes, and always leaves final approval to the owner. A completed provider session or a model's wording never marks the board card approved by itself.

Task detail uses a shared final-output card across providers. Claude transcript pages initially load a bounded recent window and explicitly offer earlier turns when more history is available, so a truncated initial view is visible rather than silent.

## Create tasks and move files

The new-task panel has three tabs: **Single**, **Review**, and **Conversation**.
Read each label above its control, then check the filled summary blocks before
starting. Review and Conversation show each selected participant on an accent
rail. Full-access choices also show a hazard banner; treat that banner as the
final warning that the task can make changes that are difficult to undo. In a
Conversation, open each participant's sheet to keep that participant's global
tone or choose a tone for this session only. A session-only choice does not
change the global preset.

Proton Drive is configured once in global settings. Enable it, sign in through
the official CLI, and set a remote root; browsing, imports, and uploads stay
below that root.

- When a session runs on another computer (a remote Worker), the server first
  copies its attachments into `uploads` in that Worker's data folder and gives
  the session that path. Copies stay outside the workspace and are removed after
  seven days. A Worker from before this feature must be updated; the message is
  not sent until then.
- To attach a file already in Drive, open **Attach from Proton Drive** beside
  the task prompt, browse the configured root, and pick the file. Listing a
  filename or path in the prompt cannot start a download: only that explicit
  pick calls `GET /api/proton-drive/inbox` and then
  `POST /api/proton-drive/imports`. The server downloads directly into its
  attachment storage, rather than receiving browser multipart data, so the
  90 MiB total browser upload limit does not apply (a 60,379,017-byte file has been
  verified). The file is attached only after its downloaded size and SHA-1
  match Proton's metadata.
- Remote paths are resolved to the spelling Proton actually stores. Letter-case
  or Unicode-composition differences in the requested path can therefore match
  the stored entry. If two entries differ only by letter case, Workhouse
  reports the ambiguity and refuses to guess.
- To send a completed local task artifact to Drive, choose **Upload to Proton**
  on the completed task, select a regular Workspace-relative file, and prepare
  the review. Check the displayed source path, size, SHA-256, and destination,
  then explicitly confirm the upload. Task completion never uploads by itself,
  and this integration does not create a public share link.

## PC status and build progress

The server card on Home shows CPU, RAM, and storage of the computer Workhouse runs on. It needs no connection. Switch the card and the header chip separately under **Settings → General & display → Server status**.

Connect one PC that accepts SSH under **Settings → General & display → PC status**. Its status command prints one JSON object with `host`, `uptime_sec`, `cpu`, `memory`, `gpus`, `drives`, and `network`. Home shows a PC card, and the chip in the header has its own switch. The PC is read only while one of them is on screen.

When power settings (`device-power.v1`) are saved on the server, the PC card can wake the PC or put it to sleep. The network addresses and the sleep command stay on the server and cannot be changed from the browser. Wake waits up to 3 minutes for the PC to answer. Sleep is refused while a task, a build, or another SSH connection is using the PC, or when that cannot be checked; the PC's own reason and its practice mode are shown as they are.

**Work on the PC**: turn on the 'Work on the PC' switch in the new task window or in a session's model and permission settings, and the folder is made under `~/workhouse` on the PC and its files are copied (Claude, Codex and Antigravity). Neither git nor a pairing is needed. Choose the whole workspace or one folder inside it; the number of files and their size are shown before anything is copied. Later only changed files travel, and a copy that was cancelled or cut off goes on where it stopped. A sleeping PC is woken first. When the start fails you are asked, with the reason; the server never runs the task instead by itself.

Changed files come back to the server after every request on the PC. Until then no task that writes can start in the same folder on the server or in those inside it. Other sessions of the workspace around it go on, and are told to leave the folder alone; if one changes a file there anyway, both versions are kept and you are asked, as described below. Folders that do not overlap can be on the PC at the same time. When the PC goes away, 'Folders on the PC' in settings shows when files last came back and what is left; it goes on by itself once the PC returns. If you cannot wait, press 'Open the server folder'. When the same file changed on both computers, nothing is overwritten and you choose file by file. Many deletions at once are asked about too. Replaced and deleted files are kept for 7 days and can be brought back in the same place.

A start on the PC always goes from the newest files on the server. Changes left in the PC copy outside a task are neither uploaded nor deleted: they are moved to `.workhouse/set-aside/` in the PC workspace, and the session and 'Folders on the PC' tell you so. That folder is never cleaned up by itself.

**Always on the PC**: each workspace has a switch for this, 'Always use the PC for this workspace', shown under 'Work on the PC' in the new task window and under the PC projects in the settings. Requests from the home input then go to the PC too. The server finds the folder in the text you send: a clear one starts without a question, and otherwise nothing starts until you have been asked once. Choosing the folder starts the work. A request with one of the phrases for work that stays on the server starts there and says so, unless the phrase is followed by a refusal such as "하지 마". Turn the switch off in the new task window to keep one session on the server. Sessions that are already open do not move.

**Finding the folder**: when the switch is turned on, the folder is worked out from the files the session changed, the folder names in the request and the folders used on the PC before, and it is shown with the reason. When that is not clear, candidates are shown and nothing starts until you choose.

**Project list and several folders**: under the general settings, 'Projects for work on the PC' holds names, other names, the folders to change and the folders to read, so that the first request finds its folder by name. You can also set phrases for requests that stay on the server, a button that starts in a new folder, and folders that go along with another project (cover pictures, for example). Several folders are placed on the PC as they are on the server, and only the folders to change come back. When one of them cannot be prepared, nothing starts. When the work turns out to need another folder of the same workspace, the AI can add it by itself (up to 8 folders for a task, 500 MB at a time). It begins with the newest files of the server too, and comes back with the rest. A folder that another task has on the PC, one in which a session at work on the server has already changed files, secret files, databases and the folders of services or containers (also sources they only read, and folders with a compose file) are refused with the reason. The check against sessions on the server is the same for every start on the PC. The PC Worker has to be updated for this.

**Large folders**: when more than 200 MB would be sent for the first time, backups, archives and files of 5 MB or more stay behind first; if that is not enough, pictures, sounds, videos and similar assets follow, the largest first. They are sent as a list only, and the task on the PC fetches the ones it needs. A file that was never sent is not taken for deleted. To send everything, press 'Send large files too' under 'Folders on the PC'. A task on the PC can also read other files of the same workspace. The copy is placed in `.workhouse/reference` on the PC and never comes back; files outside the workspace, links, secret files, databases and the folders of services or containers are refused. At its start a task is told which programs the PC has and lacks (Node.js, Python, a Playwright browser, a Korean font and others), and not to install anything as administrator by itself. The PC Worker has to be updated for this; an earlier Worker gets all files as before.

Not copied: `.git` (commits are made on the server), `node_modules`, build results and caches, `.workhouse`, files that look secret (their names are shown), databases, symbolic links and empty folders. The running Workhouse's own folders and Docker volumes cannot be chosen. Neither can a folder that a container (running or stopped) mounts for writing, anything inside it, or a folder that holds it; this is checked again for every copy and before every return to the server. A source folder that is mounted read-only may be moved, because the container cannot change it, and the containers that read it are named. When Docker's list cannot be checked (no permission, not running, or this server runs in a container itself) nothing is moved. Folders used by a container that was already removed are not known. A file that cannot be read is not taken for deleted: it stays on both sides and is named. The official CLI must be installed and signed in on the PC. Antigravity with Google Cloud works on the server only, because its key is not sent to the PC. For new work without a server folder, create the 'General PC workspace' in the same settings. The PC Worker must be this version or later. Update the server first, then the PC Worker; to go back, let all work on the PC return, then the PC Worker, then the server.

**Work and release folders**: starting a task that may write creates a `.workhouse/` folder in the workspace. The AI is told to put backups, extracted files, and logs in `work/<task>/`, and results such as an APK with the scripts that made them in `releases/<product>/<version>/`. The folder stays out of Git by itself and no tracked file changes. The change number on screen counts only code files changed by AI tasks; everything else is folded under 'existing files'. The artifact cleanup tab of the storage settings lists what a cleanup would remove and how much it would free. Automatic deletion is off by default. When it is on, only work folders and old releases unused for 7 days are deleted; the current and previous versions, folders of unknown origin, and files in the original folder never are. PC workspaces need a Worker version that has this feature.

Builds and file copies show the numbers their commands print. A stage without numbers shows its name, elapsed time, and last log line instead of a percentage. Your own scripts can append lines such as `@step Compile`, `@progress 3/12`, `@done`, or `@fail message` to the file in `$CLAUDEX_WORKHOUSE_PROGRESS_FILE`.

## Platform branches

- [Docker](docker.en.md)
- [Desktop Worker](desktop-worker.en.md)
- [Multi-host architecture](multi-host.en.md)
- Detailed Korean operator notes: [Synology](install/synology.md), [Linux](install/linux.md), [Windows portable server](install/windows.md) (release candidate, runs without a Worker), [Windows Worker](install/windows-worker.md), and [local network](install/local-network.md)

Next: [Introduction →](introduction.en.md)
