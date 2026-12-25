import type { FileStat } from "./folder-sync-files.js";

// A large folder starts with what the work needs first. Backups, archives and
// large files stay on the server as a list, and the task asks for the ones it
// needs. A folder of ordinary size travels whole, as before.
export const HOLD_OVER_BYTES=200*1024*1024,LARGE_BYTES=5*1024*1024,PACKED_BYTES=1024*1024;
export type HeldFile={path:string;size:number};
const PACKED=/\.(?:zip|7z|rar|tar|tgz|gz|bz2|xz|zst|iso|img|dmg|bak|old|apk|aab|ipa|exe|msi|deb|rpm|jar|dump)$/i,BACKUP=/(?:^|[/._ -])(?:backups?|bak|old|archives?|백업|보관)(?:$|[/._ -])/i;
const MEDIA=/\.(?:png|jpe?g|webp|gif|bmp|tiff?|tga|psd|xcf|kra|ai|exr|hdr|svgz|avif|heic|wav|mp3|ogg|flac|m4a|aac|mp4|mov|mkv|webm|avi|fbx|obj|glb|gltf|blend|max|stl|ttf|otf|ttc|woff2?|pdf|pptx?|bin|dat|pak|bundle|unitypackage|safetensors|ckpt|onnx|pth|gguf|npy|npz|parquet)$/i;

/** Chooses among files that were never sent. Text and code are not held for their number, only when a single file is large. */
export function holdBack(files:ReadonlyMap<string,FileStat>):Map<string,number>{
  const held=new Map<string,number>();let total=0;for(const stat of files.values())total+=stat.size;
  if(total<=HOLD_OVER_BYTES)return held;
  const media:HeldFile[]=[];
  for(const[path,{size}]of files){
    if(size>=LARGE_BYTES||size>=PACKED_BYTES&&(PACKED.test(path)||BACKUP.test(path))){held.set(path,size);total-=size;}
    else if(MEDIA.test(path))media.push({path,size});
  }
  // Still too much: the largest pictures, sounds and models wait as well.
  for(const{path,size}of media.sort((left,right)=>right.size-left.size||left.path.localeCompare(right.path))){if(total<=HOLD_OVER_BYTES)break;held.set(path,size);total-=size;}
  return held;
}
export const heldSize=(held:Iterable<HeldFile>)=>{let files=0,bytes=0;for(const{size}of held){files++;bytes+=size;}return{files,bytes};};
/** Where the held files lie, for a short text. */
export function heldPlaces(held:readonly HeldFile[],most=12){
  const places=new Map<string,{files:number;bytes:number}>();
  for(const{path,size}of held){const cut=path.lastIndexOf("/"),folder=cut<0?".":path.slice(0,cut),at=places.get(folder)??{files:0,bytes:0};at.files++;at.bytes+=size;places.set(folder,at);}
  return{places:[...places].map(([folder,value])=>({folder,...value})).sort((left,right)=>right.bytes-left.bytes).slice(0,most),more:Math.max(0,places.size-most)};
}
