import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CLAUDE_TRANSCRIPT_OUTPUT_PREVIEW_BYTES, claudeTranscriptEvents, claudeTranscriptOutput, previewTranscriptOutputs } from "../../src/server/claude-transcript.js";

const created:string[]=[];
afterEach(()=>{for(const directory of created.splice(0))fs.rmSync(directory,{recursive:true,force:true});});

function transcript(output:string){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"claudex-output-preview-"));created.push(root);
  const file=path.join(root,"session.jsonl"),at="2026-10-22T00:00:00.000Z";
  const rows=[
    {type:"user",timestamp:at,message:{content:"Run the build"}},
    {type:"assistant",timestamp:at,message:{id:"msg-1",content:[{type:"tool_use",id:"toolu_bash",name:"Bash",input:{command:"pnpm build"}},{type:"tool_use",id:"toolu_read",name:"Read",input:{file_path:"/srv/a.ts"}}]}},
    {type:"user",timestamp:at,message:{content:[{type:"tool_result",tool_use_id:"toolu_bash",content:output},{type:"tool_result",tool_use_id:"toolu_read",content:"short"}]}}
  ];
  fs.writeFileSync(file,rows.map(row=>JSON.stringify(row)).join("\n")+"\n");
  return file;
}

describe("Claude transcript output previews",()=>{
  it("ships the head and tail of long output and serves the full text by reference",()=>{
    const output=`first line\n${"한".repeat(6000)}\n✓ built in 27s`;
    const file=transcript(output);
    const events=claudeTranscriptEvents(file,"/srv").events;
    const preview=previewTranscriptOutputs(events);
    const command=preview.find(event=>event.type==="command_completed")!;
    expect(command.metadata).toMatchObject({outputPreview:true,outputBytes:Buffer.byteLength(output,"utf8"),outputRef:"toolu_bash"});
    expect(Buffer.byteLength(command.content,"utf8")).toBeLessThanOrEqual(CLAUDE_TRANSCRIPT_OUTPUT_PREVIEW_BYTES+8);
    expect(command.content.startsWith("first line")).toBe(true);
    expect(command.content.endsWith("✓ built in 27s")).toBe(true);
    expect(command.content).not.toContain("�");
    const short=preview.find(event=>event.type==="tool_completed")!;
    expect(short.content).toBe("short");expect(short.metadata?.outputPreview).toBeUndefined();
    expect(claudeTranscriptOutput(file,"/srv","toolu_bash")?.content).toBe(output);
    expect(claudeTranscriptOutput(file,"/srv","toolu_missing")).toBeNull();
  });
});
