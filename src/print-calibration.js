(function(global){
"use strict";
const VERSION=1;
const PATCHES=[
 {id:"paper-white",rgb:[245,242,232],kind:"solid"},
 {id:"rich-black",rgb:[24,24,24],kind:"solid"},
 {id:"cyan-solid",rgb:[0,170,190],kind:"solid"},
 {id:"magenta-solid",rgb:[190,0,130],kind:"solid"},
 {id:"yellow-solid",rgb:[225,190,0],kind:"solid"},
 {id:"red-overprint",rgb:[190,28,28],kind:"solid"},
 {id:"green-overprint",rgb:[28,130,55],kind:"solid"},
 {id:"blue-overprint",rgb:[30,55,155],kind:"solid"},
 {id:"neutral-25",rgb:[190,190,190],kind:"solid"},
 {id:"neutral-50",rgb:[128,128,128],kind:"solid"},
 {id:"neutral-75",rgb:[64,64,64],kind:"solid"},
 {id:"neutral-10",rgb:[230,230,230],kind:"solid"},
 {id:"neutral-90",rgb:[26,26,26],kind:"solid"},
 {id:"fine-lines",rgb:[128,128,128],kind:"fine-lines"},
 {id:"slanted-edge",rgb:[128,128,128],kind:"slanted-edge"}
];
const GRID={columns:4,rows:4,left:.105,top:.13,width:.79,height:.72,gapX:.012,gapY:.014};
const FIDUCIALS=[{x:.035,y:.045},{x:.965,y:.045},{x:.965,y:.955},{x:.035,y:.955}];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function patchRect(index){
 const col=index%GRID.columns,row=Math.floor(index/GRID.columns);
 const w=(GRID.width-GRID.gapX*(GRID.columns-1))/GRID.columns;
 const h=(GRID.height-GRID.gapY*(GRID.rows-1))/GRID.rows;
 return {x:GRID.left+col*(w+GRID.gapX),y:GRID.top+row*(h+GRID.gapY),width:w,height:h};
}
function createChart(canvas){
 if(!canvas||!canvas.getContext)throw new TypeError("A Canvas element is required");
 const ctx=canvas.getContext("2d"),w=canvas.width||1600,h=canvas.height||1200;
 canvas.width=w;canvas.height=h;
 ctx.fillStyle="#f4f0e5";ctx.fillRect(0,0,w,h);
 ctx.fillStyle="#171717";ctx.font="bold 24px monospace";ctx.fillText("ELI LAB / PRINT REFERENCE",Math.round(w*.105),Math.round(h*.075));
 ctx.font="14px monospace";ctx.fillText("CAL-01 · VERSION 1 · DO NOT SCALE AFTER PRINT",Math.round(w*.105),Math.round(h*.095));
 PATCHES.forEach((patch,index)=>{
  const r=patchRect(index),x=Math.round(r.x*w),y=Math.round(r.y*h),pw=Math.round(r.width*w),ph=Math.round(r.height*h);
  if(patch.kind==="fine-lines"){
   for(let xx=0;xx<pw;xx++){ctx.fillStyle=xx%8<4?"#000":"#fff";ctx.fillRect(x+xx,y,1,ph);}
  }else if(patch.kind==="slanted-edge"){
   ctx.fillStyle="#fff";ctx.fillRect(x,y,pw,ph);ctx.fillStyle="#000";ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+pw*.52,y);ctx.lineTo(x+pw*.48,y+ph);ctx.lineTo(x,y+ph);ctx.closePath();ctx.fill();
  }else if(patch.kind==="slanted-edge"){
   ctx.fillStyle="#fff";ctx.fillRect(x,y,pw,ph);ctx.fillStyle="#000";ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+pw*.52,y);ctx.lineTo(x+pw*.48,y+ph);ctx.lineTo(x,y+ph);ctx.closePath();ctx.fill();
  }else{ctx.fillStyle="rgb("+patch.rgb.join(",")+")";ctx.fillRect(x,y,pw,ph);}
  ctx.strokeStyle="#777";ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,pw-1,ph-1);
  ctx.fillStyle="#111";ctx.font="13px monospace";ctx.fillText(patch.id.toUpperCase(),x+8,y+19);
 });
 FIDUCIALS.forEach(({x,y})=>{
  const cx=x*w,cy=y*h,r=Math.min(w,h)*.012;
  ctx.fillStyle="#000";ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#f4f0e5";ctx.beginPath();ctx.arc(cx,cy,r*.32,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#000";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx-r*1.8,cy);ctx.lineTo(cx+r*1.8,cy);ctx.moveTo(cx,cy-r*1.8);ctx.lineTo(cx,cy+r*1.8);ctx.stroke();
 });
 return {version:VERSION,width:w,height:h,patches:PATCHES.map((p,i)=>({id:p.id,rgb:p.rgb.slice(),rect:patchRect(i)})),fiducials:FIDUCIALS.map(p=>({...p}))};
}
function solveLinear(matrix,vector){
 const n=vector.length,a=matrix.map((row,i)=>row.concat(vector[i]));
 for(let col=0;col<n;col++){
  let pivot=col;for(let row=col+1;row<n;row++)if(Math.abs(a[row][col])>Math.abs(a[pivot][col]))pivot=row;
  if(Math.abs(a[pivot][col])<1e-10)throw new Error("Fiducial geometry is degenerate");
  [a[col],a[pivot]]=[a[pivot],a[col]];
  const divisor=a[col][col];for(let j=col;j<=n;j++)a[col][j]/=divisor;
  for(let row=0;row<n;row++)if(row!==col){const factor=a[row][col];for(let j=col;j<=n;j++)a[row][j]-=factor*a[col][j];}
 }
 return a.map(row=>row[n]);
}
function homographyFromCorners(corners){
 if(!Array.isArray(corners)||corners.length!==4||corners.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw new TypeError("Select four scan fiducials in TL, TR, BR, BL order");
 const source=FIDUCIALS,dest=corners,m=[],v=[];
 for(let i=0;i<4;i++){
  const {x,y}=source[i],u=dest[i].x,w=dest[i].y;
  m.push([x,y,1,0,0,0,-u*x,-u*y]);v.push(u);
  m.push([0,0,0,x,y,1,-w*x,-w*y]);v.push(w);
 }
 const h=solveLinear(m,v);return [...h,1];
}
function project(h,x,y){
 const d=h[6]*x+h[7]*y+1;
 if(Math.abs(d)<1e-10)throw new Error("Invalid scan transform");
 return {x:(h[0]*x+h[1]*y+h[2])/d,y:(h[3]*x+h[4]*y+h[5])/d};
}
function sampleMedian(image,rect,h,channel){
 const values=[],{width,height,data}=image;
 const x0=rect.x+rect.width*.24,x1=rect.x+rect.width*.76,y0=rect.y+rect.height*.24,y1=rect.y+rect.height*.76;
 for(let gy=0;gy<7;gy++)for(let gx=0;gx<7;gx++){
  const p=project(h,x0+(x1-x0)*(gx+.5)/7,y0+(y1-y0)*(gy+.5)/7);
  const x=Math.round(p.x),y=Math.round(p.y);
  if(x<0||y<0||x>=width||y>=height)continue;
  const i=(y*width+x)*4;values.push(data[i+channel]);
 }
 if(values.length<12)throw new Error("Too few valid scan samples; check fiducial placement and crop");
 values.sort((a,b)=>a-b);return values[Math.floor(values.length/2)]/255;
}
function sampleMean(image,rect,h,channel){
 let sum=0,count=0;const {width,height,data}=image;
 for(let gy=0;gy<18;gy++)for(let gx=0;gx<18;gx++){
  const p=project(h,rect.x+rect.width*(gx+.5)/18,rect.y+rect.height*(gy+.5)/18),x=Math.round(p.x),y=Math.round(p.y);
  if(x<0||y<0||x>=width||y>=height)continue;sum+=data[(y*width+x)*4+channel]/255;count++;
 }
 if(count<50)throw new Error("Insufficient scan coverage for patch measurement");
 return sum/count;
}
function measureSlantedEdge(image,rect,h){
 const {width,height,data}=image,profiles=[];
 const luminanceAt=(u,v)=>{
  const p=project(h,u,v),x=Math.round(p.x),y=Math.round(p.y);
  if(x<0||y<0||x>=width||y>=height)return null;
  const i=(y*width+x)*4;return (.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/255;
 };
 for(let row=0;row<7;row++){
  const v=rect.y+rect.height*(.18+.64*(row+.5)/7),samples=[];
  for(let col=0;col<180;col++){
   const u=rect.x+rect.width*(.2+.6*col/179),value=luminanceAt(u,v);
   if(value!==null)samples.push({u,value});
  }
  if(samples.length<100)continue;
  const start=samples.slice(0,8).reduce((s,p)=>s+p.value,0)/8,end=samples.slice(-8).reduce((s,p)=>s+p.value,0)/8,delta=end-start;
  if(Math.abs(delta)<.15)continue;
  const low=start+delta*.1,high=start+delta*.9;
  const crossing=threshold=>{
   for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i];
    if((a.value-threshold)*(b.value-threshold)<=0&&a.value!==b.value){
     const t=(threshold-a.value)/(b.value-a.value);return a.u+(b.u-a.u)*t;
    }
   }
   return null;
  };
  const a=crossing(low),b=crossing(high);
  if(a!==null&&b!==null){const p0=project(h,a,v),p1=project(h,b,v);profiles.push(Math.hypot(p1.x-p0.x,p1.y-p0.y));}
 }
 return {method:"slanted-edge-10-90",samples:profiles.length,transitionWidthPx:profiles.length?profiles.reduce((a,b)=>a+b,0)/profiles.length:null,profilesPx:profiles};
}
function analyzeScan(image,chart,corners,metadata={}){
 if(!image||!image.data||!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.data.length!==image.width*image.height*4)throw new TypeError("Expected RGBA scan ImageData");
 if(!chart||chart.version!==VERSION||!Array.isArray(chart.patches))throw new TypeError("Unsupported calibration chart");
 const h=homographyFromCorners(corners),measurements=chart.patches.map(patch=>{
  const rgb=[0,1,2].map(channel=>sampleMedian(image,patch.rect,h,channel));
  return {id:patch.id,reference:patch.rgb.map(v=>v/255),measured:rgb,delta:rgb.map((v,i)=>v-patch.rgb[i]/255)};
 });
 const white=measurements.find(p=>p.id==="paper-white"),black=measurements.find(p=>p.id==="rich-black");
 const neutrals=measurements.filter(p=>p.id.startsWith("neutral-"));
 const channelGain=[0,1,2].map(c=>white.reference[c]/Math.max(.01,white.measured[c]));
 const neutralBias=[0,1,2].map(c=>neutrals.reduce((s,p)=>s+p.delta[c],0)/Math.max(1,neutrals.length));
 const density=black.measured.map((v,i)=>-Math.log10(Math.max(1/255,v)/Math.max(1/255,white.measured[i])));
 const edgePatch=chart.patches.find(p=>p.id==="slanted-edge");
 const edge=edgePatch?measureSlantedEdge(image,edgePatch.rect,h):{method:"not-present",samples:0,transitionWidthPx:null,profilesPx:[]};
 const rmse=Math.sqrt(measurements.reduce((s,p)=>s+p.delta.reduce((q,d)=>q+d*d,0),0)/(measurements.length*3));
 const suggestions={paperWhiteGain:channelGain,neutralBias,blackOpticalDensity:density,meanPatchRmse:rmse};
 return {schema:"eli-lab-print-calibration",version:VERSION,createdAt:new Date().toISOString(),chart:{id:"CAL-01",version:chart.version},scan:{width:image.width,height:image.height,...metadata},registration:{homography:h,corners:corners.map(p=>({x:p.x,y:p.y}))},measurements,edge,suggestions,quality:{patchCount:measurements.length,meanPatchRmse:rmse,edgeSamples:edge.samples,registration:"manual-four-point-projective",physicalReference:true}};
}
function exportCalibration(result){return JSON.stringify(result,null,2);}
global.ELIFiltersPrintCalibration={VERSION,PATCHES,GRID,FIDUCIALS,createChart,homographyFromCorners,project,analyzeScan,exportCalibration};
})(window);
