import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {describe,expect,it,vi} from "vitest";
import {DeviceStatusReader,deviceStatusSettingsSchema,normalizeDeviceStatusSettings,parseDeviceReading,type DeviceStatusSettings} from "../../src/server/device-status.js";
import {cpuName,driveLow,gpuName,networkLayers,sizeText,sparkPoints,speedText} from "../../src/web/device-status.js";

const raw={host:"STUDIO",board:"B",uptime_sec:4000,cpu:{name:"AMD Ryzen 7 1234X 8-Core Processor",cores:8,current_mhz:4200,usage_pct:10.4},memory:{total_gb:64,used_gb:62.7,usage_pct:98,speed_mts:6000},
  gpus:[{name:"AMD Radeon(TM) Graphics",likely_integrated:true,usage_pct:3,dedicated_gb:2,mem_dedicated_used_gb:1.2}],drives:[{drive:"C:",size_gb:1000,free_gb:50}],network:[{link:"2.5 Gbps",ipv4:["192.0.2.7"],rx_mbps:1,tx_mbps:2},{link:"2.5 Gbps",rx_mbps:3,tx_mbps:0}]};
const settings:DeviceStatusSettings={enabled:true,chip:true,sshHost:"studio-pc",sshConfig:"/etc/x",command:"pc-status",hostId:null,missingGpu:""};

describe("reading the PC",()=>{
  it("keeps what the card shows and nothing that identifies the network",()=>{
    const value=parseDeviceReading(JSON.stringify(raw));
    expect(value).toMatchObject({name:"STUDIO",cpu:{ghz:4.2,percent:10,temperature:null},gpu:{discrete:false,usedGb:null},drives:[{name:"C",sizeGb:1000,freeGb:50}],network:{downMbps:4,upMbps:2,links:["2.5 Gbps","2.5 Gbps"]}});
    expect(JSON.stringify(value)).not.toContain("192.0.2.7");
    expect(parseDeviceReading(JSON.stringify({...raw,gpus:[...raw.gpus,{name:"GeForce X",likely_integrated:false,usage_pct:70,dedicated_gb:16,mem_dedicated_used_gb:9.8}]})).gpu).toMatchObject({name:"GeForce X",discrete:true,usedGb:9.8});
    expect(parseDeviceReading("{}")).toMatchObject({name:"PC",cpu:null,memory:null,gpu:null,drives:[],network:null});expect(()=>parseDeviceReading("[]")).toThrow();
  });
  it("never shows a network speed that is negative or more than the cable carries",()=>{
    const network=(...rows:object[])=>parseDeviceReading(JSON.stringify({network:rows})).network;
    expect(network({link:"2.5 Gbps",rx_mbps:-90,tx_mbps:99999},{link:"1 Gbps",rx_mbps:7,tx_mbps:5000})).toMatchObject({downMbps:7,upMbps:3500});
    expect(network({link:"1 Gbps",rx_mbps:null})).toEqual({downMbps:null,upMbps:null,links:["1 Gbps"]});expect(network({rx_mbps:1600,tx_mbps:0})).toEqual({downMbps:1600,upMbps:0,links:[]});
  });
  it("never reads twice at once and waits between readings",async()=>{
    let now=0,calls=0,release=()=>{};const reader=new DeviceStatusReader(()=>{calls++;return new Promise(resolve=>release=()=>resolve(JSON.stringify(raw)));},()=>now);now=10_000;
    expect(reader.current(settings,5_000).state).toBe("unknown");now=30_000;reader.current(settings,5_000);expect(calls).toBe(1);
    release();await reader.settled();expect(reader.current(settings,30_000)).toMatchObject({state:"online",history:[{cpu:10,memory:98,gpu:3,down:4,up:2}]});expect(calls).toBe(1);
    now=36_000;reader.current(settings,5_000);expect(calls).toBe(2);
  });
  it("keeps the last reading when the PC goes away and asks less often",async()=>{
    let now=10_000,calls=0,away=false;const reader=new DeviceStatusReader(async()=>{calls++;if(away)throw Object.assign(new Error(),{unreachable:true});return JSON.stringify(raw);},()=>now);
    reader.current(settings,5_000);await reader.settled();away=true;now+=5_000;reader.current(settings,5_000);await reader.settled();
    expect(reader.current(settings,5_000)).toMatchObject({state:"offline",reading:{name:"STUDIO"}});now+=20_000;reader.current(settings,5_000);expect(calls).toBe(2);now+=10_000;reader.current(settings,5_000);expect(calls).toBe(3);
  });
  it("tells an unanswered connection from a device that answers with an error",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"device-ssh-"));
    try{
      vi.stubEnv("PATH",`${root}${path.delimiter}${process.env.PATH}`);
      const answer=async(script:string)=>{fs.writeFileSync(path.join(root,"ssh"),`#!/bin/sh\n${script}\n`,{mode:0o755});const reader=new DeviceStatusReader();reader.current(settings,5_000);await reader.settled();return reader.current(settings,300_000);};
      expect((await answer("exit 255")).state).toBe("offline");expect((await answer("echo no >&2; exit 1")).state).toBe("error");expect((await answer("echo broken")).state).toBe("error");
      expect((await answer(`printf '%s' "$*" > '${root}/args'; echo '{"host":"A"}'`))).toMatchObject({state:"online",reading:{name:"A"}});
      expect(fs.readFileSync(path.join(root,"args"),"utf8")).toBe("-F /etc/x -o BatchMode=yes -o ConnectTimeout=5 -- studio-pc pc-status");
    }finally{vi.unstubAllEnvs();fs.rmSync(root,{recursive:true,force:true});}
  });
  it("accepts a host alias and a command name, never options or shell text",()=>{
    expect(deviceStatusSettingsSchema.safeParse(settings).success).toBe(true);
    for(const bad of [{sshHost:"-oProxyCommand=x"},{sshHost:"a b"},{command:"status; rm x"},{command:"-x"},{command:"$(x)"},{sshConfig:"relative"},{extra:1}])expect(deviceStatusSettingsSchema.safeParse({...settings,...bad}).success,JSON.stringify(bad)).toBe(false);
    expect(normalizeDeviceStatusSettings({enabled:true})).toMatchObject({enabled:false,chip:false});
  });
});
it("shortens names and marks a drive that is nearly full",()=>{
  expect(cpuName(raw.cpu.name)).toBe("1234X");expect(gpuName("AMD Radeon(TM) Graphics")).toBe("Radeon");expect(gpuName("NVIDIA GeForce RTX 4090")).toBe("GeForce RTX 4090");
  expect([sizeText(2160),sizeText(112.9)]).toEqual(["2.2 TB","113 GB"]);expect([driveLow({sizeGb:1000,freeGb:99}),driveLow({sizeGb:1000,freeGb:101})]).toEqual([true,false]);
  expect(sparkPoints([{at:0,cpu:0,memory:null,gpu:null},{at:10,cpu:50,memory:1,gpu:null}],"cpu")).toBe("0.0,100.0 100.0,50.0");expect(sparkPoints([{at:0,cpu:0,memory:null,gpu:null}],"cpu")).toBe("");
});
const samples=(...values:Array<number|null>)=>values.map((down,index)=>({at:index*10,cpu:null,memory:null,gpu:null,down,up:null}));
it("names a speed in the unit that suits it",()=>{
  expect([null,undefined,0,.35,.9996,1.62,99.96,166.4,999.4,999.6,1000,1600,4000,12345].map(speedText)).toEqual(["-","-","0 Kbps","350 Kbps","1 Mbps","1.6 Mbps","100 Mbps","166 Mbps","999 Mbps","1 Gbps","1 Gbps","1.6 Gbps","4 Gbps","12 Gbps"]);
});
it("fills one layer per Gbps, each from the bottom",()=>{
  const lines=(...values:Array<number|null>)=>networkLayers(samples(...values),"down").map(layer=>layer.map(piece=>piece.line));
  expect(lines(0,0)).toEqual([["0.0,100.0 100.0,100.0"]]);expect(lines(500,500)).toEqual([["0.0,50.0 100.0,50.0"]]);expect(lines(1000,1000)).toEqual([["0.0,0.0 100.0,0.0"]]);
  expect(lines(1600,1600)).toEqual([["0.0,0.0 100.0,0.0"],["0.0,40.0 100.0,40.0"]]);
  expect(lines(4000,4000)).toEqual([["0.0,0.0 100.0,0.0"],["0.0,0.0 100.0,0.0"],["0.0,0.0 100.0,0.0"],["0.0,0.0 100.0,0.0"]]);
  // Up and down again: the second layer is there only while the speed is above 1 Gbps.
  expect(networkLayers(samples(0,2000,0),"down")).toEqual([[{line:"0.0,100.0 25.0,0.0 50.0,0.0 75.0,0.0 100.0,100.0",area:"0.0,100 0.0,100.0 25.0,0.0 50.0,0.0 75.0,0.0 100.0,100.0 100.0,100"}],[{line:"25.0,100.0 50.0,0.0 75.0,100.0",area:"25.0,100 25.0,100.0 50.0,0.0 75.0,100.0 75.0,100"}]]);
  expect(lines(2000,0,2000)[1]).toHaveLength(2);expect(lines(null,500)).toEqual([]);expect(networkLayers([],"up")).toEqual([]);
});
