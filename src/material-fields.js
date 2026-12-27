(function(global){
const MAX_FIELD_PIXELS=24_000_000;
const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
function srgbToLinear(value){
 const v=clamp(value);
 return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);
}
function linearToSrgb(value){
 const v=Math.max(0,value);
 return v<=0.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-0.055;
}
function createField(name,width,height,channels=4,metadata={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1)throw new RangeError("Material field dimensions must be positive integers");
 if(width*height>MAX_FIELD_PIXELS)throw new RangeError("Material field exceeds the 24-megapixel allocation limit");
 if(!Number.isInteger(channels)||channels<1||channels>4)throw new RangeError("Material fields support one to four channels");
 return {
  name:String(name),width,height,channels,data:new Float32Array(width*height*channels),
  representation:metadata.representation||"generic",
  units:metadata.units||"normalized",
  channelNames:metadata.channelNames||(["r","g","b","a"].slice(0,channels)),
  range:metadata.range||{min:0,max:1},alphaChannel:metadata.alphaChannel??(channels===4?3:null),
  metadata:Object.assign({},metadata.metadata||{})
 };
}
function cloneField(field,name=field.name){
 const copy=createField(name,field.width,field.height,field.channels,{
  representation:field.representation,units:field.units,channelNames:field.channelNames,
  range:field.range,alphaChannel:field.alphaChannel,metadata:field.metadata
 });
 copy.data.set(field.data);return copy;
}
class MaterialFieldSet{
 constructor(width,height){this.width=width;this.height=height;this.fields=new Map();this.current=null;}
 set(name,field){
  if(field.width!==this.width||field.height!==this.height)throw new RangeError("Material field dimensions do not match the field set");
  if(!(field.data instanceof Float32Array)||field.data.length!==field.width*field.height*field.channels)throw new TypeError("Material field data layout is invalid");
  this.fields.set(name,field);return field;
 }
 get(name){const field=this.fields.get(name);if(!field)throw new Error("Material field not found: "+name);return field;}
 has(name){return this.fields.has(name);}
 names(){return [...this.fields.keys()];}
 clear(){this.fields.clear();this.current=null;}
}
function inspectField(field){
 const {data,channels,width,height}=field,stats=Array.from({length:channels},()=>({min:Infinity,max:-Infinity,sum:0,finite:0,nonFinite:0}));
 let alphaMin=Infinity,alphaMax=-Infinity,alphaSum=0,transparent=0,lumaMin=Infinity,lumaMax=-Infinity,lumaSum=0,lumaCount=0;
 const alphaChannel=field.alphaChannel;
 for(let i=0;i<data.length;i+=channels){
  for(let k=0;k<channels;k++){
   const value=data[i+k],s=stats[k];
   if(Number.isFinite(value)){s.min=Math.min(s.min,value);s.max=Math.max(s.max,value);s.sum+=value;s.finite++;}
   else s.nonFinite++;
  }
  if(alphaChannel!==null&&alphaChannel!==undefined){
   const a=data[i+alphaChannel];
   if(Number.isFinite(a)){alphaMin=Math.min(alphaMin,a);alphaMax=Math.max(alphaMax,a);alphaSum+=a;if(a<=0)transparent++;}
  }
  if(channels>=3){
   const r=data[i],g=data[i+1],b=data[i+2];
   if(Number.isFinite(r)&&Number.isFinite(g)&&Number.isFinite(b)){
    const y=.2126*r+.7152*g+.0722*b;lumaMin=Math.min(lumaMin,y);lumaMax=Math.max(lumaMax,y);lumaSum+=y;lumaCount++;
   }
  }
 }
 return {
  name:field.name,representation:field.representation,units:field.units,width,height,channels,
  pixelCount:width*height,finiteValues:stats.reduce((n,s)=>n+s.finite,0),
  nonFiniteValues:stats.reduce((n,s)=>n+s.nonFinite,0),
  channelStats:stats.map(s=>({min:s.finite?s.min:null,max:s.finite?s.max:null,mean:s.finite?s.sum/s.finite:null,finite:s.finite,nonFinite:s.nonFinite})),
  alpha:alphaChannel===null?null:{min:alphaMin===Infinity?null:alphaMin,max:alphaMax===-Infinity?null:alphaMax,mean:alphaSum/(width*height),transparentPixels:transparent},
  luminance:channels>=3?{min:lumaMin===Infinity?null:lumaMin,max:lumaMax===-Infinity?null:lumaMax,mean:lumaCount?lumaSum/lumaCount:null}:null,
  valid:stats.every(s=>s.nonFinite===0)
 };
}
function canvasToLinearRadiance(canvas,name="source-linear-radiance"){
 const width=canvas.width,height=canvas.height,ctx=canvas.getContext("2d",{willReadFrequently:true});
 const image=ctx.getImageData(0,0,width,height),field=createField(name,width,height,4,{
  representation:"linear-radiance",units:"relative-light",channelNames:["red","green","blue","alpha"],
  range:{min:0,max:1},alphaChannel:3
 });
 const out=field.data,src=image.data;
 for(let i=0,j=0;i<src.length;i+=4,j+=4){
  const alpha=src[i+3]/255;
  out[j]=srgbToLinear(src[i]/255);out[j+1]=srgbToLinear(src[i+1]/255);out[j+2]=srgbToLinear(src[i+2]/255);out[j+3]=alpha;
 }
 return field;
}
function fieldToCanvas(field,canvas){
 if(!canvas)canvas=document.createElement("canvas");
 if(canvas.width!==field.width)canvas.width=field.width;
 if(canvas.height!==field.height)canvas.height=field.height;
 const ctx=canvas.getContext("2d"),image=ctx.createImageData(field.width,field.height),out=image.data,d=field.data,c=field.channels;
 for(let i=0,j=0;i<d.length;i+=c,j+=4){
  const a=field.alphaChannel===null?1:clamp(d[i+field.alphaChannel]);
  for(let k=0;k<3;k++){
   const value=c===1?d[i]:d[i+k];
   out[j+k]=Math.round(clamp(linearToSrgb(value))*255);
  }
  out[j+3]=Math.round(a*255);
 }
 ctx.putImageData(image,0,0);return canvas;
}
global.ELIFiltersMaterialFields={MAX_FIELD_PIXELS,MaterialFieldSet,createField,cloneField,inspectField,srgbToLinear,linearToSrgb,canvasToLinearRadiance,fieldToCanvas};
})(window);
