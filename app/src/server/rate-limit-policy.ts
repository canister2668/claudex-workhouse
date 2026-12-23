import type {FastifyInstance,FastifyReply,FastifyRequest} from "fastify";
import rateLimit from "@fastify/rate-limit";

export type RateLimitRequest={url:string;ip:string;actor?:unknown};

export function bypassGlobalRateLimit(request:RateLimitRequest){
  return !request.url.startsWith("/api/")||request.url.startsWith("/api/health");
}

export function globalRateLimitKey(request:RateLimitRequest){
  return String(request.actor??request.ip);
}

export const SCREEN_ID_HEADER="x-claudex-screen-id";
const SCREEN_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The browser picks this value, so it only spreads reads out; the account ceiling is what holds. */
export function screenRateLimitKey(request:RateLimitRequest&{headers:Record<string,unknown>}){
  const id=request.headers[SCREEN_ID_HEADER];
  return `${globalRateLimitKey(request)}\n${typeof id==="string"&&SCREEN_ID.test(id)?id.toLowerCase():"no-screen"}`;
}

/** Requests per minute. */
export const RATE_LIMITS={anonymous:180,screenReads:180,accountReads:720,accountWrites:180};
/** route: a route's own limit. The others are the shared limits below. */
export type RateLimitScope="address"|"screen"|"account"|"write"|"route";
const READS=new Set(["GET","HEAD","OPTIONS"]);

export function rateLimitError(scope:RateLimitScope,ttlMs:number){
  const seconds=Math.max(1,Math.ceil(ttlMs/1000));
  return Object.assign(new Error(`Too many requests. Try again in ${seconds} seconds.`),{statusCode:429,code:"RATE_LIMITED",errorParams:{seconds,scope}});
}

/**
 * Register after the hook that sets request.actor. A route with its own
 * rateLimit config keeps exactly that limit, counted per account. The rest
 * share: one bucket per address before sign-in, and per account a write bucket
 * apart from reads, so polling can never use up what a message needs.
 */
export async function registerRateLimits(app:FastifyInstance,limits=RATE_LIMITS){
  await app.register(rateLimit,{
    global:false,timeWindow:"1 minute",allowList:bypassGlobalRateLimit,keyGenerator:globalRateLimitKey,
    errorResponseBuilder:(_request,context)=>rateLimitError("route",context.ttl)
  });
  const limiter=(max:number,keyGenerator:(request:FastifyRequest)=>string=globalRateLimitKey)=>app.createRateLimit({max,timeWindow:"1 minute",keyGenerator});
  const anonymous=limiter(limits.anonymous),writes=limiter(limits.accountWrites),accountReads=limiter(limits.accountReads),screenReads=limiter(limits.screenReads,screenRateLimitKey);
  const check=async(scope:RateLimitScope,limit:ReturnType<typeof limiter>,request:FastifyRequest,reply:FastifyReply)=>{
    const result=await limit(request);
    if(result.isAllowed)return;
    reply.headers({"x-ratelimit-limit":result.max,"x-ratelimit-remaining":result.remaining,"x-ratelimit-reset":result.ttlInSeconds});
    if(!result.isExceeded)return;
    reply.header("retry-after",Math.max(1,result.ttlInSeconds));
    throw rateLimitError(scope,result.ttl);
  };
  app.addHook("onRequest",async(request,reply)=>{
    if(bypassGlobalRateLimit(request)||(request.routeOptions?.config as {rateLimit?:unknown}|undefined)?.rateLimit!=null)return;
    if((request as RateLimitRequest).actor===undefined)return check("address",anonymous,request,reply);
    if(!READS.has(request.method))return check("write",writes,request,reply);
    // A screen that is already refused must not eat into the account ceiling.
    await check("screen",screenReads,request,reply);
    await check("account",accountReads,request,reply);
  });
}
