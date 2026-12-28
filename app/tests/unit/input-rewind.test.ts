import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { claudeInputUuid, claudeRewindPoint, claudeTranscriptEvents, pruneAbandonedTranscriptBranches } from "../../src/server/claude-transcript.js";
import { rewoundThreadMember, supersededByRewind } from "../../src/server/events.js";
import { eventsBeforeInput, inputRewindAnchor, typedInput } from "../../src/web/input-rewind.js";
import { mergeTerminalSnapshot } from "../../src/web/live-events.js";
import type { AgentEvent } from "../../src/web/events.js";

const created: string[] = [];
afterEach(() => { for (const directory of created.splice(0)) fs.rmSync(directory, { recursive: true, force: true }); });

const at = (second: number) => `2026-11-04T00:00:${String(second).padStart(2, "0")}.000Z`;
const user = (uuid: string, parentUuid: string | null, content: string, second: number) => ({ type: "user", uuid, parentUuid, timestamp: at(second), message: { role: "user", content } });
const assistant = (uuid: string, parentUuid: string, text: string, second: number) => ({ type: "assistant", uuid, parentUuid, timestamp: at(second), message: { id: `msg-${uuid}`, content: [{ type: "text", text }] } });
const system = (uuid: string, parentUuid: string, second: number) => ({ type: "system", uuid, parentUuid, timestamp: at(second), subtype: "turn_duration" });

// The shape Claude Code 2.1.318 writes after `--resume <id> --resume-session-at
// <entry>`: the replacement prompt is appended as a sibling of the original.
const ids = {
  one: "00000000-0000-4000-8000-000000000001", oneAnswer: "00000000-0000-4000-8000-000000000002", oneEnd: "00000000-0000-4000-8000-000000000003",
  two: "00000000-0000-4000-8000-000000000004", twoAnswer: "00000000-0000-4000-8000-000000000005", twoEnd: "00000000-0000-4000-8000-000000000006",
  three: "00000000-0000-4000-8000-000000000007", threeAnswer: "00000000-0000-4000-8000-000000000008", threeEnd: "00000000-0000-4000-8000-000000000009",
  edited: "00000000-0000-4000-8000-00000000000a", editedAnswer: "00000000-0000-4000-8000-00000000000b", editedEnd: "00000000-0000-4000-8000-00000000000c",
  four: "00000000-0000-4000-8000-00000000000d", fourAnswer: "00000000-0000-4000-8000-00000000000e"
};
const linear = [
  user(ids.one, null, "Say ONE", 1), assistant(ids.oneAnswer, ids.one, "ONE", 2), system(ids.oneEnd, ids.oneAnswer, 3),
  user(ids.two, ids.oneEnd, "Say TWO", 4), assistant(ids.twoAnswer, ids.two, "TWO", 5), system(ids.twoEnd, ids.twoAnswer, 6),
  user(ids.three, ids.twoEnd, "Say THREE", 7), assistant(ids.threeAnswer, ids.three, "THREE", 8), system(ids.threeEnd, ids.threeAnswer, 9)
];
const rewound = [
  ...linear,
  user(ids.edited, ids.oneEnd, "Say TWO-EDITED", 10), assistant(ids.editedAnswer, ids.edited, "TWO-EDITED", 11), system(ids.editedEnd, ids.editedAnswer, 12),
  user(ids.four, ids.editedEnd, "Say FOUR", 13), assistant(ids.fourAnswer, ids.four, "FOUR", 14)
];

function transcript(rows: unknown[], name = "11111111-1111-4111-8111-111111111111") {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claudex-input-rewind-")); created.push(root);
  const file = path.join(root, `${name}.jsonl`);
  fs.writeFileSync(file, rows.map(row => JSON.stringify(row)).join("\n") + "\n");
  return file;
}
const texts = (events: any[]) => events.filter(event => event.type === "message" || event.type === "message_completed").map(event => event.content);

describe("Claude transcript branches", () => {
  it("returns a linear transcript untouched", () => {
    const items = linear.map(entry => ({ entry }));
    expect(pruneAbandonedTranscriptBranches(items)).toBe(items);
  });

  it("shows only the newest branch after an input was replaced", () => {
    const result = claudeTranscriptEvents(transcript(rewound), null);
    expect(texts(result.events)).toEqual(["Say ONE", "ONE", "Say TWO-EDITED", "TWO-EDITED", "Say FOUR", "FOUR"]);
    expect(result.turns).toBe(3);
  });

  it("anchors every user input on its transcript entry", () => {
    const inputs = claudeTranscriptEvents(transcript(linear), null).events.filter((event: any) => event.metadata?.role === "user");
    expect(inputs.map((event: any) => event.metadata.transcriptUuid)).toEqual([ids.one, ids.two, ids.three]);
  });

  it("follows a compaction boundary's logical parent when pruning", () => {
    const boundary = "00000000-0000-4000-8000-0000000000f0", after = "00000000-0000-4000-8000-0000000000f1";
    const rows = [...linear,
      { type: "system", subtype: "compact_boundary", uuid: boundary, parentUuid: null, logicalParentUuid: ids.threeEnd, timestamp: at(9), compactMetadata: { trigger: "manual" } },
      user(after, boundary, "After compact", 9),
      user(ids.edited, ids.oneEnd, "Say TWO-EDITED", 10)];
    expect(texts(claudeTranscriptEvents(transcript(rows), null).events)).toEqual(["Say ONE", "ONE", "Say TWO-EDITED"]);
  });

  it("resolves the kept entry for a truncating resume", () => {
    const file = transcript(rewound);
    expect(claudeRewindPoint(file, ids.four)).toMatchObject({ sessionId: "11111111-1111-4111-8111-111111111111", resumeAt: ids.editedEnd, prompt: "Say FOUR" });
    expect(claudeRewindPoint(file, ids.one).resumeAt).toBeNull();
  });

  it("refuses inputs on an abandoned branch and non-input entries", () => {
    const file = transcript(rewound);
    expect(() => claudeRewindPoint(file, ids.three)).toThrow(expect.objectContaining({ code: "REWIND_TARGET_NOT_FOUND" }));
    expect(() => claudeRewindPoint(file, ids.fourAnswer)).toThrow(expect.objectContaining({ code: "REWIND_TARGET_NOT_INPUT" }));
  });
});

describe("superseded thread rows", () => {
  const row = (id: string, status: string, metadata: Record<string, unknown> = {}, provider = "codex") => ({ id, provider, status, metadata }) as any;
  const old = row("old", "completed", { superseded: { taskId: "old", byTaskId: "new" } });

  it("hides a replaced turn while the replacement runs and after the rewind was confirmed", () => {
    expect(supersededByRewind(old, new Map([["new", row("new", "running")]]))).toBe(true);
    expect(supersededByRewind(old, new Map([["new", row("new", "failed", { rewindAppliedTaskId: "new" })]]))).toBe(true);
  });

  it("shows the turn again when the replacement ended before history moved", () => {
    expect(supersededByRewind(old, new Map([["new", row("new", "failed")]]))).toBe(false);
  });

  it("ignores a mark copied from another task's metadata", () => {
    const copied = row("follow-up", "completed", { superseded: { taskId: "old", byTaskId: "new" } });
    expect(supersededByRewind(copied, new Map([["new", row("new", "running")]]))).toBe(false);
    expect(rewoundThreadMember(copied)).toBe(false);
    expect(rewoundThreadMember(old)).toBe(true);
  });
});

describe("web input anchors", () => {
  const input = (content: string, extra: Record<string, unknown> = {}, metadata: Record<string, unknown> = {}) => ({ type: "message", content, metadata: { role: "user", ...metadata }, ...extra }) as AgentEvent;

  it("addresses Claude inputs by transcript entry and Codex inputs by turn or task", () => {
    expect(inputRewindAnchor(input("a", {}, { transcriptUuid: ids.one }), "claude")).toEqual({ transcriptUuid: ids.one });
    expect(inputRewindAnchor(input("a"), "claude")).toBeNull();
    expect(inputRewindAnchor(input("a", { taskId: "codex:deck:1" }, { turnId: "turn-1" }), "codex")).toEqual({ turnId: "turn-1", taskId: "codex:deck:1" });
    expect(inputRewindAnchor(input("a", { taskId: "codex:deck:1" }), "grok")).toBeNull();
    expect(inputRewindAnchor({ type: "message_completed", content: "a", metadata: { turnId: "turn-1" } } as AgentEvent, "codex")).toBeNull();
  });

  it("drops the edited input and everything after it", () => {
    const events = [input("one", {}, { turnId: "t1" }), { type: "message_completed", content: "ONE" } as AgentEvent, input("two", {}, { turnId: "t2" }), { type: "message_completed", content: "TWO" } as AgentEvent];
    expect(eventsBeforeInput(events, { turnId: "t2" }, "codex").map(event => event.content)).toEqual(["one", "ONE"]);
    expect(eventsBeforeInput(events, { turnId: "missing" }, "codex")).toBe(events);
  });
});

// Local Codex sessions open in CodexSessions and every other session in App.
// The edit button shows only where the view passes the handler.
describe("session views that offer input editing", () => {
  it.each(["App.svelte", "CodexSessions.svelte"])("%s passes the edit handler to its conversation", file => {
    const source = fs.readFileSync(path.resolve(import.meta.dirname, "../../src/web", file), "utf8");
    expect(source).toMatch(/<Conversation [^\n]*oneditinput=\{inputEditAvailable\?rewindInput:null\}/);
    expect(source).toContain("/rewind`");
  });
});

// The browser adds the request before Claude writes it to the transcript. When
// the turn ends, the two copies merge and the row must stay editable.
describe("an input sent while the session stays open", () => {
  const sent = (content: string): AgentEvent => ({ type: "message", content, timestamp: at(1), taskId: "claude:a", metadata: { role: "user", section: "request" } });
  const stored = (content: string, taskId?: string): AgentEvent => ({ type: "message", content, timestamp: at(3), ...(taskId ? { taskId } : {}), metadata: { role: "user", transcriptUuid: ids.one } });
  const wrapped = "[CLAUDEX WORKSPACE INSTRUCTIONS]\nrules\n[END CLAUDEX WORKSPACE INSTRUCTIONS]\n\n[CURRENT USER REQUEST]\nhi";
  it("keeps the transcript identity after the turn ends", () => {
    const rows = mergeTerminalSnapshot([stored("hi", "claude:a")], [sent("hi")]);
    expect(rows).toHaveLength(1);
    expect(inputRewindAnchor(rows[0]!, "claude")).toEqual({ transcriptUuid: ids.one });
  });
  it("joins a first input that is stored behind workspace instructions", () => {
    const rows = mergeTerminalSnapshot([stored(wrapped)], [sent("hi")]);
    expect(rows.map(row => row.content)).toEqual(["hi"]);
    expect(inputRewindAnchor(rows[0]!, "claude")).toEqual({ transcriptUuid: ids.one });
  });
  it("edits only the words the user typed", () => {
    expect(typedInput(wrapped)).toBe("hi");
    expect(typedInput("plain [CURRENT USER REQUEST]\ntext")).toBe("plain [CURRENT USER REQUEST]\ntext");
  });
});

describe("an input of a session on another computer", () => {
  it("is found by its words from the end of the live branch", () => {
    const again = "00000000-0000-4000-8000-0000000000aa";
    const file = transcript([...linear, user(again, ids.threeEnd, "[CLAUDEX WORKSPACE INSTRUCTIONS]\nrules\n\n[CURRENT USER REQUEST]\nSay TWO", 10)]);
    expect(claudeInputUuid(file, ["Say TWO", "Say THREE", "Say TWO"], at(4))).toBe(ids.two);
    expect(claudeInputUuid(file, ["Say TWO"], at(10))).toBe(again);
    // A later request that never reached the transcript does not shift the search.
    expect(claudeInputUuid(file, ["Say THREE", "never sent"], at(7))).toBe(ids.three);
  });
  it("is refused when the words or the time do not fit", () => {
    const file = transcript(linear);
    expect(() => claudeInputUuid(file, ["Say NINE"], at(4))).toThrow(/not found/);
    expect(() => claudeInputUuid(file, ["Say TWO"], "2026-11-04T05:00:00.000Z")).toThrow(/not found/);
    expect(() => claudeInputUuid(transcript(rewound), ["Say THREE"], at(7))).toThrow(/not found/);
  });
  it("is named by the start of its turn", () => {
    const row = (remoteTurn?: string): AgentEvent => ({ type: "message", content: "계속", taskId: "claude:remote:a", metadata: { role: "user", ...(remoteTurn ? { remoteTurn } : {}) } } as AgentEvent);
    const events = [row(at(1)), row(at(2)), row(at(3))];
    expect(inputRewindAnchor(events[1]!, "claude", "pc")).toEqual({ remoteTurn: at(2) });
    expect(inputRewindAnchor(row(), "claude", "pc")).toBeNull();
    expect(inputRewindAnchor(events[1]!, "antigravity", "pc")).toBeNull();
    expect(eventsBeforeInput(events, { remoteTurn: at(2) }, "claude", "pc")).toEqual([events[0]]);
  });
});
