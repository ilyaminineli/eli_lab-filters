(function(global){
const FILM_STOCKS=[
 {name:"Neutral negative",shadow:[0,0,0],mid:[0,0,0],highlight:[0,0,0],contrast:1,saturation:1,grain:[1,1,1],halation:1},
 {name:"Daylight negative / 250D inspired",shadow:[-.012,.004,.018],mid:[.018,.006,-.012],highlight:[.035,.012,-.018],contrast:1.035,saturation:1.035,grain:[1,.94,.9],halation:1.08},
 {name:"Tungsten negative / 500T inspired",shadow:[.012,.004,-.02],mid:[.018,.005,-.028],highlight:[.028,.008,-.018],contrast:1.06,saturation:1.02,grain:[1.08,1,.96],halation:1.18},
 {name:"Colour reversal / E-100 inspired",shadow:[-.022,-.012,.012],mid:[.018,-.002,-.012],highlight:[.042,.018,.012],contrast:1.17,saturation:1.16,grain:[.82,.82,.9],halation:.65},
 {name:"Portrait negative / 400H inspired",shadow:[-.008,.009,.018],mid:[.008,.012,-.008],highlight:[.025,.006,-.016],contrast:.94,saturation:.9,grain:[.92,.96,1.02],halation:.8},
 {name:"Faded consumer colour",shadow:[.018,.012,-.006],mid:[.01,.004,-.012],highlight:[-.012,.006,.018],contrast:.82,saturation:.78,grain:[1.18,1.08,1.02],halation:1.25}
];
const LENS_PROFILES=[
 {name:"Neutral / modern",distortion:0,chromatic:1,vignette:1,coma:0,swirl:0,streak:0},
 {name:"Vintage spherical",distortion:-.018,chromatic:1.45,vignette:1.28,coma:.34,swirl:0,streak:.12},
 {name:"Anamorphic",distortion:-.042,chromatic:1.75,vignette:1.12,coma:.12,swirl:0,streak:.9},
 {name:"Portrait swirl",distortion:.028,chromatic:1.12,vignette:1.18,coma:.06,swirl:.22,streak:.06},
 {name:"Wide-angle / edge stretch",distortion:.065,chromatic:1.35,vignette:1.1,coma:.18,swirl:0,streak:.16}
];
const VIDEO_STANDARDS=[
 {name:"NTSC VHS",chromaRadius:1.6,lumaRadius:.35,phaseSensitivity:1,pal:false,chromaGain:.82},
 {name:"PAL VHS",chromaRadius:2.35,lumaRadius:.5,phaseSensitivity:.42,pal:true,chromaGain:.78},
 {name:"S-VHS / Y-C",chromaRadius:.8,lumaRadius:.16,phaseSensitivity:.82,pal:false,chromaGain:.95}
];
const CRT_PROFILES=[
 {name:"Consumer television",curvature:1.25,bloom:1.18,phosphor:.9,scanlines:1.05,mask:1.12,gamma:1.08},
 {name:"Studio monitor",curvature:.36,bloom:.52,phosphor:1.05,scanlines:.72,mask:.72,gamma:1},
 {name:"Arcade cabinet",curvature:1.55,bloom:1.12,phosphor:1.18,scanlines:1.25,mask:1.2,gamma:.94}
];
const CRT_MASKS=[
 {name:"Aperture grille",pattern:"grille"},
 {name:"Shadow mask",pattern:"shadow"},
 {name:"Slot mask",pattern:"slot"}
];
global.ELIFiltersProfiles={FILM_STOCKS,LENS_PROFILES,VIDEO_STANDARDS,CRT_PROFILES,CRT_MASKS};
})(window);
