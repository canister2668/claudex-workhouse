// Publish the latest pending value at the end of each interval.
export function latestUpdate(interval:number){
  let last=-Infinity, timer:ReturnType<typeof setTimeout>|undefined, pending:(()=>void)|undefined;
  function cancel(){clearTimeout(timer);timer=undefined;pending=undefined;}
  function publish(){const update=pending;cancel();last=performance.now();update?.();}
  return {cancel, schedule(update:()=>void, immediate=false){
    pending=update;
    const remaining=last+interval-performance.now();
    if(immediate||remaining<=0)publish();
    else timer??=setTimeout(publish,remaining);
  }};
}
