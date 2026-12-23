import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { WorkerConfig } from "./config.js";
import { officialCliCandidates, windowsNpmBinaries, windowsProviderFileInfo, type WindowsProviderId } from "../windows/provider-discovery.js";

// Finds the Claude Code or Codex executable a Worker really runs.
//
// config.json may hold a bare name ("claude", the default for a new Worker), an
// absolute path, or an absolute path an update has since removed. A bare name
// used to be launched through PATH but checked as a file in the current
// directory, so an installed CLI was reported missing. Everything resolves here
// to one absolute path, on every use, so a CLI installed or moved later is found
// without rewriting the stored configuration.

export type BinaryDependencies = {
  environment?: NodeJS.ProcessEnv;
  homeDir?: string;
  /** WSL puts Windows folders on PATH; the npm scripts there are not Linux CLIs. */
  wsl?: boolean;
  isExecutable?: (file: string) => boolean;
  listDirectory?: (directory: string) => string[];
};
export type ResolvedBinary = { binary: string | null; searched: string[]; platform: NodeJS.Platform };

const RUNTIMES = {
  claude: { label: "Claude Code", setting: "claudeBinary", environment: "CLAUDE_BIN",
    install: (platform: NodeJS.Platform) => platform === "win32" ? "irm https://claude.ai/install.ps1 | iex" : "curl -fsSL https://claude.ai/install.sh | bash" },
  codex: { label: "Codex CLI", setting: "codexBinary", environment: "CODEX_BIN", install: () => "npm install -g @openai/codex" }
} as const;

function defaultExecutable(platform: NodeJS.Platform) {
  return (file: string) => {
    if (platform === "win32") { const info = windowsProviderFileInfo(file); return Boolean(info?.regular && !info.reparse); }
    try { if (!fs.statSync(file).isFile()) return false; fs.accessSync(file, fs.constants.X_OK); return true; } catch { return false; }
  };
}
const defaultList = (directory: string) => { try { return fs.readdirSync(directory); } catch { return []; } };

/** The folders the official installers and common package managers use. A Worker
 * started by systemd or launchd has a short PATH that contains none of them. */
function knownDirectories(home: string, list: (directory: string) => string[]) {
  const nvm = path.posix.join(home, ".nvm", "versions", "node");
  const versions = list(nvm).sort((left, right) => right.localeCompare(left, "en", { numeric: true }));
  return [
    ...[".local/bin", ".claude/local", ".npm-global/bin", ".bun/bin", ".volta/bin"].map(item => path.posix.join(home, item)),
    ...versions.map(item => path.posix.join(nvm, item, "bin")),
    "/usr/local/bin", "/opt/homebrew/bin", "/home/linuxbrew/.linuxbrew/bin", "/usr/bin"
  ];
}

export function resolveProviderBinary(config: WorkerConfig, provider: WindowsProviderId, platform: NodeJS.Platform = process.platform, dependencies: BinaryDependencies = {}): ResolvedBinary {
  const windows = platform === "win32", api = windows ? path.win32 : path.posix, runtime = RUNTIMES[provider];
  const environment = dependencies.environment ?? process.env, home = dependencies.homeDir ?? os.homedir();
  const usable = dependencies.isExecutable ?? defaultExecutable(platform), list = dependencies.listDirectory ?? defaultList;
  const configured = config[runtime.setting]?.trim() || provider, override = environment[runtime.environment]?.trim();
  const searched: string[] = [];
  const attempt = (file: string, place = file) => {
    if (!searched.includes(place)) searched.push(place);
    return usable(file);
  };
  const found = (binary: string | null): ResolvedBinary => ({ binary, searched, platform });

  // The Windows record is the path discovery last ran successfully.
  for (const file of [windows ? config.providerBinaries?.[provider]?.verifiedPath?.trim() : null, configured, override])
    if (file && api.isAbsolute(file) && attempt(file)) return found(file);

  const bare = [configured, override].filter((name): name is string => Boolean(name) && !/[\\/]/.test(name!));
  const names = [...new Set([...bare, provider].map(name => windows ? `${name.replace(/\.(?:exe|cmd|bat|ps1)$/i, "")}.exe` : name))];
  const wsl = dependencies.wsl ?? (platform === "linux" && /microsoft/i.test(os.release()));
  const onPath = (environment.PATH ?? environment.Path ?? "").split(api.delimiter).map(item => item.trim().replace(/^"(.*)"$/, "$1"))
    .filter(item => api.isAbsolute(item) && !(wsl && /^\/mnt\/[a-z](?:\/|$)/i.test(item)));
  const directories = [...new Set([...onPath, ...(windows ? [] : knownDirectories(home, list))])];
  for (const name of names) for (const directory of directories) {
    const file = api.join(directory, name);
    if (attempt(file, directory)) return found(file);
  }
  if (windows) {
    // npm installs a .cmd script, which cannot be started without a shell. The
    // real executable sits in the package beside it.
    const roaming = environment.APPDATA?.trim() || path.win32.join(home, "AppData", "Roaming");
    const npm = [...new Set([...onPath, path.win32.join(roaming, "npm")])];
    for (const file of [...officialCliCandidates(provider, environment, home), ...npm.flatMap(directory => windowsNpmBinaries(provider, directory))])
      if (usable(file)) return found(file);
    for (const directory of [path.win32.join(home, ".local", "bin"), path.win32.join(roaming, "npm")]) if (!searched.includes(directory)) searched.push(directory);
  }
  return found(null);
}

/** What a user needs to fix a missing CLI. `params` feeds the translated text in
 * the app; `message` is the English fallback. Both stay inside the size limit of
 * a Worker response. */
export function missingRuntimeFault(provider: WindowsProviderId, resolution: ResolvedBinary) {
  const runtime = RUNTIMES[provider], install = runtime.install(resolution.platform);
  // Configured paths come first and matter most; a long PATH is cut at the end.
  const places: string[] = [];
  let length = 0;
  for (const place of resolution.searched) { if (length + place.length > 170) break; places.push(place); length += place.length + 2; }
  const rest = resolution.searched.length - places.length, searched = `${places.join(", ") || "PATH"}${rest > 0 ? ` (+${rest})` : ""}`;
  return {
    message: `The ${runtime.label} runtime is not installed on this host. Searched: ${searched}. Install it with: ${install} — or set ${runtime.setting} in the Worker's config.json to its full path.`,
    params: { runtime: runtime.label, searched, install, setting: runtime.setting }
  };
}
