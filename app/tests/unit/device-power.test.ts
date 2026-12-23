import dgram from "node:dgram";
import {describe,expect,it,vi} from "vitest";
import {DevicePower,magicPacket,normalizeDevicePowerSettings,otherSshWork,PROCESS_COMMAND,sendMagicPackets,sleepAnswer,WAKE_LIMIT_MS,type CommandResult,type PowerBlocker} from "../../src/server/device-power.js";
import {DeviceStatusReader,type DeviceStatusSettings} from "../../src/server/device-status.js";

const device:DeviceStatusSettings={enabled:true,chip:true,sshHost:"studio-pc",sshConfig:"",command:"pc-status",hostId:"h",missingGpu:""};
const settings={macs:["02:00:00:00:00:01","02:00:00:00:00:02"],broadcast:"192.0.2.255",port:9,sleepCommand:"/usr/local/bin/pc-sleep"};
const listener=" 10 1 0 sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups",own=` 20 10 0 sshd: b [priv]\n 21 20 1100 sshd: b@notty\n 22 21 1100 ${PROCESS_COMMAND}`,idle=`${listener}\n${own}`;

function fixture(options:{online?:()=>boolean;processes?:CommandResult;answer?:CommandResult;blockers?:Array<PowerBlocker|null>;workerSeen?:()=>number|null;send?:()=>Promise<void>}={}){
  let now=1_000_000;const commands:string[]=[],send=vi.fn(options.send??(async()=>{})),blockers=[...options.blockers??[]],finished=vi.fn();
  const read=vi.fn(async()=>{if(options.online?.()===false)throw Object.assign(new Error(),{unreachable:true});return'{"host":"A"}';}),reader=new DeviceStatusReader(read,()=>now);
  const power=new DevicePower({settings:()=>settings,device:()=>device,reader,workerSeen:async()=>options.workerSeen?.()??null,blocker:async()=>blockers.shift()??null,finished,send,now:()=>now,
    // Only the pause between rounds moves the clock; the limit beside a reading must not.
    wait:ms=>ms<=5_000?new Promise(resolve=>{now+=ms;setImmediate(resolve);}):new Promise(()=>{}),
    command:async(_settings,command)=>{commands.push(command);return command===PROCESS_COMMAND?options.processes??{code:0,stdout:idle}:options.answer??{code:0,stdout:"ACCEPTED\n"};}});
  return{power,commands,send,read,reader,finished,skip:(ms:number)=>{now+=ms;},time:()=>now};
}
const finish=async(item:ReturnType<typeof fixture>,action:"wake"|"sleep")=>{item.power.start(action);await item.power.settled();return item.power.view().run!;};

describe("waking the PC",()=>{
  it("sends one well-formed packet to each saved address",async()=>{
    const packet=magicPacket("02:00:00:00:00:01");expect(packet).toHaveLength(102);expect(packet.subarray(0,6).toString("hex")).toBe("ffffffffffff");expect(packet.subarray(96).toString("hex")).toBe("020000000001");
    const socket=dgram.createSocket("udp4"),received:string[]=[];await new Promise<void>(resolve=>socket.bind(0,"127.0.0.1",resolve));
    const both=new Promise<void>(resolve=>socket.on("message",data=>{received.push(data.subarray(6,12).toString("hex"));if(received.length===2)resolve();}));
    try{await sendMagicPackets({...settings,broadcast:"127.0.0.1",port:socket.address().port});await both;}finally{socket.close();}
    expect(received.sort()).toEqual(["020000000001","020000000002"]);
  });
  it("ends when the status answers, and when only the Worker does",async()=>{
    let tries=0;const status=fixture({online:()=>++tries>2});expect(await finish(status,"wake")).toMatchObject({state:"done",code:"awake"});expect(status.send).toHaveBeenCalledTimes(3);
    const worker=fixture({online:()=>false,workerSeen:()=>worker.time()>1_010_000?worker.time():999_999});expect(await finish(worker,"wake")).toMatchObject({state:"done",code:"awake"});
  });
  it("gives up after three minutes and names a signal that could not be sent",async()=>{
    const silent=fixture({online:()=>false});expect(await finish(silent,"wake")).toMatchObject({state:"failed",code:"wakeNoAnswer"});expect(silent.time()-1_000_000).toBe(WAKE_LIMIT_MS);
    expect(await finish(fixture({online:()=>false,send:async()=>{throw Object.assign(new Error(),{code:"ENETUNREACH"});}}),"wake")).toMatchObject({state:"failed",code:"sendFailed",detail:"ENETUNREACH"});
  });
  it("takes one request at a time and pauses after it",async()=>{
    const item=fixture();item.power.start("wake");expect(()=>item.power.start("wake")).toThrow(expect.objectContaining({code:"DEVICE_POWER_BUSY"}));expect(()=>item.power.start("sleep")).toThrow();
    await item.power.settled();expect(()=>item.power.start("wake")).toThrow();item.skip(5_000);item.power.start("wake");await item.power.settled();expect(item.finished).toHaveBeenCalledTimes(2);
    item.skip(200_000);expect(item.power.view()).toEqual({ready:true,run:null});
  });
});

describe("putting the PC to sleep",()=>{
  it("hands over the saved command once and then leaves the PC alone",async()=>{
    const item=fixture();expect(await finish(item,"sleep")).toMatchObject({state:"done",code:"accepted",practice:false});expect(item.commands).toEqual([PROCESS_COMMAND,settings.sleepCommand]);
    item.skip(30_000);item.reader.current(device,5_000);expect(item.read).toHaveBeenCalledTimes(1);item.skip(31_000);item.reader.current(device,5_000);expect(item.read).toHaveBeenCalledTimes(2);
  });
  it("never reaches the PC's request when anything is busy or unknown",async()=>{
    for(const [options,code] of [
      [{online:()=>false},"offline"],[{blockers:[{code:"tasks",detail:"2"}]},"tasks"],[{blockers:[{code:"build"}]},"build"],[{blockers:[{code:"workerUnknown"}]},"workerUnknown"],[{blockers:[null,{code:"tasks",detail:"1"}]},"tasks"],
      [{processes:{code:255,stdout:""}},"sshUnknown"],[{processes:{code:null,stdout:idle}},"sshUnknown"],[{processes:{code:0,stdout:""}},"sshUnknown"],
      [{processes:{code:0,stdout:`${idle}\n 30 10 0 sshd: b [priv]\n 31 30 1100 sshd: b@notty\n 32 31 1100 /opt/jdk/bin/java -Dtoken=hidden Gradle`}},"sshWork"]
    ] as const){const item=fixture(options as any),run=await finish(item,"sleep");expect(run).toMatchObject({state:"refused",code});expect(item.commands).not.toContain(settings.sleepCommand);expect(JSON.stringify(run)).not.toContain("hidden");}
  });
  it("finds work in other SSH sessions but not its own or the status reading",()=>{
    expect(otherSshWork(idle,"pc-status")).toEqual([]);
    const session=(...rows:string[])=>`${idle}\n 30 10 0 sshd: b [priv]\n 31 30 1100 sshd: b@notty\n${rows.join("\n")}`;
    expect(otherSshWork(session(" 32 31 1100 /bin/bash /usr/local/bin/pc-status"," 33 32 1100 sleep 0.1"),"pc-status")).toEqual([]);
    expect(otherSshWork(session(" 32 31 1100 bash -c ./gradlew"," 33 32 1100 /usr/bin/ninja -j8"),"pc-status")).toEqual(["bash","ninja"]);
    expect(otherSshWork(session(),"pc-status")).toEqual(["ssh"]);expect(otherSshWork(own,"pc-status")).toBeNull();expect(otherSshWork(listener,"pc-status")).toBeNull();
  });
  it("shows the PC's own words and never takes practice for sleep",()=>{
    const read=(stdout:string,code:number|null=0)=>sleepAnswer({stdout,code});
    expect(read("DRYRUN-OK: would sleep\n")).toEqual({state:"done",code:"dryRun",detail:"DRYRUN-OK: would sleep",practice:true});
    expect(read("REFUSED: a\nBUSY: b\n",1)).toMatchObject({state:"refused",code:"pcRefused",detail:"REFUSED: a\nBUSY: b",practice:false});
    expect(read("REFUSED (DRYRUN): a",1)).toMatchObject({code:"pcRefused",practice:true});expect(read("DRYRUN-REFUSED: a",3)).toMatchObject({code:"pcRefused",practice:true});
    expect(read("ACCEPTED (DRYRUN)").code).not.toBe("accepted");expect(read("ACCEPTED",255).code).toBe("accepted");
    expect(read("TIMEOUT: x",2).code).toBe("noAnswer");expect(read("",255).code).toBe("lost");expect(read("",null).code).toBe("lost");expect(read("",127)).toMatchObject({code:"pcError",detail:"exit 127"});
  });
});
it("accepts only complete addresses and a plain command",()=>{
  expect(normalizeDevicePowerSettings(settings)).toEqual(settings);
  for(const bad of [{macs:[]},{macs:["02:00"]},{broadcast:"example.com"},{port:0},{sleepCommand:"x; y"},{sleepCommand:"-x"},{sleepCommand:""},{extra:1}])expect(normalizeDevicePowerSettings({...settings,...bad}),JSON.stringify(bad)).toBeNull();
  expect(normalizeDevicePowerSettings(undefined)).toBeNull();
});
