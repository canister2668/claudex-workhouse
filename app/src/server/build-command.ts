// A heredoc body is data, not commands. Without cutting it, writing a file that
// merely mentions "npm run build" registers as a build and leaves a card that
// never finishes.
export function commandWithoutHeredocBody(command:string){
  const match=/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/.exec(command);
  return match?command.slice(0,match.index):command;
}

// The history groups runs of "the same build". A shell line carries noise that
// does not change what was built — a directory hop in front, an output pipe or
// redirection behind — so grouping on the raw line split one build across
// several rows the moment the invocation was typed slightly differently.
export function buildCommandIdentity(command:string){
  let value=commandWithoutHeredocBody(command).replace(/\\\n/g," ").replace(/\s+/g," ").trim();
  // Drop leading directory hops.
  value=value.replace(/^(?:cd\s+[^&|;]+&&\s*)+/i,"");
  // Cut everything from the first pipe or output redirection.
  const cut=value.search(/\s(?:\||>|>>|2>|&>)/);
  if(cut>=0)value=value.slice(0,cut);
  // Keep only the segment that actually builds when several are chained.
  const segments=value.split(/\s*&&\s*/).filter(Boolean);
  const building=segments.find(segment=>isBuildCommand(segment));
  return(building??segments.at(-1)??value).trim();
}

export function isBuildCommand(command:string){
  const normalized=commandWithoutHeredocBody(command).replace(/\\\n/g," ").replace(/\s+/g," ").trim();
  if(!normalized)return false;
  const prefix=String.raw`^(?:[A-Za-z_][A-Za-z0-9_]*=\S+\s+)*(?:sudo\s+)?`;
  const patterns=[
    new RegExp(`${prefix}(?:npm|pnpm|yarn|bun)\\b[^\\n]*\\b(?:run\\s+)?build(?=\\s|$)`,"i"),
    new RegExp(`${prefix}(?:(?:npx|pnpm\\s+exec|bunx)\\s+)?(?:vite|next|nuxt|astro|svelte-kit)\\s+build(?=\\s|$)`,"i"),
    new RegExp(`${prefix}(?:(?:npx|pnpm\\s+exec)\\s+)?tsc(?:\\s+-b\\b|\\s+--build\\b)`,"i"),
    new RegExp(`${prefix}(?:docker|podman)\\s+(?:compose\\s+)?build(?=\\s|$)`,"i"),
    new RegExp(`${prefix}(?:cargo|go)\\s+build(?=\\s|$)`,"i"),
    new RegExp(`${prefix}(?:\\./)?(?:gradle|gradlew|mvn|mvnw)\\b[^\\n]*\\b(?:build|assemble|package)(?=\\s|$)`,"i"),
    new RegExp(`${prefix}cmake\\s+--build(?=\\s|$)`,"i"),
    new RegExp(`${prefix}make(?:\\s+(?:all|build|release))?(?=\\s|$)`,"i"),
  ];
  return normalized.split(/\s*(?:&&|\|\||;|\n)\s*/).some(segment=>patterns.some(pattern=>pattern.test(segment)));
}

export function buildTool(command:string){
  if(/\b(?:docker|podman)\b/i.test(command))return"Docker";
  if(/\b(?:vite)\b/i.test(command))return"Vite";
  if(/\bnext\b/i.test(command))return"Next.js";
  if(/\bnuxt\b/i.test(command))return"Nuxt";
  if(/\bastro\b/i.test(command))return"Astro";
  if(/\bsvelte-kit\b/i.test(command))return"SvelteKit";
  if(/\btsc\b/i.test(command))return"TypeScript";
  if(/\bcargo\b/i.test(command))return"Cargo";
  if(/\bgo\s+build\b/i.test(command))return"Go";
  if(/\b(?:gradle|gradlew)\b/i.test(command))return"Gradle";
  if(/\b(?:mvn|mvnw)\b/i.test(command))return"Maven";
  if(/\bcmake\b/i.test(command))return"CMake";
  if(/(?:^|[;&|]\s*)make\b/i.test(command))return"Make";
  return"Build";
}

const LOOKS_ONLY=/^(?:[A-Za-z_]\w*=\S+\s+)*(?:sudo\s+|time\s+)?(?:grep|rg|ugrep|cat|tail|head|less|ls|sed|awk|wc|git|echo|printf|rm|cp|mv|chmod|find|stat|diff|vi|vim|nano|mkdir|touch|kill|pkill|ps)\b/i;
const LONG_JOB=/(?:^|[\s/'"])(?:pc-)?build\.sh\b|\b(?:ninja|robocopy(?:\.exe)?)\s|\brsync\s+-|\s-batchmode\b|\b(?:gradle|gradlew)(?:\.bat)?\s+[^\n]*(?:build|assemble|bundle|test|lint)|\b(?:docker|podman)\s+(?:compose\s+|buildx\s+)?build\b|\b(?:pnpm|npm|yarn|bun)\s+(?:run\s+)?build\b/i;
/** Builds plus the long copies around them: what the progress bar follows. */
export function isLongJob(command:string){
  if(isBuildCommand(command))return true;
  return commandWithoutHeredocBody(command).replace(/\\\n/g," ").split(/\s*(?:&&|\|\||;|\n)\s*/).some(segment=>!LOOKS_ONLY.test(segment.trim())&&LONG_JOB.test(segment));
}
