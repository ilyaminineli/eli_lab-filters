(function(global){
const LOOKS = [
 {id:"analog-portrait",name:"35MM NEGATIVE / RC GLOSS",type:"FILM → PRINT",description:"Daylight colour-negative exposure, developed density and resin-coated print",chain:[
  ["optical-halation",{opticalProfile:0,threshold:0.78,strength:0.16,radius:11}],
  ["crisp-diffusion",{radius:2.2,strength:0.07,clarity:0.035,highlightProtect:0.58}],
  ["film-develop",{filmProfile:0,exposureStops:0.12}],
  ["silver-gelatin-print",{paperProfile:0,exposureStops:0}],
  ["paper-surface",{paperProfile:0,strength:0.22,seed:1401}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.015,greenGain:1,blueGain:.975,exposureStops:0,sensorNoise:.002}]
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
 {id:"expired-35mm",name:"EXPIRED C41 / WARM FIBRE PRINT",type:"FILM → PAPER",description:"Raised base fog, uneven colour sensitivity and warm fibre-paper transfer",chain:[
  ["optical-halation",{opticalProfile:1,threshold:0.72,strength:0.22,radius:16}],
  ["film-develop",{filmProfile:2,exposureStops:-0.18}],
  ["silver-gelatin-print",{paperProfile:1,exposureStops:-0.15}],
  ["paper-surface",{paperProfile:1,strength:0.72,seed:8181}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.035,greenGain:1,blueGain:.94,exposureStops:0,sensorNoise:.006}]
 ]},
 {id:"instant-print",name:"INTEGRAL FILM / INSTANT PRINT",type:"INSTANT",description:"Integral colour-film response with warm polymer-paper surface and optical capture",chain:[
  ["optical-halation",{opticalProfile:2,threshold:0.79,strength:0.1,radius:8}],
  ["integral-instant-exposure",{filmProfile:4,exposureStops:0.08}],
  ["integral-instant-reveal",{paperProfile:0,cyanDensity:1,magentaDensity:1,yellowDensity:1}],
  ["paper-surface",{paperProfile:2,strength:0.46,seed:412}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.025,greenGain:1,blueGain:.955,exposureStops:0,sensorNoise:.004}]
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
 ]},
 {id:"halation-scan",name:"OPTICAL HALATION / NEGATIVE SCAN",type:"OPTICAL → FILM",description:"Linear-light highlight extraction, multi-scale scatter and photographic negative development",chain:[
  ["optical-halation",{opticalProfile:1,threshold:0.68,strength:0.42,radius:17}],
  ["crisp-diffusion",{radius:2.8,strength:0.115,clarity:0.07,highlightProtect:0.62}],
  ["film-develop",{filmProfile:1,exposureStops:0.02}],
  ["silver-gelatin-print",{paperProfile:0,exposureStops:-0.05}],
  ["paper-surface",{paperProfile:0,strength:0.18,seed:214}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.025,greenGain:1,blueGain:.96,exposureStops:0,sensorNoise:.003}]
 ]},
 {id:"xerox-dirty-paper",name:"XEROX / THIRD-GENERATION COPY",type:"REPROGRAPHY",description:"Direct print transfer, cumulative toner spread, background fog and scanner recapture",chain:[
  ["electrophotographic-transfer",{paperProfile:4,exposure:1,charge:.92,latentGain:1.18,developer:.94,tonerDensity:.96,fuserSpread:.12,resolutionScale:.75}],
  ["paper-surface",{paperProfile:4,strength:.28,seed:510}],
  ["xerox-generation",{machineProfile:0,paperProfile:4,generations:3}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.01,greenGain:1,blueGain:.965,exposureStops:0,sensorNoise:.012}]
 ]},
 {id:"risograph-three-plate",name:"RISOGRAPH / THREE-PLATE",type:"PRINT TRANSFER",description:"Independent CMY coverage, angled halftone screens, plate drift and paper absorption",chain:[
  ["spot-colour-separation",{spots:[{id:"fluorescent-pink",name:"Fluorescent Pink",ink:[1,.04,.32]},{id:"sun-yellow",name:"Sun Yellow",ink:[1,.82,.04]},{id:"process-blue",name:"Process Blue",ink:[.04,.34,.82]}]}],
  ["risograph-spot-transfer",{paperProfile:2,registration:.9,dotGain:.14,inkDensity:.88,screenFrequency:72,screenMode:"am"}],
  ["paper-surface",{paperProfile:2,strength:.64,seed:902}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.025,greenGain:1,blueGain:.96,exposureStops:0,sensorNoise:.006}]
 ]},
 {id:"offset-cmyk",name:"OFFSET / FOUR-COLOUR PROCESS",type:"PRINT TRANSFER",description:"CMYK separation, four angled halftone screens, sheet-fed offset absorption and scanned stock",chain:[
  ["ink-separation",{blackGeneration:.88}],
  ["offset-transfer",{paperProfile:0,registration:.18,dotGain:.085,inkDensity:.96,screenFrequency:110,screenMode:"am"}],
  ["paper-surface",{paperProfile:0,strength:.16,seed:1101}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.01,greenGain:1,blueGain:.985,exposureStops:0,sensorNoise:.002}]
 ]},
 {id:"stencil-duplicator",name:"STENCIL / SPOT-INK DUPLICATOR",type:"PRINT TRANSFER",description:"Stochastic stencil dots, loose registration, absorbent stock and second-generation scan",chain:[
  ["spot-colour-separation",{spots:[{id:"duplicator-blue",name:"Duplicator Blue",ink:[.05,.16,.72]}]}],
  ["stencil-transfer",{paperProfile:3,registration:1.4,dotGain:.2,inkDensity:.82,screenFrequency:48,screenMode:"fm"}],
  ["paper-surface",{paperProfile:3,strength:.82,seed:4802}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.035,greenGain:1,blueGain:.95,exposureStops:0,sensorNoise:.01}]
 ]},
 {id:"soft-dirty-negative",name:"SILVER GELATIN / MATTE COTTON",type:"MONOCHROME PRINT",description:"Panchromatic negative, fibre-based paper response and scanned surface structure",chain:[
  ["crisp-diffusion",{radius:2.4,strength:.065,clarity:.08,highlightProtect:.68}],
  ["film-develop",{filmProfile:5,exposureStops:-.08}],
  ["silver-gelatin-print",{paperProfile:2,exposureStops:-.12}],
  ["paper-surface",{paperProfile:2,strength:.86,seed:9303}],
  ["scanner-optics",{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001}],
  ["scanner-capture",{redGain:1.015,greenGain:1,blueGain:.97,exposureStops:0,sensorNoise:.006}]
 ]}
];
const LOOK_PREVIEWS={
 "analog-portrait":{kind:"portrait",paper:"#bf5937",ink:"#111b1a",light:"#e4a768",accent:"#273e35"},
 "camcorder-night":{kind:"camcorder",paper:"#090d10",ink:"#d4c59b",light:"#8bb4a3",accent:"#bf8057"},
 "crt-green":{kind:"crt",paper:"#07130c",ink:"#5cff72",light:"#b4ffad",accent:"#153d20"},
 "expired-35mm":{kind:"negative",paper:"#bfa77e",ink:"#29302b",light:"#d9a16a",accent:"#7a4b3b"},
 "instant-print":{kind:"instant",paper:"#e0d0ad",ink:"#342b25",light:"#a76b48",accent:"#789082"},
 "pal-home-video":{kind:"camcorder",paper:"#101113",ink:"#e5e1d4",light:"#a8a28a",accent:"#546c70"},
 "arcade-crt":{kind:"crt",paper:"#080d11",ink:"#63e8ff",light:"#e1fcff",accent:"#153854"},
 "halation-scan":{kind:"halation",paper:"#100e10",ink:"#e6d7ca",light:"#ffb16d",accent:"#8d3427"},
 "xerox-dirty-paper":{kind:"xerox",paper:"#dedbd1",ink:"#161616",light:"#f2f0e8",accent:"#7d7c77"},
 "offset-cmyk":{kind:"xerox",paper:"#e8e4d8",ink:"#252c36",light:"#f7f2e6",accent:"#b34f37"},
 "stencil-duplicator":{kind:"xerox",paper:"#d4c9ad",ink:"#28251e",light:"#e7ddc4",accent:"#a34838"},
 "soft-dirty-negative":{kind:"soft-negative",paper:"#b9a18a",ink:"#252020",light:"#e8c5a0",accent:"#63584f"}
};
const PREVIEW_KINDS=["portrait","camcorder","crt","negative","instant","halation","xerox","soft-negative"];
function makeLookPreview(look){
 const authored=LOOK_PREVIEWS[look.id]||{kind:"portrait",paper:"#777777",ink:"#161616",light:"#d2b28b",accent:"#454545"};
 return Object.freeze({version:1,kind:authored.kind,palette:Object.freeze({paper:authored.paper,ink:authored.ink,light:authored.light,accent:authored.accent}),seed:look.previewSeed??1});
}
for(const look of LOOKS)look.preview=makeLookPreview(look);
const range=(min,max,step=0.01)=>[min,max,step];
const choice=options=>({type:"select",options});
const EFFECTS = {
 "optical-halation":{name:"Optical Halation",family:"OPTICS",domain:"material",defaults:{opticalProfile:0,threshold:.74,strength:.28,radius:13},controls:{opticalProfile:choice(["Coated spherical","Uncoated vintage","Weak diffusion filter"]),threshold:range(.35,.98,.01),strength:range(0,1,.01),radius:range(1,48,1)}},
 "crisp-diffusion":{name:"Crisp Optical Diffusion",family:"OPTICS",domain:"material",defaults:{radius:2.2,strength:.1,clarity:.06,highlightProtect:.5},controls:{radius:range(.25,12,.25),strength:range(0,.5,.005),clarity:range(0,.3,.005),highlightProtect:range(0,1,.01)}},
 "film-develop":{name:"Film Exposure / Development",family:"PHOTOCHEMISTRY",domain:"material",defaults:{filmProfile:0,exposureStops:0},controls:{filmProfile:choice(["Daylight colour negative / 250D-inspired","Tungsten colour negative / 500T-inspired","Expired consumer colour negative","Daylight reversal / E-6-inspired","Integral instant colour","Panchromatic silver-gelatin negative"]),exposureStops:range(-3,3,.05)}},
 "silver-gelatin-print":{name:"Negative → Paper Transfer",family:"PHOTOCHEMISTRY",domain:"material",defaults:{paperProfile:0,exposureStops:0},controls:{paperProfile:choice(["Resin-coated colour gloss","Warm fibre-based silver gelatin","Matte cotton rag","Uncoated newsprint","Warm office copier stock"]),exposureStops:range(-3,3,.05)}},
 "digital-to-paper":{name:"Direct Digital Paper Transfer (Approximation)",family:"REPROGRAPHY",domain:"material",defaults:{paperProfile:4,exposureStops:0,gamma:1.12,inkDensity:.94},controls:{paperProfile:choice(["Resin-coated colour gloss","Warm fibre-based silver gelatin","Matte cotton rag","Uncoated newsprint","Warm office copier stock"]),exposureStops:range(-2,2,.05),gamma:range(.5,2,.02),inkDensity:range(.2,1,.01)}},
 "paper-surface":{name:"Paper Fibre / Surface Tooth",family:"SURFACE",domain:"material",defaults:{paperProfile:0,strength:.4,seed:31},controls:{paperProfile:choice(["Resin-coated colour gloss","Warm fibre-based silver gelatin","Matte cotton rag","Uncoated newsprint","Warm office copier stock"]),strength:range(0,1,.01),seed:range(1,99999,1)}},
 "xerox-generation":{name:"Xerographic Generation",family:"REPROGRAPHY",domain:"material",defaults:{machineProfile:0,paperProfile:4,generations:2},controls:{machineProfile:choice(["Office copier / first generation","Office copier / second generation","Low-cost copy shop"]),paperProfile:choice(["Resin-coated colour gloss","Warm fibre-based silver gelatin","Matte cotton rag","Uncoated newsprint","Warm office copier stock"]),generations:range(1,6,1)}},
 "scanner-capture":{name:"Flatbed Scanner Capture",family:"CAPTURE",domain:"material",defaults:{redGain:1.01,greenGain:1,blueGain:.97,exposureStops:0,sensorNoise:.004},controls:{redGain:range(.8,1.2,.005),greenGain:range(.8,1.2,.005),blueGain:range(.8,1.2,.005),exposureStops:range(-2,2,.05),sensorNoise:range(0,.08,.001)}},
 "ink-separation":{name:"CMYK Plate Separation",family:"REPROGRAPHY",domain:"material",defaults:{blackGeneration:.28},controls:{blackGeneration:range(0,1,.01)}},
 "spot-colour-separation":{name:"Named Spot-Colour Masters",family:"REPROGRAPHY",domain:"material",defaults:{spots:[{id:"orange",name:"Fluorescent Orange",ink:[1,.22,.02]},{id:"blue",name:"Ultramarine",ink:[.08,.12,.72]},{id:"black",name:"Black",ink:[.025,.025,.025]}]},controls:{}},
 "risograph-spot-transfer":{name:"Risograph Spot-Master Transfer",family:"REPROGRAPHY",domain:"material",defaults:{paperProfile:2,registration:.9,dotGain:.14,inkDensity:.88,screenFrequency:72,screenMode:"am"},controls:{paperProfile:choice(["Resin-coated colour gloss","Warm fibre-based silver gelatin","Matte cotton rag","Uncoated newsprint","Warm office copier stock"]),registration:range(0,3,.05),dotGain:range(0,.5,.01),inkDensity:range(.2,1,.01),screenFrequency:range(24,180,1),screenMode:choice(["AM / geometric round dots","FM / stochastic dots"])}},
 "offset-transfer":{name:"Offset Press Transfer",family:"REPROGRAPHY",domain:"material",defaults:{paperProfile:0,registration:.18,dotGain:.085,inkDensity:.96,screenFrequency:110,screenMode:"am"},controls:{paperProfile:choice(["Resin-coated colour gloss","Warm fibre-based silver gelatin","Matte cotton rag","Uncoated newsprint","Warm office copier stock"]),registration:range(0,3,.05),dotGain:range(0,.5,.01),inkDensity:range(.2,1,.01),screenFrequency:range(24,180,1)}},
 "stencil-transfer":{name:"Stencil Duplicator Transfer",family:"REPROGRAPHY",domain:"material",defaults:{paperProfile:3,registration:1.4,dotGain:.2,inkDensity:.82,screenFrequency:48,screenMode:"fm"},controls:{paperProfile:choice(["Resin-coated colour gloss","Warm fibre-based silver gelatin","Matte cotton rag","Uncoated newsprint","Warm office copier stock"]),registration:range(0,3,.05),dotGain:range(0,.5,.01),inkDensity:range(.2,1,.01),screenFrequency:range(24,180,1)}},
 "integral-instant-exposure":{name:"Integral Instant / Layer Formation",family:"PHOTOCHEMISTRY",domain:"material",defaults:{filmProfile:4,exposureStops:.08},controls:{filmProfile:choice(["Integral instant colour"]),exposureStops:range(-3,3,.05)}},
 "integral-instant-reveal":{name:"Integral Instant / Diffusion & Reveal",family:"PHOTOCHEMISTRY",domain:"material",defaults:{paperProfile:0,cyanDensity:1,magentaDensity:1,yellowDensity:1},controls:{paperProfile:choice(["Resin-coated colour gloss"]),cyanDensity:range(.5,1.5,.01),magentaDensity:range(.5,1.5,.01),yellowDensity:range(.5,1.5,.01)}},
 "electrophotographic-transfer":{name:"Electrophotographic Toner Deposition",family:"REPROGRAPHY",domain:"material",defaults:{paperProfile:4,exposure:1,charge:.92,latentGain:1.18,developer:.94,tonerDensity:.92,fuserSpread:.12,resolutionScale:.75,tonerNoise:.008},controls:{paperProfile:choice(["Warm office copier stock","Uncoated newsprint"]),exposure:range(.5,1.8,.01),charge:range(.4,1,.01),latentGain:range(.5,2,.01),developer:range(.3,1,.01),tonerDensity:range(.2,1,.01),fuserSpread:range(0,.5,.01),resolutionScale:range(.25,1,.01),tonerNoise:range(0,.05,.001)}},
 "scanner-optics":{name:"Scanner Optics / MTF & Sampling",family:"CAPTURE",domain:"material",defaults:{mtf:.72,opticalSigma:.5,samplingScale:.85,shading:.08,readNoise:.001},controls:{mtf:range(.2,1,.01),opticalSigma:range(0,3,.05),samplingScale:range(.2,1,.01),shading:range(0,.3,.01),readNoise:range(0,.02,.001)}},
 "risograph-transfer":{name:"Registered Ink / Halftone Transfer",family:"REPROGRAPHY",domain:"material",defaults:{printSystem:0,paperProfile:2,registration:.85,dotGain:.14,inkDensity:.88,screenFrequency:72,screenMode:0,trapEfficiency:.84,trapCompensation:.34,edgeSpread:1.1,edgeInteraction:1,paperSpread:.82},controls:{printSystem:choice(["Three-colour risograph","Sheet-fed offset CMYK","Stencil duplicator / rough spot ink"]),paperProfile:choice(["Resin-coated colour gloss","Warm fibre-based silver gelatin","Matte cotton rag","Uncoated newsprint","Warm office copier stock"]),registration:range(0,3,.05),dotGain:range(0,.5,.01),inkDensity:range(.2,1,.01),screenFrequency:range(24,180,1),screenMode:choice(["AM / geometric round dots","FM / stochastic dots"]),trapEfficiency:range(.55,1,.01),trapCompensation:range(0,1,.01),edgeSpread:range(0,3,.05),edgeInteraction:range(0,1,.01),paperSpread:range(0,2,.01)}},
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
 osd:{name:"Camcorder OSD",family:"OVERLAY",defaults:{enabled:true,opacity:0.9,style:0},controls:{opacity:range(0,1),style:range(0,2,1)}},
 halation:{name:"Highlight Halation",family:"OPTICS",defaults:{threshold:0.58,strength:0.42,radius:16,warmth:0.72},controls:{threshold:range(0.2,0.95),strength:range(0,1),radius:range(1,60,1),warmth:range(0,1)}},
 diffusion:{name:"Crisp Optical Diffusion",family:"OPTICS",defaults:{radius:1.8,softness:0.12,clarity:0.06,highlightProtect:0.3},controls:{radius:range(0.25,8,0.25),softness:range(0,0.4),clarity:range(0,0.5),highlightProtect:range(0,1)}},
 grime:{name:"Surface Grime / Emulsion Dirt",family:"SURFACE",defaults:{strength:0.48,fineNoise:0.2,mottle:0.35,dust:0.24,fibers:0.12,smudges:0.2,scratches:0.1,edgeWear:0.18,seed:31},controls:{strength:range(0,1),fineNoise:range(0,1),mottle:range(0,1),dust:range(0,1),fibers:range(0,1),smudges:range(0,1),scratches:range(0,1),edgeWear:range(0,1),seed:range(1,999,1)}},
 xerox:{name:"Photocopy / Toner Contours",family:"PRINT",defaults:{threshold:0.53,contrast:1.6,posterize:0.7,edgeInk:0.5,halftone:0.12,paperTint:0.5,inkDensity:0.9},controls:{threshold:range(0.15,0.85),contrast:range(0.5,3,0.05),posterize:range(0,1),edgeInk:range(0,1),halftone:range(0,1),paperTint:range(0,1),inkDensity:range(0,1)}}
};
global.ELIFiltersCatalog={LOOKS,EFFECTS};
})(window);
