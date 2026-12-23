export function createLatestRequestGate(){
  let current=0;
  let controller=new AbortController();
  return{
    signal(){return controller.signal;},
    begin(){controller.abort();controller=new AbortController();return++current;},
    isCurrent(ticket:number){return ticket===current;},
    value(){return current;}
  };
}
