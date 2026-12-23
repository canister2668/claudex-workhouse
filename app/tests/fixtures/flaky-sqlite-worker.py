#!/usr/bin/env python3
# Exits during "startup" until the marker file exists, then serves requests.
import json,os,sys
marker=sys.argv[1]+".ready"
if not os.path.exists(marker):
    sys.stderr.write("startup failed: database is locked\n");sys.stderr.flush()
    raise SystemExit(5)
for line in sys.stdin:
    request=json.loads(line)
    print(json.dumps({"id":request["id"],"ok":True,"result":{"operation":request["op"],"pid":os.getpid()}}),flush=True)
