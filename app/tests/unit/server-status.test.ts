import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {describe,expect,it} from "vitest";
import {availableMemory,cpuPercent,cpuTimes,normalizeServerStatusSettings,readTraffic,serverStatusSettingsSchema,ServerStatusReader,trafficRates,volumeName} from "../../src/server/server-status.js";

const times=(user:number,idle:number)=>({times:{user,nice:0,sys:0,irq:0,idle}});
describe("reading the server itself",()=>{
  it("counts the time between two samples, not since the start",()=>{
    const from=cpuTimes([times(900,100),times(900,100)]);
    expect(cpuPercent(from,cpuTimes([times(925,175),times(925,175)]))).toBe(25);expect(cpuPercent(from,from)).toBeNull();
  });
  it("counts cache as free memory where the system says so",()=>{
    expect(availableMemory("MemTotal: 10 kB\nMemFree:  1 kB\nMemAvailable:   8 kB\n",1024)).toBe(8192);expect(availableMemory(null,1024)).toBe(1024);
  });
  it("names the volume that holds the data folder",()=>{
    const row=(point:string)=>`1 1 0:1 / ${point} rw - btrfs /dev/x rw`,mounts=[row("/"),row("/data"),row("/data2"),row("/data2/My\\040Disk")].join("\n");
    expect(volumeName("/data2/app",mounts,false)).toBe("data2");expect(volumeName("/data2/My Disk/app",mounts,false)).toBe("My Disk");expect(volumeName("/srv/app",mounts,false)).toBe("/");expect(volumeName("D:\\app",null,true)).toBe("D");
  });
  it("adds up real network cards only",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"server-net-")),net=path.join(root,"sys/class/net"),numbers=(rx:number,tx:number)=>`${rx} 1 0 0 0 0 0 0 ${tx} 1 0 0 0 0 0 0`;
    try{
      fs.mkdirSync(path.join(root,"proc/net"),{recursive:true});fs.mkdirSync(net,{recursive:true});
      const names={eth0:"pci0000:00/0/net/eth0",eth1:"pci0000:00/1/net/eth1",eth2:"pci0000:00/2/net/eth2",lo:"virtual/net/lo",bond0:"virtual/net/bond0",docker0:"virtual/net/docker0",veth1:"virtual/net/veth1","eth0.10":"virtual/net/eth0.10"};
      for(const [name,target] of Object.entries(names)){fs.mkdirSync(path.join(root,"sys/devices",target),{recursive:true});fs.symlinkSync(`../../devices/${target}`,path.join(net,name));}
      fs.writeFileSync(path.join(net,"eth0/speed"),"1000\n");fs.writeFileSync(path.join(net,"eth1/speed"),"2500\n");fs.writeFileSync(path.join(net,"eth2/speed"),"-1\n");
      fs.writeFileSync(path.join(root,"proc/net/dev"),["Inter-|   Receive  |  Transmit"," face |bytes packets|bytes",...Object.keys(names).map((name,index)=>`${name.padStart(6)}:${numbers(index+1,100)}`)].join("\n"));
      const traffic=(await readTraffic(root))!;expect(Object.fromEntries(traffic.cards)).toEqual({eth0:{rx:1,tx:100,link:"1 Gbps"},eth1:{rx:2,tx:100,link:"2.5 Gbps"},eth2:{rx:3,tx:100,link:""}});
      expect(await readTraffic(path.join(root,"nowhere"))).toBeNull();
    }finally{fs.rmSync(root,{recursive:true,force:true});}
  });
  it("turns counters into speed, and leaves out what was reset or is new",()=>{
    const sample=(at:number,cards:Record<string,[number,number]>)=>({at,cards:new Map(Object.entries(cards).map(([name,[rx,tx]])=>[name,{rx,tx,link:"1 Gbps"}]))});
    expect(trafficRates(sample(0,{a:[0,50]}),sample(2000,{a:[250_000,50]}))).toEqual([{link:"1 Gbps",rx_mbps:1,tx_mbps:0}]);
    const none={link:"1 Gbps",rx_mbps:null,tx_mbps:null};
    expect(trafficRates(sample(0,{a:[9e9,9e9]}),sample(2000,{a:[10,9e9]}))).toEqual([none]);expect(trafficRates(sample(0,{}),sample(2000,{a:[9e9,9e9]}))).toEqual([none]);
    expect(trafficRates(sample(5,{a:[0,0]}),sample(5,{a:[9,9]}))).toEqual([none]);expect(trafficRates(null,sample(5,{a:[9,9]}))).toEqual([none]);expect(trafficRates(sample(0,{a:[0,0]}),null)).toEqual([]);
  });
  it("gives CPU, memory and the real free space of the folder",async()=>{
    const reader=new ServerStatusReader(os.tmpdir());expect(reader.current(5_000).state).toBe("unknown");await reader.settled();
    const {state,reading,history}=reader.current(300_000),volume=fs.statfsSync(os.tmpdir());
    expect(state).toBe("online");expect(reading!.cpu!.percent).toBeGreaterThanOrEqual(0);expect(reading!.memory!.totalGb).toBeCloseTo(os.totalmem()/1024**3);
    expect(reading!.drives).toHaveLength(1);expect(reading!.drives[0].sizeGb).toBeCloseTo(volume.blocks*volume.bsize/1024**3,1);expect(history).toHaveLength(1);
  });
  it("says so when the folder cannot be read",async()=>{const reader=new ServerStatusReader(path.join(os.tmpdir(),"missing-folder-for-status"));reader.current(5_000);await reader.settled();expect(reader.current(300_000).state).toBe("error");});
  it("starts with the card on and the chip off",()=>{
    expect(normalizeServerStatusSettings(undefined)).toEqual({card:true,chip:false});expect(normalizeServerStatusSettings({card:false,chip:true})).toEqual({card:false,chip:true});expect(serverStatusSettingsSchema.safeParse({card:true,chip:true,path:"/"}).success).toBe(false);
  });
});
