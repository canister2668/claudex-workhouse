import type {ServerResponse} from "node:http";
import type {FastifyReply,FastifyRequest} from "fastify";

/**
 * True when the screen left while its request still waited, for example for the
 * database. Its "close" event has then already passed, so a stream opened now
 * would never be cleaned up: it keeps its slot and its timers until a restart.
 * Ask right before taking a slot, with no `await` in between.
 */
export function streamClientGone(request:FastifyRequest,reply:FastifyReply){
  const socket=request.raw.socket;
  if(socket&&!socket.destroyed&&!reply.raw.destroyed)return false;
  reply.hijack();return true;
}

/**
 * Takes over the response for an event stream. The end of the connection is
 * watched before `setup` runs, so whatever it registered with `onClose` is
 * undone once, also when `setup` fails halfway. `setup` must not wait: take
 * slots, timers and subscriptions in it, and look things up before the call.
 */
export function openStream(request:FastifyRequest,reply:FastifyReply,setup:(response:ServerResponse,onClose:(undo:()=>void)=>void,close:()=>void)=>void){
  if(streamClientGone(request,reply))return;
  reply.hijack();
  const response=reply.raw,undos:Array<()=>void>=[];let closed=false;
  const close=()=>{if(closed)return;closed=true;for(const undo of undos.splice(0))undo();};
  request.raw.once("close",close);response.once("close",close);response.on("error",close);
  try{setup(response,undo=>{if(closed)undo();else undos.push(undo);},close);}
  catch(error){close();response.destroy();throw error;}
}
