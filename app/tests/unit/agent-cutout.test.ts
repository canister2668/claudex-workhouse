import {expect,it} from "vitest";
import {clearEdgeWhite} from "../../src/web/agent-cutout";

// 7x7 white square, a dark ring in the middle, white kept inside the ring.
const size=7;
function picture(){
  const data=new Uint8ClampedArray(size*size*4).fill(255);
  for(let y=2;y<=4;y++)for(let x=2;x<=4;x++)if(x!==3||y!==3)data.set([20,20,20,255],(y*size+x)*4);
  return data;
}
const alpha=(data:Uint8ClampedArray,x:number,y:number)=>data[(y*size+x)*4+3];

it("clears the white around a character but keeps white inside the outline",()=>{
  const data=picture();
  clearEdgeWhite(data,size,size);
  expect(alpha(data,0,0)).toBe(0);
  expect(alpha(data,1,3)).toBe(0);
  expect(alpha(data,2,2)).toBe(255);
  expect(alpha(data,3,3)).toBe(255);
});
it("does not leak in from the bottom edge, where characters are cut off",()=>{
  const data=picture();
  // A white skirt between two dark lines, touching only the bottom edge.
  for(let y=4;y<size;y++){data.set([20,20,20,255],(y*size+2)*4);data.set([20,20,20,255],(y*size+4)*4);data.set([255,255,255,255],(y*size+3)*4);}
  data.set([20,20,20,255],(4*size+3)*4);
  clearEdgeWhite(data,size,size);
  expect(alpha(data,3,6)).toBe(255);
  expect(alpha(data,0,6)).toBe(0);
});
