import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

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

function sourceCanvas(){
 const pixels=new Uint8ClampedArray([
  220,180,130,255, 70,100,130,255,
  20,20,20,255, 255,255,255,255
 ]);
 return {width:2,height:2,getContext(){return {getImageData(){return {data:pixels};}};}};
}

test("validates representation transitions across analog process chains",()=>{
 const filmPrint=[
  {type:"film-develop"},
  {type:"silver-gelatin-print"},
  {type:"paper-surface"},
  {type:"scanner-capture"}
 ];
 const directPrint=[
  {type:"digital-to-paper"},
  {type:"paper-surface"},
  {type:"xerox-generation"},
  {type:"scanner-capture"}
 ];
 const fourPlatePrint=[
  {type:"ink-separation",parameters:{blackGeneration:.28}},
  {type:"risograph-transfer",parameters:{printSystem:0,paperProfile:2}},
  {type:"paper-surface"},
  {type:"scanner-capture"}
 ];
 assert.equal(processes.validateMaterialGraph(filmPrint).valid,true);
 assert.equal(processes.validateMaterialGraph(filmPrint).outputRepresentation,"linear-radiance");
 assert.equal(processes.validateMaterialGraph(directPrint).valid,true);
 assert.equal(processes.validateMaterialGraph(fourPlatePrint).valid,true);
 const invalid=processes.validateMaterialGraph([{type:"film-develop"},{type:"paper-surface"}]);
 assert.equal(invalid.valid,false);
 assert.match(invalid.errors[0].message,/Expected paper-reflectance/);
});

test("disabled stages do not alter the required representation",()=>{
 const result=processes.validateMaterialGraph([
  {type:"film-develop"},
  {type:"paper-surface",enabled:false},
  {type:"silver-gelatin-print"}
 ]);
 assert.equal(result.valid,true);
 assert.equal(result.outputRepresentation,"paper-reflectance");
});

test("evaluates a digital-to-paper, copier and scanner chain with finite diagnostics",()=>{
 writes.length=0;
 const result=processes.evaluateMaterialGraph(sourceCanvas(),[
  {id:"direct-print",type:"digital-to-paper",parameters:{paperProfile:"matte-cotton",inkDensity:.9,gamma:1.1}},
  {id:"surface",type:"paper-surface",parameters:{strength:.7},seed:17},
  {id:"copy",type:"xerox-generation",parameters:{machineProfile:"office-copier-generation-2",generations:2},seed:31},
  {id:"scan",type:"scanner-capture",parameters:{sensorNoise:.002},seed:43}
 ],101);
 assert.equal(result.outputRepresentation,"linear-radiance");
 assert.equal(result.diagnostics.length,5);
 assert.ok(result.diagnostics.every(entry=>entry.valid));
 assert.equal(result.state.currentField,"scan@4");
 const output=Array.from(writes.at(-1));
 assert.equal(output.length,16);
 assert.ok(output.some((value,index)=>index%4!==3&&value>0));
});

test("film development and silver-gelatin printing preserve valid typed fields",()=>{
 writes.length=0;
 const result=processes.evaluateMaterialGraph(sourceCanvas(),[
  {type:"film-develop",parameters:{filmProfile:"c41-daylight-250",exposureStops:.25},seed:5},
  {type:"silver-gelatin-print",parameters:{paperProfile:"fibre-silver-warm",exposureStops:.1}},
  {type:"scanner-capture",parameters:{sensorNoise:0}}
 ],7);
 assert.deepEqual(Array.from(result.diagnostics,entry=>entry.representation),[
  "linear-radiance","negative-density","paper-reflectance","linear-radiance"
 ]);
 assert.ok(result.diagnostics.every(entry=>entry.stats.nonFiniteValues===0));
});



test("CMYK separation retains K as a real plate and preserves alpha through print transfer",()=>{
 const pixels=new Uint8ClampedArray([200,140,80,128,40,80,120,255]);
 const canvas={width:2,height:1,getContext(){return {getImageData(){return {data:pixels};}};}};
 const state=processes.createStateFromCanvas(canvas);
 const separated=processes.applyMaterialProcess(state,{id:"cmyk",type:"ink-separation",parameters:{blackGeneration:.5},seed:3});
 assert.equal(separated.channels,5);
 assert.deepEqual(Array.from(separated.channelNames),["cyan","magenta","yellow","black","alpha"]);
 assert.equal(separated.alphaChannel,4);
 const linear=window.ELIFiltersMaterialFields.srgbToLinear;
 const cyan=1-linear(200/255),magenta=1-linear(140/255),yellow=1-linear(80/255);
 assert.ok(Math.abs(separated.data[3]-Math.min(cyan,magenta,yellow)*.5)<1e-6);
 assert.ok(Math.abs(separated.data[4]-128/255)<1e-6);
 const printed=processes.applyMaterialProcess(state,{id:"riso",type:"risograph-transfer",parameters:{printSystem:0,paperProfile:2},seed:19});
 assert.equal(printed.representation,"paper-reflectance");
 assert.equal(printed.alphaChannel,3);
 assert.ok(Math.abs(printed.data[3]-128/255)<1e-6);
 assert.equal(processes.inspectField?processes.inspectField(printed).valid:window.ELIFiltersMaterialFields.inspectField(printed).valid,true);
});

test("scanner RGB gain controls affect only their corresponding channels",()=>{
 const scan=redGain=>{
  writes.length=0;
  processes.evaluateMaterialGraph(sourceCanvas(),[
   {type:"digital-to-paper",parameters:{paperProfile:0,inkDensity:.8,gamma:1}},
   {type:"scanner-capture",parameters:{redGain,greenGain:1,blueGain:1,sensorNoise:0}}
  ],19);
  return Array.from(writes.at(-1));
 };
 const low=scan(.75),high=scan(1.2);
 assert.ok(high[0]>low[0]);
 assert.equal(high[1],low[1]);
 assert.equal(high[2],low[2]);
});

test("risograph transfer consumes five-channel CMYK+A and prints registered ink plates onto paper",()=>{
 writes.length=0;
 const result=processes.evaluateMaterialGraph(sourceCanvas(),[
  {id:"separate",type:"ink-separation",parameters:{}},
  {id:"riso",type:"risograph-transfer",parameters:{printSystem:"risograph-three-colour",paperProfile:"matte-cotton",registration:1.2,screenMode:0},seed:37},
  {id:"scan",type:"scanner-capture",parameters:{sensorNoise:0}}
 ],41);
 assert.deepEqual(Array.from(result.diagnostics,entry=>entry.representation),[
  "linear-radiance","ink-coverage","paper-reflectance","linear-radiance"
 ]);
 const ink=result.state.fields.get("separate@1");
 assert.equal(ink.channels,5);
 assert.equal(ink.alphaChannel,4);
 assert.deepEqual(Array.from(ink.channelNames),["cyan","magenta","yellow","black","alpha"]);
 assert.ok(result.diagnostics.every(entry=>entry.valid));
 assert.ok(result.state.fields.get("riso@2").metadata.plateOffsets.length===4);
});
test("xerox generations expose scanner MTF, feed registration and per-generation transfer metrics",()=>{
 const result=processes.evaluateMaterialGraph(sourceCanvas(),[
  {id:"paper",type:"digital-to-paper",parameters:{paperProfile:"office-copier",inkDensity:.96,gamma:1.04}},
  {id:"copy",type:"xerox-generation",parameters:{machineProfile:"office-copier-generation-2",paperProfile:"office-copier",generations:3},seed:61}
 ],113);
 const output=result.state.fields.get("copy@2");
 const history=output.metadata.generationHistory;
 assert.equal(history.length,3);
 assert.equal(output.metadata.scannerMtf,.57);
 assert.ok(history.every((entry,index)=>entry.generation===index+1));
 assert.ok(history.every(entry=>entry.scannerSigmaFullResolution>0));
 assert.ok(history.every(entry=>entry.registrationAmplitudePx===.42));
 assert.ok(history.every(entry=>entry.meanInputOpticalDensity>=0));
 assert.ok(history.every(entry=>entry.meanTonerCoverage>=0&&entry.meanTonerCoverage<=1));
 assert.notEqual(history[0].meanInputOpticalDensity,history[2].meanInputOpticalDensity);
});
test("interactive microscope retains bounded previews while keeping the current field full resolution",()=>{
 const width=800,height=600,pixels=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<pixels.length;i+=4){pixels[i]=120;pixels[i+1]=90;pixels[i+2]=70;pixels[i+3]=i%16===0?160:255;}
 const canvas={width,height,getContext(){return {getImageData(){return {data:pixels};}};}};
 const state=processes.createStateFromCanvas(canvas,{retainAllFields:false,microscopeMaxSide:128});
 processes.applyMaterialProcess(state,{id:"direct",type:"digital-to-paper",parameters:{paperProfile:"matte-cotton",gamma:1.08},seed:4});
 processes.applyMaterialProcess(state,{id:"surface",type:"paper-surface",parameters:{paperProfile:"matte-cotton",strength:.4},seed:5});
 assert.equal(state.fields.names().length,1);
 assert.equal(state.fields.get("surface@2").width,width);
 assert.equal(state.fields.get("surface@2").height,height);
 assert.equal(state.previews.get("source-linear-radiance").representation,"linear-radiance");
 assert.ok(state.previews.get("source-linear-radiance").width<=128);
 assert.ok(state.previews.get("source-linear-radiance").height<=128);
 assert.equal(state.previews.get("direct@1").representation,"paper-reflectance");
 assert.equal(state.previews.get("direct@1").metadata.microscopePreview.sourceWidth,width);
 assert.equal(state.diagnostics[0].stats.width,width);
 assert.equal(state.diagnostics[1].stats.width,width);
});
test("rejects incompatible process input before mutating field state",()=>{
 const state=processes.createStateFromCanvas(sourceCanvas());
 assert.throws(()=>processes.applyMaterialProcess(state,{type:"paper-surface"}),/requires paper-reflectance/);
 assert.equal(state.diagnostics.length,1);
 assert.equal(state.diagnostics[0].type,"source");
 assert.equal(state.currentField,"source-linear-radiance");
});
