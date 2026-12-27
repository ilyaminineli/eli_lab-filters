export const LOOKS = [
 {id:"analog-portrait",name:"ANALOG LOOKS",type:"FILM",description:"Warm colour negative / flower portrait",chain:[
  ["exposure",{brightness:1.02,contrast:1.12,saturation:1.16}],
  ["lens",{vignette:0.42,softness:0.12,aberration:0.7,distortion:0.12}],
  ["film",{grain:0.22,halation:0.46,toe:0.18,shoulder:0.24,temperature:0.12,tint:0.04}],
  ["dust",{amount:0.12,scratches:0.06,seed:14}]
 ]},
 {id:"camcorder-night",name:"NIGHT CAMCORDER",type:"TAPE",description:"Low-light consumer tape recording",chain:[
  ["exposure",{brightness:0.92,contrast:1.28,saturation:0.9}],
  ["tape",{noise:0.16,chroma:0.72,tracking:0.2,dropout:0.12,jitter:0.22,bleed:0.5}],
  ["sensor",{grain:0.22,smear:0.32,interlace:0}],
  ["osd",{enabled:true,style:"camcorder"}]
 ]},
 {id:"crt-green",name:"CRT GREEN",type:"DISPLAY",description:"Monochrome phosphor terminal",chain:[
  ["exposure",{brightness:1.08,contrast:1.65,saturation:0}],
  ["crt",{scanlines:0.48,mask:0.54,curvature:0.08,bloom:0.28,phosphor:0.72,green:1}],
  ["film",{grain:0.06,halation:0.08,toe:0.1,shoulder:0.12,temperature:0,tint:0}],
 ]},
 {id:"expired-35mm",name:"EXPIRED 35MM",type:"FILM",description:"Unstable colour negative / aged emulsion",chain:[
  ["exposure",{brightness:1.02,contrast:0.92,saturation:1.28}],
  ["film",{grain:0.32,halation:0.28,toe:0.28,shoulder:0.34,temperature:0.2,tint:-0.08}],
  ["lens",{vignette:0.52,softness:0.18,aberration:0.35,distortion:0.08}],
  ["dust",{amount:0.18,scratches:0.12,seed:81}]
 ]}
];

export const EFFECTS = {
 exposure:{name:"Exposure / Tone",family:"PHOTO",defaults:{brightness:1,contrast:1,saturation:1},controls:{brightness:[0.3,1.8,0.01],contrast:[0.3,2.2,0.01],saturation:[0,2.2,0.01]}},
 lens:{name:"Lens / Optical",family:"OPTICS",defaults:{vignette:0,softness:0,aberration:0,distortion:0},controls:{vignette:[0,1,0.01],softness:[0,1,0.01],aberration:[0,3,0.05],distortion:[-0.5,0.5,0.01]}},
 film:{name:"Film Emulsion",family:"FILM",defaults:{grain:0.15,halation:0,toe:0.15,shoulder:0.2,temperature:0,tint:0},controls:{grain:[0,1,0.01],halation:[0,1,0.01],toe:[0,1,0.01],shoulder:[0,1,0.01],temperature:[-0.5,0.5,0.01],tint:[-0.5,0.5,0.01]}},
 dust:{name:"Gate / Dust",family:"FILM",defaults:{amount:0,scratches:0,seed:1},controls:{amount:[0,1,0.01],scratches:[0,1,0.01],seed:[1,999,1]}},
 tape:{name:"Magnetic Tape",family:"TAPE",defaults:{noise:0,chroma:0,tracking:0,dropout:0,jitter:0,bleed:0},controls:{noise:[0,1,0.01],chroma:[0,1,0.01],tracking:[0,1,0.01],dropout:[0,1,0.01],jitter:[0,1,0.01],bleed:[0,1,0.01]}},
 sensor:{name:"Camcorder Sensor",family:"VIDEO",defaults:{grain:0,smear:0,interlace:0},controls:{grain:[0,1,0.01],smear:[0,1,0.01],interlace:[0,1,0.01]}},
 crt:{name:"CRT Reconstruction",family:"DISPLAY",defaults:{scanlines:0,mask:0,curvature:0,bloom:0,phosphor:0,green:0},controls:{scanlines:[0,1,0.01],mask:[0,1,0.01],curvature:[0,0.2,0.005],bloom:[0,1,0.01],phosphor:[0,1,0.01],green:[0,1,0.01]}},
 osd:{name:"Camcorder OSD",family:"OVERLAY",defaults:{enabled:true,style:"camcorder"},controls:{}}
};
