import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const fixture=JSON.parse(readFileSync(new URL("./fixtures/print-reference-chart.json",import.meta.url),"utf8"));
const writes=[];
const document={
 createElement(){
  return {
   width:0,height:0,
   getContext(){
    return {
     createImageData(width,height){return {width,height,data:new Uint8ClampedArray(width*height*4)};},
     putImageData(image){writes.push(new Uint8ClampedArray(image.data));}
    };
   }
  };
 }
};
const window={};
const context={window,document,Float32Array,Uint8ClampedArray,Map,Math,Number,Object,Array,RangeError,TypeError,Error};
for(const path of ["../src/utils.js","../src/material-fields.js","../src/material-profiles.js","../src/material-processes.js"]){
 vm.runInNewContext(readFileSync(new URL(path,import.meta.url),"utf8"),context,{filename:path});
}
const processes=window.ELIFiltersMaterialProcesses;
const fields=window.ELIFiltersMaterialFields;
const patchWidth=fixture.width/fixture.columns,patchHeight=fixture.height/fixture.rows;

function makeReferenceChart(){
 const data=new Uint8ClampedArray(fixture.width*fixture.height*4);
 for(let y=0;y<fixture.height;y++)for(let x=0;x<fixture.width;x++){
  const col=Math.floor(x/patchWidth),row=Math.floor(y/patchHeight),patch=fixture.patches[row*fixture.columns+col];
  let rgb=patch.rgb;
  if(patch.pattern==="alternating-bars")rgb=Math.floor((x%patchWidth)/patch.period)%2===0?patch.rgb:patch.alternate;
  if(patch.pattern==="vertical-half")rgb=(x%patchWidth)<patchWidth/2?patch.rgb:patch.alternate;
  const i=(y*fixture.width+x)*4;
  data[i]=rgb[0];data[i+1]=rgb[1];data[i+2]=rgb[2];data[i+3]=255;
 }
 return {width:fixture.width,height:fixture.height,getContext(){return {getImageData(){return {data};}};}};
}
function render(options={},seed=7331){
 return processes.evaluateMaterialGraph(makeReferenceChart(),[
  {id:"separate",type:"ink-separation",parameters:{blackGeneration:.72}},
  {id:"print",type:"risograph-transfer",parameters:{
   printSystem:"offset-cmyk",paperProfile:"rc-colour-gloss",registration:.18,
   dotGain:.085,inkDensity:.96,screenFrequency:110,screenMode:0,
   trapEfficiency:.92,trapCompensation:.22,edgeSpread:.55,edgeInteraction:1,
   ...options
  },seed}
 ],seed);
}
function patchMean(field,index,channel){
 const col=index%fixture.columns,row=Math.floor(index/fixture.columns);
 let sum=0,count=0;
 for(let y=row*patchHeight+2;y<(row+1)*patchHeight-2;y++)for(let x=col*patchWidth+2;x<(col+1)*patchWidth-2;x++){
  sum+=field.data[(y*field.width+x)*field.channels+channel];count++;
 }
 return sum/count;
}
function patchVariance(field,index,channel=0){
 const col=index%fixture.columns,row=Math.floor(index/fixture.columns),values=[];
 for(let y=row*patchHeight+2;y<(row+1)*patchHeight-2;y++)for(let x=col*patchWidth+2;x<(col+1)*patchWidth-2;x++)values.push(field.data[(y*field.width+x)*field.channels+channel]);
 const mean=values.reduce((a,b)=>a+b,0)/values.length;
 return values.reduce((sum,value)=>sum+(value-mean)**2,0)/values.length;
}
function meanWindow(field,x0,y0,x1,y1,channel=0){
 let sum=0,count=0;
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){sum+=field.data[(y*field.width+x)*field.channels+channel];count++;}
 return sum/count;
}

test("reference chart separates process primaries and retains a true black plate",()=>{
 const result=render(),plates=result.state.fields.get("separate@1");
 assert.equal(plates.channels,5);
 assert.deepEqual(Array.from(plates.channelNames),["cyan","magenta","yellow","black","alpha"]);
 const tolerance=fixture.referenceChecks.plateTolerance;
 assert.ok(patchMean(plates,2,0)>1-tolerance,"cyan patch should load the cyan plate");
 assert.ok(patchMean(plates,2,1)<tolerance&&patchMean(plates,2,2)<tolerance,"cyan patch must not contaminate magenta/yellow");
 assert.ok(patchMean(plates,3,1)>1-tolerance,"magenta patch should load the magenta plate");
 assert.ok(patchMean(plates,4,2)>1-tolerance,"yellow patch should load the yellow plate");
 assert.ok(patchMean(plates,0,0)<fixture.referenceChecks.whitePlateMaximum,"paper white should remain uninked");
 assert.ok(patchMean(plates,1,3)>fixture.referenceChecks.richBlackKMinimum,"rich black should use the K plate");
});

test("AM geometric screens and FM stochastic screens produce deterministic texture",()=>{
 const am=render({screenMode:0,edgeSpread:0,paperSpread:0},17).state.fields.get("print@2");
 const fmA=render({screenMode:1,edgeSpread:0,paperSpread:0},17).state.fields.get("print@2");
 const fmB=render({screenMode:1,edgeSpread:0,paperSpread:0},17).state.fields.get("print@2");
 const amVariance=patchVariance(am,8),fmVariance=patchVariance(fmA,8);
 assert.ok(amVariance>fixture.referenceChecks.screenVarianceMinimum,"AM screen should resolve visible dot geometry");
 assert.ok(fmVariance>fixture.referenceChecks.screenVarianceMinimum,"FM screen should resolve stochastic dot structure");
 assert.deepEqual(Array.from(fmA.data),Array.from(fmB.data),"same seed must reproduce the same stochastic screen");
});


test("screen angles and plate registration remain independent geometric controls",()=>{
 const defaultScreen=render({edgeSpread:0,paperSpread:0,registration:0},67).state.fields.get("print@2");
 const angled=render({edgeSpread:0,paperSpread:0,registration:0,screenAngles:[0,15,45,75]},67).state.fields.get("print@2");
 assert.deepEqual(Array.from(angled.metadata.screenAngles,value=>Math.round(value*1e6)/1e6),[0,15,45,75]);
 let screenDifference=0;
 for(let i=0;i<defaultScreen.data.length;i++)screenDifference+=Math.abs(defaultScreen.data[i]-angled.data[i]);
 assert.ok(screenDifference>1,"rotating the plate screens should alter the halftone geometry");
 const registered=render({registration:1,edgeSpread:0,paperSpread:0},67).state.fields.get("print@2");
 assert.ok(defaultScreen.metadata.plateOffsets.every(([x,y])=>Math.abs(x)<1e-9&&Math.abs(y)<1e-9),"zero registration should leave every plate unshifted");
 assert.ok(registered.metadata.plateOffsets.some(([x,y])=>Math.abs(x)+Math.abs(y)>0));
});

test("ink trapping changes multi-ink overprints monotonically",()=>{
 const efficient=render({trapEfficiency:1,edgeSpread:0,paperSpread:0},29).state.fields.get("print@2");
 const reduced=render({trapEfficiency:.55,edgeSpread:0,paperSpread:0},29).state.fields.get("print@2");
 const fullTransfer=patchMean(efficient,1,0),reducedTransfer=patchMean(reduced,1,0);
 assert.ok(fullTransfer<reducedTransfer,"higher wet-on-wet transfer efficiency should deposit more ink in a rich-black overprint");
});

test("edge interaction expands ink at a hard boundary without changing the distant paper field",()=>{
 const tight=render({edgeSpread:0,paperSpread:1},41).state.fields.get("print@2");
 const spread=render({edgeSpread:2,paperSpread:1},41).state.fields.get("print@2");
 const edgeX=2*patchWidth+patchWidth/2;
 const tightEdge=meanWindow(tight,edgeX+1,2*patchHeight+8,edgeX+4,2*patchHeight+24);
 const spreadEdge=meanWindow(spread,edgeX+1,2*patchHeight+8,edgeX+4,2*patchHeight+24);
 const farTight=meanWindow(tight,edgeX-15,2*patchHeight+8,edgeX-11,2*patchHeight+24);
 const farSpread=meanWindow(spread,edgeX-15,2*patchHeight+8,edgeX-11,2*patchHeight+24);
 assert.ok(spreadEdge<tightEdge,"ink should spread into the unprinted side of the edge");
 assert.ok(Math.abs(farSpread-farTight)<.025,"edge spread should remain local rather than shifting the entire paper tone");
});

test("paper absorption differentiates coated and absorbent stocks",()=>{
 const coated=render({paperProfile:"rc-colour-gloss",edgeSpread:0},53).state.fields.get("print@2");
 const uncoated=render({paperProfile:"newsprint",edgeSpread:0},53).state.fields.get("print@2");
 assert.ok(patchMean(uncoated,1,0)<patchMean(coated,1,0),"newsprint should absorb the same rich-black ink load more strongly than coated stock");
 assert.ok(uncoated.metadata.subsurfaceScatter>coated.metadata.subsurfaceScatter);
 assert.ok(uncoated.metadata.paperSpread>coated.metadata.paperSpread);
});

test("print reference output preserves alpha, finite values and explicit process provenance",()=>{
 const result=render({screenMode:1},61),output=result.state.fields.get("print@2");
 const report=fields.inspectField(output);
 assert.equal(output.representation,"paper-reflectance");
 assert.equal(output.alphaChannel,3);
 assert.equal(report.nonFiniteValues,0);
 assert.equal(report.alpha.mean,1);
 assert.equal(output.metadata.operator,"registered-cmyk-halftone-transfer");
 assert.equal(output.metadata.screenMode,"fm");
 assert.equal(output.metadata.seed,61);
});
