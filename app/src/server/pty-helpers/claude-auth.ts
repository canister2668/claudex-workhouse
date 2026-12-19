import path from"node:path";
import fs from"node:fs";
import readline from"node:readline";
import{startTerminal,type TerminalFactory}from"./terminal.js";
import{extractSetupToken}from"../claude-long-lived-token.js";

/** Node port of bin/claude-auth-pty.py for hosts without a POSIX pty (Windows).
 *
 * Runs `claude auth login` in a terminal and reports only safe state events as
 * JSON lines; the parent answers with `{"type":"code","value":...}` or
 * `{"type":"cancel"}`. Raw terminal output and the submitted code never leave
 * this process, exactly as with the Python helper, so the web UI's paste-the-
 * code login works on Windows too (including from another device).
 *
 * Mode "setup-token" runs `claude setup-token`; on success the issued token
 * is reported once as `helper/token` (stdout is a private pipe to the server),
 * and nothing else from the screen leaves this process. */

const URL_PATTERN=/https:\/\/[^\s\x00-\x20<>"']{1,2048}/g;
const CODE_PROMPT=/(?:paste|enter|input)[^\r\n]{0,80}(?:code|token)|(?:code|token)[^\r\n]{0,80}(?:paste|enter|input)/i;
const CODE_FORMAT=/^[A-Za-z0-9._~+/=:#-]+$/;
const TIMEOUT_MS=300_000;
const COMMANDS:Record<string,string[]>={subscription:["auth","login"],console:["auth","login","--console"],sso:["auth","login","--sso"],"setup-token":["setup-token"]};
const VALIDITY=/valid for (?:less than a day|(?:\d{1,4}|an?|one) (?:year|month|week|day)s?)/i;
const TOKEN_EXIT_GRACE_MS=5000;

type Emit=(event:string,values?:Record<string,unknown>)=>void;
export type AuthInput={onMessage(listener:(message:any)=>void):void;onClose(listener:()=>void):void};

export async function runClaudeAuth(input:{binary:string;cwd:string;mode:string;attemptId:string;marker:string;emit:Emit;messages:AuthInput;terminal?:TerminalFactory;timeoutMs?:number}){
  if(!(input.mode in COMMANDS))throw new Error("unsupported login mode");
  if(!path.isAbsolute(input.binary)||!fs.statSync(input.cwd,{throwIfNoEntry:false})?.isDirectory())throw new Error("invalid runtime or working directory");
  const env={...process.env,DISABLE_AUTOUPDATER:"1",NO_COLOR:"1",TERM:"xterm-256color"};
  // Wide enough that an authorization URL is never wrapped by the terminal.
  const terminal=(input.terminal??startTerminal)({binary:input.binary,args:COMMANDS[input.mode],cwd:input.cwd,env,cols:1000,rows:50});
  let cancelled=false,codeRequired=false,codeSubmitted=false;const seen=new Set<string>();
  input.messages.onClose(()=>{cancelled=true;});
  input.messages.onMessage(message=>{
    if(message?.type==="cancel"){cancelled=true;return;}
    if(message?.type==="code"&&!codeSubmitted){
      const value=message.value;
      if(typeof value==="string"&&value.length>=1&&value.length<=512&&CODE_FORMAT.test(value)){
        terminal.write(`${value}\r`);codeSubmitted=true;message.value="";input.emit("helper/verifying");
      }
    }
  });
  input.emit("helper/start",{attemptId:input.attemptId,marker:input.marker,uid:process.getuid?.()??null,gid:process.getgid?.()??null,home:process.env.HOME??""});
  const started=Date.now(),limit=input.timeoutMs??TIMEOUT_MS,setupToken=input.mode==="setup-token";let previous="",tokenSeenAt:number|null=null;
  const finishSetupToken=(exitCode:number)=>{
    const text=terminal.text(),token=codeSubmitted?extractSetupToken(text):null;
    // Never echo the screen on failure: it may hold a partial secret.
    if(!token){input.emit(codeSubmitted?"helper/failed":"helper/exit",codeSubmitted?{category:"token_not_found"}:{exitCode});return;}
    input.emit("helper/token",{token,validFor:VALIDITY.exec(text.replace(/\s+/g," "))?.[0]??""});
    input.emit("helper/exit",{exitCode:0});
  };
  try{
    for(;;){
      if(cancelled){input.emit("helper/cancelled");return;}
      if(Date.now()-started>=limit){input.emit("helper/timeout");return;}
      await terminal.settle(200);
      const text=terminal.text().replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,"");
      // A pseudo console paints a long line in several frames, so a URL can be
      // on screen only in part. Read URLs only once the screen has held still
      // for a whole settle period; a partial URL is never reported.
      const stable=text===previous;previous=text;
      // The code prompt is read on the same settled screen, after its URL, so
      // the web UI always has the link before it asks for the code.
      if(stable||terminal.closed){
        for(const match of text.matchAll(URL_PATTERN)){
          const candidate=match[0].replace(/[.,);\]]+$/,"");
          if(!seen.has(candidate)){seen.add(candidate);input.emit("helper/url",{url:candidate});}
        }
        if(!codeRequired&&CODE_PROMPT.test(text)){codeRequired=true;input.emit("helper/code-required");}
      }
      if(setupToken&&codeSubmitted&&tokenSeenAt===null&&extractSetupToken(text))tokenSeenAt=Date.now();
      // The token is on screen; a CLI that waits for a keypress is done.
      if(tokenSeenAt!==null&&!terminal.closed&&Date.now()-tokenSeenAt>=TOKEN_EXIT_GRACE_MS){finishSetupToken(0);return;}
      if(terminal.closed){const code=await terminal.exit,exitCode=typeof code==="number"?code:1;if(setupToken){finishSetupToken(exitCode);return;}input.emit("helper/exit",{exitCode});return;}
    }
  }finally{terminal.kill();}
}

/** stdin JSON lines as an AuthInput. */
export function stdinMessages(stream:NodeJS.ReadableStream=process.stdin):AuthInput{
  const lines=readline.createInterface({input:stream});
  return{
    onMessage:listener=>lines.on("line",line=>{if(line.length>4096)return;try{listener(JSON.parse(line));}catch{}}),
    onClose:listener=>lines.on("close",listener)
  };
}
