#!/usr/bin/env python3
# Ignores SIGTERM and records its pid, so a test can see whether a replacement
# starts while it is still alive.
import json,os,signal,sys,time
signal.signal(signal.SIGTERM,signal.SIG_IGN)
with open(sys.argv[1]+".pids","a") as handle: handle.write(f"{os.getpid()}\n")
for line in sys.stdin:
    request=json.loads(line)
    if request["op"]=="hang": continue
    print(json.dumps({"id":request["id"],"ok":True,"result":{"operation":request["op"],"pid":os.getpid()}}),flush=True)
