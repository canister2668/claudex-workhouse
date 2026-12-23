import path from "node:path";

// What never travels between the server and the PC. Both sides apply the same
// names, and the receiving side checks them again.
export const SYNC_CONTAINER=".workhouse";

/** Made again by a tool, or belonging to one computer. `.git` stays because its index and locks fit one folder only. */
const LEFT_FOLDERS=new Set([".git",SYNC_CONTAINER,"node_modules","__pycache__",".venv","venv",".gradle",".cache",".next",".nuxt",".svelte-kit",".parcel-cache",".turbo",".pytest_cache",".mypy_cache",".ruff_cache",".tox","coverage","dist","build","out"]);
/** Common names that mean a build result only beside the file of the tool that makes them. */
const LEFT_BESIDE:Array<{folders:string[];beside:(names:ReadonlySet<string>)=>boolean}>=[
  {folders:["Library","Temp","Obj","Logs","Builds","MemoryCaptures"],beside:names=>names.has("Assets")&&names.has("ProjectSettings")},
  {folders:["target"],beside:names=>names.has("Cargo.toml")||names.has("pom.xml")},
  {folders:["bin","obj"],beside:names=>[...names].some(name=>/\.(?:csproj|fsproj|vbproj)$/i.test(name))}
];
export const leftFolder=(name:string,siblings:ReadonlySet<string>)=>LEFT_FOLDERS.has(name)||LEFT_BESIDE.some(rule=>rule.folders.includes(name)&&rule.beside(siblings));

const EXAMPLE=/^\.env\.(?:example|sample|template|dist)$/i;
const SECRET_NAME=/^(?:\.env(?:\..*)?|.*\.env|\.npmrc|\.netrc|\.pypirc|\.git-credentials|\.htpasswd|id_(?:rsa|dsa|ecdsa|ed25519)(?:\..*)?|.*\.(?:pem|key|p8|p12|pfx|ppk|jks|keystore|bks|kdbx|mobileprovision)|(?:keystore|key|signing|secrets?)\.properties|credentials?(?:\..*)?|secrets?(?:\..*)?|service[-_]?account.*\.json|.*oauth[-_]?token.*)$/i;
const SECRET_FOLDERS=new Set([".ssh",".gnupg",".aws",".azure",".gcloud",".android",".kube",".docker","secrets",".secrets"]);
export const secretFile=(name:string)=>!EXAMPLE.test(name)&&SECRET_NAME.test(name);
export const secretFolder=(name:string)=>SECRET_FOLDERS.has(name.toLowerCase());

/** A database may be open in a running service; replacing it would break that service. */
export const databaseFile=(name:string)=>/\.(?:db|db3|sqlite|sqlite3|mdb|rdb|aof)(?:-(?:wal|shm|journal))?$/i.test(name);
const DATABASE_MARKS=["PG_VERSION","ibdata1","mongod.lock","WiredTiger","appendonlydir"];
export const databaseFolder=(names:ReadonlySet<string>)=>DATABASE_MARKS.some(name=>names.has(name));
export const dockerFolder=(folder:string)=>/(?:^|\/)(?:docker\/(?:volumes|overlay2|containers)|@docker|containerd)(?:\/|$)/.test(folder.split(path.sep).join("/"));

const MAX_PATH_BYTES=3_000;
/** A relative path with "/" that stays inside the folder and may travel. */
export function allowedPath(file:unknown):file is string{
  if(typeof file!=="string"||!file||Buffer.byteLength(file)>MAX_PATH_BYTES||/[\0\\\uFFFD]/.test(file))return false;
  const parts=file.split("/"),name=parts.at(-1)!;
  if(parts.some(part=>!part||part==="."||part===".."||Buffer.byteLength(part)>255))return false;
  return!parts.slice(0,-1).some(part=>LEFT_FOLDERS.has(part)||secretFolder(part))&&!secretFile(name)&&!databaseFile(name);
}

/** Text for a folder name that every system accepts; Korean and other letters stay. */
export function folderName(value:string){
  let name=value.normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f\u007f\uFFFD]+/g,"-").replace(/\s+/g," ").replace(/^[.\s-]+|[.\s-]+$/g,"");
  while(Buffer.byteLength(name)>120)name=name.slice(0,-1).trimEnd();
  return!name||/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(name)?`folder-${name||"1"}`:name;
}
