(function(global){
const MAX_FIELD_PIXELS=24_000_000;
const MAX_FIELD_BYTES=256*1024*1024;
const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
function validateDimensions(width,height){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)throw new RangeError("Material field dimensions must be positive safe integers");
 if(width*height>MAX_FIELD_PIXELS)throw new RangeError("Material field exceeds the 24-megapixel allocation limit");
}
function validateAllocation(width,height,channels){if(width*height*channels*4>MAX_FIELD_BYTES)throw new RangeError("Material field exceeds the 256-megabyte allocation budget");}
function validateAlphaChannel(alphaChannel,channels){
 if(alphaChannel!==null&&(!Number.isInteger(alphaChannel)||alphaChannel<0||alphaChannel>=channels))throw new RangeError("Material field alpha channel is outside its channel layout");
}
function validateField(field){
 if(!field||typeof field!=="object")throw new TypeError("Material field must be an object");
 validateDimensions(field.width,field.height);
 if(!Number.isInteger(field.channels)||field.channels<1||field.channels>5)throw new RangeError("Material fields support one to five channels");
 validateAllocation(field.width,field.height,field.channels);
 validateAlphaChannel(field.alphaChannel,field.channels);
 if(!(field.data instanceof Float32Array)||field.data.length!==field.width*field.height*field.channels)throw new TypeError("Material field data layout is invalid");
 if(!Array.isArray(field.channelNames)||field.channelNames.length!==field.channels||field.channelNames.some(name=>typeof name!=="string"||!name))throw new TypeError("Material field channel names do not match its channel layout");
 return field;
}
function srgbToLinear(value){
 const v=clamp(value);
 return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);
}
function linearToSrgb(value){
 const v=Math.max(0,value);
 return v<=0.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-0.055;
}
function createField(name,width,height,channels=4,metadata={}){
 validateDimensions(width,height);
 if(!Number.isInteger(channels)||channels<1||channels>5)throw new RangeError("Material fields support one to five channels");
 validateAllocation(width,height,channels);
 const defaultNames=channels===1?["luma"]:channels===2?["luma","alpha"]:channels===3?["red","green","blue"]:channels===4?["red","green","blue","alpha"]:["red","green","blue","auxiliary","alpha"];
 const channelNames=metadata.channelNames||defaultNames;
 if(!Array.isArray(channelNames)||channelNames.length!==channels||channelNames.some(value=>typeof value!=="string"||!value))throw new TypeError("Material field channel names must match its channel count");
 const range=metadata.range||{min:0,max:1};
 if(!Number.isFinite(range.min)||!Number.isFinite(range.max)||range.min>range.max)throw new RangeError("Material field range must contain finite ordered bounds");
 const alphaChannel=Object.prototype.hasOwnProperty.call(metadata,"alphaChannel")?metadata.alphaChannel:(channels===5?4:channels===4?3:channels===2?1:null);
 validateAlphaChannel(alphaChannel,channels);
 return {
  name:String(name),width,height,channels,data:new Float32Array(width*height*channels),
  representation:metadata.representation||"generic",
  units:metadata.units||"normalized",
  channelNames:channelNames.slice(),
  range:{min:range.min,max:range.max},alphaChannel,
  metadata:Object.assign({},metadata.metadata||{})
 };
}
function cloneField(field,name=field.name){
 validateField(field);
 const copy=createField(name,field.width,field.height,field.channels,{
  representation:field.representation,units:field.units,channelNames:field.channelNames,
  range:field.range,alphaChannel:field.alphaChannel,metadata:field.metadata
 });
 copy.data.set(field.data);return copy;
}
function snapshotField(field,maxSide=384){
 validateField(field);
 const limit=Math.max(32,Math.min(1024,Math.floor(maxSide)));
 const scale=Math.min(1,limit/Math.max(field.width,field.height));
 const width=Math.max(1,Math.round(field.width*scale)),height=Math.max(1,Math.round(field.height*scale));
 const preview=createField(field.name,width,height,field.channels,{
  representation:field.representation,units:field.units,channelNames:field.channelNames,
  range:field.range,alphaChannel:field.alphaChannel,
  metadata:Object.assign({},field.metadata,{microscopePreview:{sourceWidth:field.width,sourceHeight:field.height,scale}})
 });
 const source=field.data,target=preview.data,channels=field.channels;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const sx=Math.min(field.width-1,Math.floor((x+.5)*field.width/width));
  const sy=Math.min(field.height-1,Math.floor((y+.5)*field.height/height));
  const from=(sy*field.width+sx)*channels,to=(y*width+x)*channels;
  for(let channel=0;channel<channels;channel++)target[to+channel]=source[from+channel];
 }
 return preview;
}
class MaterialFieldSet{
 constructor(width,height){validateDimensions(width,height);this.width=width;this.height=height;this.fields=new Map();this.current=null;}
 set(name,field){
  validateField(field);
  if(field.width!==this.width||field.height!==this.height)throw new RangeError("Material field dimensions do not match the field set");
  this.fields.set(String(name),field);return field;
 }
 get(name){const field=this.fields.get(name);if(!field)throw new Error("Material field not found: "+name);return field;}
 has(name){return this.fields.has(name);}
 names(){return [...this.fields.keys()];}
 delete(name){return this.fields.delete(name);}
 clear(){this.fields.clear();this.current=null;}
}
function inspectField(field){
 validateField(field);
 const {data,channels,width,height}=field,stats=Array.from({length:channels},()=>({min:Infinity,max:-Infinity,sum:0,finite:0,nonFinite:0}));
 let alphaMin=Infinity,alphaMax=-Infinity,alphaSum=0,alphaFinite=0,transparent=0,lumaMin=Infinity,lumaMax=-Infinity,lumaSum=0,lumaCount=0;
 const alphaChannel=field.alphaChannel;
 for(let i=0;i<data.length;i+=channels){
  for(let k=0;k<channels;k++){
   const value=data[i+k],s=stats[k];
   if(Number.isFinite(value)){s.min=Math.min(s.min,value);s.max=Math.max(s.max,value);s.sum+=value;s.finite++;}
   else s.nonFinite++;
  }
  if(alphaChannel!==null){
   const a=data[i+alphaChannel];
   if(Number.isFinite(a)){alphaMin=Math.min(alphaMin,a);alphaMax=Math.max(alphaMax,a);alphaSum+=a;alphaFinite++;if(a<=0)transparent++;}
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
  alpha:alphaChannel===null?null:{min:alphaFinite?alphaMin:null,max:alphaFinite?alphaMax:null,mean:alphaFinite?alphaSum/alphaFinite:null,finite:alphaFinite,nonFinite:width*height-alphaFinite,transparentPixels:transparent},
  luminance:channels>=3&&["linear-radiance","paper-reflectance"].includes(field.representation)?{min:lumaCount?lumaMin:null,max:lumaCount?lumaMax:null,mean:lumaCount?lumaSum/lumaCount:null,finite:lumaCount,nonFinite:width*height-lumaCount}:null,
  valid:stats.every(s=>s.nonFinite===0)
 };
}
function canvasToLinearRadiance(canvas,name="source-linear-radiance"){
 if(!canvas||!Number.isSafeInteger(canvas.width)||!Number.isSafeInteger(canvas.height)||canvas.width<1||canvas.height<1)throw new TypeError("A non-empty canvas is required");
 validateDimensions(canvas.width,canvas.height);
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
function fieldToCanvas(field,canvas,mode="auto"){
 validateField(field);
 if(!canvas)canvas=document.createElement("canvas");
 if(canvas.width!==field.width)canvas.width=field.width;
 if(canvas.height!==field.height)canvas.height=field.height;
 const ctx=canvas.getContext("2d"),image=ctx.createImageData(field.width,field.height),out=image.data,d=field.data,c=field.channels;
 const representation=mode==="auto"?field.representation:mode;
 const cmyk=representation==="ink-coverage"&&c>=5&&field.channelNames[3]==="black";
 for(let i=0,j=0;i<d.length;i+=c,j+=4){
  const gray=c<=2?d[i]:0;
  const alpha=field.alphaChannel===null?1:clamp(d[i+field.alphaChannel]);
  const black=cmyk?clamp(d[i+3]):0;
  for(let k=0;k<3;k++){
   let value=c===1||c===2?gray:d[i+k];
   if(cmyk)value=(1-clamp(value))*(1-black);
   else if(representation==="negative-density")value=Math.pow(10,-Math.max(0,value));
   else if(representation==="ink-coverage")value=1-clamp(value);
   out[j+k]=Math.round(clamp(linearToSrgb(value))*255);
  }
  out[j+3]=Math.round(alpha*255);
 }
 ctx.putImageData(image,0,0);return canvas;
}
global.ELIFiltersMaterialFields={MAX_FIELD_PIXELS,MAX_FIELD_BYTES,MaterialFieldSet,createField,cloneField,snapshotField,inspectField,srgbToLinear,linearToSrgb,canvasToLinearRadiance,fieldToCanvas,validateField};
})(window);
