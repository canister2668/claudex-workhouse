import type { AgentEvent } from "./events";

// Identifies an earlier user input for POST /api/tasks/:provider/:id/rewind.
// Claude inputs are addressed by their transcript entry; Codex inputs by the
// native turn, or by the Workhouse task that ran that turn.
export type InputRewindAnchor = { turnId?: string; taskId?: string; transcriptUuid?: string; remoteTurn?: string };
export type InputRewindMode = "replace" | "branch";

const text = (value: unknown) => typeof value === "string" && value.trim() ? value : undefined;

export function inputRewindAnchor(event: AgentEvent, provider: string, hostId?: string | null): InputRewindAnchor | null {
  if (event.type !== "message" || event.metadata?.role !== "user") return null;
  if (hostId && hostId !== "local") {
    // One task row holds every turn there, so the turn's start time names it.
    const remoteTurn = text(event.metadata?.remoteTurn);
    return remoteTurn && (provider === "claude" || provider === "codex") ? { remoteTurn } : null;
  }
  const source = event as AgentEvent & { turnId?: unknown; taskId?: unknown };
  if (provider === "claude") {
    const transcriptUuid = text(event.metadata?.transcriptUuid);
    return transcriptUuid ? { transcriptUuid } : null;
  }
  if (provider !== "codex") return null;
  const turnId = text(source.turnId) ?? text(event.metadata?.turnId);
  const taskId = text(source.taskId) ?? text(event.metadata?.sourceTaskId);
  if (!turnId && !taskId) return null;
  return { ...(turnId ? { turnId } : {}), ...(taskId ? { taskId } : {}) };
}

// The first input of a session is stored with the workspace instructions in
// front of it. The words the user typed follow this marker.
const REQUEST_MARKER = "[CURRENT USER REQUEST]\n";
export function typedInput(content: string) {
  const marker = content.startsWith("[CLAUDEX ") ? content.indexOf(REQUEST_MARKER) : -1;
  return marker < 0 ? content : content.slice(marker + REQUEST_MARKER.length);
}

export function sameInputRewindAnchor(left: InputRewindAnchor, right: InputRewindAnchor) {
  if (left.remoteTurn || right.remoteTurn) return left.remoteTurn === right.remoteTurn;
  if (left.transcriptUuid || right.transcriptUuid) return left.transcriptUuid === right.transcriptUuid;
  if (left.turnId && right.turnId) return left.turnId === right.turnId;
  return Boolean(left.taskId && left.taskId === right.taskId);
}

// The conversation before the edited input. The replaced input and every
// later row are dropped locally until the server snapshot confirms the rewind.
export function eventsBeforeInput(events: AgentEvent[], anchor: InputRewindAnchor, provider: string, hostId?: string | null) {
  const index = events.findIndex(event => {
    const candidate = inputRewindAnchor(event, provider, hostId);
    return Boolean(candidate && sameInputRewindAnchor(candidate, anchor));
  });
  return index < 0 ? events : events.slice(0, index);
}
