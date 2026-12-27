(function(global){
const F=window.ELIFiltersMaterialFields;
const P=window.ELIFiltersMaterialProfiles;
const {clamp,seeded}=window.ELIFiltersUtils;
const PROCESS_DEFS={
 "optical-halation":{version:1,domain:"raster-field",input:"linear-radiance",output:"linear-radiance",name:"Image-derived optical halation"},
 "crisp-diffusion":{version:1,domain:"raster-field",input:"linear-radiance",output:"linear-radiance",name:"Highlight-dependent diffusion"},
 "film-develop":{version:1,domain:"raster-field",input:"linear-radiance",output:"negative-density",name:"Photochemical film development"},
 "integral-instant-exposure":{version:1,domain:"raster-field",input:"linear-radiance",output:"instant-layer-stack",name:"Integral instant-film layer formation"},
 "integral-instant-reveal":{version:1,domain:"raster-field",input:"instant-layer-stack",output:"paper-reflectance",name:"Integral instant-film diffusion and reveal"},
 "silver-gelatin-print":{version:1,domain:"raster-field",input:"negative-density",output:"paper-reflectance",name:"Negative-to-paper exposure"},
 "digital-to-paper":{version:1,domain:"raster-field",input:"linear-radiance",output:"paper-reflectance",name:"Direct digital paper transfer approximation"},
 "electrophotographic-transfer":{version:1,domain:"raster-field",input:"linear-radiance",output:"paper-reflectance",name:"Electrophotographic toner deposition and fusing"},
 "scanner-optics":{version:1,domain:"raster-field",input:"paper-reflectance",output:"paper-reflectance",name:"Scanner optical MTF and sampling"},
 "ink-separation":{version:1,domain:"raster-field",input:"linear-radiance",output:"ink-coverage",name:"CMYK colour separation"},
 "spot-colour-separation":{version:1,domain:"raster-field",input:"linear-radiance",output:"ink-coverage",name:"Named spot-colour master generation"},
 "risograph-spot-transfer":{version:1,domain:"raster-field",input:"ink-coverage",output:"paper-reflectance",name:"Risograph spot-master transfer"},
 "offset-transfer":{version:1,domain:"raster-field",input:"ink-coverage",output:"paper-reflectance",name:"Offset press transfer"},
 "stencil-transfer":{version:1,domain:"raster-field",input:"ink-coverage",output:"paper-reflectance",name:"Stencil duplicator transfer"},
 "risograph-transfer":{version:1,domain:"raster-field",input:"ink-coverage",output:"paper-reflectance",name:"Multi-plate ink transfer"},
 "paper-surface":{version:1,domain:"raster-field",input:"paper-reflectance",output:"paper-reflectance",name:"Paper fibre and tooth"},
 "xerox-generation":{version:1,domain:"raster-field",input:"paper-reflectance",output:"paper-reflectance",name:"Electrophotographic copy generation"},
 "scanner-capture":{version:1,domain:"raster-field",input:"paper-reflectance",output:"linear-radiance",name:"Flatbed scanner capture"}
};
function smoothstep(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
function makeNoiseGrid(width,height,rng){
 const data=new Float32Array(width*height);for(let i=0;i<data.length;i++)data[i]=rng()*2-1;
 return {width,height,data};
}
function noiseAt(grid,x,y,width,height){
 const gx=clamp(x/Math.max(1,width-1))* (grid.width-1),gy=clamp(y/Math.max(1,height-1))*(grid.height-1);
 const x0=Math.floor(gx),y0=Math.floor(gy),x1=Math.min(grid.width-1,x0+1),y1=Math.min(grid.height-1,y0+1),fx=gx-x0,fy=gy-y0;
 const a=grid.data[y0*grid.width+x0]*(1-fx)+grid.data[y0*grid.width+x1]*fx;
 const b=grid.data[y1*grid.width+x0]*(1-fx)+grid.data[y1*grid.width+x1]*fx;
 return a*(1-fy)+b*fy;
}
function gaussianKernel(sigma){
 const radius=Math.max(1,Math.min(32,Math.ceil(sigma*2.5))),weights=new Float32Array(radius*2+1);
 let sum=0;for(let i=-radius;i<=radius;i++){const v=Math.exp(-(i*i)/(2*sigma*sigma));weights[i+radius]=v;sum+=v;}
 for(let i=0;i<weights.length;i++)weights[i]/=sum;
 return {radius,weights};
}
function gaussianBlur(data,width,height,channels,sigma){
 if(sigma<.25)return data.slice();
 const {radius,weights}=gaussianKernel(sigma),temp=new Float32Array(data.length),out=new Float32Array(data.length);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let c=0;c<channels;c++){
  let sum=0;for(let k=-radius;k<=radius;k++){const xx=Math.max(0,Math.min(width-1,x+k));sum+=data[(y*width+xx)*channels+c]*weights[k+radius];}
  temp[(y*width+x)*channels+c]=sum;
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let c=0;c<channels;c++){
  let sum=0;for(let k=-radius;k<=radius;k++){const yy=Math.max(0,Math.min(height-1,y+k));sum+=temp[(yy*width+x)*channels+c]*weights[k+radius];}
  out[(y*width+x)*channels+c]=sum;
 }
 return out;
}
function downsampleRGB(field,maxSide=448){
 const scale=Math.min(1,maxSide/Math.max(field.width,field.height)),width=Math.max(1,Math.round(field.width*scale)),height=Math.max(1,Math.round(field.height*scale));
 const data=new Float32Array(width*height*3),src=field.data;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const sx=Math.min(field.width-1,Math.floor((x+.5)*field.width/width)),sy=Math.min(field.height-1,Math.floor((y+.5)*field.height/height));
  const si=(sy*field.width+sx)*field.channels,di=(y*width+x)*3;
  data[di]=src[si];data[di+1]=src[si+1];data[di+2]=src[si+2];
 }
 return {width,height,scale,data};
}
function samplePlane(data,width,height,channels,x,y,channel){
 x=clamp(x,0,width-1);y=clamp(y,0,height-1);
 const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(width-1,x0+1),y1=Math.min(height-1,y0+1),fx=x-x0,fy=y-y0;
 const a=data[(y0*width+x0)*channels+channel]*(1-fx)+data[(y0*width+x1)*channels+channel]*fx;
 const b=data[(y1*width+x0)*channels+channel]*(1-fx)+data[(y1*width+x1)*channels+channel]*fx;
 return a*(1-fy)+b*fy;
}
function createOutputLike(input,name,representation,units,range={min:0,max:1}){
 return F.createField(name,input.width,input.height,4,{
  representation,units,channelNames:["red","green","blue","alpha"],range,alphaChannel:3
 });
}
function resolveProfile(collection,value,snapshot){
 if(snapshot&&typeof snapshot.id==="string")return snapshot;
 if(Number.isInteger(value))return collection[value]||collection[0];
 return collection.find(item=>item.id===value)||collection[0];
}
function processHalation(input,p,seed){
 if(input.representation!=="linear-radiance")throw new TypeError("Optical halation requires linear-radiance");
 const reduced=downsampleRGB(input),profile=resolveProfile(P.OPTICAL_MATERIALS,p.opticalProfile,p.__profileSnapshots?.opticalProfile);
 const threshold=Math.max(0,Number(p.threshold??.72)),strength=clamp(p.strength??.35),radius=Math.max(.25,Number(p.radius??14))*reduced.scale;
 const highlight=new Float32Array(reduced.data.length);
 for(let i=0;i<reduced.data.length;i+=3){
  const lum=.2126*reduced.data[i]+.7152*reduced.data[i+1]+.0722*reduced.data[i+2];
  const gate=smoothstep(threshold,Math.max(threshold+.02,threshold+.28),lum);
  const excess=Math.pow(gate,1.18);
  highlight[i]=reduced.data[i]*excess;highlight[i+1]=reduced.data[i+1]*excess;highlight[i+2]=reduced.data[i+2]*excess;
 }
 const layers=[];
 for(let layer=0;layer<3;layer++){
  const sigma=Math.max(.35,radius*profile.halationScale[layer]);
  layers.push(gaussianBlur(highlight,reduced.width,reduced.height,3,sigma));
 }
 const output=createOutputLike(input,"halation / "+input.name,"linear-radiance","relative-light",{min:0,max:4}),d=output.data,src=input.data;
 const weights=profile.halationWeight,spectral=profile.spectralSpread;
 for(let y=0;y<input.height;y++)for(let x=0;x<input.width;x++){
  const i=(y*input.width+x)*4;
  const rx=(x+.5)*reduced.width/input.width-.5,ry=(y+.5)*reduced.height/input.height-.5;
  for(let c=0;c<3;c++){
   let scatter=0;
   for(let layer=0;layer<3;layer++)scatter+=samplePlane(layers[layer],reduced.width,reduced.height,3,rx,ry,c)*weights[layer];
   const spectralGain=c===0?1:c===1?spectral[1]:spectral[2];
   d[i+c]=Math.max(0,src[i+c]+scatter*strength*spectralGain);
  }
  d[i+3]=src[i+3];
 }
 output.metadata={operator:"multi-scale-highlight-scatter",profile:profile.id,seed,workingScale:reduced.scale};
 return output;
}
function processDiffusion(input,p,seed){
 if(input.representation!=="linear-radiance")throw new TypeError("Optical diffusion requires linear-radiance");
 const reduced=downsampleRGB(input),radius=Math.max(.25,Number(p.radius??2.2))*reduced.scale;
 const blurred=gaussianBlur(reduced.data,reduced.width,reduced.height,3,radius);
 const strength=clamp(p.strength??.16),clarity=clamp(p.clarity??.08),protect=clamp(p.highlightProtect??.4),threshold=Number(p.highlightThreshold??.72);
 const output=createOutputLike(input,"diffusion / "+input.name,"linear-radiance","relative-light",{min:0,max:4}),src=input.data,d=output.data;
 for(let y=0;y<input.height;y++)for(let x=0;x<input.width;x++){
  const i=(y*input.width+x)*4,rx=(x+.5)*reduced.width/input.width-.5,ry=(y+.5)*reduced.height/input.height-.5;
  const l=.2126*src[i]+.7152*src[i+1]+.0722*src[i+2],highlight=smoothstep(threshold,threshold+.55,l);
  const blurWeight=strength*(1-protect*highlight),detailWeight=clarity*(1-.35*highlight);
  for(let c=0;c<3;c++){
   const soft=samplePlane(blurred,reduced.width,reduced.height,3,rx,ry,c);
   d[i+c]=Math.max(0,src[i+c]+(soft-src[i+c])*blurWeight+(src[i+c]-soft)*detailWeight);
  }
  d[i+3]=src[i+3];
 }
 output.metadata={operator:"highlight-dependent-diffusion",seed,workingScale:reduced.scale};
 return output;
}
function resolveFilm(p){return resolveProfile(P.FILM_MATERIALS,p.filmProfile,p.__profileSnapshots?.filmProfile);}
function processFilmDevelop(input,p,seed){
 if(input.representation!=="linear-radiance")throw new TypeError("Film development requires linear-radiance");
 const profile=resolveFilm(p),stops=Number(p.exposureStops??0),exposure=Math.pow(2,Math.max(-6,Math.min(6,stops)));
 const output=createOutputLike(input,"negative-density / "+profile.id,"negative-density","optical-density",{min:0,max:2.5}),src=input.data,d=output.data,w=input.width,h=input.height;
 const rng=seeded(seed),cell=Math.max(1,Math.round(profile.grainScale*Math.max(w,h)/1700)),gw=Math.ceil(w/cell),gh=Math.ceil(h/cell);
 const commonGrain=makeNoiseGrid(gw,gh,seeded(seed+53)),grids=Array.from({length:3},(_,c)=>makeNoiseGrid(gw,gh,seeded(seed+101+c*211)));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;
  const sceneLuma=.2126*src[i]+.7152*src[i+1]+.0722*src[i+2];
  for(let c=0;c<3;c++){
   const e=Math.max(0,src[i+c]*exposure*profile.sensitivity[c]);
   const ratio=e/(e+profile.midExposure),response=Math.pow(clamp(ratio),profile.gamma[c]);
   const toeLift=profile.toe*(1-response)*(1-response)*.12;
   const shoulderCompression=profile.shoulder*response*response*.08;
   const grainBand=.32+.68*4*response*(1-response);
   const coarse=(noiseAt(grids[c],x,y,w,h)*.72+noiseAt(commonGrain,x,y,w,h)*.28)*profile.grainRms*grainBand;
   const fine=(rng()-.5)*profile.grainRms*.22*grainBand;
   d[i+c]=Math.max(0,profile.baseFog[c]+profile.maxDensity[c]*response+toeLift-shoulderCompression+coarse+fine);
  }
  d[i+3]=src[i+3];
 }
 output.metadata={operator:"sensitometric-negative-development",profile:profile.id,seed,exposureStops:stops,grainModel:"correlated-channel-field",grainCorrelation:.28};
 return output;
}
function resolvePaper(p){return resolveProfile(P.PAPER_MATERIALS,p.paperProfile,p.__profileSnapshots?.paperProfile);}
function processIntegralInstantExposure(input,p,seed){
 if(input.representation!=="linear-radiance")throw new TypeError("Integral instant exposure requires linear-radiance");
 const profile=resolveFilm({filmProfile:p.filmProfile??4,__profileSnapshots:p.__profileSnapshots}),output=F.createField("integral-instant / layer stack",input.width,input.height,7,{representation:"instant-layer-stack",units:"fractional-layer-density",channelNames:["cyan-dye","magenta-dye","yellow-dye","developer","opacifier","white-receiver","alpha"],range:{min:0,max:2},alphaChannel:6});
 const src=input.data,d=output.data,stops=Number(p.exposureStops??0),exposure=Math.pow(2,Math.max(-6,Math.min(6,stops))),rng=seeded(seed);
 for(let i=0,j=0;i<src.length;i+=4,j+=7){
  const rgb=[src[i],src[i+1],src[i+2]],luma=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  const response=rgb.map((v,c)=>Math.pow(clamp((v*exposure*profile.sensitivity[c])/(v*exposure*profile.sensitivity[c]+profile.midExposure)),profile.gamma[c]));
  d[j]=clamp((1-response[0])*profile.maxDensity[0]+profile.baseFog[0]);
  d[j+1]=clamp((1-response[1])*profile.maxDensity[1]+profile.baseFog[1]);
  d[j+2]=clamp((1-response[2])*profile.maxDensity[2]+profile.baseFog[2]);
  d[j+3]=clamp((1-luma)*.72+(rng()-.5)*.012);
  d[j+4]=clamp((1-Math.max(...rgb))*.34);
  d[j+5]=clamp(.88+Math.min(...rgb)*.08);
  d[j+6]=src[i+3];
 }
 output.metadata={operator:"integral-instant-layer-formation",profile:profile.id,seed,exposureStops:stops,layers:["dye-image-receiving","developer-reagent","opacifier","white-receiver"]};
 return output;
}
function processIntegralInstantReveal(input,p,seed){
 if(input.representation!=="instant-layer-stack"||input.channels!==7)throw new TypeError("Integral instant reveal requires an instant layer stack");
 const paper=resolvePaper({paperProfile:p.paperProfile??"rc-colour-gloss",__profileSnapshots:p.__profileSnapshots}),output=createOutputLike(input,"integral-instant / revealed image","paper-reflectance","relative-reflectance"),src=input.data,d=output.data;
 const dyeDensity=[Number(p.cyanDensity??1),Number(p.magentaDensity??1),Number(p.yellowDensity??1)],whiteBalance=p.whiteBalance||[1,.99,.95];
 for(let i=0;i<src.length;i+=7){
  const dyes=[src[i],src[i+1],src[i+2]];
  for(let c=0;c<3;c++){
   const transmission=Math.pow(10,-Math.max(0,dyes[c]*dyeDensity[c]+src[i+3]*.12+src[i+4]*.08));
   d[(i/7)*4+c]=clamp(paper.whitePoint[c]*src[i+5]*whiteBalance[c]*transmission);
  }
  d[(i/7)*4+3]=src[i+6];
 }
 output.metadata={operator:"integral-instant-diffusion-transfer",seed,paper:paper.id,sourceLayers:input.metadata?.layers||[]};
 return output;
}
function processPaperPrint(input,p,seed){
 if(input.representation!=="negative-density")throw new TypeError("Paper printing requires negative-density");
 const profile=resolvePaper(p),stops=Number(p.exposureStops??0),exposure=Math.pow(2,Math.max(-6,Math.min(6,stops)));
 const output=createOutputLike(input,"paper-reflectance / "+profile.id,"paper-reflectance","relative-reflectance"),src=input.data,d=output.data;
 for(let i=0;i<src.length;i+=4){
  for(let c=0;c<3;c++){
   const transmission=Math.pow(10,-Math.max(0,src[i+c]));
   const paperExposure=transmission*exposure*profile.sensitivity[c];
   const response=paperExposure/(paperExposure+profile.midExposure);
   const density=profile.baseFog[c]+profile.maxDensity[c]*Math.pow(clamp(response),profile.gamma[c]);
   d[i+c]=clamp(profile.whitePoint[c]*Math.pow(10,-density));
  }
  d[i+3]=src[i+3];
 }
 output.metadata={operator:"negative-to-paper-transfer",profile:profile.id,seed,exposureStops:stops};
 return output;
}
function processElectrophotographicTransfer(input,p,seed){
 if(input.representation!=="linear-radiance")throw new TypeError("Electrophotographic transfer requires linear-radiance");
 const paper=resolvePaper({paperProfile:p.paperProfile??"office-copier",__profileSnapshots:p.__profileSnapshots}),w=input.width,h=input.height,src=input.data;
 const output=createOutputLike(input,"electrophotographic toner / "+paper.id,"paper-reflectance","relative-reflectance"),d=output.data;
 const exposure=Number(p.exposure??1),charge=clamp(p.charge??.92),latent=Number(p.latentGain??1.18),developer=clamp(p.developer??.94),toner=clamp(p.tonerDensity??.92),fuser=clamp(p.fuserSpread??.12),rng=seeded(seed);
 const sw=Math.max(1,Math.round(w*Math.min(1,Number(p.resolutionScale??.75)))),sh=Math.max(1,Math.round(h*Math.min(1,Number(p.resolutionScale??.75))));
 const latentImage=new Float32Array(sw*sh),fused=new Float32Array(sw*sh);
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const sx=Math.min(w-1,Math.floor((x+.5)*w/sw)),sy=Math.min(h-1,Math.floor((y+.5)*h/sh)),i=(sy*w+sx)*4;
  const luminance=.2126*src[i]+.7152*src[i+1]+.0722*src[i+2];
  const photoconductiveDischarge=clamp((1-luminance)*exposure*charge);
  latentImage[y*sw+x]=clamp(photoconductiveDischarge*latent);
 }
 const developed=latentImage.map(value=>clamp(smoothstep(.18,.82,value)*developer));
 const spread=dilateSingleChannel(developed,sw,sh,Math.max(.25,fuser*2.8));
 for(let i=0;i<fused.length;i++)fused[i]=clamp(developed[i]+(spread[i]-developed[i])*fuser);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,tx=(x+.5)*sw/w-.5,ty=(y+.5)*sh/h-.5,coverage=clamp(samplePlane(fused,sw,sh,1,tx,ty,0)*toner+(rng()-.5)*Number(p.tonerNoise??.008));
  for(let c=0;c<3;c++)d[i+c]=clamp(paper.whitePoint[c]*(1-coverage*(1-(p.tonerColour||[.06,.055,.05])[c])));
  d[i+3]=src[i+3];
 }
 output.metadata={operator:"electrophotographic-transfer",seed,paper:paper.id,stages:{photoconductiveExposure:exposure,chargeRetention:charge,latentImageGain:latent,developerActivity:developer,tonerDensity:toner,fuserSpread:fuser,resolution:[sw,sh]}};
 return output;
}
function processDigitalToPaper(input,p,seed){
 if(input.representation!=="linear-radiance")throw new TypeError("Digital print exposure requires linear-radiance");
 const profile=resolvePaper(p),exposure=Math.pow(2,Math.max(-6,Math.min(6,Number(p.exposureStops??0)))),gamma=Math.max(.2,Number(p.gamma??1.12)),inkDensity=clamp(p.inkDensity??.94);
 const output=createOutputLike(input,"paper-reflectance / direct-print / "+profile.id,"paper-reflectance","relative-reflectance"),src=input.data,d=output.data;
 for(let i=0;i<src.length;i+=4){
  for(let c=0;c<3;c++){
   const exposed=clamp(src[i+c]*exposure),coverage=Math.pow(1-exposed,gamma);
   d[i+c]=clamp(profile.whitePoint[c]*(1-coverage*inkDensity));
  }
  d[i+3]=src[i+3];
 }
 output.metadata={operator:"digital-to-paper-transfer",profile:profile.id,seed,exposureStops:p.exposureStops??0};
 return output;
}
function processPaperSurface(input,p,seed){
 if(input.representation!=="paper-reflectance")throw new TypeError("Paper surface requires paper-reflectance");
 const profile=resolvePaper(p),output=F.cloneField(input,"paper-surface / "+input.name),d=output.data,w=input.width,h=input.height;
 const strength=clamp(p.strength??.5),rng=seeded(seed),gw=Math.max(8,Math.min(128,Math.round(w/18))),gh=Math.max(8,Math.min(128,Math.round(h/18)));
 const fibre=makeNoiseGrid(gw,gh,rng),tooth=makeNoiseGrid(Math.min(256,gw*3),Math.min(256,gh*3),seeded(seed+991));
 const fiberAmount=profile.fiberStrength*strength,roughness=profile.tooth*strength;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;
  const low=noiseAt(fibre,x,y,w,h),high=noiseAt(tooth,x,y,w,h);
  const directional=Math.sin((x*.31+y*.07)+low*2.1)*fiberAmount*.24;
  const surface=low*fiberAmount+high*roughness*.34+directional+(rng()-.5)*roughness*.15;
  for(let c=0;c<3;c++)d[i+c]=clamp(d[i+c]*(1+surface+microRelief)*glossMod);
 }
 output.metadata=Object.assign({},output.metadata,{operator:"paper-surface-microstructure",profile:profile.id,seed,relief:Number(profile.surfaceRelief??.12),fibreDirection:Number(profile.fibreDirection??.22),gloss:Number(profile.gloss??0)});
 return output;
}
function blurSingleChannel(data,width,height,sigma){
 return gaussianBlur(data,width,height,1,sigma);
}
function dilateSingleChannel(data,width,height,radius){
 const r=Math.max(0,Math.min(8,Math.ceil(radius)));
 if(r===0)return data.slice();
 const horizontal=new Float32Array(data.length),out=new Float32Array(data.length);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let maximum=0;
  for(let k=-r;k<=r;k++)maximum=Math.max(maximum,data[y*width+Math.max(0,Math.min(width-1,x+k))]);
  horizontal[y*width+x]=maximum;
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let maximum=0;
  for(let k=-r;k<=r;k++)maximum=Math.max(maximum,horizontal[Math.max(0,Math.min(height-1,y+k))*width+x]);
  out[y*width+x]=maximum;
 }
 return out;
}
function processInkSeparation(input,p,seed){
 if(input.representation!=="linear-radiance")throw new TypeError("Ink separation requires linear-radiance");
 const blackGeneration=clamp(p.blackGeneration??.72);
 const output=F.createField(
  "ink-coverage / CMYK plates",input.width,input.height,5,{
   representation:"ink-coverage",units:"fractional-coverage",
   channelNames:["cyan","magenta","yellow","black","alpha"],range:{min:0,max:1},alphaChannel:4
  }
 );
 const src=input.data,d=output.data;
 for(let i=0,j=0;i<src.length;i+=4,j+=5){
  const cyan=1-clamp(src[i]),magenta=1-clamp(src[i+1]),yellow=1-clamp(src[i+2]);
  const black=Math.min(cyan,magenta,yellow)*blackGeneration;
  d[j]=clamp(cyan-black);d[j+1]=clamp(magenta-black);d[j+2]=clamp(yellow-black);
  d[j+3]=clamp(black);d[j+4]=src[i+3];
 }
 output.metadata={operator:"subtractive-colour-separation",blackGeneration,seed,plates:[{id:"cyan",name:"Cyan",ink:[0,1,1]},{id:"magenta",name:"Magenta",ink:[1,0,1]},{id:"yellow",name:"Yellow",ink:[1,1,0]},{id:"black",name:"Black",ink:[.04,.04,.04]}]};
 return output;
}
function processSpotColourSeparation(input,p,seed){
 if(input.representation!=="linear-radiance")throw new TypeError("Spot-colour separation requires linear-radiance");
 const spots=Array.isArray(p.spots)&&p.spots.length?p.spots:[{id:"black",name:"Black",ink:[.04,.04,.04]}];
 if(spots.length>8)throw new RangeError("A spot-colour job supports at most eight masters");
 const channels=spots.length+1,names=spots.map((spot,index)=>"spot:"+String(spot.id||("master-"+(index+1)))),output=F.createField("ink-coverage / spot masters",input.width,input.height,channels,{representation:"ink-coverage",units:"fractional-coverage",channelNames:names.concat("alpha"),range:{min:0,max:1},alphaChannel:channels-1});
 const src=input.data,d=output.data;
 for(let i=0,j=0;i<src.length;i+=4,j+=channels){
  for(let plate=0;plate<spots.length;plate++){
   const ink=spots[plate].ink||[0,0,0],dr=src[i]-Number(ink[0]),dg=src[i+1]-Number(ink[1]),db=src[i+2]-Number(ink[2]);
   const distance=Math.sqrt(.2126*dr*dr+.7152*dg*dg+.0722*db*db);
   d[j+plate]=clamp((1-distance/Math.sqrt(.2126+.7152+.0722))*Number(spots[plate].strength??1));
  }
  d[j+channels-1]=src[i+3];
 }
 output.metadata={operator:"named-spot-colour-master-generation",seed,plates:spots.map((spot,index)=>({index,id:String(spot.id||"master-"+(index+1)),name:String(spot.name||spot.id||"Spot "+(index+1)),ink:(spot.ink||[0,0,0]).slice(0,3)}))};
 return output;
}
function processSpotInkTransfer(input,p,seed,workflow){
 if(input.representation!=="ink-coverage"||input.alphaChannel!==input.channels-1||input.channels<2)throw new TypeError(workflow+" transfer requires named ink-coverage masters");
 const plates=input.channels-1,meta=input.metadata?.plates||[],paper=resolvePaper(p),w=input.width,h=input.height,src=input.data;
 const output=createOutputLike(input,workflow+" / "+input.name,"paper-reflectance","relative-reflectance"),d=output.data,rng=seeded(seed);
 const frequency=Math.max(.005,Math.min(.5,Number(p.screenFrequency??72)/1000)),mode=workflow==="stencil"?1:workflow==="offset"?0:(p.screenMode==="fm"||p.screenMode===1?1:0);
 const registration=Math.max(0,Number(p.registration??.5)),angleBase=Number(p.screenAngle??15)*Math.PI/180,trap=clamp(p.trapEfficiency??(workflow==="offset"?.94:workflow==="risograph"?.84:.76));
 const noises=mode?Array.from({length:plates},(_,i)=>makeNoiseGrid(Math.max(8,Math.ceil(w/2)),Math.max(8,Math.ceil(h/2)),seeded(seed+i*3571+19))):null;
 const offsets=Array.from({length:plates},(_,i)=>workflow==="offset"?[Math.sin(i*2.399)*registration*.08,Math.cos(i*2.399)*registration*.08]:workflow==="stencil"?[Math.sin(i*2.399)*registration*.8,Math.cos(i*2.399)*registration*.8]:[Math.sin(i*2.399)*registration*.45,Math.cos(i*2.399)*registration*.45]);
 const masks=[];
 for(let plate=0;plate<plates;plate++){
  const mask=new Float32Array(w*h),[dx,dy]=offsets[plate],angle=angleBase+plate*Math.PI/Math.max(1,plates),cos=Math.cos(angle),sin=Math.sin(angle);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const coverage=clamp(samplePlane(src,w,h,input.channels,x+dx,y+dy,plate)),grown=clamp(coverage+Number(p.dotGain??.1)*coverage*(1-coverage));
   if(mode){const threshold=.5+noiseAt(noises[plate],x,y,w,h)*.22;mask[y*w+x]=grown>threshold?1:0;}
   else{const u=(x*cos+y*sin)*frequency,v=(-x*sin+y*cos)*frequency,fx=(u-Math.floor(u))-.5,fy=(v-Math.floor(v))-.5;mask[y*w+x]=1-smoothstep(Math.sqrt(grown/Math.PI)-.02,Math.sqrt(grown/Math.PI)+.02,Math.sqrt(fx*fx+fy*fy));}
  }
  masks.push(mask);
 }
 const inkColours=meta.map(item=>item.ink||[0,0,0]);
 for(let pixel=0;pixel<w*h;pixel++){
  const o=pixel*4;
  for(let c=0;c<3;c++){
   let reflectance=paper.whitePoint[c];
   let overlap=0;
   for(let plate=0;plate<plates;plate++){
    const raw=clamp(masks[plate][pixel]),deposit=clamp(raw*(1-(1-trap)*overlap)*Number(p.inkDensity??.9));
    const colour=inkColours[plate]||[0,0,0],absorb=1-clamp(Number(colour[c]??0));
    reflectance*=Math.max(.001,1-deposit*absorb*(paper.inkAbsorption?.[c]??1));
    overlap=1-(1-overlap)*(1-raw);
   }
   d[o+c]=clamp(reflectance*(1+(rng()-.5)*paper.fiberStrength*.06));
  }
  d[o+3]=src[pixel*input.channels+input.alphaChannel];
 }
 output.metadata={operator:workflow+"-spot-master-transfer",workflow,seed,plateCount:plates,plateNames:meta.map(item=>item.name),plateOffsets:offsets,screenMode:mode?"fm":"am",screenFrequency:frequency*1000,trapEfficiency:trap,paper:paper.id};
 return output;
}
function processRisographTransfer(input,p,seed){
 if(input.representation!=="ink-coverage"||input.channels!==5||input.alphaChannel!==4)throw new TypeError("Risograph transfer requires five-channel CMYK coverage with alpha");
 const system=resolveProfile(P.PRINT_SYSTEMS,p.printSystem,p.__profileSnapshots?.printSystem),paper=resolvePaper(p),w=input.width,h=input.height,src=input.data;
 const output=createOutputLike(input,"registered-print / "+system.id,"paper-reflectance","relative-reflectance");
 const d=output.data,rng=seeded(seed),registration=Math.max(0,Number(p.registration??system.registration));
 const dotGain=clamp(p.dotGain??system.dotGain),inkDensity=clamp(p.inkDensity??system.inkDensity);
 const frequency=Math.max(.005,Math.min(.5,Number(p.screenFrequency??system.screenFrequency)/1000));
 const mode=Number(p.screenMode??(system.screenMode==="fm"?1:0));
 const angles=(p.screenAngles||[15,75,0,45]).map(value=>Number(value)*Math.PI/180);
 const offsets=[[-.72,.2],[.43,-.36],[.16,.64],[0,0]].map(([x,y])=>{const px=x*registration,py=y*registration;return [px===0?0:px,py===0?0:py];});
 const trapEfficiency=clamp(p.trapEfficiency??system.trapEfficiency??.86);
 const trapCompensation=clamp(p.trapCompensation??system.trapCompensation??.3);
 const edgeSpread=Math.max(0,Math.min(3,Number(p.edgeSpread??system.edgeSpread??.8)));
 const edgeInteraction=clamp(p.edgeInteraction??1);
 const paperSpread=Math.max(0,Math.min(2,Number(p.paperSpread??paper.inkSpread??.5)));
 const absorb=system.absorption,plateMasks=[];
 const fmNoise=mode===1?Array.from({length:4},(_,plate)=>makeNoiseGrid(Math.max(8,Math.ceil(w/2)),Math.max(8,Math.ceil(h/2)),seeded(seed+plate*3571+97))):null;
 for(let plate=0;plate<4;plate++){
  const coverageField=new Float32Array(w*h),mask=new Float32Array(w*h);
  const [dx,dy]=offsets[plate],angle=angles[plate]??0,cos=Math.cos(angle),sin=Math.sin(angle);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   coverageField[y*w+x]=clamp(samplePlane(src,w,h,5,x+dx,y+dy,plate));
  }
  // Ink/paper edge spread expands the separated image coverage before screening.
  // Dot gain remains a separate operation and does not enlarge every halftone cell.
  if(edgeSpread>0&&paperSpread>0){
   const expanded=dilateSingleChannel(coverageField,w,h,edgeSpread);
   const edgeAmount=clamp(edgeInteraction*paperSpread*.42);
   for(let i=0;i<coverageField.length;i++)coverageField[i]=clamp(coverageField[i]+(expanded[i]-coverageField[i])*edgeAmount);
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const coverage=coverageField[y*w+x];
   const grown=clamp(coverage+dotGain*coverage*(1-coverage)*1.35);
   let deposit;
   if(mode===1){
    const threshold=.5+noiseAt(fmNoise[plate],x,y,w,h)*.24;
    deposit=grown>threshold?1:0;
   }else{
    const u=(x*cos+y*sin)*frequency,v=(-x*sin+y*cos)*frequency;
    const fx=((u-Math.floor(u))-.5),fy=((v-Math.floor(v))-.5);
    const radius=Math.sqrt(grown/Math.PI),distance=Math.sqrt(fx*fx+fy*fy);
    const aa=Math.max(.008,frequency*.72);
    deposit=1-smoothstep(radius-aa,radius+aa,distance);
    const squareFill=smoothstep(.92,.995,grown);
    deposit=clamp(deposit+(1-deposit)*squareFill);
   }
   mask[y*w+x]=deposit;
  }
  plateMasks.push(mask);
 }
 const plateCoverage=new Float32Array(w*h*4);
 for(let pixel=0;pixel<w*h;pixel++){
  let overlap=0;
  for(let plate=0;plate<4;plate++){
   const raw=plateMasks[plate][pixel];
   const transfer=raw*(1-(1-trapEfficiency)*overlap);
   const compensated=clamp(transfer*(1+trapCompensation*(1-trapEfficiency)*overlap));
   plateCoverage[pixel*4+plate]=compensated;
   overlap=1-(1-overlap)*(1-raw);
  }
 }
 for(let pixel=0;pixel<w*h;pixel++){
  const o=pixel*4;
  for(let channel=0;channel<3;channel++){
   let density=0;
   for(let plate=0;plate<4;plate++)density+=plateCoverage[pixel*4+plate]*inkDensity*absorb[plate][channel];
   const paperGrain=(rng()-.5)*paper.fiberStrength*.08;
   const paperAbsorption=paper.inkAbsorption?.[channel]??1;
   d[o+channel]=clamp(paper.whitePoint[channel]*Math.pow(10,-density*paperAbsorption)*(1+paperGrain));
  }
  d[o+3]=src[pixel*5+4];
 }
 const scatter=clamp(paper.subsurfaceScatter??0),scatterRadius=Math.max(.25,Math.min(3,paper.subsurfaceScatterRadius??1));
 if(scatter>0){
  for(let channel=0;channel<3;channel++){
   const plane=new Float32Array(w*h);
   for(let pixel=0;pixel<w*h;pixel++)plane[pixel]=d[pixel*4+channel];
   const softened=blurSingleChannel(plane,w,h,scatterRadius);
   for(let pixel=0;pixel<w*h;pixel++)d[pixel*4+channel]=clamp(plane[pixel]*(1-scatter)+softened[pixel]*scatter);
  }
 }
 output.metadata={
  operator:"registered-cmyk-halftone-transfer",profile:system.id,paper:paper.id,seed,
  screenMode:mode===1?"fm":"am",screenFrequency:frequency*1000,screenAngles:angles.map(value=>Number((value*180/Math.PI).toFixed(6))),
  registrationPx:registration,plateOffsets:offsets,trapEfficiency,trapCompensation,edgeSpread,
  edgeInteraction,paperSpread,inkAbsorption:paper.inkAbsorption||[1,1,1],subsurfaceScatter:scatter,
  subsurfaceScatterRadius:scatterRadius
 };
 return output;
}
function processXerox(input,p,seed){
 if(input.representation!=="paper-reflectance")throw new TypeError("Xerox generation requires paper-reflectance");
 const machine=resolveProfile(P.XEROX_MACHINES,p.machineProfile,p.__profileSnapshots?.machineProfile);
 const paper=resolvePaper({paperProfile:p.paperProfile||"office-copier",__profileSnapshots:p.__profileSnapshots});
 let current=F.cloneField(input,"xerox-source");
 const w=input.width,h=input.height,generations=Math.max(1,Math.min(6,Math.round(p.generations??2)));
 const rng=seeded(seed),history=[],scale=Math.min(1,512/Math.max(w,h));
 const sw=Math.max(1,Math.round(w*scale)),sh=Math.max(1,Math.round(h*scale));
 const scannerSigma=Math.max(.25,(1-machine.scanMtf)*2.1*scale);
 const tonerSigma=Math.max(.25,(.28+machine.edgeSpread*.5)*scale);
 const dilationRadius=machine.edgeSpread*1.4*scale;
 for(let generation=0;generation<generations;generation++){
  const source=current.data,next=F.cloneField(current,"xerox-generation-"+(generation+1));
  const coverage=new Float32Array(w*h),densitySmall=new Float32Array(sw*sh),lineShift=new Float32Array(h),lineExposure=new Float32Array(h);
  const generationSeed=(seed+generation*7919)>>>0,lineRng=seeded(generationSeed+211);
  let sourceDensitySum=0;
  for(let y=0;y<h;y++){
   lineShift[y]=Math.sin(y*.017+generationSeed*.013)*machine.registration*.55+(lineRng()-.5)*machine.registration*.35;
   lineExposure[y]=1+(lineRng()-.5)*machine.noise*.35;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const sx=x+lineShift[y];
   const r=samplePlane(source,w,h,4,sx,y,0),g=samplePlane(source,w,h,4,sx,y,1),b=samplePlane(source,w,h,4,sx,y,2);
   const luma=Math.max(.008,.2126*r+.7152*g+.0722*b),density=-Math.log10(luma);
   sourceDensitySum+=density;
   const exposed=smoothstep(machine.threshold-.055,machine.threshold+.055,density*machine.gain*lineExposure[y]);
   coverage[y*w+x]=clamp(exposed+machine.backgroundLift);
  }
  // Scanner optical MTF filters the paper image before the copier resolves toner coverage.
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
   const sx=Math.min(w-1,Math.floor((x+.5)*w/sw)),sy=Math.min(h-1,Math.floor((y+.5)*h/sh));
   densitySmall[y*sw+x]=coverage[sy*w+sx];
  }
  const scanned=blurSingleChannel(densitySmall,sw,sh,scannerSigma);
  // Toner deposition expands coverage at edges before fusing; retain soft edge transfer afterward.
  const dilated=dilateSingleChannel(scanned,sw,sh,dilationRadius),grown=new Float32Array(sw*sh);
  let coverageSum=0;
  for(let i=0;i<grown.length;i++){
   grown[i]=clamp(scanned[i]+(dilated[i]-scanned[i])*machine.edgeSpread);
   coverageSum+=grown[i];
  }
  const softened=blurSingleChannel(grown,sw,sh,tonerSigma);
  let minReflectance=Infinity,maxReflectance=-Infinity,reflectanceSum=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4,tx=(x+.5)*sw/w-.5,ty=(y+.5)*sh/h-.5;
   const toner=clamp(samplePlane(softened,sw,sh,1,tx,ty,0));
   const localNoise=(rng()-.5)*machine.noise+(lineExposure[y]-1)*.22;
   for(let channel=0;channel<3;channel++){
    const white=paper.whitePoint[channel],base=(1-machine.backgroundLift*.42)*white;
    const tonerDensity=clamp(toner*machine.tonerDensity+localNoise);
    const reflectance=clamp(base*(1-tonerDensity));
    next.data[i+channel]=reflectance;
    minReflectance=Math.min(minReflectance,reflectance);
    maxReflectance=Math.max(maxReflectance,reflectance);
    reflectanceSum+=reflectance;
   }
   next.data[i+3]=source[i+3];
  }
  history.push({
   generation:generation+1,seed:generationSeed,scannerMtf:machine.scanMtf,
   scannerSigmaFullResolution:scannerSigma/scale,registrationAmplitudePx:machine.registration,
   meanInputOpticalDensity:sourceDensitySum/(w*h),meanTonerCoverage:coverageSum/grown.length,
   outputReflectance:{min:minReflectance,max:maxReflectance,mean:reflectanceSum/(w*h*3)}
  });
  next.metadata={
   operator:"xerographic-transfer",profile:machine.id,generation:generation+1,seed:generationSeed,
   scannerMtf:machine.scanMtf,registrationAmplitudePx:machine.registration,
   edgeSpread:machine.edgeSpread,generationHistory:history.slice()
  };
  current=next;
 }
 return current;
}
function processScannerOptics(input,p,seed){
 if(input.representation!=="paper-reflectance")throw new TypeError("Scanner optics requires paper-reflectance");
 const output=F.cloneField(input,"scanner-optics / "+input.name),w=input.width,h=input.height,src=input.data,d=output.data;
 const mtf=clamp(p.mtf??.72),sigma=Math.max(0,Number(p.opticalSigma??(1-mtf)*1.8)),scale=Math.max(.2,Math.min(1,Number(p.samplingScale??.85)));
 const sw=Math.max(1,Math.round(w*scale)),sh=Math.max(1,Math.round(h*scale)),rng=seeded(seed),planes=[];
 for(let c=0;c<3;c++){
  const plane=new Float32Array(w*h);for(let pixel=0;pixel<w*h;pixel++)plane[pixel]=src[pixel*4+c];
  const blurred=sigma>0?blurSingleChannel(plane,w,h,sigma):plane,small=new Float32Array(sw*sh);
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)small[y*sw+x]=blurred[Math.min(h-1,Math.floor((y+.5)*h/sh))*w+Math.min(w-1,Math.floor((x+.5)*w/sw))];
  planes.push(small);
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,radial=Math.sqrt(((x-w/2)/(w||1))**2+((y-h/2)/(h||1))**2),shading=1-Number(p.shading??.08)*radial;
  for(let c=0;c<3;c++){const sample=samplePlane(planes[c],sw,sh,1,(x+.5)*sw/w-.5,(y+.5)*sh/h-.5,0);d[i+c]=clamp(sample*shading+(rng()-.5)*Number(p.readNoise??.001));}
  d[i+3]=src[i+3];
 }
 output.metadata=Object.assign({},output.metadata,{operator:"scanner-optical-mtf-sampling",seed,mtf,sigma,sampling:[sw,sh],shading:Number(p.shading??.08)});
 return output;
}
function processScannerCapture(input,p,seed){
 if(input.representation!=="paper-reflectance")throw new TypeError("Scanner capture requires paper-reflectance");
 const output=createOutputLike(input,"scanner-capture / "+input.name,"linear-radiance","relative-light",{min:0,max:1});
 const rng=seeded(seed),source=input.data,d=output.data;
 const gains=[Number(p.redGain??1.02),Number(p.greenGain??1),Number(p.blueGain??.96)],exposure=Math.pow(2,Math.max(-6,Math.min(6,Number(p.exposureStops??0))));
 for(let i=0;i<source.length;i+=4){
  for(let c=0;c<3;c++){
   const grain=(rng()-.5)*clamp(p.sensorNoise??.008);
   const reflected=clamp(source[i+c]*gains[c]*exposure+grain);
   d[i+c]=reflected;
  }
  d[i+3]=source[i+3];
 }
 output.metadata={operator:"flatbed-scanner-capture",seed};
 return output;
}
function createStateFromCanvas(canvas,options={}){
 const fields=new F.MaterialFieldSet(canvas.width,canvas.height),source=F.canvasToLinearRadiance(canvas,"source-linear-radiance");
 fields.set(source.name,source);fields.current=source.name;
 const stats=F.inspectField(source);
 return {
  fields,previews:new Map(),retainAllFields:options.retainAllFields!==false,
  microscopeMaxSide:options.microscopeMaxSide??384,currentField:source.name,
  diagnostics:[{id:"SOURCE",type:"source",input:"sRGB / canvas",output:source.name,representation:source.representation,stats,valid:stats.valid}],
  width:canvas.width,height:canvas.height
 };
}
function applyMaterialProcess(state,node){
 const definition=PROCESS_DEFS[node.type];
 if(!definition)throw new Error("Unknown material process: "+node.type);
 const input=state.fields.get(state.currentField);
 if(input.representation!==definition.input)throw new TypeError(node.type+" requires "+definition.input+" but received "+input.representation);
 const p=node.parameters||node.params||{},seed=Number(node.seed??1);
 let output;
 switch(node.type){
  case"optical-halation":output=processHalation(input,p,seed);break;
  case"crisp-diffusion":output=processDiffusion(input,p,seed);break;
  case"film-develop":output=processFilmDevelop(input,p,seed);break;
  case"integral-instant-exposure":output=processIntegralInstantExposure(input,p,seed);break;
  case"integral-instant-reveal":output=processIntegralInstantReveal(input,p,seed);break;
  case"silver-gelatin-print":output=processPaperPrint(input,p,seed);break;
  case"digital-to-paper":output=processDigitalToPaper(input,p,seed);break;
  case"electrophotographic-transfer":output=processElectrophotographicTransfer(input,p,seed);break;
  case"scanner-optics":output=processScannerOptics(input,p,seed);break;
  case"ink-separation":output=processInkSeparation(input,p,seed);break;
  case"spot-colour-separation":output=processSpotColourSeparation(input,p,seed);break;
  case"risograph-spot-transfer":output=processSpotInkTransfer(input,p,seed,"risograph");break;
  case"offset-transfer":output=processSpotInkTransfer(input,p,seed,"offset");break;
  case"stencil-transfer":output=processSpotInkTransfer(input,p,seed,"stencil");break;
  case"risograph-transfer":output=processRisographTransfer(input,p,seed);break;
  case"paper-surface":output=processPaperSurface(input,p,seed);break;
  case"xerox-generation":output=processXerox(input,p,seed);break;
  case"scanner-capture":output=processScannerCapture(input,p,seed);break;
  default:throw new Error("Material process has no evaluator: "+node.type);
 }
 const key=(node.id||node.type)+"@"+state.diagnostics.length;
 const stats=F.inspectField(output),entry={id:node.id||node.type,type:node.type,input:input.name,output:key,representation:output.representation,stats,valid:stats.valid};
 if(!state.retainAllFields){
  const previousKey=state.currentField;
  state.previews.set(previousKey,F.snapshotField(input,state.microscopeMaxSide));
  state.fields.delete(previousKey);
 }
 state.fields.set(key,output);state.currentField=key;
 state.diagnostics.push(entry);
 if(!stats.valid)throw new Error(node.type+" produced non-finite values");
 return output;
}
function validateMaterialGraph(nodes){
 let representation="linear-radiance";const errors=[];
 for(let index=0;index<nodes.length;index++){
  const node=nodes[index],def=PROCESS_DEFS[node.type];
  if(!def){errors.push({index,id:node.id,type:node.type,message:"Unknown process type"});continue;}
  if(node.enabled===false)continue;
  if(def.input!==representation)errors.push({index,id:node.id,type:node.type,message:"Expected "+def.input+" after previous process, received "+representation});
  representation=def.output;
 }
 return {valid:errors.length===0,errors,outputRepresentation:representation};
}
function renderMaterialState(state,canvas){
 const field=state.fields.get(state.currentField);
 return F.fieldToCanvas(field,canvas);
}
function evaluateMaterialGraph(sourceCanvas,nodes,seed=1){
 const validation=validateMaterialGraph(nodes);
 if(!validation.valid)throw new Error("Invalid material process graph: "+validation.errors.map(x=>x.message).join("; "));
 const state=createStateFromCanvas(sourceCanvas);
 for(let index=0;index<nodes.length;index++){
  const node=nodes[index];if(node.enabled===false)continue;
  applyMaterialProcess(state,Object.assign({seed:seed+index*131},node));
 }
 const canvas=renderMaterialState(state);
 return {canvas,state,diagnostics:state.diagnostics,outputRepresentation:validation.outputRepresentation};
}
global.ELIFiltersMaterialProcesses={PROCESS_DEFS,createStateFromCanvas,applyMaterialProcess,validateMaterialGraph,evaluateMaterialGraph,renderMaterialState};
})(window);
