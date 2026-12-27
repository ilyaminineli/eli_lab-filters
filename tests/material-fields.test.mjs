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
     putImageData(image){writes.push(image);}
    };
   }
  };
 }
};
const window={};
vm.runInNewContext(readFileSync(new URL("../src/material-fields.js",import.meta.url),"utf8"),{
 window,document,Float32Array,Map,Math,Number,Object,Array,RangeError,TypeError,Error
});
const api=window.ELIFiltersMaterialFields;

test("creates semantic channel layouts, including luma-alpha",()=>{
 const scalar=api.createField("mask",2,1,1);
 const la=api.createField("coverage",2,1,2);
 const rgb=api.createField("colour",2,1,3);
 const rgba=api.createField("radiance",2,1,4);
 assert.deepEqual(Array.from(scalar.channelNames),["luma"]);
 assert.deepEqual(Array.from(la.channelNames),["luma","alpha"]);
 assert.equal(la.alphaChannel,1);
 assert.deepEqual(Array.from(rgb.channelNames),["red","green","blue"]);
 assert.equal(rgb.alphaChannel,null);
 assert.equal(rgba.alphaChannel,3);
});

test("rejects unsafe dimensions, invalid channel layouts and invalid alpha indices",()=>{
 assert.throws(()=>api.createField("bad",0,1),/positive safe integers/);
 assert.throws(()=>api.createField("too-large",5000,5000),/24-megapixel/);
 assert.throws(()=>api.createField("bad",1,1,6),/one to five channels/);
 assert.throws(()=>api.createField("bad",1,1,2,{alphaChannel:2}),/outside its channel layout/);
 assert.throws(()=>api.createField("bad",1,1,3,{channelNames:["red"]}),/channel names/);
 assert.throws(()=>api.createField("bad",1,1,1,{range:{min:2,max:1}}),/finite ordered bounds/);
});


test("supports five-channel CMYK plus alpha without collapsing the ink planes",()=>{
 const cmyka=api.createField("plates",1,1,5,{
  representation:"ink-coverage",channelNames:["cyan","magenta","yellow","black","alpha"],alphaChannel:4
 });
 cmyka.data.set([.2,.3,.4,.1,.65]);
 const report=api.inspectField(cmyka);
 assert.equal(cmyka.channels,5);
 assert.equal(cmyka.alphaChannel,4);
 assert.ok(Math.abs(report.alpha.mean-.65)<1e-6);
 assert.equal(report.luminance,null);
 writes.length=0;
 api.fieldToCanvas(cmyka);
 const pixel=Array.from(writes.at(-1).data);
 assert.equal(pixel[3],166);
});

test("field sets enforce dimensions and typed data integrity",()=>{
 const fields=new api.MaterialFieldSet(2,2);
 const field=api.createField("density",2,2,1);
 assert.equal(fields.set("density",field),field);
 assert.deepEqual(Array.from(fields.names()),["density"]);
 assert.throws(()=>fields.set("wrong-size",api.createField("small",1,1,1)),/dimensions do not match/);
 assert.throws(()=>new api.MaterialFieldSet(0,2),/positive safe integers/);
});

test("microscope reports finite and non-finite values without fabricating alpha statistics",()=>{
 const field=api.createField("test",2,1,2);
 field.data.set([.1,.2,.4,Number.NaN]);
 const report=api.inspectField(field);
 assert.equal(report.finiteValues,3);
 assert.equal(report.nonFiniteValues,1);
 assert.equal(report.valid,false);
 assert.equal(report.alpha.finite,1);
 assert.equal(report.alpha.nonFinite,1);
 assert.ok(Math.abs(report.alpha.mean-.2)<1e-6);
 field.data[1]=Number.NaN;
 const invalidAlpha=api.inspectField(field);
 assert.equal(invalidAlpha.alpha.mean,null);
});

test("luma-alpha conversion writes grayscale RGB and preserves alpha",()=>{
 writes.length=0;
 const field=api.createField("coverage",1,1,2);
 field.data.set([.25,.5]);
 api.fieldToCanvas(field);
 const pixel=Array.from(writes.at(-1).data);
 assert.equal(pixel[0],pixel[1]);
 assert.equal(pixel[1],pixel[2]);
 assert.ok(pixel[0]>=136&&pixel[0]<=138);
 assert.equal(pixel[3],128);
});


test("renders negative density and ink coverage through representation-aware transfer",()=>{
 writes.length=0;
 const negative=api.createField("negative",1,1,4,{representation:"negative-density"});
 negative.data.set([.3,.3,.3,1]);
 api.fieldToCanvas(negative);
 const negativePixel=Array.from(writes.at(-1).data);
 const coverage=api.createField("coverage",1,1,1,{representation:"ink-coverage"});
 coverage.data[0]=.25;
 api.fieldToCanvas(coverage);
 const coveragePixel=Array.from(writes.at(-1).data);
 assert.ok(negativePixel[0]>150&&negativePixel[0]<220);
 assert.ok(coveragePixel[0]>210);
 assert.equal(coveragePixel[0],coveragePixel[1]);
 assert.equal(coveragePixel[1],coveragePixel[2]);
});

test("sRGB transfer functions round-trip representative values",()=>{
 for(const value of [0,.01,.18,.5,1]){
  assert.ok(Math.abs(api.linearToSrgb(api.srgbToLinear(value))-value)<1e-9);
 }
});
