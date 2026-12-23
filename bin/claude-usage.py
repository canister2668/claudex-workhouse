#!/usr/bin/env python3
"""Read plan usage through Claude Code's official /usage screen."""

import json
import os
import pty
import re
import select
import signal
import sys
import time


ANSI_RE = re.compile(
    r"\x1B(?:\][^\x07]*(?:\x07|\x1B\\)|\[[0-?]*[ -/]*[@-~]|[()][A-Z0-9]|[@-_])"
)


def clean_terminal(value: bytes) -> str:
    text = value.decode("utf-8", "replace").replace("\r", "\n")
    text = ANSI_RE.sub("", text).replace("\x0f", "")
    return re.sub(r"\n{3,}", "\n\n", text)


def percentage(section: str):
    match = re.search(r"((?:\d{1,3}%\s+)+)used\b", section, re.IGNORECASE)
    if not match:
        return None
    values = [int(value) for value in re.findall(r"(\d{1,3})%", match.group(1))]
    return max(0, min(100, values[-1])) if values else None


def reset_label(section: str):
    match = re.search(
        r"Resets\s+((?:[A-Z][a-z]{2}\s+\d{1,2},\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm))\s+\(([^)]+)\)",
        section,
        re.IGNORECASE,
    )
    if not match:
        return None
    return f"{match.group(1)} ({match.group(2)})"


def section(text: str, start: str, ends):
    match = re.search(start, text, re.IGNORECASE)
    if not match:
        return ""
    finish = len(text)
    for end in ends:
        candidate = re.search(end, text[match.end() :], re.IGNORECASE)
        if candidate:
            finish = min(finish, match.end() + candidate.start())
    return text[match.end() : finish]


MODEL_WEEK_RE = r"Current week\s*\((?!all models)([^)]+)\)"
MODEL_WEEK_ENDS = [r"Current week\b", r"What's contributing", r"Usage credits"]


def model_weeks(text: str):
    """Per-model weekly windows such as "Current week (Fable)"."""
    weeks = []
    seen = set()
    for match in re.finditer(MODEL_WEEK_RE, text, re.IGNORECASE):
        label = re.sub(r"\s+only$", "", match.group(1).strip(), flags=re.IGNORECASE)
        if not label or label.lower() in seen:
            continue
        rest = text[match.end() :]
        finish = len(rest)
        for end in MODEL_WEEK_ENDS:
            candidate = re.search(end, rest, re.IGNORECASE)
            if candidate:
                finish = min(finish, candidate.start())
        body = rest[:finish]
        pct = percentage(body)
        if pct is None:
            continue
        seen.add(label.lower())
        weeks.append({"label": label, "utilization": pct, "resets_at": None, "reset_label": reset_label(body)})
    return weeks


REFRESHING_RE = re.compile(r"Refreshing…|Refreshing\.\.\.", re.IGNORECASE)
BREAKDOWN_DONE_RE = re.compile(r"Usage credits|Per-model breakdown unavailable|What's contributing", re.IGNORECASE)


def refreshed_tail(text: str):
    """Claude Code 2.1.3xx paints cached limits, then "Refreshing…", then the
    refreshed list that carries the per-model weekly rows. Return the part
    after the last refresh marker, or None when the screen never refreshed."""
    matches = list(REFRESHING_RE.finditer(text))
    return text[matches[-1].end() :] if matches else None


def usage_complete(text: str):
    tail = refreshed_tail(text)
    return bool(BREAKDOWN_DONE_RE.search(text if tail is None else tail))


def parse_usage(text: str):
    tail = refreshed_tail(text)
    result = parse_usage_screen(text)
    if tail is not None:
        refreshed = parse_usage_screen(tail)
        if refreshed["seven_day"] is not None:
            result["seven_day"] = refreshed["seven_day"]
        if refreshed["five_hour"] is not None:
            result["five_hour"] = refreshed["five_hour"]
        if refreshed["model_weeks"]:
            result["model_weeks"] = refreshed["model_weeks"]
        result["ok"] = result["five_hour"] is not None or result["seven_day"] is not None
    return result


def parse_usage_screen(text: str):
    current = section(text, r"Current session\b", [r"Current week\b"])
    weekly = section(
        text,
        r"Current week\s*\(all models\)",
        [r"Current week\s*\((?!all models)[^)]+\)", r"What's contributing", r"Usage credits"],
    )
    current_pct = percentage(current)
    weekly_pct = percentage(weekly)
    plan_match = re.search(r"\bClaude\s+(Free|Pro|Max|Team|Enterprise)\b", text)
    return {
        "ok": current_pct is not None or weekly_pct is not None,
        "source": "claude-cli-usage",
        "plan": plan_match.group(1) if plan_match else None,
        "five_hour": None
        if current_pct is None
        else {"utilization": current_pct, "resets_at": None, "reset_label": reset_label(current)},
        "seven_day": None
        if weekly_pct is None
        else {"utilization": weekly_pct, "resets_at": None, "reset_label": reset_label(weekly)},
        "model_weeks": model_weeks(text),
    }


# Claude Code 2.1.231 renders a rate-limit banner on the /usage screen instead
# of any percentage when the account's usage endpoint is throttled. That is a
# distinct, self-healing state: report it as such so the caller can back off
# rather than re-probing on the short "unavailable" cadence, which is what keeps
# the endpoint throttled in the first place.
RATE_LIMIT_RE = re.compile(r"Usage endpoint is rate limited", re.IGNORECASE)

# Upper bound on waiting for the refreshed per-model rows after the first
# percentage renders; the refresh measured a few seconds on this host.
USAGE_SETTLE_S = 15.0
USAGE_QUICK_SETTLE_S = 3.0

# Spacing between in-screen retries. Only the tests shorten it.
RETRY_SPACING_S = float(os.environ.get("CLAUDE_USAGE_RETRY_SECONDS", "6"))


def probe(binary: str, cwd: str):
    pid, fd = pty.fork()
    if pid == 0:
        os.chdir(cwd)
        env = dict(os.environ)
        env.update(
            {
                "DISABLE_AUTOUPDATER": "1",
                "NO_COLOR": "1",
                "TERM": "xterm-256color",
                "COLUMNS": "100",
                "LINES": "40",
            }
        )
        # The launcher points CLAUDE_CONFIG_DIR at the default ~/.claude path.
        # Claude Code 2.1.229 then looks for onboarding state inside that
        # directory instead of the normal ~/.claude.json and opens first-run
        # setup, even though the existing subscription is authenticated.
        # Let the CLI use its default path resolution for this isolated probe.
        env.pop("CLAUDE_CONFIG_DIR", None)
        os.execvpe(
            binary,
            [
                binary,
                "--ax-screen-reader",
                "--safe-mode",
                "--no-chrome",
                "--permission-mode",
                "plan",
            ],
            env,
        )

    output = bytearray()
    started = time.monotonic()
    trusted = False
    external_imports_answered = False
    usage_sent = False
    exit_sent = False
    result = None
    rate_limited = False
    retries = 0
    retry_at = 0.0
    first_ok_at = None
    try:
        while time.monotonic() - started < 60:
            readable, _, _ = select.select([fd], [], [], 0.25)
            if readable:
                try:
                    chunk = os.read(fd, 65536)
                except OSError:
                    break
                if not chunk:
                    break
                output.extend(chunk)
                if len(output) > 262144:
                    del output[:-262144]

            text = clean_terminal(bytes(output))
            if not trusted and "Quick safety check" in text and (
                "Enter y/n" in text or "Enter to confirm" in text
            ):
                # Claudex Workhouse owns this empty probe directory. Safe mode prevents
                # repository hooks or settings from loading during the probe.
                os.write(fd, b"y\r")
                trusted = True
                started = time.monotonic()
                continue

            if (
                not external_imports_answered
                and "Allow external CLAUDE.md file imports?" in text
                and ("Enter y/n" in text or "Enter to confirm" in text)
            ):
                # The usage probe never needs repository instructions. Refuse imports
                # outside its empty working directory instead of loading project text.
                os.write(fd, b"n\r")
                external_imports_answered = True
                started = time.monotonic()
                continue

            if not usage_sent and time.monotonic() - started > 1.5 and (
                "plan mode on" in text or "manual mode on" in text
            ):
                os.write(fd, b"/usage\r")
                usage_sent = True

            if usage_sent and RATE_LIMIT_RE.search(text):
                rate_limited = True
                # The screen offers an in-place retry. Spend a few spaced
                # attempts here — a single probe is far cheaper than another
                # CLI launch — then give up and let the caller cool down.
                if retries < 3 and time.monotonic() - retry_at > RETRY_SPACING_S:
                    os.write(fd, b"r")
                    retries += 1
                    retry_at = time.monotonic()
                    del output[:]
                    continue
                if time.monotonic() - retry_at > RETRY_SPACING_S:
                    break

            if usage_sent:
                candidate = parse_usage(text)
                if candidate["ok"]:
                    result = candidate
                    if first_ok_at is None:
                        first_ok_at = time.monotonic()
                    # The screen renders progressively; leaving at the first
                    # percentage can drop the per-model weekly rows below it.
                    waited = time.monotonic() - first_ok_at
                    settle = USAGE_SETTLE_S if refreshed_tail(text) is not None else USAGE_QUICK_SETTLE_S
                    complete = usage_complete(text) or waited > settle
                    if not exit_sent and complete:
                        os.write(fd, b"\x1b")
                        time.sleep(0.15)
                        os.write(fd, b"/exit\r")
                        exit_sent = True
                if exit_sent and time.monotonic() - started > 2:
                    break
    finally:
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        try:
            os.waitpid(pid, 0)
        except ChildProcessError:
            pass
        os.close(fd)

    if result:
        return result
    return {
        "ok": False,
        "source": "claude-cli-usage",
        "error": "rate_limited" if rate_limited else "unavailable",
    }


def main():
    if len(sys.argv) >= 2 and sys.argv[1] == "parse":
        print(json.dumps(parse_usage(sys.stdin.read()), ensure_ascii=False))
        return
    if len(sys.argv) != 3:
        raise SystemExit("usage: claude-usage.py CLAUDE_BINARY PROBE_DIRECTORY | parse")
    os.makedirs(sys.argv[2], mode=0o700, exist_ok=True)
    print(
        json.dumps(
            probe(os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])),
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
