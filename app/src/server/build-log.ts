import { sanitizeSensitiveText } from "./sensitive-data.js";

export type BuildStageState="done"|"now"|"next"|"failed";
export type BuildStage={key:string;label:string|null;state:BuildStageState;durationMs:number|null};
type Stage={key:string;label:string|null;startedAt:number|null;spentMs:number};

const UNITY_PLAN=["prepare","il2cpp","compile","package","sign"];
const clean=(line:string)=>line.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g,"").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,"").trim();
const shown=(line:string)=>sanitizeSensitiveText(line).slice(0,240);
const ERROR_LINE=/(?:^|[\s:])(?:fatal\s+)?error(?:\s+[A-Z]{1,4}\d+)?\s*(?::|\[)|^FAILED:|^FAILURE:|^ERROR\b|^e: /i;
const NOT_AN_ERROR=/\b0 errors?\b|\berrors?:\s*0\b|warning/i;

/**
 * Reads build output as it arrives. It only repeats numbers the log itself
 * prints; a stage without numbers has no percentage.
 */
export class BuildLogParser{
  title:string|null=null;
  host:string|null=null;
  detail:string|null=null;
  latestLine="";
  errorLine:string|null=null;
  outcome:"completed"|"failed"|null=null;
  current:number|null=null;
  total:number|null=null;
  percent:number|null=null;
  private stages:Stage[]=[];
  private planned:string[]=[];
  private active:Stage|null=null;
  private remainder="";
  private unity:boolean;
  constructor(private command=""){this.unity=/-batchmode\b/i.test(command);if(this.unity)this.plan(UNITY_PLAN);}

  feed(text:string,at:number){
    const lines=(this.remainder+text).split(/\r\n|\n|\r/);
    this.remainder=(lines.pop()??"").slice(-4096);
    for(const line of lines)this.line(clean(line.length>4096?line.slice(0,4096):line),at);
  }
  /** The last line may never get its line break. */
  end(at:number){const rest=this.remainder;this.remainder="";if(rest)this.line(clean(rest),at);if(this.active)this.leave(at);}

  view(at:number,status:"running"|"completed"|"failed"){
    const rows=this.stages.map(stage=>{
      const now=stage===this.active,spent=stage.spentMs+(now&&stage.startedAt!==null?Math.max(0,at-stage.startedAt):0);
      const state:BuildStageState=status==="completed"?"done":now?status==="failed"?"failed":"now":stage.startedAt!==null||stage.spentMs>0?"done":"next";
      return{key:stage.key,label:stage.label,state,durationMs:state==="next"?null:spent};
    });
    // Planned stages that never ran are not reported as finished work.
    return status==="running"?rows:rows.filter(row=>row.durationMs!==null&&(row.state==="failed"||row.durationMs>0||this.stages.length===1));
  }

  private plan(names:string[],labels=false){
    this.planned=names;
    this.stages=names.map(name=>this.stages.find(stage=>stage.key===name)??{key:name,label:labels?name:null,startedAt:null,spentMs:0});
  }
  private leave(at:number){const stage=this.active;if(stage?.startedAt!=null)stage.spentMs+=Math.max(1,at-stage.startedAt);if(stage)stage.startedAt=null;}
  private enter(key:string,at:number,label:string|null=null){
    if(this.active?.key===key)return;
    this.leave(at);
    let stage=this.stages.find(item=>item.key===key);
    if(!stage){stage={key,label,startedAt:null,spentMs:0};if(this.stages.length<12)this.stages.push(stage);else this.stages[11]=stage;}
    // A step the plan placed before this one ran without saying so.
    const index=this.planned.indexOf(key);
    for(const earlier of this.planned.slice(0,Math.max(0,index))){const item=this.stages.find(row=>row.key===earlier);if(item&&!item.spentMs)item.spentMs=1;}
    stage.startedAt=at;this.active=stage;this.current=this.total=this.percent=null;this.detail=null;
  }
  private count(current:number,total:number){if(total<1||current<0||current>total)return;this.current=current;this.total=total;this.percent=Math.floor(current/total*100);}
  private percentOnly(value:number){if(value<0||value>100)return;this.current=this.total=null;this.percent=Math.floor(value);}

  private line(line:string,at:number){
    if(!line)return;
    if(line.startsWith("@")&&this.directive(line,at))return;
    let match:RegExpExecArray|null;
    if((match=/^\[\s*(\d+)\/(\d+)[^\]]*\]\s*(.*)$/.exec(line))){
      const rest=match[3]??"";
      this.enter(rest.startsWith("[")?"test":this.unity&&/il2cpp(?:\.exe|_codegen|\.dll)|IL2CPP_CodeGen/i.test(rest)?"il2cpp":"compile",at);this.count(Number(match[1]),Number(match[2]));
    }else if((match=/^#\d+\s+\[(?:[^\]]*?\s)?(\d+)\/(\d+)\]/.exec(line)??/^Step (\d+)\/(\d+)\s*:/.exec(line))){this.enter("image",at);this.count(Number(match[1]),Number(match[2]));}
    else if((match=/(\d{1,3})%\s+(?:EXECUTING|CONFIGURING|INITIALIZING|WAITING)\b/.exec(line))){this.enter(this.unity?"package":"gradle",at);this.percentOnly(Number(match[1]));}
    else if((match=/^> Task (:\S+)/.exec(line))){
      this.enter(this.unity?(/sign/i.test(match[1])?"sign":"package"):"gradle",at);this.detail=shown(match[1]);
    }else if((match=/^[\d,.]+[KMGT]?\s+(\d{1,3})%\s+[\d.,]+\s*[kKMGT]?B\/s/.exec(line))){this.enter("transfer",at);this.percentOnly(Number(match[1]));}
    else if(/\brobocopy/i.test(this.command)&&(match=/^(\d{1,3}(?:\.\d+)?)%$/.exec(line))){this.enter("transfer",at);this.percentOnly(Number(match[1]));}
    else if((match=/^\[\s*(\d{1,3})%\]\s/.exec(line))){this.enter("compile",at);this.percentOnly(Number(match[1]));}
    else if((match=/^Building \[[=> ]*\]\s*(\d+)\/(\d+)/.exec(line))){this.enter("compile",at);this.count(Number(match[1]),Number(match[2]));}
    else if(/^(?:vite v\d|transforming|rendering chunks)/i.test(line))this.enter("bundle",at);
    else if(this.unity||/^(?:Unity Editor version:|\[Licensing::)/.test(line)){
      if(!this.unity){this.unity=true;this.plan(UNITY_PLAN);}
      if(/\b(?:apksigner|zipalign|jarsigner)\b/i.test(line))this.enter("sign",at);
      else if(/^(?:Starting:|Building).*il2cpp|UnityLinker|il2cpp(?:\.exe|\.dll)\b/i.test(line))this.enter("il2cpp",at);
      else if(!this.active)this.enter("prepare",at);
    }
    if((match=/\bexit=(\d+) in \d+s on (\S+)/.exec(line))){this.host=match[2];}
    if(this.errorLine===null&&ERROR_LINE.test(line)&&!NOT_AN_ERROR.test(line))this.errorLine=shown(line);
    this.latestLine=shown(line);
  }

  /** The format documented in AGENTS.md for tools that print no progress. */
  private directive(line:string,at:number){
    const match=/^@(title|host|steps|step|progress|done|fail)\b\s*(.*)$/.exec(line);if(!match)return false;
    const value=shown(match[2]!.trim());
    switch(match[1]){
      case"title":this.title=value.slice(0,80)||null;break;
      case"host":this.host=value.slice(0,40)||null;break;
      case"steps":{const names=[...new Set(value.split("|").map(item=>item.trim().slice(0,40)).filter(Boolean))].slice(0,12);if(names.length){this.stages=[];this.active=null;this.plan(names,true);}break;}
      case"step":{const name=value.slice(0,40);if(name)this.enter(name,at,name);break;}
      case"progress":{
        const count=/^(\d+)\s*\/\s*(\d+)\s*(.*)$/.exec(value),percent=/^(\d{1,3})\s*%\s*(.*)$/.exec(value);
        if(!count&&!percent)break;
        if(!this.active)this.enter("work",at);
        if(count)this.count(Number(count[1]),Number(count[2]));else this.percentOnly(Number(percent![1]));
        const note=(count?count[3]:percent![2])?.trim();if(note)this.latestLine=note;break;
      }
      case"done":this.outcome="completed";break;
      case"fail":this.outcome="failed";if(value)this.errorLine=value;break;
    }
    return true;
  }
}
