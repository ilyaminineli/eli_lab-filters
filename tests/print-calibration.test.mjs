import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const window={};
vm.runInNewContext(readFileSync(new URL("../src/print-calibration.js",import.meta.url),"utf8"),{window,Math,Number,Array,Date,TypeError,Error});
const C=window.ELIFiltersPrintCalibration;
function image(width,height,fn){
 const data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const rgb=fn(x,y);const i=(y*width+x)*4;data[i]=rgb[0];data[i+1]=rgb[1];data[i+2]=rgb[2];data[i+3]=255;}
 return {width,height,data};
}
test("four-point projective registration maps chart fiducials to scan corners",()=>{
 const corners=[{x:31,y:24},{x:970,y:55},{x:940,y:780},{x:48,y:750}],h=C.homographyFromCorners(corners);
 C.FIDUCIALS.forEach((p,i)=>{const q=C.project(h,p.x,p.y);assert.ok(Math.abs(q.x-corners[i].x)<1e-6);assert.ok(Math.abs(q.y-corners[i].y)<1e-6);});
});
test("rejects degenerate or incomplete fiducial geometry",()=>{
 assert.throws(()=>C.homographyFromCorners([{x:0,y:0},{x:1,y:1},{x:2,y:2},{x:3,y:3}]),/degenerate/);
 assert.throws(()=>C.homographyFromCorners([{x:0,y:0}]),/four scan fiducials/);
});
test("patch measurements recover neutral scan and export provenance",()=>{
 const chart={version:1,patches:[{id:"paper-white",rgb:[245,242,232],rect:{x:.1,y:.1,width:.2,height:.2}},{id:"rich-black",rgb:[24,24,24],rect:{x:.4,y:.1,width:.2,height:.2}},{id:"neutral-50",rgb:[128,128,128],rect:{x:.7,y:.1,width:.2,height:.2}}]};
 const scan=image(200,120,()=>[245,242,232]);
 const corners=[{x:0,y:0},{x:199,y:0},{x:199,y:119},{x:0,y:119}];
 const result=C.analyzeScan(scan,chart,corners,{stock:"test-stock",process:"offset",physicalReferenceConfirmed:true});
 assert.equal(result.quality.physicalReference,true);
 assert.equal(result.measurements.length,3);
 assert.ok(Math.abs(result.measurements[0].measured[0]-245/255)<.01);
 assert.equal(result.scan.stock,"test-stock");
 const unconfirmed=C.analyzeScan(scan,chart,corners);
 assert.equal(unconfirmed.quality.physicalReference,false);
 assert.equal(JSON.parse(C.exportCalibration(result)).schema,"eli-lab-print-calibration");
});
test("chart generator produces fifteen labelled patches and four registration fiducials",()=>{
 const canvas={width:1600,height:1200,getContext(){return {fillRect(){},fillText(){},beginPath(){},arc(){},fill(){},stroke(){},moveTo(){},lineTo(){},closePath(){},strokeRect(){}};}};
 const chart=C.createChart(canvas);
 assert.equal(chart.patches.length,15);assert.equal(chart.fiducials.length,4);
 assert.equal(chart.patches[13].id,"fine-lines");assert.equal(chart.patches[14].id,"slanted-edge");
});

test("physical target reports a slanted-edge transition width",()=>{
 const g=C.GRID,patches=C.PATCHES.map((patch,index)=>{
  const col=index%g.columns,row=Math.floor(index/g.columns),pw=(g.width-g.gapX*(g.columns-1))/g.columns,ph=(g.height-g.gapY*(g.rows-1))/g.rows;
  return {...patch,rect:{x:g.left+col*(pw+g.gapX),y:g.top+row*(ph+g.gapY),width:pw,height:ph}};
 });
 const chart={version:1,patches},width=800,height=600;
 const scan=image(width,height,(x,y)=>{
  const u=.035+(x/(width-1))*.93,v=.045+(y/(height-1))*.91;
  const edge=patches.find(p=>p.id==="slanted-edge"),line=edge.rect.x+edge.rect.width*(.52-.04*((v-edge.rect.y)/edge.rect.height));
  const patch=patches.find(p=>u>=p.rect.x&&u<=p.rect.x+p.rect.width&&v>=p.rect.y&&v<=p.rect.y+p.rect.height);
  if(patch?.id==="slanted-edge")return u<line?[0,0,0]:[255,255,255];
  if(patch?.id==="fine-lines"){const stripe=Math.floor((u-patch.rect.x)*1600/4);return stripe%2?[255,255,255]:[0,0,0];}
  return patch?.rgb||[245,242,232];
 });
 const corners=[{x:0,y:0},{x:width-1,y:0},{x:width-1,y:height-1},{x:0,y:height-1}];
 const result=C.analyzeScan(scan,chart,corners);
 assert.equal(result.edge.method,"slanted-edge-10-90");
 assert.ok(result.edge.samples>=4);
 assert.ok(result.edge.transitionWidthPx>0);
});
