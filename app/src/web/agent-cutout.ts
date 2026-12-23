// Character art ships on a near-white square. On a tinted panel that square
// shows, so the standing portraits are drawn from a copy whose background is
// cleared from the edges inward. Enclosed white (eyes, shirts) stays. The files
// themselves are never changed, and any failure falls back to the original.
const SIDE=288;
const LIMIT=96;
const cache=new Map<string,Promise<string>>();

// Clears near-white pixels connected to the border of an RGBA buffer.
export function clearEdgeWhite(data:Uint8ClampedArray,width:number,height:number,threshold=238){
  const seen=new Uint8Array(width*height),stack:number[]=[];
  const light=(index:number)=>data[index*4+3]!<8||data[index*4]!>=threshold&&data[index*4+1]!>=threshold&&data[index*4+2]!>=threshold;
  const visit=(index:number)=>{if(!seen[index]&&light(index)){seen[index]=1;stack.push(index);}};
  // Characters are cut off at the bottom edge, so clothes there may touch it:
  // the fill starts from the top and the upper sides only.
  for(let x=0;x<width;x++)visit(x);
  for(let y=0;y<height*.9;y++){visit(y*width);visit(y*width+width-1);}
  while(stack.length){
    const index=stack.pop()!,x=index%width;
    data[index*4+3]=0;
    if(x>0)visit(index-1);
    if(x<width-1)visit(index+1);
    if(index>=width)visit(index-width);
    if(index<width*(height-1))visit(index+width);
  }
  // Soften the one-pixel rim left where the line art met the white square.
  for(let index=0;index<seen.length;index++){
    if(seen[index])continue;
    const x=index%width,touches=x>0&&seen[index-1]||x<width-1&&seen[index+1]||index>=width&&seen[index-width]||index<width*(height-1)&&seen[index+width];
    if(!touches)continue;
    const whiteness=Math.min(data[index*4]!,data[index*4+1]!,data[index*4+2]!);
    if(whiteness>150)data[index*4+3]=Math.round(255*(1-(whiteness-150)/105));
  }
}

async function draw(url:string){
  const image=new Image();image.decoding="async";image.crossOrigin="anonymous";image.src=url;
  await image.decode();
  const scale=Math.min(1,SIDE/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const context=canvas.getContext("2d",{willReadFrequently:true});
  if(!context)return url;
  context.imageSmoothingQuality="high";
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height);
  clearEdgeWhite(pixels.data,canvas.width,canvas.height);
  context.putImageData(pixels,0,0);
  // The page policy allows data: images but not blob: ones.
  return canvas.toDataURL("image/webp",.9);
}

export function agentCutout(url:string){
  let entry=cache.get(url);
  if(!entry){
    if(cache.size>=LIMIT)cache.delete(cache.keys().next().value!);
    entry=draw(url).catch(()=>{cache.delete(url);return url;});
    cache.set(url,entry);
  }
  return entry;
}
