import crypto from "node:crypto";
import type { DeckDatabase } from "./db/client.js";
import { nameHits } from "./folder-names.js";

// What the owner calls each project of a workspace, and where its files are.
// Requests name projects, not folders. The names stay in the settings of this
// installation; nothing here knows any of them.
export const PROJECTS_SETTING_KEY="pc-projects.v1";
export type PcProject={
  id:string;name:string;aliases:string[];
  /** Folders its work changes, the main one first. Relative to the workspace. */
  folders:string[];
  /** Folders it only reads. */
  reads:string[];
  /** Older copies of its folders. They are never taken without a question. */
  copies:string[];
  /** The owner has not settled where the original is: always ask. */
  ask:boolean;
  /** Its work is about another project, for example its pictures: that one goes along for reading. */
  joins:boolean;
  /** How to begin with the newest published version in a folder of its own. Offered first when the folder is not clear. */
  fresh:PcFresh|null;
};
export type PcFresh={label:string;
  /** The new folder is called this, a dash and the day. */
  prefix:string;
  /** A script of the workspace and what it is given. */
  command:string};
export type ProjectPick={word:string|null;projectId:string|null;folder:string;at:string};
export type ProjectMemory={revision:number;projects:PcProject[];
  /** Phrases of work that has to stay on the server. */
  serverWords:string[];picks:ProjectPick[];
  /** New sessions of this workspace go to the PC unless the owner says otherwise. */
  always:boolean};
type State={version:1;workspaces:Record<string,ProjectMemory>};
const MAX_PICKS=200,ENOUGH_PICKS=2,LONG_TEXT=800,LONG_FIRST=200;
export const emptyMemory=():ProjectMemory=>({revision:0,projects:[],serverWords:[],picks:[],always:false});

/** Words requests begin with that name no project. */
const PLAIN=new Set(["이거","이것","그거","저거","여기","혹시","지금","아까","최근","최근에","다시","그리고","그럼","버그","버그수정","수정","개선","개선시안","시안","추가","삭제","확인","정리","검토","리뷰","점검","조사","라이브","배포","업데이트","업뎃","설치","이미지","그림","에셋","캐릭터","모듈","플러그인","카드","파일","폴더","코드","전체","새로","새로운","사용자","please","the","this","that","fix","add","update","make","check","review","new","ui","bug","can","you"]);
const PARTICLE=/(?:에서|에게|으로|하고|이랑|까지|부터|처럼|은|는|이|가|을|를|의|에|로|와|과|도|만|랑)$/;
/** Attached files, links and paths name things the request is not about. */
const words=(prompt:string)=>prompt.normalize("NFC").replace(/\[첨부 파일[\s\S]*$/,"").replace(/https?:\/\/\S+/g," ").replace(/(?<![\p{L}\p{N}])(?:\.{0,2}\/)?(?:[^\s/()[\]]+\/){2,}[^\s()[\]]*/gu," ");
/** The word a request begins with, when it could be the name of a project. */
export function leadingName(prompt:string){
  const first=words(prompt).trim().split(/[\s,.:!?·"'“”‘’()[\]]+/).find(Boolean)?.toLowerCase()??"",plain=first.replace(PARTICLE,""),word=first.replace(/봇$/,"")||first;
  return[...word].length<2||word.length>40||PLAIN.has(word)||PLAIN.has(plain)||PLAIN.has(first)||!/\p{L}/u.test(word)?null:word;
}
/** The same name with and without an ending. Only two requests together show which part is the ending. */
const sameWord=(left:string,right:string)=>{const[short,long]=left.length<=right.length?[left,right]:[right,left];return long.startsWith(short)&&(long===short||long.slice(short.length).replace(PARTICLE,"")==="");};
/** "Do not publish it" asks for nothing on the server. */
const NOT_ASKED=/^(?:은|는|을|를|도|까지|까지는)?(?:하지(?:는)?(?:마|말|않)|금지|말고)/;
export const staysOnServer=(prompt:string,phrases:readonly string[])=>{const text=prompt.normalize("NFC").toLowerCase().replace(/\s+/g,"");return phrases.some(phrase=>{const wanted=phrase.normalize("NFC").toLowerCase().replace(/\s+/g,"");return Boolean(wanted)&&text.split(wanted).slice(1).some(after=>!NOT_ASKED.test(after));});};
/** Every project the request names. A name inside a longer one does not count, and one name can belong to several. */
export function namedProjects(prompt:string,projects:readonly PcProject[]){
  const hits=nameHits(words(prompt),projects.flatMap(project=>[project.name,...project.aliases].map(name=>({name,value:project}))),true);
  const found=[...new Set(hits.map(hit=>hit.value))];if(found.length<2)return found;
  // A long plan can mention others in passing. Its first sentence and most of its text still say what it is about.
  const text=words(prompt).normalize("NFC").trimStart(),from=words(prompt).normalize("NFC").length-text.length,end=from+(/[\n.?!]/.exec(text.slice(0,LONG_FIRST))?.index??LONG_FIRST),first=new Set(hits.filter(hit=>hit.from<end).map(hit=>hit.value));
  if(text.length<LONG_TEXT||first.size!==1)return found;
  const [main]=first,count=(project:PcProject)=>hits.filter(hit=>hit.value===project).length;
  return found.every(project=>project===main||count(main!)>=3*count(project))?[main!]:found;
}
const meets=(left:string,right:string)=>left===right||left.startsWith(`${right}/`)||right.startsWith(`${left}/`);
/** Every folder that has to go for this work: those it changes, the main one first, and those it only reads. */
export function folderBundle(projects:readonly PcProject[],prompt:string,folder:string):{folders:string[];reads:string[]}{
  if(!folder)return{folders:[""],reads:[]};
  const owner=projects.find(project=>holds(project,folder)),whole=owner&&!owner.ask&&owner.folders[0]===folder?owner.folders:[folder];
  const helpers=namedProjects(prompt,projects).filter(project=>project.joins&&project.folders.length),helper=helpers.length===1&&!holds(helpers[0]!,folder)?helpers[0]!:null;
  const wanted=[...new Set(helper?helper.folders:whole)],folders=wanted.filter(item=>!wanted.some(other=>other!==item&&item.startsWith(`${other}/`)));
  const reads=[...new Set([...helper?[...whole,...helper.reads]:[],...owner?.reads??[]])].filter(item=>!folders.some(own=>meets(item,own)));
  return{folders,reads:reads.filter(item=>!reads.some(other=>other!==item&&item.startsWith(`${other}/`)))};
}
const holds=(project:PcProject,folder:string)=>[...project.folders,...project.copies].includes(folder);

/** What a choice of the owner teaches. One choice can be an exception; the second one makes it a rule. */
export function learnPick(memory:ProjectMemory,prompt:string,folder:string,at:string):ProjectMemory{
  if(!folder)return memory;
  const next=structuredClone(memory),named=namedProjects(prompt,next.projects).filter(project=>!project.joins),word=leadingName(prompt),owner=next.projects.find(project=>holds(project,folder));
  // Work that was named for one project and went to another: the name means both, so it is asked from now on.
  if(named.length===1&&owner&&owner!==named[0]){
    for(const name of[named[0]!.name,...named[0]!.aliases])if(namedProjects(prompt,[{...named[0]!,name,aliases:[]}]).length&&!owner.aliases.includes(name))owner.aliases.push(name);
    next.picks=[...next.picks,{word:null,projectId:owner.id,folder,at}].slice(-MAX_PICKS);return next;
  }
  const project=named.length===1?named[0]!:named.length?null:owner??null;
  next.picks=[...next.picks,{word:named.length?null:word,projectId:project?.id??null,folder,at}].slice(-MAX_PICKS);
  if(named.length===1&&project){
    const own=next.picks.filter(pick=>pick.projectId===project.id).slice(-ENOUGH_PICKS);
    if(!project.copies.includes(folder)&&own.length===ENOUGH_PICKS&&own.every(pick=>pick.folder===folder))project.folders=[folder,...project.folders.filter(item=>item!==folder)];
    return next;
  }
  if(named.length||!word)return next;
  const same=next.picks.filter(pick=>pick.word!==null&&sameWord(pick.word,word)),name=same.map(pick=>pick.word!).reduce((left,right)=>right.length<left.length?right:left,word);
  if(same.length<ENOUGH_PICKS||same.some(pick=>pick.folder!==folder&&!(project&&holds(project,pick.folder))))return next;
  if(project)project.aliases.push(name);
  else next.projects.push({id:crypto.randomUUID(),name,aliases:[],folders:[folder],reads:[],copies:[],ask:false,joins:false,fresh:null});
  return next;
}

const strings=(value:unknown)=>Array.isArray(value)?value.filter((item):item is string=>typeof item==="string"):[];
function normalize(value:unknown):State{
  const workspaces:State["workspaces"]={};
  for(const[id,item]of Object.entries((value as any)?.workspaces??{})as Array<[string,any]>)workspaces[id]={
    revision:Number(item?.revision)||0,always:item?.always===true,serverWords:strings(item?.serverWords),
    projects:(Array.isArray(item?.projects)?item.projects:[]).filter((project:any)=>typeof project?.id==="string"&&typeof project?.name==="string").map((project:any)=>({id:project.id,name:project.name,aliases:strings(project.aliases),folders:strings(project.folders),reads:strings(project.reads),copies:strings(project.copies),ask:project.ask===true,joins:project.joins===true,fresh:typeof project.fresh?.prefix==="string"&&typeof project.fresh?.command==="string"?{label:String(project.fresh.label??""),prefix:project.fresh.prefix,command:project.fresh.command}:null})),
    picks:(Array.isArray(item?.picks)?item.picks:[]).filter((pick:any)=>typeof pick?.folder==="string").slice(-MAX_PICKS)
  };
  return{version:1,workspaces};
}
export class PcProjects{
  private turn:Promise<unknown>=Promise.resolve();
  private constructor(private readonly db:Pick<DeckDatabase,"putSystemSetting">,private state:State,private readonly now:()=>string){}
  static async open(db:Pick<DeckDatabase,"getSystemSetting"|"putSystemSetting">,now=()=>new Date().toISOString()){return new PcProjects(db,normalize((await db.getSystemSetting(PROJECTS_SETTING_KEY))?.value),now);}
  of(workspaceId:string){return this.state.workspaces[workspaceId]??emptyMemory();}
  private change(workspaceId:string,make:(memory:ProjectMemory)=>ProjectMemory,step=1){
    const job=this.turn.then(async()=>{
      const before=this.of(workspaceId),after=make(before);if(after===before)return before;
      const memory={...after,revision:before.revision+step},state:State={version:1,workspaces:{...this.state.workspaces,[workspaceId]:memory}};
      await this.db.putSystemSetting(PROJECTS_SETTING_KEY,state,this.now());this.state=state;return memory;
    });
    this.turn=job.catch(()=>{});return job;
  }
  save(workspaceId:string,revision:number,value:Pick<ProjectMemory,"projects"|"serverWords">){return this.change(workspaceId,memory=>{
    if(memory.revision!==revision)throw Object.assign(new Error("The project list has changed in the meantime. Load it again."),{statusCode:409,code:"PC_PROJECTS_CHANGED"});
    return{...memory,...value};
  });}
  /** Says nothing about the list, so a list that is being edited can still be saved. */
  setAlways(workspaceId:string,always:boolean){return this.change(workspaceId,memory=>memory.always===always?memory:{...memory,always},0);}
  /** The workspaces whose new sessions go to the PC. */
  always(){return Object.entries(this.state.workspaces).filter(([,memory])=>memory.always).map(([id])=>id);}
  learn(workspaceId:string,prompt:string,folder:string){return this.change(workspaceId,memory=>learnPick(memory,prompt,folder,this.now()));}
}
