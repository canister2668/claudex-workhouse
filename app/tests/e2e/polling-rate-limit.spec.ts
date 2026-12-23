import {expect,test,type Page} from "@playwright/test";

type Net={limitReads:boolean;send:"ok"|"refuse-long"|"refuse-once";sendKeys:string[];reads:string[];readAt:number[]};
async function open(page:Page,status:"completed"|"running"):Promise<Net>{
  const net:Net={limitReads:false,send:"ok",sendKeys:[],reads:[],readAt:[]},now=new Date().toISOString();
  await page.addInitScript(()=>{
    localStorage.setItem("claudex-ui-locale","ko");
    class SilentEventSource{onerror=null;constructor(public url:string){}addEventListener(){}close(){}}
    Object.defineProperty(globalThis,"EventSource",{value:SilentEventSource,configurable:true});
  });
  const task={id:"limit-task",provider:"claude",nativeId:"limit-task",threadId:"dddddddd-dddd-4ddd-8ddd-dddddddddddd",projectId:"p",title:"limit session",prompt:"fixture",status,createdAt:now,updatedAt:now,result:"done",error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",executionHostId:"local",workspaceId:"w",metadata:{}};
  await page.route("**/api/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,json=(value:unknown)=>route.fulfill({contentType:"application/json",body:JSON.stringify(value)});
    const refuse=(seconds:number,scope:string)=>route.fulfill({status:429,contentType:"application/json",headers:{"Retry-After":String(seconds)},body:JSON.stringify({ok:false,error:`Too many requests. Try again in ${seconds} seconds.`,code:"RATE_LIMITED",errorParams:{seconds,scope}})});
    if(request.method()==="POST"&&/\/(?:messages|message-queue)$/.test(path)){
      net.sendKeys.push(request.headers()["idempotency-key"]??"");
      if(net.send==="refuse-long")return refuse(45,"write");
      if(net.send==="refuse-once"&&net.sendKeys.length===1)return refuse(1,"write");
      return json(path.endsWith("/messages")?{task:{...task,status:"running"}}:{item:{id:"q",prompt:"queued",status:"queued",createdAt:now}});
    }
    if(request.method()==="GET"){net.reads.push(path);net.readAt.push(Date.now());if(net.limitReads)return refuse(3,"screen");}
    if(path==="/api/tasks")return json({tasks:[task],partial:false,warnings:[]});
    if(path.endsWith("/events"))return json({events:[],latestSequence:0});
    if(path.endsWith("/snapshot")||path==="/api/tasks/claude/limit-task")return json({task});
    if(path.endsWith("/message-queue"))return json({items:[],activeTask:null});
    if(path==="/api/provider-connections")return json({singleUser:true,accounts:[{provider:"claude",state:"connected",checkedAt:now}],attempts:[]});
    if(path==="/api/emotion")return json({state:{},codexState:{},outfitsByProvider:{},assets:{},mode:"catch"});
    if(path==="/api/projects")return json({projects:[{id:"p",name:"P",enabled:true}]});
    if(path==="/api/hosts")return json({hosts:[{id:"local",displayName:"Local",status:"online"}]});
    if(path==="/api/workspaces")return json({workspaces:[{id:"w",projectId:"p",hostId:"local",displayName:"P",canonicalPath:"/srv/p"}]});
    if(path==="/api/collaborations")return json({collaborations:[]});
    if(path==="/api/build-progress")return json({builds:[]});
    if(path==="/api/providers/codex/models")return json({catalog:{models:[],permissions:[]}});
    if(path.startsWith("/api/providers/"))return json({permissions:[],models:[],efforts:[],catalog:{models:[]}});
    if(path.startsWith("/api/system-settings/"))return json(path.endsWith("ui-locale")?{locale:"ko"}:{settings:null});
    if(path==="/api/quota")return json({claude:{},codex:{},fetchedAt:now});
    if(path==="/api/push")return json({preferences:{},publicKey:""});
    if(path==="/api/setup")return json({required:false});
    if(path==="/api/user-input")return json({requests:[]});
    return json({});
  });
  await page.goto("/?task=limit-task",{waitUntil:"domcontentloaded"});
  await expect(composer(page)).toBeVisible();
  return net;
}
const composer=(page:Page)=>page.locator(".composer-input textarea:visible").first();
const sendButton=(page:Page)=>page.locator(".composer-main").locator("visible=true").first();
const setVisibility=(page:Page,state:"visible"|"hidden")=>page.evaluate(value=>{Object.defineProperty(document,"visibilityState",{value,configurable:true});Object.defineProperty(document,"hidden",{value:value==="hidden",configurable:true});document.dispatchEvent(new Event("visibilitychange"));},state);

test("a refused refresh stays quiet, waits, and picks up again by itself",async({page})=>{
  const net=await open(page,"running");
  await page.waitForTimeout(1_000);net.limitReads=true;net.reads=[];net.readAt=[];
  await expect.poll(()=>net.reads.length,{timeout:10_000}).toBeGreaterThan(0);
  // Reads already on their way may still arrive; after that, none before the 3 seconds are over.
  await page.waitForTimeout(3_000);const first=net.readAt[0]!,refused=net.reads.length;
  expect(net.readAt.filter(at=>at>first+500&&at<first+3_000)).toEqual([]);
  await expect(page.getByText(/요청이 많아|Too many requests/)).toHaveCount(0);
  await expect(page.locator(".error-band")).toHaveCount(0);
  net.limitReads=false;
  await expect.poll(()=>net.reads.length,{timeout:8_000}).toBeGreaterThan(refused);
});

for(const status of ["completed","running"] as const)test(`a refused send explains itself in Korean and keeps the text (${status} session)`,async({page})=>{
  const net=await open(page,status);net.send="refuse-long";
  await composer(page).fill("지우면 안 되는 글");await sendButton(page).click();
  await expect(page.getByText("요청이 많아 잠시 멈췄습니다. 45초 뒤에 다시 시도해 주세요.").first()).toBeVisible();
  await expect(composer(page)).toHaveValue("지우면 안 되는 글");
  // Background reads that succeed meanwhile must not wipe the explanation.
  await page.waitForTimeout(6_000);
  await expect(page.getByText("요청이 많아 잠시 멈췄습니다. 45초 뒤에 다시 시도해 주세요.").first()).toBeVisible();
  expect(net.sendKeys).toHaveLength(1);
});

test("a briefly refused send goes through once with the same key",async({page})=>{
  const net=await open(page,"running");net.send="refuse-once";
  await composer(page).fill("잠깐 막힌 글");await sendButton(page).click();
  await expect(composer(page)).toHaveValue("",{timeout:8_000});
  expect(net.sendKeys).toHaveLength(2);expect(net.sendKeys[0]).toMatch(/^[0-9a-f-]{36}$/);expect(net.sendKeys[1]).toBe(net.sendKeys[0]);
  await expect(page.getByText(/요청이 많아/)).toHaveCount(0);
});

test("a hidden page asks for nothing and refreshes once when it returns",async({page})=>{
  const net=await open(page,"running");await page.waitForTimeout(1_000);
  await setVisibility(page,"hidden");await page.waitForTimeout(500);net.reads=[];
  await page.waitForTimeout(6_000);expect(net.reads).toEqual([]);
  await setVisibility(page,"visible");await page.waitForTimeout(1_000);
  for(const path of ["/api/build-progress","/api/user-input","/api/tasks/claude/limit-task/message-queue","/api/tasks/claude/limit-task/activity"])expect(net.reads.filter(item=>item===path),path).toHaveLength(1);
});
