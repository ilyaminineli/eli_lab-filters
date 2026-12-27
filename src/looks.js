(function(global){
const LOOKS = [
 {id:"analog-portrait",name:"ANALOG LOOKS",type:"FILM",description:"Warm daylight negative / layered portrait",chain:[
  ["exposure",{brightness:1.02,contrast:1.12,saturation:1.12}],
  ["lens",{profile:1,distortion:0.035,chromatic:0.65,vignette:0.36,softness:0.08}],
  ["film",{stock:1,grain:0.2,grainSize:0.32,chromaGrain:0.12,halation:0.42,toe:0.17,shoulder:0.28,temperature:0.13,tint:0.03,fade:0.04,crossProcess:0.08}],
  ["lightLeak",{amount:0.16,x:0.08,y:0.12,size:0.7,hue:18,softness:0.85}],
  ["gate",{weave:0.08,rotation:0.025,dust:0.1,scratches:0.05,seed:14}]
 ]},
 {id:"camcorder-night",name:"NIGHT CAMCORDER",type:"TAPE",description:"Low-light NTSC home video",chain:[
  ["exposure",{brightness:0.92,contrast:1.2,saturation:0.86}],
  ["lens",{profile:1,distortion:0,chromatic:0.12,vignette:0.16,softness:0.12}],
  ["sensor",{gainNoise:0.2,chromaNoise:0.28,smear:0.36,interlace:0.15,highlightStreak:0.18}],
  ["tape",{standard:0,lumaNoise:0.12,chromaNoise:0.36,chromaDelay:3,chromaBleed:0.56,chromaSoftness:0.55,lumaSoftness:0.2,phaseError:8,tracking:0.22,jitter:0.2,timeBase:0.22,dropout:0.14,headSwitch:0.2}],
  ["osd",{enabled:true,opacity:0.88,style:0}]
 ]},
 {id:"crt-green",name:"CRT GREEN",type:"DISPLAY",description:"Consumer CRT phosphor terminal",chain:[
  ["exposure",{brightness:1.06,contrast:1.55,saturation:0.05}],
  ["crt",{displayProfile:0,maskPattern:0,curvature:0.075,scanlines:0.48,mask:0.44,beam:0.42,bloom:0.28,phosphor:0.82,green:0.96,gamma:1.08}],
  ["film",{stock:0,grain:0.045,grainSize:0.18,chromaGrain:0,halation:0.05,toe:0.08,shoulder:0.16,temperature:0,tint:0,fade:0,crossProcess:0}]
 ]},
 {id:"expired-35mm",name:"EXPIRED 35MM",type:"FILM",description:"Faded consumer colour negative / aged print",chain:[
  ["exposure",{brightness:1.03,contrast:0.9,saturation:1.22}],
  ["film",{stock:5,grain:0.34,grainSize:0.62,chromaGrain:0.3,halation:0.25,toe:0.27,shoulder:0.36,temperature:0.19,tint:-0.08,fade:0.16,crossProcess:0.3}],
  ["print",{paper:0.18,dotGain:0.08,inkDensity:0.18,edgeDarkening:0.16}],
  ["gate",{weave:0.12,rotation:0.035,dust:0.17,scratches:0.12,seed:81}]
 ]},
 {id:"instant-print",name:"INSTANT PRINT",type:"PRINT",description:"Dye diffusion / warm paper surface",chain:[
  ["exposure",{brightness:1.02,contrast:0.94,saturation:0.82}],
  ["film",{stock:4,grain:0.13,grainSize:0.7,chromaGrain:0.08,halation:0.14,toe:0.22,shoulder:0.32,temperature:0.1,tint:0.04,fade:0.12,crossProcess:0.04}],
  ["print",{paper:0.4,dotGain:0.04,inkDensity:0.1,edgeDarkening:0.32}]
 ]},
 {id:"pal-home-video",name:"PAL HOME VIDEO",type:"TAPE",description:"Soft PAL chroma / unstable consumer recording",chain:[
  ["exposure",{brightness:1.04,contrast:0.96,saturation:0.94}],
  ["sensor",{gainNoise:0.1,chromaNoise:0.14,smear:0.24,interlace:0.48,highlightStreak:0.04}],
  ["tape",{standard:1,lumaNoise:0.1,chromaNoise:0.25,chromaDelay:4,chromaBleed:0.72,chromaSoftness:0.72,lumaSoftness:0.26,phaseError:12,tracking:0.14,jitter:0.12,timeBase:0.28,dropout:0.08,headSwitch:0.18}],
  ["osd",{enabled:true,opacity:0.82,style:1}]
 ]},
 {id:"arcade-crt",name:"ARCADE CRT",type:"DISPLAY",description:"Bright arcade tube / slot mask",chain:[
  ["exposure",{brightness:1.06,contrast:1.2,saturation:1.08}],
  ["crt",{displayProfile:2,maskPattern:2,curvature:0.11,scanlines:0.62,mask:0.58,beam:0.62,bloom:0.4,phosphor:0.94,green:0,gamma:0.96}]
 ]}
];
const range=(min,max,step=0.01)=>[min,max,step];
const choice=options=>({type:"select",options});
const EFFECTS = {
 exposure:{name:"Exposure / Tone",family:"PHOTO",defaults:{brightness:1,contrast:1,saturation:1},controls:{brightness:range(0.3,1.8),contrast:range(0.3,2.2),saturation:range(0,2.2)}},
 lens:{name:"Lens & Chromatic Optics",family:"OPTICS",defaults:{profile:0,distortion:0,chromatic:0,vignette:0,softness:0},controls:{profile:choice(["Neutral / modern","Vintage spherical","Anamorphic","Portrait swirl","Wide-angle / edge stretch"]),distortion:range(-0.18,0.18,0.002),chromatic:range(0,3,0.05),vignette:range(0,1),softness:range(0,1)}},
 film:{name:"Film Emulsion",family:"FILM",defaults:{stock:0,grain:0.15,grainSize:0.35,chromaGrain:0.08,halation:0,toe:0.15,shoulder:0.2,temperature:0,tint:0,fade:0,crossProcess:0},controls:{stock:choice(["Neutral negative","Daylight negative / 250D inspired","Tungsten negative / 500T inspired","Colour reversal / E-100 inspired","Portrait negative / 400H inspired","Faded consumer colour"]),grain:range(0,1),grainSize:range(0,1),chromaGrain:range(0,1),halation:range(0,1),toe:range(0,0.6),shoulder:range(0,0.7),temperature:range(-0.5,0.5),tint:range(-0.5,0.5),fade:range(0,0.7),crossProcess:range(0,1)}},
 bloom:{name:"Highlight Diffusion",family:"OPTICS",defaults:{threshold:0.68,intensity:0.25,radius:0.5,color:18},controls:{threshold:range(0.1,1),intensity:range(0,1),radius:range(0,1),color:range(0,60,1)}},
 lightLeak:{name:"Light Leak / Flare",family:"OPTICS",defaults:{amount:0.18,x:0.08,y:0.12,size:0.7,hue:18,softness:0.8},controls:{amount:range(0,1),x:range(0,1),y:range(0,1),size:range(0.1,1.5),hue:range(0,360,1),softness:range(0,1)}},
 gate:{name:"Film Gate / Damage",family:"FILM",defaults:{weave:0,dust:0,scratches:0,seed:1,rotation:0},controls:{weave:range(0,1),rotation:range(0,0.2,0.002),dust:range(0,1),scratches:range(0,1),seed:range(1,999,1)}},
 tape:{name:"Composite / VHS Transport",family:"TAPE",defaults:{standard:0,lumaNoise:0,chromaNoise:0,chromaDelay:0,chromaBleed:0,chromaSoftness:0,lumaSoftness:0,phaseError:0,tracking:0,jitter:0,timeBase:0,dropout:0,headSwitch:0},controls:{standard:choice(["NTSC VHS","PAL VHS","S-VHS / Y-C"]),lumaNoise:range(0,1),chromaNoise:range(0,1),chromaDelay:range(0,12,1),chromaBleed:range(0,1),chromaSoftness:range(0,1),lumaSoftness:range(0,1),phaseError:range(0,45,1),tracking:range(0,1),jitter:range(0,1),timeBase:range(0,1),dropout:range(0,1),headSwitch:range(0,1)}},
 sensor:{name:"CCD / Camcorder Sensor",family:"VIDEO",defaults:{gainNoise:0,chromaNoise:0,smear:0,interlace:0,highlightStreak:0},controls:{gainNoise:range(0,1),chromaNoise:range(0,1),smear:range(0,1),interlace:range(0,1),highlightStreak:range(0,1)}},
 crt:{name:"CRT Display Model",family:"DISPLAY",defaults:{displayProfile:0,maskPattern:0,curvature:0,scanlines:0,mask:0,beam:0,bloom:0,phosphor:0,green:0,gamma:1},controls:{displayProfile:choice(["Consumer television","Studio monitor","Arcade cabinet"]),maskPattern:choice(["Aperture grille","Shadow mask","Slot mask"]),curvature:range(0,0.2,0.002),scanlines:range(0,1),mask:range(0,1),beam:range(0,1),bloom:range(0,1),phosphor:range(0,1),green:range(0,1),gamma:range(0.6,1.6)}},
 print:{name:"Photographic Print",family:"PRINT",defaults:{paper:0,dotGain:0,inkDensity:0,edgeDarkening:0},controls:{paper:range(0,1),dotGain:range(0,1),inkDensity:range(0,1),edgeDarkening:range(0,1)}},
 osd:{name:"Camcorder OSD",family:"OVERLAY",defaults:{enabled:true,opacity:0.9,style:0},controls:{opacity:range(0,1),style:range(0,2,1)}}
};
global.ELIFiltersCatalog={LOOKS,EFFECTS};
})(window);
