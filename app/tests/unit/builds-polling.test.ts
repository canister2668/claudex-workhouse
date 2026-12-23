import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {followBuilds,noticeBuildCommand,stopBuilds} from "../../src/web/builds";
import {resetPollingPause} from "../../src/web/polling";

const running={taskId:"t",status:"running",stages:[]},finished=()=>({taskId:"t",status:"completed",stages:[],finishedAt:new Date().toISOString()});
let builds:unknown[]=[];const api=vi.fn(async()=>({builds}));
const wait=(ms:number)=>vi.advanceTimersByTimeAsync(ms);
const command=(content:string)=>({type:"command_started" as const,content,metadata:{}});
beforeEach(()=>{vi.useFakeTimers();builds=[];api.mockClear();resetPollingPause();});
afterEach(()=>{stopBuilds();vi.useRealTimers();});

describe("build progress polling",()=>{
  it("asks three times a minute while a task runs without a build",async()=>{
    followBuilds(api,true);await wait(0);api.mockClear();await wait(60_000);expect(api).toHaveBeenCalledTimes(3);
  });
  it("keeps its pace while the task list keeps changing",async()=>{
    followBuilds(api,true);await wait(0);api.mockClear();
    for(let second=0;second<60;second++){followBuilds(api,true);await wait(1_000);}
    expect(api).toHaveBeenCalledTimes(3);
  });
  it("looks once more when the last task ends",async()=>{
    followBuilds(api,true);await wait(0);api.mockClear();builds=[running];followBuilds(api,false);await wait(4_000);expect(api).toHaveBeenCalledTimes(3);
  });
  it("asks every 2 seconds only while a build runs",async()=>{
    builds=[running];followBuilds(api,true);await wait(0);api.mockClear();await wait(20_000);expect(api).toHaveBeenCalledTimes(10);
    builds=[finished()];await wait(2_000);api.mockClear();await wait(20_000);expect(api).toHaveBeenCalledTimes(1);
  });
  it("notices a build command from the open session within seconds",async()=>{
    followBuilds(api,true);await wait(0);api.mockClear();
    noticeBuildCommand(command("ls -la"));await wait(4_000);expect(api).not.toHaveBeenCalled();
    builds=[running];noticeBuildCommand(command("pnpm build"));await wait(1);expect(api).toHaveBeenCalledTimes(1);await wait(2_000);expect(api).toHaveBeenCalledTimes(2);
  });
  it("returns to the slow interval when the command never became a build",async()=>{
    followBuilds(api,true);await wait(0);noticeBuildCommand(command("pnpm build"));await wait(12_000);api.mockClear();await wait(20_000);expect(api.mock.calls.length).toBeLessThanOrEqual(1);
  });
  it("follows a build to its end after the task stopped, then stops asking",async()=>{
    builds=[running];followBuilds(api,true);await wait(0);followBuilds(api,false);await wait(0);api.mockClear();await wait(4_000);expect(api).toHaveBeenCalledTimes(2);
    builds=[finished()];await wait(2_000);api.mockClear();await wait(120_000);expect(api).not.toHaveBeenCalled();
    followBuilds(api,true);await wait(0);expect(api).toHaveBeenCalledTimes(1);
  });
});
