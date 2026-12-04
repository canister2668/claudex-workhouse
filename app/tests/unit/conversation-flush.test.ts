// @vitest-environment happy-dom
import {afterEach,expect,it,vi} from "vitest";
import DOMPurify from "dompurify";
import {latestUpdate} from "../../src/web/latest-update";
import {cardMarkdownRenderer} from "../../src/web/markdown";
import {deriveTaskLiveness} from "../../src/web/liveness";
import {taskOutcomeSummary} from "../../src/web/task-outcome";

afterEach(()=>{vi.restoreAllMocks();vi.useRealTimers();});

it("publishes the latest markdown after 200ms, bypasses the LRU, and settles immediately",()=>{
  vi.useFakeTimers();
  const sanitize=vi.spyOn(DOMPurify,"sanitize");
  let html="";
  const renderer=cardMarkdownRenderer(value=>html=value);
  const render=(body:string,live:boolean)=>renderer.render(body,{},live);
  render("first",true);
  render("intermediate",true);
  render("latest",true);
  expect(html).toContain("first");
  vi.advanceTimersByTime(200);
  expect(html).toContain("latest");
  render("pending",true);
  render("latest",false);
  render("latest",false);
  vi.advanceTimersByTime(200);
  expect(html).toContain("latest");
  expect(sanitize).toHaveBeenCalledTimes(3);
});

it("derives the same liveness from the newest snapshot at the trailing edge",()=>{
  vi.useFakeTimers();
  const options={taskId:"one",provider:"codex" as const},rows=[{type:"command_completed" as const,content:"ok"}];
  const updates=latestUpdate(500);
  let state=deriveTaskLiveness([],options);
  updates.schedule(()=>{},true);
  updates.schedule(()=>state=deriveTaskLiveness(rows,options));
  vi.advanceTimersByTime(500);
  expect(state).toEqual(deriveTaskLiveness(rows,options));
});

it("shares event evidence while preserving each task's headline and failure",()=>{
  const rows=[{type:"file_write",metadata:{path:"a.ts"}}];
  const task={status:"completed",result:"Done."};
  const completed=taskOutcomeSummary(task,rows);
  expect(taskOutcomeSummary(task,rows)).toBe(completed);
  const failed=taskOutcomeSummary({status:"failed",error:"timeout"},rows);
  expect(failed.files).toBe(completed.files);
  expect(failed).toEqual(taskOutcomeSummary({status:"failed",error:"timeout"},[...rows]));
  expect(failed.failure).toBeTruthy();
  expect(completed.headline).toBe("Done.");
});
