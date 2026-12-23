import {expect,test,type Locator,type Page} from "@playwright/test";

// The PC card, the header chip with its switch, and the progress of a build.
const providers=["codex","claude","antigravity","deepseek","ollama","grok"];
const shots=process.env.DEVICE_SHOTS;
test.setTimeout(180_000);
const at=(ago:number)=>new Date(Date.now()-ago).toISOString();
const history=Array.from({length:40},(_,index)=>({at:Date.now()-(40-index)*5000,cpu:35+Math.round(25*Math.sin(index/4)),memory:92+index%5,gpu:12+index%7,down:Math.abs(400*Math.sin(index/5)),up:index*4}));
const reading={name:"STUDIO",uptimeSec:189_000,cpu:{name:"AMD Ryzen 7 1234X 8-Core Processor",cores:8,ghz:4.2,percent:48,temperature:null},memory:{totalGb:64,usedGb:62.7,percent:98,speed:6000},gpu:{name:"AMD Radeon(TM) Graphics",discrete:false,percent:14,usedGb:null,totalGb:null,temperature:null},
  drives:[{name:"C",sizeGb:2000,freeGb:150},{name:"D",sizeGb:4000,freeGb:2400}],network:{downMbps:3.4,upMbps:121,links:["2.5 Gbps"]}};
const stages=(now:number,failed=false)=>["prepare","il2cpp","compile","package","sign"].map((key,index)=>({key,label:null,state:index<now?"done":index===now?failed?"failed":"now":"next",durationMs:index<now?60_000*(index+1):index===now?90_000:null}));
const base={id:"b",taskId:"claude:fit",title:null,tool:"Unity",host:null,hostId:"local",onDevice:true,status:"running",stages:stages(2),current:458,total:898,percent:51,detail:null,latestLine:"[458/898] C_Android_arm64 Generics__12.o",errorLine:null,startedAt:at(252_000),finishedAt:null,durationMs:252_000,etaMs:380_000,savedMs:null};
const slow={...base,id:"c",taskId:"codex:fit",tool:"Gradle",onDevice:false,stages:[{key:"gradle",label:null,state:"now",durationMs:9000}],current:null,total:null,percent:null,detail:":app:mergeReleaseResources",etaMs:null};
const ownReading=(freeGb:number)=>({name:"Server",uptimeSec:2_742_000,cpu:{name:"Intel(R) Celeron(R) J1234 CPU @ 2.00GHz",cores:4,ghz:null,percent:37,temperature:null},memory:{totalGb:8.3,usedGb:2.9,percent:35,speed:null},gpu:null,drives:[{name:"volume1",sizeGb:500,freeGb}],network:null});
type Options={network?:{down:number|null;up:number|null}|null;apps?:number;own?:{card:boolean;chip:boolean};ownFree?:number;running?:number;enabled?:boolean;chip?:boolean;state?:"online"|"offline"|"unknown";builds?:unknown[];theme?:"dark"|"light";power?:any};

async function open(page:Page,options:Options={}){
  const settings={enabled:options.enabled??true,chip:options.chip??false,sshHost:"studio-pc",sshConfig:"",command:"pc-status",hostId:null,missingGpu:"RTX 4090"},calls={device:0,saved:[] as any[],own:[] as any[],power:[] as any[]},power=options.power??{ready:true,run:null},own=options.own??{card:false,chip:false};
  await page.addInitScript(theme=>{
    localStorage.setItem("claudex-ui-locale","ko");localStorage.setItem("deck-theme",theme);
    class SilentEventSource{onerror:null|(()=>void)=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  },options.theme??"dark");
  await page.emulateMedia({colorScheme:options.theme??"dark"});
  const now=new Date().toISOString(),state=options.state??"online",net=options.network;
  const traffic=(usual:object)=>net===undefined?usual:net&&{downMbps:net.down,upMbps:net.up,links:["2.5 Gbps","2.5 Gbps"]};
  // Rises from nothing to the asked speed and stays there for the last third.
  const curve=net===undefined?history:history.map((item,index)=>({...item,down:net?.down==null?null:net.down*Math.min(1,index/26),up:net?.up==null?null:net.up*Math.min(1,index/26)}));
  const tasks=["claude",...providers.filter(item=>item!=="claude")].slice(0,options.running??2).map(provider=>({id:`${provider}:fit`,provider,nativeId:"fit",threadId:`${provider}-thread`,projectId:"p",title:`${provider} 작업`,prompt:"fixture",status:"running",createdAt:now,updatedAt:now,result:null,error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"w",metadata:{}}));
  await page.route("**/api/**",async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname,json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    if(path==="/api/device-status"){calls.device++;return json({enabled:settings.enabled,chip:settings.chip,hostId:null,missingGpu:settings.missingGpu,power,status:settings.enabled?{state,reading:state==="unknown"?null:{...reading,network:traffic(reading.network)},readAt:at(state==="offline"?900_000:2000),checkedAt:now,history:state==="online"?curve:[]}:null});}
    if(path.startsWith("/api/device-power/")){const action=path.split("/")[3];calls.power.push({action,body:request.postDataJSON()});power.run={id:"r",action,state:"running",step:action==="wake"?"waiting":"checking",code:null,detail:null,practice:false,startedAt:new Date().toISOString(),finishedAt:null};return json({run:power.run});}
    if(path==="/api/embedded-apps")return json({apps:Array.from({length:options.apps??0},(_,index)=>({id:`app${index}`,title:index?"Browser":"Demo",icon:"sparkles",path:`/api/apps/app${index}/`}))});
    if(path==="/api/server-status")return json({enabled:own.card||own.chip,...own,status:own.card||own.chip?{state:"online",reading:{...ownReading(options.ownFree??120),network:traffic({downMbps:12.3,upMbps:88,links:["1 Gbps"]})},readAt:now,checkedAt:now,history:curve}:null});
    if(path==="/api/system-settings/server-status"){if(request.method()==="PUT"){Object.assign(own,request.postDataJSON());calls.own.push({...own});}return json({settings:own});}
    if(path==="/api/system-settings/device-status"){if(request.method()==="PUT"){Object.assign(settings,request.postDataJSON());calls.saved.push({...settings});}return json({settings});}
    if(path==="/api/build-progress")return json({builds:options.builds??[base,slow]});
    if(path==="/api/tasks"){const provider=url.searchParams.get("provider");return json({tasks:tasks.filter(task=>!provider||task.provider===provider),partial:false,warnings:[]});}
    if(path.startsWith("/api/tasks/")){const id=decodeURIComponent(path.split("/")[3]),task=tasks.find(item=>item.id===id);if(path.split("/").length===4)return json({task});return json({events:[],messages:[],items:[]});}
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:providers.map(provider=>({provider,state:"connected",checkedAt:now})),attempts:[]});
    if(path==="/api/provider-connections/attempts")return json({attempts:[]});
    if(path==="/api/emotion")return json({state:{emotion:"neutral",outfit:"normal"},codexState:{emotion:"neutral",outfit:"Gpt-Sol"},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",type:"local",displayName:"Home NAS",status:"online"},{id:"pc",type:"worker",displayName:"Studio",status:"online"}]});
    if(path==="/api/workspaces")return json({workspaces:[{id:"w",projectId:"p",hostId:"local",displayName:"P",canonicalPath:"/srv/p"}]});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/conversation-documents")return json({documents:[]});
    if(path==="/api/quota-reservations")return json({reservations:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    if(path==="/api/approvals")return json({approvals:[]});
    return json({});
  });
  await page.goto("/",{waitUntil:"domcontentloaded"});
  await expect(page.locator(".agent-zone .agent-avatar-slot").first()).toBeVisible({timeout:60_000});
  return calls;
}
const shot=async(page:Page,name:string,clip?:{x:number;y:number;width:number;height:number})=>{if(shots)await page.screenshot({path:`${shots}/${name}.png`,clip});};

for(const own of [false,true])for(const count of own?[0,3,6]:[0,1,2,3,4,5,6])test(`the header keeps every portrait whole beside the ${own?"server ":""}chip with ${count} working`,async({page},info)=>{
  await open(page,{running:count,chip:true,own:{card:false,chip:own},...(own?{builds:[]}:{})});
  await expect(page.locator(".device-chip-wrap")).toBeVisible();await page.waitForTimeout(500);
  const fit=await page.evaluate(()=>{
    const box=(element:Element)=>{const rect=element.getBoundingClientRect();return{left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,width:rect.width,height:rect.height};};
    const more=document.querySelector(".agent-overflow-chip");
    return{header:document.querySelector(".app-topbar")!.getBoundingClientRect().bottom,zone:box(document.querySelector(".agent-zone")!),more:more&&{...box(more),text:more.textContent},faces:[...document.querySelectorAll(".agent-zone .avatar-mini")].map(box),chip:box(document.querySelector(".device-chip-wrap button")!),scroll:document.documentElement.scrollWidth,view:innerWidth};
  });
  await shot(page,`${info.project.name}-header${own?"-server":""}-${count}`,{x:0,y:0,width:page.viewportSize()!.width,height:130});
  expect(fit.faces.length+Number(fit.more?.text?.slice(1)??0)).toBe(providers.length);
  const items=[...(fit.more?[fit.more]:[]),...fit.faces];
  expect(items[0].left).toBeGreaterThanOrEqual(fit.zone.left-.5);expect(items.at(-1)!.right).toBeLessThanOrEqual(fit.zone.right+.5);
  if(fit.more)expect(fit.faces[0].left).toBeGreaterThanOrEqual(fit.more.right+3);
  if(count<=3)expect(await page.locator(".agent-active-row .agent-avatar-slot").count()).toBe(count);
  const inside=await page.locator(".device-chip").evaluate(node=>{const boxes=[...node.children].map(item=>item.getBoundingClientRect()).filter(item=>item.width);return boxes.every((one,index)=>boxes.slice(index+1).every(two=>one.right<=two.left+1||two.right<=one.left+1||one.bottom<=two.top+1||two.bottom<=one.top+1));});expect(inside).toBe(true);
  // The chip sits on the middle of the header's lower edge, so it takes nothing from the agents.
  expect(Math.abs((fit.chip.left+fit.chip.right)/2-fit.view/2)).toBeLessThanOrEqual(8);expect(fit.chip.top).toBeLessThan(fit.header);expect(fit.chip.bottom).toBeLessThanOrEqual(fit.header+16);
  for(const face of fit.faces)expect(fit.chip.top).toBeGreaterThanOrEqual(face.bottom-1);
  expect(fit.chip.left).toBeGreaterThanOrEqual(0);expect(fit.chip.right).toBeLessThanOrEqual(fit.view);expect(fit.chip.height).toBeGreaterThanOrEqual(24);expect(fit.scroll).toBeLessThanOrEqual(fit.view);
});

for(const theme of ["dark","light"] as const)test(`Home shows the PC with its running build (${theme})`,async({page},info)=>{
  await open(page,{theme});
  const card=page.locator(".overview-device");await expect(card).toContainText("STUDIO");
  for(const text of ["98%","RTX 4090 🪦","1234X","150 GB","2.4 TB","51%"])await expect(card).toContainText(text);
  await expect(card).not.toContainText("°C");
  for(const name of ["깨우기","재우기"])await expect(card.getByRole("button",{name,exact:true})).toBeEnabled();
  await expect(card).not.toContainText("시험 전");
  await expect(page.locator(".device-chip-wrap")).toHaveCount(0);
  await card.scrollIntoViewIfNeeded();await page.waitForTimeout(400);await shot(page,`${info.project.name}-home-${theme}`);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

/** Nothing leaves its half of the row, and the graph keeps enough room to be read, beside its value or below it. */
async function fits(row:Locator){
  const boxes=await row.evaluate(node=>{const box=(item:Element)=>{const {left,right,top,bottom,width}=item.getBoundingClientRect();return{left,right,top,bottom,width};};return{row:box(node),halves:[...node.querySelectorAll(".device-traffic")].map(half=>({half:box(half),arrow:box(half.querySelector(".device-value svg")!),value:box(half.querySelector("b")!),graph:box(half.querySelector(":scope>svg")!)}))};}),[left,right]=boxes.halves as [typeof boxes.halves[0],typeof boxes.halves[0]];
  expect(Math.abs(left.half.width-right.half.width)).toBeLessThan(1);expect(Math.abs(left.half.top-right.half.top)).toBeLessThan(1);
  for(const {half,arrow,value,graph} of [left,right]){expect(value.left).toBeGreaterThanOrEqual(arrow.right+2);expect(value.right<=graph.left+.5||value.bottom<=graph.top+1).toBe(true);expect(Math.max(graph.right,value.right)).toBeLessThanOrEqual(half.right+.5);expect(graph.width).toBeGreaterThan(40);}
  expect(left.half.right).toBeLessThanOrEqual(right.half.left);expect(right.half.right).toBeLessThanOrEqual(boxes.row.right+.5);
}
for(const [name,network,texts,layers] of [
  ["0",{down:0,up:0},["0 Kbps","0 Kbps"],[1,1]],["500m",{down:500,up:0.35},["500 Mbps","350 Kbps"],[1,1]],["1g",{down:1000,up:999.4},["1 Gbps","999 Mbps"],[1,1]],
  ["1.6g",{down:1600,up:166},["1.6 Gbps","166 Mbps"],[2,1]],["4g",{down:4000,up:4600},["4 Gbps","4.6 Gbps"],[4,5]],["none",null,["-","-"],[0,0]]
] as const)test(`network speed of ${name} fits its half of the row`,async({page},info)=>{
  await open(page,{network,own:{card:true,chip:false},builds:[]});
  const cards=page.locator(".overview-device");await expect(cards).toHaveCount(2);await page.waitForTimeout(400);
  for(const card of await cards.all()){
    const row=card.getByRole("group",{name:"네트워크"}),halves=row.getByRole("img");await expect(halves).toHaveCount(2);
    await expect(halves.first()).toHaveAccessibleName(`받는 속도 ${texts[0]}`);await expect(halves.last()).toHaveAccessibleName(`보내는 속도 ${texts[1]}`);
    expect(await halves.evaluateAll(items=>items.map(item=>item.querySelectorAll(":scope>svg>g").length))).toEqual([...layers]);
    if(network)await expect(row).toContainText("2.5 Gbps × 2");
    await fits(row);
  }
  await expect(cards.last().locator("footer")).not.toContainText("bps");for(const label of ["깨우기","재우기"])await expect(cards.last().getByRole("button",{name:label,exact:true})).toBeVisible();
  if(shots)await page.setViewportSize({width:page.viewportSize()!.width,height:2400});if(shots)for(const [index,card] of (await cards.all()).entries())await card.screenshot({path:`${shots}/${info.project.name}-net-${name}-${index?"pc":"nas"}.png`});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("the network row fits cards of every width, in light too",async({page},info)=>{
  test.skip(info.project.name!=="desktop-1280","sets its own widths");
  await open(page,{network:{down:1600,up:4600},own:{card:true,chip:false},builds:[],theme:"light"});const cards=page.locator(".overview-device");await expect(cards).toHaveCount(2);
  for(const width of [320,360,480,640,761,900,1100,1280,1920]){
    await page.setViewportSize({width,height:900});await page.waitForTimeout(300);
    for(const row of await page.getByRole("group",{name:"네트워크"}).all())await fits(row);
    await cards.last().scrollIntoViewIfNeeded();if(shots)await cards.last().screenshot({path:`${shots}/width-${width}.png`});
  }
});

test("an unreachable PC keeps its last reading time and no old numbers",async({page},info)=>{
  await open(page,{state:"offline",chip:true});
  await expect(page.locator(".overview-device")).toContainText("연결 안 됨");await expect(page.locator(".overview-device")).not.toContainText("98%");
  await expect(page.getByRole("img",{name:"받는 속도 -",exact:true})).toBeVisible();await expect(page.getByRole("group",{name:"네트워크"})).not.toContainText("Gbps");
  await shot(page,`${info.project.name}-offline`);
});

const ended=(value:object)=>({ready:true,run:{id:"r",action:"sleep",step:null,detail:null,practice:false,startedAt:at(9000),finishedAt:at(1000),...value}});
test("waking sends no address and shows its progress once",async({page},info)=>{
  const calls=await open(page,{state:"offline"}),card=page.locator(".overview-device"),wake=card.getByRole("button",{name:"깨우기",exact:true});
  await expect(card.getByRole("button",{name:"재우기",exact:true})).toBeDisabled();
  await wake.click();await expect(card).toContainText("깨우는 중…");await expect(wake).toBeDisabled();
  expect(calls.power).toEqual([{action:"wake",body:{}}]);await card.scrollIntoViewIfNeeded();await shot(page,`${info.project.name}-power-waking`);
});
test("sleep asks first and is sent only after a yes",async({page})=>{
  const calls=await open(page),sleep=page.locator(".overview-device").getByRole("button",{name:"재우기",exact:true});
  page.once("dialog",dialog=>dialog.dismiss());await sleep.click();expect(calls.power).toEqual([]);
  page.once("dialog",dialog=>dialog.accept());await sleep.click();await expect.poll(()=>calls.power).toEqual([{action:"sleep",body:{confirm:true}}]);
  await expect(page.locator(".overview-device")).toContainText("확인하는 중");await expect(sleep).toBeDisabled();
});
for(const [name,power,texts] of [
  ["practice",ended({state:"done",code:"dryRun",detail:"DRYRUN-OK: 조건 통과",practice:true}),["연습 모드","PC를 재우지 않았습니다","DRYRUN-OK: 조건 통과"]],
  ["refused",ended({state:"refused",code:"pcRefused",detail:"REFUSED: 사용 중\nBUSY: unity 프로세스 실행 중"}),["PC가 거부했습니다","BUSY: unity 프로세스 실행 중"]],
  ["tasks",ended({state:"refused",code:"tasks",detail:"2"}),["작업 2개가 끝나지 않아"]]
] as const)test(`a ${name} answer never looks like sleep`,async({page},info)=>{
  await open(page,{power});const card=page.locator(".overview-device");for(const text of texts)await expect(card).toContainText(text);
  await expect(card).not.toContainText("절전 요청을 받았습니다");await expect(card).toContainText("켜짐");
  await card.scrollIntoViewIfNeeded();await page.waitForTimeout(300);await shot(page,`${info.project.name}-power-${name}`);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("the chip opens the same card and closes again",async({page},info)=>{
  await open(page,{chip:true});
  await page.locator(".device-chip-wrap button").first().click();
  const panel=page.getByRole("dialog",{name:/PC/});await expect(panel).toContainText("1234X");await page.waitForTimeout(400);
  await shot(page,`${info.project.name}-chip-open`);
  const box=(await panel.boundingBox())!,view=page.viewportSize()!;expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(view.width);expect(box.y+box.height).toBeLessThanOrEqual(view.height);
  await page.keyboard.press("Escape");await expect(panel).toHaveCount(0);
});

test("Global settings turn the chip on and off at once",async({page},info)=>{
  const calls=await open(page);
  await expect(page.locator(".device-chip-wrap")).toHaveCount(0);
  const banner=page.getByRole("banner"),more=banner.getByRole("button",{name:"추가 작업",exact:true});if(await more.isVisible())await more.click();
  await page.getByRole("button",{name:"설정 열기",exact:true}).click();await page.locator(".global-settings").getByRole("button",{name:"일반·화면",exact:true}).click();
  const chip=page.getByRole("switch",{name:"위쪽에 PC 칩 표시"});await expect(chip).toBeEnabled({timeout:15_000});await chip.scrollIntoViewIfNeeded();
  await chip.click();await expect.poll(()=>calls.saved.length).toBe(1);expect(calls.saved[0]).toMatchObject({enabled:true,chip:true,sshHost:"studio-pc"});
  await expect(page.locator(".device-chip-wrap")).toBeAttached();await page.waitForTimeout(300);await shot(page,`${info.project.name}-settings`);
  await chip.click();await expect(page.locator(".device-chip-wrap")).toHaveCount(0);
  await page.getByRole("switch",{name:"홈에 PC 카드 표시"}).click();await expect(chip).toBeDisabled();
});

test("nothing is shown or repeated when the PC is not set up",async({page})=>{
  const calls=await open(page,{enabled:false,chip:true});await page.waitForTimeout(3500);
  await expect(page.locator(".overview-device")).toHaveCount(0);await expect(page.locator(".device-chip-wrap")).toHaveCount(0);expect(calls.device).toBe(1);
});

const failed={...base,status:"failed",stages:stages(2,true),errorLine:"Bridge.cpp:214:18: error: no member named 'x' in namespace 'il2cpp'",finishedAt:at(3000),etaMs:null};
const finished={...base,status:"completed",stages:stages(5),percent:null,current:null,total:null,finishedAt:at(3000),etaMs:null,savedMs:1_260_000,durationMs:742_000};
for(const [name,row] of [["running",base],["slow",{...slow,taskId:"claude:fit"}],["failed",failed],["completed",finished]] as const)test(`a session shows its ${name} build above the composer`,async({page},info)=>{
  await open(page,{builds:[row],chip:true,own:{card:false,chip:true}});
  await page.getByText("claude 작업",{exact:true}).locator("visible=true").first().click();
  const bar=page.locator(".build-bar");await expect(bar).toBeVisible({timeout:15_000});
  const under=await page.evaluate(()=>{const chip=document.querySelector(".device-chip")!.getBoundingClientRect();return[...document.querySelectorAll(".session-detail-dock :is(h1,h2,button,strong)")].filter(node=>{const box=node.getBoundingClientRect(),y=box.top+box.height/2;return box.width>0&&y<chip.bottom&&y>chip.top;}).length;});expect(under).toBe(0);
  if(name==="running"){await expect(bar).toContainText("458 / 898");await expect(bar).toContainText("약");}
  if(name==="slow"){await expect(bar).not.toContainText("%");await expect(bar).toContainText("Gradle");}
  if(name==="failed")await expect(bar.locator("code")).toContainText("no member named");
  if(name==="completed")await expect(bar).toContainText("NAS보다");
  await page.waitForTimeout(400);await shot(page,`${info.project.name}-session-${name}`);
  const box=(await bar.boundingBox())!;expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("the session list adds one line under the status of a building session",async({page},info)=>{
  await open(page);
  if(info.project.name!=="desktop-1280")await page.getByRole("button",{name:/^세션/}).locator("visible=true").first().click();
  const line=page.locator(".build-mini").locator("visible=true");await expect(line).toHaveCount(2);await expect(line.first()).toContainText("51%");await expect(line.last()).not.toContainText("%");
  await page.waitForTimeout(400);await shot(page,`${info.project.name}-list`);
  for(const item of await line.all())expect(await item.evaluate(node=>{const top=node.getBoundingClientRect().top;return node.previousElementSibling!.getBoundingClientRect().bottom<=top+1;})).toBe(true);
});

test("the server shows its CPU, RAM and volume without a PC",async({page},info)=>{
  await open(page,{enabled:false,running:2,own:{card:true,chip:true},builds:[slow]});
  const card=page.locator(".overview-device");await expect(card).toHaveCount(1);
  for(const text of ["Home NAS","37%","35%","Celeron J1234","3 / 8 GB","volume1","120 GB 남음 / 500 GB","Gradle"])await expect(card).toContainText(text);
  await expect(card.getByRole("button",{name:/재우기|깨우기/})).toHaveCount(0);await expect(page.locator(".overview-worker-list>.home-list-row")).toHaveCount(1);await expect(page.locator(".overview-worker-list>.home-list-row")).not.toContainText("Home NAS");
  await card.scrollIntoViewIfNeeded();await page.waitForTimeout(400);await shot(page,`${info.project.name}-own-home`);
  await page.locator(".device-chip").click();const panel=page.getByRole("dialog",{name:"서버와 PC 상태"});await expect(panel).toContainText("120 GB 남음 / 500 GB");await expect(panel.locator(".device-card")).toHaveCount(1);
});
test("the chip opens the server and the PC together",async({page},info)=>{
  await open(page,{chip:true,own:{card:true,chip:true},builds:[],ownFree:30});
  await expect(page.locator(".overview-device")).toHaveCount(2);
  const chip=page.locator(".device-chip");await expect(chip).toHaveAttribute("aria-label",/CPU 37% · RAM 35%, 부족 1개/);await chip.click();
  const panel=page.getByRole("dialog",{name:"서버와 PC 상태"});await expect(panel.locator(".device-card")).toHaveCount(2);await expect(panel).toContainText("STUDIO");await page.waitForTimeout(400);
  await shot(page,`${info.project.name}-own-both`);const box=(await panel.boundingBox())!,view=page.viewportSize()!;expect(box.x).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(view.height);
});
test("Global settings switch the server chip without a PC connection",async({page},info)=>{
  const calls=await open(page,{enabled:false,own:{card:true,chip:false}});await expect(page.locator(".device-chip")).toHaveCount(0);
  const more=page.getByRole("banner").getByRole("button",{name:"추가 작업",exact:true});if(await more.isVisible())await more.click();
  await page.getByRole("button",{name:"설정 열기",exact:true}).click();await page.locator(".global-settings").getByRole("button",{name:"일반·화면",exact:true}).click();
  const chip=page.getByRole("switch",{name:"위쪽 칩에 서버 표시"});await expect(chip).toBeEnabled({timeout:15_000});await chip.scrollIntoViewIfNeeded();await chip.click();
  await expect.poll(()=>calls.own).toEqual([{card:true,chip:true}]);await expect(page.locator(".device-chip")).toBeAttached();await page.waitForTimeout(300);await shot(page,`${info.project.name}-own-settings`);
  await chip.click();await expect(page.locator(".device-chip")).toHaveCount(0);
});

// Registered apps add buttons to the header, which leaves the agents far less room.
test("the chip leaves the agents whole in a header full of apps",async({page},info)=>{
  test.skip(info.project.name!=="desktop-1280","sets its own widths");
  await open(page,{running:1,builds:[],own:{card:false,chip:true},chip:true,apps:2});await expect(page.locator(".device-chip")).toBeVisible();
  await expect(page.getByRole("button",{name:"Demo",exact:true}).first()).toBeVisible();
  for(const width of [768,800,900,1024,1181,1280,1366,1520,1521,1920]){
    await page.setViewportSize({width,height:800});await page.waitForTimeout(500);
    const fit=await page.evaluate(()=>{const zone=document.querySelector(".agent-zone")!.getBoundingClientRect(),items=[...document.querySelectorAll(".agent-zone .avatar-mini,.agent-overflow-chip")].map(item=>item.getBoundingClientRect());return{count:items.length,cut:items.filter(item=>item.left<zone.left-1||item.right>zone.right+1).length};});
    expect(fit.count,`${width}`).toBeGreaterThanOrEqual(5);expect(fit.cut,`${width}`).toBe(0);
  }
});
