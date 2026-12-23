import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {describe,expect,it} from "vitest";
import {ANTIGRAVITY_DEFAULT_CLI_VERSION,antigravityCredentialsFresh,antigravityUserAgent,fetchAntigravityAccountQuota,mapAntigravityAccountQuota,mapAntigravityQuotaStatus,mergeAntigravityQuotas,readAntigravityCredentials} from "../../src/server/antigravity-quota";

const summary={groups:[{displayName:"Claude and GPT models",buckets:[
  {bucketId:"3p-weekly",window:"weekly",resetTime:"2026-12-08T01:53:21Z",remainingFraction:0.75},
  {bucketId:"3p-5h",window:"5h",resetTime:"2026-12-01T06:53:21Z",remainingFraction:0.4}
]}]};
const summaryWithGemini={groups:[
  {displayName:"Gemini Models",buckets:[
    {bucketId:"gemini-weekly",window:"weekly",resetTime:"2026-12-08T06:01:13Z",remainingFraction:0.955},
    {bucketId:"gemini-5h",window:"5h",resetTime:"2026-12-01T11:01:13Z",remainingFraction:0.848}
  ]},
  {displayName:"Claude and GPT models",buckets:[
    {bucketId:"3p-weekly",window:"weekly",resetTime:"2026-12-08T03:02:23Z",remainingFraction:0.9982968},
    {bucketId:"3p-5h",window:"5h",remainingFraction:1}
  ]}
]};
const perModel={buckets:[
  {modelId:"chat_20706",tokenType:"WTUS",remainingFraction:0},
  {modelId:"gemini-3-flash",remainingFraction:0.9,resetTime:"2026-12-01T06:53:22Z"},
  {modelId:"gemini-2.5-pro",remainingFraction:0.6,resetTime:"2026-12-01T05:00:00Z"},
  {modelId:"claude-opus-5-5-high",remainingFraction:0.4,resetTime:"2026-12-01T06:53:22Z"}
]};

describe("Antigravity account quota",()=>{
  it("formats a CLI-versioned user agent and falls back cleanly on missing or invalid versions",()=>{
    expect(antigravityUserAgent("1.5.21")).toBe("antigravity/cli/1.5.21");
    expect(antigravityUserAgent(" 1.6.0-rc.1 ")).toBe("antigravity/cli/1.6.0-rc.1");
    expect(antigravityUserAgent(null)).toBe(`antigravity/cli/${ANTIGRAVITY_DEFAULT_CLI_VERSION}`);
    expect(antigravityUserAgent("bad version")).toBe(`antigravity/cli/${ANTIGRAVITY_DEFAULT_CLI_VERSION}`);
  });
  it("maps the most-used Gemini model to the 5-hour bar and summary groups to pools",()=>{
    expect(mapAntigravityAccountQuota(summary,perModel)).toEqual({
      fiveHour:{pct:40,resetsAt:"2026-12-01T05:00:00.000Z",durationMins:300},sevenDay:null,exhausted:false,status:"ok",
      modelPools:[{limitId:"antigravity-group-0-claude-and-gpt-models",label:"Claude and GPT models",modelIds:[],
        fiveHour:{pct:60,resetsAt:"2026-12-01T06:53:21.000Z",durationMins:300},sevenDay:{pct:25,resetsAt:"2026-12-08T01:53:21.000Z",durationMins:10080},exhausted:false,status:"ok"}]
    });
  });
  it("maps the Gemini Models summary group (5h + weekly) to top-level bars alongside 3p pools",()=>{
    const mapped=mapAntigravityAccountQuota(summaryWithGemini,{buckets:[{modelId:"gemini-4-neon-xhigh",remainingFraction:0.848,resetTime:"2026-12-01T11:01:13Z"}]})!;
    expect(mapped.fiveHour).toEqual({pct:15.2,resetsAt:"2026-12-01T11:01:13.000Z",durationMins:300});
    expect(mapped.sevenDay).toEqual({pct:4.5,resetsAt:"2026-12-08T06:01:13.000Z",durationMins:10080});
    expect(mapped.status).toBe("ok");
    expect(mapped.modelPools).toHaveLength(1);
    expect(mapped.modelPools?.[0]).toMatchObject({label:"Claude and GPT models",fiveHour:{pct:0},sevenDay:{pct:0.2,resetsAt:"2026-12-08T03:02:23.000Z"}});
  });
  it("keeps the summary 5h bar when per-model buckets report the binding weekly limit",()=>{
    const now=Date.parse("2026-12-21T06:04:19Z");
    const weeklyBound={groups:[{displayName:"Gemini Models",buckets:[
      {bucketId:"gemini-weekly",window:"weekly",resetTime:"2026-12-27T01:00:09Z",remainingFraction:0.110545926},
      {bucketId:"gemini-5h",window:"5h",resetTime:"2026-12-21T10:38:25Z",remainingFraction:0.9514932}
    ]}]};
    const perModelWeekly={buckets:[
      {modelId:"gemini-4-neon-high",remainingFraction:0.110545926,resetTime:"2026-12-27T01:00:09Z"},
      {modelId:"gemini-helium-high",remainingFraction:0.110545926,resetTime:"2026-12-27T01:00:09Z"}
    ]};
    const mapped=mapAntigravityAccountQuota(weeklyBound,perModelWeekly,now)!;
    expect(mapped.fiveHour).toEqual({pct:4.9,resetsAt:"2026-12-21T10:38:25.000Z",durationMins:300});
    expect(mapped.sevenDay).toEqual({pct:88.9,resetsAt:"2026-12-27T01:00:09.000Z",durationMins:10080});
    expect(mapAntigravityAccountQuota(null,perModelWeekly,now)?.fiveHour??null).toBeNull();
  });
  it("returns null when nothing usable came back",()=>{
    expect(mapAntigravityAccountQuota(null,{buckets:[{modelId:"tab_flash",remainingFraction:1}]})).toBeNull();
  });
  it("maps the aicode quota status: the Gemini group is the main bar, others are pools",()=>{
    const body={quotaSummary:{groups:[
      {displayName:"Gemini Models",buckets:[{bucketId:"gemini-weekly",refreshWindowLabel:"weekly",remainingFraction:0.9,resetTime:"2026-12-08T03:01:34Z"},{bucketId:"gemini-5h",refreshWindowLabel:"5h",remainingFraction:0.5,resetTime:"2026-12-01T08:01:34Z"}]},
      {displayName:"Claude and GPT models",buckets:[{bucketId:"3p-weekly",refreshWindowLabel:"weekly",remainingFraction:0.9982968},{bucketId:"3p-5h",refreshWindowLabel:"5h",remainingFraction:0.99659353}]}
    ]}};
    const quota=mapAntigravityQuotaStatus(body)!;
    expect(quota.fiveHour).toEqual({pct:50,resetsAt:"2026-12-01T08:01:34.000Z",durationMins:300});
    expect(quota.sevenDay?.pct).toBe(10);
    expect(quota.modelPools?.[0]).toMatchObject({label:"Claude and GPT models",fiveHour:{pct:0.3},sevenDay:{pct:0.2}});
  });
  it("prefers live daily-cloudcode-pa Gemini 5h and weekly usage over untouched aicode zeros",()=>{
    const daily=mapAntigravityAccountQuota(summaryWithGemini,{buckets:[{modelId:"gemini-4-neon-xhigh",remainingFraction:0.848,resetTime:"2026-12-01T11:01:13Z"}]});
    const aicode=mapAntigravityQuotaStatus({quotaSummary:{groups:[
      {displayName:"Gemini Models",buckets:[{bucketId:"gemini-weekly",refreshWindowLabel:"weekly",remainingFraction:1,resetTime:"2026-12-08T09:24:00Z"},{bucketId:"gemini-5h",refreshWindowLabel:"5h",remainingFraction:1,resetTime:"2026-12-01T14:24:00Z"}]},
      {displayName:"Claude and GPT models",buckets:[{bucketId:"3p-weekly",refreshWindowLabel:"weekly",remainingFraction:0.9982968,resetTime:"2026-12-08T03:02:23Z"},{bucketId:"3p-5h",refreshWindowLabel:"5h",remainingFraction:1}]}
    ]}});
    const merged=mergeAntigravityQuotas(daily,aicode)!;
    expect(merged.fiveHour).toEqual({pct:15.2,resetsAt:"2026-12-01T11:01:13.000Z",durationMins:300});
    expect(merged.sevenDay).toEqual({pct:4.5,resetsAt:"2026-12-08T06:01:13.000Z",durationMins:10080});
    expect(merged.status).toBe("ok");
    expect(merged.modelPools).toHaveLength(1);
    expect(merged.modelPools?.[0]).toMatchObject({label:"Claude and GPT models",fiveHour:{pct:0},sevenDay:{pct:0.2,resetsAt:"2026-12-08T03:02:23.000Z"}});
  });
  it("omits an untouched 0% aicode weekly bar when daily-cloudcode-pa only returns a 5h Gemini bucket",()=>{
    const daily=mapAntigravityAccountQuota(summary,{buckets:[{modelId:"gemini-3-flash",remainingFraction:0.93,resetTime:"2026-12-01T11:01:13Z"}]});
    const aicode=mapAntigravityQuotaStatus({quotaSummary:{groups:[
      {displayName:"Gemini Models",buckets:[{bucketId:"gemini-weekly",refreshWindowLabel:"weekly",remainingFraction:1,resetTime:"2026-12-08T08:52:14Z"},{bucketId:"gemini-5h",refreshWindowLabel:"5h",remainingFraction:1,resetTime:"2026-12-01T13:52:14Z"}]}
    ]}});
    const merged=mergeAntigravityQuotas(daily,aicode)!;
    expect(merged.fiveHour).toEqual({pct:7,resetsAt:"2026-12-01T11:01:13.000Z",durationMins:300});
    expect(merged.sevenDay).toBeNull();
  });
  it("keeps aicode Gemini 5h and weekly readings when aicode actively meters Gemini usage",()=>{
    const daily=mapAntigravityAccountQuota(null,{buckets:[{modelId:"gemini-3-flash",remainingFraction:1,resetTime:"2026-12-01T13:52:14Z"}]});
    const aicode=mapAntigravityQuotaStatus({quotaSummary:{groups:[
      {displayName:"Gemini Models",buckets:[{bucketId:"gemini-weekly",refreshWindowLabel:"weekly",remainingFraction:0.92,resetTime:"2026-12-08T03:01:34Z"},{bucketId:"gemini-5h",refreshWindowLabel:"5h",remainingFraction:0.75,resetTime:"2026-12-01T11:01:13Z"}]}
    ]}});
    const merged=mergeAntigravityQuotas(daily,aicode)!;
    expect(merged.fiveHour).toEqual({pct:25,resetsAt:"2026-12-01T11:01:13.000Z",durationMins:300});
    expect(merged.sevenDay).toEqual({pct:8,resetsAt:"2026-12-08T03:01:34.000Z",durationMins:10080});
    expect(merged.status).toBe("ok");
  });
  it("queries daily-cloudcode-pa alongside aicode with the CLI-versioned user agent",async()=>{
    const calls:any[]=[];
    const fake=(async(url:string,init:any)=>{
      calls.push({url,init});
      if(url.includes("aicode.googleapis.com"))return new Response(JSON.stringify({quotaSummary:{groups:[
        {displayName:"Gemini Models",buckets:[{bucketId:"gemini-weekly",refreshWindowLabel:"weekly",remainingFraction:1,resetTime:"2026-12-08T08:52:14Z"},{bucketId:"gemini-5h",refreshWindowLabel:"5h",remainingFraction:1,resetTime:"2026-12-01T13:52:14Z"}]},
        {displayName:"Claude and GPT models",buckets:[{bucketId:"3p-weekly",refreshWindowLabel:"weekly",remainingFraction:0.9982968,resetTime:"2026-12-08T03:02:23Z"},{bucketId:"3p-5h",refreshWindowLabel:"5h",remainingFraction:1}]}
      ]}}),{status:200});
      if(url.startsWith("https://daily-cloudcode-pa.googleapis.com/v1internal:")){
        return new Response(JSON.stringify(url.endsWith("retrieveUserQuotaSummary")?summaryWithGemini:perModel),{status:200});
      }
      return new Response("{}",{status:500});
    }) as unknown as typeof fetch;
    const quota=await fetchAntigravityAccountQuota({accessToken:"t",expiresAt:null,projectId:"proj-1"},fake,{cliVersion:"1.5.21"});
    expect(quota.fiveHour?.pct).toBe(40);
    expect(quota.sevenDay?.pct).toBe(4.5);
    expect(calls.every(call=>call.init.headers["User-Agent"]==="antigravity/cli/1.5.21")).toBe(true);
    expect(calls.some(call=>call.url.startsWith("https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary"))).toBe(true);
    expect(calls.some(call=>call.url.includes("aicode.googleapis.com/v1alpha:fetchQuotaStatus"))).toBe(true);
    expect(calls.some(call=>call.url.startsWith("https://cloudcode-pa.googleapis.com/"))).toBe(false);
  });
  it("falls back to cloudcode-pa when daily-cloudcode-pa and aicode both fail",async()=>{
    const calls:any[]=[];
    const fake=(async(url:string,init:any)=>{
      calls.push({url,init});
      if(url.includes("aicode.googleapis.com")||url.includes("daily-cloudcode-pa.googleapis.com"))return new Response("{}",{status:404});
      return new Response(JSON.stringify(url.endsWith("retrieveUserQuotaSummary")?summary:perModel),{status:200});
    }) as unknown as typeof fetch;
    const quota=await fetchAntigravityAccountQuota({accessToken:"t",expiresAt:null,projectId:"proj-1"},fake);
    expect(quota.fiveHour?.pct).toBe(40);
    const legacyCalls=calls.filter(call=>call.url.startsWith("https://cloudcode-pa.googleapis.com/"));
    expect(legacyCalls).toHaveLength(2);
    expect(legacyCalls.every(call=>call.init.headers["User-Agent"]===`antigravity/cli/${ANTIGRAVITY_DEFAULT_CLI_VERSION}`&&JSON.parse(call.init.body).project==="proj-1")).toBe(true);
  });
  it("propagates 401 without calling the legacy host so the caller can refresh the OAuth token",async()=>{
    const calls:string[]=[];
    const fake=(async(url:string)=>{calls.push(url);return new Response("{}",{status:401});}) as unknown as typeof fetch;
    await expect(fetchAntigravityAccountQuota({accessToken:"t",expiresAt:null,projectId:"proj-1"},fake)).rejects.toMatchObject({statusCode:401});
    expect(calls.some(url=>url.startsWith("https://cloudcode-pa.googleapis.com/"))).toBe(false);
  });
  it("reads the stored token and reports staleness",()=>{
    const home=fs.mkdtempSync(path.join(os.tmpdir(),"agy-quota-")),directory=path.join(home,".gemini","antigravity-cli");
    fs.mkdirSync(path.join(directory,"cache"),{recursive:true});
    fs.writeFileSync(path.join(directory,"antigravity-oauth-token"),JSON.stringify({token:{access_token:"abc",expiry:"2026-12-01T11:26:09.900026458+09:00"}}));
    fs.writeFileSync(path.join(directory,"cache","default_project_id.txt"),"proj-1\n");
    const credentials=readAntigravityCredentials(home);
    expect(credentials).toEqual({accessToken:"abc",expiresAt:Date.parse("2026-12-01T11:26:09.900+09:00"),projectId:"proj-1"});
    expect(antigravityCredentialsFresh(credentials,Date.parse("2026-12-01T11:00:00+09:00"))).toBe(true);
    expect(antigravityCredentialsFresh(credentials,Date.parse("2026-12-01T11:26:00+09:00"))).toBe(false);
    fs.rmSync(home,{recursive:true,force:true});
  });
});
