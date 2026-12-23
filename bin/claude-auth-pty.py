#!/usr/bin/env python3
"""Run Claude's official auth login in a PTY and emit only safe state events.

Mode "setup-token" runs `claude setup-token` instead and, on success, emits
the issued long-lived token once as {"event":"helper/token"} on stdout (a
private pipe to the parent). No other raw output ever leaves this process.

The parent process sends JSON lines on stdin:
  {"type":"code","value":"..."} or {"type":"cancel"}

Raw PTY output and submitted codes never leave this process.
"""

import ctypes
import fcntl
import json
import os
import pty
import re
import select
import signal
import struct
import sys
import termios
import time


ANSI_RE = re.compile(
    r"\x1B(?:\][^\x07]*(?:\x07|\x1B\\)|\[[0-?]*[ -/]*[@-~]|[()][A-Z0-9]|[@-_])"
)
URL_RE = re.compile(r"https://[^\s\x00-\x20<>\"']{1,2048}")
URL_CONTINUATION_RE = re.compile(r"^[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+$")
CODE_PROMPT_RE = re.compile(
    r"(?:paste|enter|input)[^\r\n]{0,80}(?:code|token)|(?:code|token)[^\r\n]{0,80}(?:paste|enter|input)",
    re.IGNORECASE,
)
TOKEN_PREFIX = "sk-ant-oat01-"
TOKEN_RE = re.compile(r"^sk-ant-oat01-[A-Za-z0-9_-]{20,512}$")
TOKEN_HEAD_RE = re.compile(r"^sk-ant-oat01-[A-Za-z0-9_-]*")
TOKEN_CHARS_RE = re.compile(r"^[A-Za-z0-9_-]+$")
BORDER_RE = re.compile(r"^[\s\u2502\u2503\u2551|]+|[\s\u2502\u2503\u2551|]+$")
VALIDITY_RE = re.compile(r"valid for (?:less than a day|(?:\d{1,4}|an?|one) (?:year|month|week|day)s?)", re.IGNORECASE)
TOKEN_EXIT_GRACE_SECONDS = 5
# After the CLI exits: how long to wait for its last output, and for how long at most.
DRAIN_QUIET_SECONDS = 0.5
DRAIN_LIMIT_SECONDS = 3
MAX_OUTPUT = 262144
TIMEOUT_SECONDS = 300
PTY_ROWS = 50
PTY_COLS = 1000


def emit(event, **values):
    print(json.dumps({"event": event, **values}, ensure_ascii=False), flush=True)


def clean(value):
    text = value.decode("utf-8", "replace").replace("\r\n", "\n").replace("\r", "\n")
    text = ANSI_RE.sub("", text).replace("\x0f", "")
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)


def join_wrapped_urls(text):
    """Reassemble URLs that were hard-wrapped across terminal lines."""
    lines = text.split("\n")
    merged = []
    for line in lines:
        stripped = line.strip()
        if (
            merged
            and stripped
            and " " not in stripped
            and "\t" not in stripped
            and URL_CONTINUATION_RE.fullmatch(stripped)
            and re.search(r"https://[^\s\x00-\x20<>\"']{50,}$", merged[-1])
            and (
                stripped.startswith(("&", "=", "?", "/", "%", "_", "-"))
                or len(stripped) >= 16
                or any(ch in stripped for ch in "&=%_-")
            )
        ):
            merged[-1] += stripped
        else:
            merged.append(line)
    return "\n".join(merged)


def extract_token(text):
    """Return the last complete setup-token token on an ANSI-stripped screen.

    Mirrors extractSetupToken() in app/src/server/claude-long-lived-token.ts:
    a token hard-wrapped across lines is rejoined while each continuation line
    holds only token characters.
    """
    lines = [BORDER_RE.sub("", line) for line in text.split("\n")]
    found = None
    index = 0
    while index < len(lines):
        line = lines[index]
        at = line.rfind(TOKEN_PREFIX)
        if at >= 0:
            tail = line[at:]
            head = TOKEN_HEAD_RE.match(tail).group(0)
            token = head
            if len(head) == len(tail):
                nxt = index + 1
                while nxt < len(lines) and lines[nxt] and TOKEN_CHARS_RE.fullmatch(lines[nxt]) and "sk-ant-" not in lines[nxt]:
                    token += lines[nxt]
                    index = nxt
                    nxt += 1
            if TOKEN_RE.fullmatch(token):
                found = token
        index += 1
    return found


def extract_urls(text, final=False):
    """Extract https:// URLs from ANSI-stripped output.

    When final=False, defer any URL that reaches the very end of the buffer so
    a URL split across two PTY reads is never emitted truncated.
    """
    normalized = join_wrapped_urls(text)
    urls = []
    for match in URL_RE.finditer(normalized):
        if not final and match.end() == len(normalized):
            continue
        candidate = match.group(0).rstrip(".,);]")
        if candidate:
            urls.append(candidate)
    return urls


def configure_pty_size(fd, rows=PTY_ROWS, cols=PTY_COLS):
    try:
        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))
    except OSError:
        pass


def parent_death_signal():
    if sys.platform.startswith("linux"):
        try:
            ctypes.CDLL(None).prctl(1, signal.SIGTERM)
        except Exception:
            pass


def terminate(pid):
    try:
        os.killpg(pid, signal.SIGTERM)
    except (ProcessLookupError, PermissionError):
        try:
            os.kill(pid, signal.SIGTERM)
        except (ProcessLookupError, PermissionError):
            return
    deadline = time.monotonic() + 1.5
    while time.monotonic() < deadline:
        try:
            result, _ = os.waitpid(pid, os.WNOHANG)
            if result == pid:
                return
        except ChildProcessError:
            return
        time.sleep(0.05)
    try:
        os.killpg(pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        try:
            os.kill(pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass


def main():
    if len(sys.argv) != 6:
        raise SystemExit("usage: claude-auth-pty.py BINARY CWD MODE ATTEMPT_ID MARKER")
    binary, cwd, mode, attempt_id, marker = sys.argv[1:]
    commands = {
        "subscription": ["auth", "login"],
        "console": ["auth", "login", "--console"],
        "sso": ["auth", "login", "--sso"],
        "setup-token": ["setup-token"],
    }
    if mode not in commands:
        raise SystemExit("unsupported login mode")
    if not os.path.isabs(binary) or not os.path.isdir(cwd):
        raise SystemExit("invalid runtime or working directory")

    parent_death_signal()
    pid, fd = pty.fork()
    if pid == 0:
        parent_death_signal()
        os.chdir(cwd)
        env = dict(os.environ)
        env.update({"DISABLE_AUTOUPDATER": "1", "NO_COLOR": "1", "TERM": "xterm-256color", "COLUMNS": str(PTY_COLS)})
        os.execve(binary, [binary, *commands[mode]], env)
    configure_pty_size(fd)

    cancelled = False
    child_done = False

    def request_cancel(_signum=None, _frame=None):
        nonlocal cancelled
        cancelled = True

    signal.signal(signal.SIGTERM, request_cancel)
    signal.signal(signal.SIGINT, request_cancel)
    emit(
        "helper/start",
        attemptId=attempt_id,
        marker=marker,
        uid=os.getuid(),
        gid=os.getgid(),
        home=os.environ.get("HOME", ""),
    )

    output = bytearray()
    total = 0
    seen_urls = set()
    code_required = False
    code_submitted = False
    has_unflushed_output = False
    started = time.monotonic()
    exit_code = None
    failure = None
    setup_token = mode == "setup-token"
    token_seen_at = None

    def flush_urls(final=False):
        nonlocal has_unflushed_output
        if not output:
            return
        text = clean(bytes(output))
        for candidate in extract_urls(text, final=final):
            if candidate not in seen_urls:
                seen_urls.add(candidate)
                emit("helper/url", url=candidate)
        if final:
            has_unflushed_output = False

    def drain():
        """Read what the exited CLI left in the PTY; closing it would drop that.

        Reading ends by itself once nobody holds the terminal. A process the CLI
        left behind can keep it open, so silence or the time limit ends it too.
        """
        nonlocal total, failure
        deadline = time.monotonic() + DRAIN_LIMIT_SECONDS
        while not cancelled:
            wait = min(DRAIN_QUIET_SECONDS, deadline - time.monotonic())
            if wait <= 0 or not select.select([fd], [], [], wait)[0]:
                break
            try:
                chunk = os.read(fd, 65536)
            except OSError:
                break
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_OUTPUT:
                failure = "output_limit"
                return
            output.extend(chunk)
            if len(output) > 65536:
                flush_urls(final=False)
                del output[:-65536]
        flush_urls(final=True)

    ended = False
    try:
        while not child_done:
            if cancelled:
                terminate(pid)
                emit("helper/cancelled")
                return
            if time.monotonic() - started >= TIMEOUT_SECONDS:
                terminate(pid)
                emit("helper/timeout")
                return

            readable, _, _ = select.select([fd, sys.stdin.fileno()], [], [], 0.2)
            if fd in readable:
                try:
                    chunk = os.read(fd, 65536)
                except OSError:
                    chunk = b""
                if chunk:
                    total += len(chunk)
                    if total > MAX_OUTPUT:
                        failure = "output_limit"
                        terminate(pid)
                        break
                    output.extend(chunk)
                    has_unflushed_output = True
                    text = clean(bytes(output))
                    flush_urls(final=False)
                    if not code_required and CODE_PROMPT_RE.search(text):
                        flush_urls(final=True)
                        code_required = True
                        emit("helper/code-required")
                    if setup_token and token_seen_at is None and extract_token(text):
                        token_seen_at = time.monotonic()
                    if len(output) > 65536:
                        del output[:-65536]
                else:
                    flush_urls(final=True)
                    child_done = True
            elif has_unflushed_output:
                # Quiet settle window: flush any URL that arrived without trailing newline.
                flush_urls(final=True)

            if sys.stdin.fileno() in readable:
                line = sys.stdin.readline(4096)
                if not line:
                    cancelled = True
                    continue
                try:
                    message = json.loads(line)
                except Exception:
                    continue
                if message.get("type") == "cancel":
                    cancelled = True
                elif message.get("type") == "code" and not code_submitted:
                    value = message.get("value")
                    if isinstance(value, str) and 1 <= len(value) <= 512 and re.fullmatch(r"[A-Za-z0-9._~+/=:#-]+", value):
                        os.write(fd, value.encode("utf-8") + b"\r")
                        code_submitted = True
                        value = ""
                        message.clear()
                        emit("helper/verifying")

            if token_seen_at is not None and not child_done and time.monotonic() - token_seen_at >= TOKEN_EXIT_GRACE_SECONDS:
                # The token is on screen; a CLI that waits for a keypress is done.
                terminate(pid)
                child_done = True
                exit_code = 0
                break

            try:
                result, status = os.waitpid(pid, os.WNOHANG)
                if result == pid:
                    child_done = True
                    if os.WIFEXITED(status):
                        exit_code = os.WEXITSTATUS(status)
                    elif os.WIFSIGNALED(status):
                        exit_code = 128 + os.WTERMSIG(status)
                    else:
                        exit_code = 1
            except ChildProcessError:
                child_done = True
                exit_code = 0
        ended = failure is None and not cancelled
    finally:
        try:
            if ended:
                drain()
        finally:
            try:
                os.close(fd)
            except OSError:
                pass

    if failure:
        emit("helper/failed", category=failure)
    elif setup_token and code_submitted:
        text = clean(bytes(output))
        token = extract_token(text)
        if not token:
            # Never echo what was on screen: it may hold a partial secret.
            emit("helper/failed", category="token_not_found")
        else:
            validity = VALIDITY_RE.search(re.sub(r"\s+", " ", text))
            emit("helper/token", token=token, validFor=validity.group(0) if validity else "")
            token = None
            emit("helper/exit", exitCode=0)
    else:
        emit("helper/exit", exitCode=exit_code if isinstance(exit_code, int) else 1)


if __name__ == "__main__":
    main()
