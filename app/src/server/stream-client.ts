import type {FastifyReply,FastifyRequest} from "fastify";

/**
 * True when the screen left while its request still waited, for example for the
 * database. Its "close" event has then already passed, so a stream opened now
 * would never be cleaned up: it keeps its slot and its timers until a restart.
 * Ask right before taking a slot, with no `await` in between.
 */
export function streamClientGone(request:FastifyRequest,reply:FastifyReply){
  if(!request.raw.socket.destroyed&&!reply.raw.destroyed)return false;
  reply.hijack();return true;
}
