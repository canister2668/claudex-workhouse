#!/usr/bin/env python3
# Registers the same SIGUSR1 stack dump as the real worker, then blocks inside a
# named function on "hang" so a test can find that frame in the captured stderr.
import faulthandler,json,signal,sys,time
faulthandler.register(signal.SIGUSR1,file=sys.stderr,all_threads=True)
def stuck_in_hang_operation():
    time.sleep(30)
for line in sys.stdin:
    request=json.loads(line)
    if request["op"]=="hang": stuck_in_hang_operation();continue
    print(json.dumps({"id":request["id"],"ok":True,"result":{"operation":request["op"]}}),flush=True)
