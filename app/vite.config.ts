import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

// Service worker removed on purpose (2026-07-12): the precaching SW caused
// three stale-shell incidents in one day (pinned CSP headers, deploy-gap blank
// screens, a wedged tablet). The shell is served with no-cache headers so it
// is always fresh without one; public/sw.js is a kill-switch that cleans up
// any client still running the old worker. PWA installability is kept via the
// static manifest link in index.html.
const buildStamp = () => ({
  name: "deck-build-stamp",
  transformIndexHtml(html: string) {
    return html.replace("</head>", `  <meta name="deck-build" content="${new Date().toISOString()}" />\n</head>`);
  }
});

// Import only the requested icons. Following the barrel forces Svelte to
// compile the entire library before tree shaking, even on small builds.
function lucideImports(){
  const dist=path.dirname(createRequire(import.meta.url).resolve("@lucide/svelte"));
  const paths=new Map<string,string>();
  for(const index of ["icons/index.js","aliases/aliases.js"]){
    const exports=readFileSync(path.join(dist,index),"utf8");
    for(const [,name,file] of exports.matchAll(/default as (\w+)\s*}\s*from ['"](?:\.\/|\.\.\/icons\/)([\w-]+)\.(?:svelte|js)['"]/g)){
      paths.set(name,file);
    }
  }
  return {
    name:"workhouse-lucide-imports",
    apply:"build" as const,
    enforce:"pre" as const,
    transform(code:string,id:string){
      if(!id.endsWith(".svelte")||!code.includes("@lucide/svelte"))return;
      return code.replace(/^([ \t]*)import\s*\{([^{}]+)\}\s*from\s*["']@lucide\/svelte["'];?/gm,(original,indent:string,list:string)=>{
        const imports=[];
        for(const spec of list.split(",").map(item=>item.trim()).filter(Boolean)){
          const [name,local=name]=spec.split(/\s+as\s+/);
          const file=paths.get(name);
          if(!file)return original;
          imports.push(indent+`import ${local} from "@lucide/svelte/icons/${file}";`);
        }
        return imports.join("\n");
      });
    }
  };
}

export default defineConfig({
  plugins: [
    lucideImports(),
    svelte(),
    buildStamp()
  ],
  // emptyOutDir off on purpose: clients holding the previous shell still fetch
  // the previous hashed assets during the deploy window; wiping them caused
  // transient blank screens. scripts/prune-dist.mjs removes stale hashes instead.
  build: { outDir: "dist", emptyOutDir: false, sourcemap: false, reportCompressedSize: false,
    // Keep shared initial dependencies together instead of starting a network
    // request per icon when settings pages become separate async entries.
    rolldownOptions:{output:{codeSplitting:{groups:[
      {name:"shared",tags:["$initial"],minShareCount:2}
    ]}}}
  },
  test: {
    // The Node 26 storage getter shadows happy-dom and returns undefined
    // without a storage file. Browser tests need the per-window implementation.
    execArgv:process.allowedNodeEnvironmentFlags.has("--no-experimental-webstorage")?["--no-experimental-webstorage"]:[],
    exclude: ["tests/e2e/**", "node_modules/**", "dist/**"],
    environmentOptions:{happyDOM:{settings:{disableCSSFileLoading:true,disableIframePageLoading:true,disableJavaScriptEvaluation:true}}},
  },
  server: { host: "127.0.0.1", port: 5173 }
});
