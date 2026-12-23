import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {afterEach,describe,expect,it} from "vitest";
import {abnormalWorkerExit,latestActivityAt,workerProcessAlive,workerStateFileMtime,workspaceChangeAt} from "../../src/server/task-activity";
import {activityAgeLabel,latestActivityMs,lastEventMs,normalizeStallMinutes,stallNoticeVisible,stopNeedsActiveConfirmation} from "../../src/web/task-activity";

const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
const temp=()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),"task-activity-"));roots.push(root);return root;};

describe("server task activity",()=>{
  it("checks worker identity by start time and command marker",()=>{
    const proc=temp();
    fs.mkdirSync(path.join(proc,"42"));
    // Field 22 (start time) follows a command name that contains spaces.
    fs.writeFileSync(path.join(proc,"42","stat"),"42 (node worker) S 1 42 42 0 -1 0 0 0 0 0 0 0 0 0 20 0 1 0 98765 0 0");
    fs.writeFileSync(path.join(proc,"42","cmdline"),"node\0antigravity-worker.js\0claudex-workhouse-antigravity:abc\0");
    expect(workerProcessAlive({pid:42,processStart:"98765",commandMarker:"claudex-workhouse-antigravity:abc"},proc)).toBe(true);
    expect(workerProcessAlive({pid:42,processStart:"11111",commandMarker:"claudex-workhouse-antigravity:abc"},proc)).toBe(false);
    expect(workerProcessAlive({pid:42,processStart:"98765",commandMarker:"other-marker"},proc)).toBe(false);
    expect(workerProcessAlive({pid:43,processStart:"98765"},proc)).toBe(false);
    expect(workerProcessAlive({pid:null,processStart:null},proc)).toBeNull();
    expect(workerProcessAlive({pid:42,processStart:"98765",executionHostId:"remote-1"},proc)).toBeNull();
  });
  it("reports an abnormal exit only for a lost process",()=>{
    expect(abnormalWorkerExit({processAlive:false,refreshedStatus:"running"})).toBe(true);
    expect(abnormalWorkerExit({processAlive:false,refreshedStatus:"completed"})).toBe(false);
    expect(abnormalWorkerExit({processAlive:false,refreshedStatus:"failed"})).toBe(false);
    expect(abnormalWorkerExit({processAlive:null,refreshedStatus:"stopped",interruptionCause:"worker-process-lost"})).toBe(true);
    expect(abnormalWorkerExit({processAlive:true,refreshedStatus:"running"})).toBe(false);
  });
  it("takes the newest of events, worker output and workspace changes",async()=>{
    expect(latestActivityAt({providerEventAt:"2026-12-17T04:00:00.000Z",outputAt:"2026-12-17T04:02:00.000Z",workspaceChangeAt:null})).toBe("2026-12-17T04:02:00.000Z");
    expect(latestActivityAt({providerEventAt:null,outputAt:null,workspaceChangeAt:null})).toBeNull();
    const data=temp();fs.mkdirSync(path.join(data,"antigravity-jobs"));
    fs.writeFileSync(path.join(data,"antigravity-jobs","antigravity_t1.json"),"{}");
    expect(workerStateFileMtime(data,"antigravity","antigravity:t1")).toMatch(/^\d{4}-/);
    expect(workerStateFileMtime(data,"antigravity","antigravity:missing")).toBeNull();
    // A non-Git tree falls back to a bounded scan that skips dependency folders.
    const workspace=temp();fs.mkdirSync(path.join(workspace,"src"));fs.mkdirSync(path.join(workspace,"node_modules"));
    const old=new Date("2026-01-01T00:00:00Z"),recent=new Date("2026-12-01T00:00:00Z"),ignored=new Date("2026-12-10T00:00:00Z");
    fs.writeFileSync(path.join(workspace,"src","a.ts"),"x");fs.utimesSync(path.join(workspace,"src","a.ts"),recent,recent);
    fs.writeFileSync(path.join(workspace,"README.md"),"x");fs.utimesSync(path.join(workspace,"README.md"),old,old);
    fs.writeFileSync(path.join(workspace,"node_modules","dep.js"),"x");fs.utimesSync(path.join(workspace,"node_modules","dep.js"),ignored,ignored);
    expect(await workspaceChangeAt(workspace)).toBe(recent.toISOString());
    expect(await workspaceChangeAt(null)).toBeNull();
  });
});

describe("workspace change time from Git",()=>{
  const git=(cwd:string,...args:string[])=>execFileSync("git",args,{cwd,stdio:"pipe",env:{...process.env,GIT_AUTHOR_NAME:"t",GIT_AUTHOR_EMAIL:"t@example.invalid",GIT_COMMITTER_NAME:"t",GIT_COMMITTER_EMAIL:"t@example.invalid",GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:os.devNull}});
  const touch=(root:string,file:string,iso:string)=>{const full=path.join(root,file);fs.mkdirSync(path.dirname(full),{recursive:true});fs.writeFileSync(full,"x");const time=new Date(iso);fs.utimesSync(full,time,time);};
  const repository=()=>{const root=temp();git(root,"init","-q");touch(root,"pkg/src/a.ts","2026-03-01T00:00:00.000Z");touch(root,"top.txt","2026-02-01T00:00:00.000Z");git(root,"add",".");git(root,"commit","-qm","init");return root;};
  it("resolves changed paths of a subdirectory against the repository top level",async()=>{
    const root=repository();
    touch(root,"pkg/src/b.ts","2026-05-01T00:00:00.000Z");
    // A newer change outside the task directory does not count.
    touch(root,"elsewhere.txt","2026-09-01T00:00:00.000Z");
    expect(await workspaceChangeAt(path.join(root,"pkg"))).toBe("2026-05-01T00:00:00.000Z");
  });
  it("falls back to a scan when Git reports no changes",async()=>{
    const root=repository();
    expect(await workspaceChangeAt(path.join(root,"pkg"))).toBe("2026-03-01T00:00:00.000Z");
  });
  it("falls back to a scan inside an ignored directory",async()=>{
    const root=repository();
    fs.writeFileSync(path.join(root,".gitignore"),"scratch/\n");git(root,"add",".gitignore");git(root,"commit","-qm","ignore");
    touch(root,"scratch/out.txt","2026-04-01T00:00:00.000Z");
    expect(await workspaceChangeAt(path.join(root,"scratch"))).toBe("2026-04-01T00:00:00.000Z");
  });
});

describe("web task activity",()=>{
  it("formats the last-activity age",()=>{
    expect(activityAgeLabel(8_400)).toEqual({key:"activity.lastSeconds",params:{seconds:8}});
    expect(activityAgeLabel(192_000)).toEqual({key:"activity.lastMinutes",params:{minutes:3,seconds:12}});
    expect(activityAgeLabel(3_900_000)).toEqual({key:"activity.lastHours",params:{hours:1,minutes:5}});
  });
  it("combines clocks and finds the newest event timestamp",()=>{
    expect(latestActivityMs("2026-12-17T04:00:00.000Z",Date.parse("2026-12-17T04:01:00.000Z"),null,undefined)).toBe(Date.parse("2026-12-17T04:01:00.000Z"));
    expect(latestActivityMs(null,undefined)).toBeUndefined();
    expect(lastEventMs([{timestamp:"2026-12-17T04:00:00.000Z"},{timestamp:null}])).toBe(Date.parse("2026-12-17T04:00:00.000Z"));
  });
  it("shows the no-response notice after the threshold and honours keep-waiting",()=>{
    const now=Date.parse("2026-12-17T04:10:00.000Z"),threshold=180_000;
    expect(stallNoticeVisible({busy:true,now,lastActivityMs:now-179_000,thresholdMs:threshold})).toBe(false);
    expect(stallNoticeVisible({busy:true,now,lastActivityMs:now-181_000,thresholdMs:threshold})).toBe(true);
    expect(stallNoticeVisible({busy:false,now,lastActivityMs:now-181_000,thresholdMs:threshold})).toBe(false);
    expect(stallNoticeVisible({busy:true,now,lastActivityMs:now-181_000,thresholdMs:threshold,snoozedUntil:now+60_000})).toBe(false);
    expect(stallNoticeVisible({busy:true,now,lastActivityMs:now-400_000,thresholdMs:threshold,snoozedUntil:now-1})).toBe(true);
    expect(normalizeStallMinutes("5")).toBe(5);
    expect(normalizeStallMinutes("7")).toBe(3);
  });
  it("asks for extra confirmation when stopping recently active work",()=>{
    const now=1_000_000;
    expect(stopNeedsActiveConfirmation(now-30_000,now)).toBe(true);
    expect(stopNeedsActiveConfirmation(now-61_000,now)).toBe(false);
    expect(stopNeedsActiveConfirmation(undefined,now)).toBe(false);
  });
});
