#!/usr/bin/env node
// Stands for claude, codex and agy, chosen by the name it is called with. A
// request "WRITE <name>" makes that file in the working folder; "WAIT" lasts
// until a file called "go" lies beside this one; "TOOL <name> <json> END" uses a
// tool of the server and notes the answer (claude only). Every turn is noted there too.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const here=path.dirname(fs.realpathSync(process.argv[1])),name=path.basename(process.argv[1]),args=process.argv.slice(2),out=value=>process.stdout.write(`${JSON.stringify(value)}\n`);
const after=flag=>args.includes(flag)?args[args.indexOf(flag)+1]:null;
async function turn(prompt,session,resumed,cwd=process.cwd()){
  fs.appendFileSync(path.join(here,"calls.jsonl"),`${JSON.stringify({name,cwd,resumed,session,prompt})}\n`);
  const last=prompt.slice(prompt.lastIndexOf("[CURRENT USER REQUEST]")+1);
  if(last.includes("WAIT"))while(!fs.existsSync(path.join(here,"go")))await new Promise(resolve=>setTimeout(resolve,50));
  const answers=[],config=args.includes("--mcp-config")?JSON.parse(after("--mcp-config").replace(/\$\{(\w+)\}/g,(_,key)=>process.env[key]??"")).mcpServers["claudex-workhouse"]:null;
  for(const [,tool,input] of last.matchAll(/TOOL (\S+) (\{.*?\}) END/g)){
    if(!config){answers.push({error:"no tools"});continue;}
    const value=await(await fetch(config.url,{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream",...config.headers},body:JSON.stringify({jsonrpc:"2.0",id:answers.length+1,method:"tools/call",params:{name:tool,arguments:JSON.parse(input)}})})).json(),text=value.result?.content?.[0]?.text??"";
    answers.push(value.error||value.result?.isError?{error:value.error?.message??text}:JSON.parse(text));
  }
  if(answers.length)fs.writeFileSync(path.join(here,"answers.json"),JSON.stringify(answers));
  const file=/WRITE (\S+)/.exec(last)?.[1];if(file)fs.writeFileSync(path.join(cwd,file),`${name} wrote ${file}`);
  return`${name} answered ${file??"nothing"}`;
}
if(args.includes("--version")){console.log(name==="claude"?"2.1.355 (Claude Code)":name==="codex"?"codex-cli 0.180.0":"1.6.3");process.exit(0);}
if(name==="claude"){
  if(args[0]==="auth"){out({loggedIn:true});process.exit(0);}
  if(!args.includes("-p"))process.exit(0);
  const session=after("--resume")??after("--session-id")??crypto.randomUUID();out({type:"system",subtype:"init",session_id:session,model:"fake",tools:[]});
  const text=await turn(args.at(-1),session,args.includes("--resume"));
  out({type:"assistant",session_id:session,message:{id:crypto.randomUUID(),role:"assistant",model:"fake",content:[{type:"text",text}],usage:{input_tokens:1,output_tokens:1}}});
  out({type:"result",subtype:"success",is_error:false,session_id:session,result:text,usage:{input_tokens:1,output_tokens:1}});
}else if(name==="agy"){
  if(args[0]==="login"){console.log("Signed in");process.exit(0);}
  if(args[0]==="models"){console.log("gemini-3.8-pro");process.exit(0);}
  if(!args.includes("--print"))process.exit(0);
  const session=after("--conversation")??crypto.randomUUID();out({event:"init",conversation_id:session});
  const text=await turn(after("--print"),session,args.includes("--conversation"));
  out({event:"step_update",conversation_id:session,step_update:{step_index:1,step_type:"response",state:"DONE",text}});out({event:"result",conversation_id:session,result:{status:"SUCCESS",response:text,text,num_turns:1}});
}else{
  if(args[0]==="login"){console.log("Logged in using ChatGPT");process.exit(0);}
  if(!args.includes("app-server"))process.exit(0);
  let threadId=null,cwd=process.cwd(),resumed=false;
  for await(const line of readline.createInterface({input:process.stdin})){
    let message;try{message=JSON.parse(line);}catch{continue;}
    if(message.id===undefined)continue;
    const params=message.params??{},answer=result=>out({id:message.id,result});
    if(message.method==="thread/start"||message.method==="thread/resume"){resumed=message.method==="thread/resume";threadId=params.threadId??crypto.randomUUID();cwd=params.cwd??cwd;answer({thread:{id:threadId,turns:[],cwd,preview:"",status:{type:"idle"}},model:"fake",cwd});}
    else if(message.method==="turn/start"){
      const id=crypto.randomUUID(),prompt=(params.input??[]).map(item=>item.text??"").join("\n");answer({turn:{id,status:"inProgress",items:[]}});out({method:"turn/started",params:{threadId,turn:{id,status:"inProgress",items:[]}}});
      const text=await turn(prompt,threadId,resumed,params.cwd??cwd);
      out({method:"item/completed",params:{threadId,turnId:id,item:{id:"item",type:"agentMessage",text}}});out({method:"turn/completed",params:{threadId,turn:{id,status:"completed",items:[{id:"item",type:"agentMessage",text}]}}});
    }else if(message.method==="account/read")answer({account:{type:"chatgpt",email:"x@example.invalid",planType:"plus"},requiresOpenaiAuth:true});
    else if(message.method==="permissionProfile/list")answer({data:[":read-only",":workspace",":danger-full-access"].map(id=>({id,description:null,allowed:true})),nextCursor:null});
    else if(message.method==="thread/list")answer({data:[],nextCursor:null});
    else if(message.method==="model/list")answer({data:[{id:"fake",model:"fake",displayName:"Fake",description:"",hidden:false,isDefault:true,supportedReasoningEfforts:[{reasoningEffort:"medium",description:""}],defaultReasoningEffort:"medium",serviceTiers:[],inputModalities:["text"]}],nextCursor:null});
    else if(message.method==="thread/read")answer({thread:{id:params.threadId,turns:[],status:{type:"idle"},preview:""}});
    else if(message.method==="thread/turns/list")answer({data:[],nextCursor:null});
    else answer({data:[],nextCursor:null});
  }
}
