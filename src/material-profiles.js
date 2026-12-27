(function(global){
const FILM_MATERIALS=[
 {id:"c41-daylight-250",name:"Daylight colour negative / 250D-inspired",version:1,kind:"colour-negative",baseFog:[.075,.068,.082],maxDensity:[2.08,2.02,1.94],sensitivity:[1.06,1,.91],midExposure:.34,gamma:[.91,.94,.96],toe:.16,shoulder:.22,grainRms:.012,grainScale:1.0,halation:[1,.48,.22]},
 {id:"c41-tungsten-500",name:"Tungsten colour negative / 500T-inspired",version:1,kind:"colour-negative",baseFog:[.09,.075,.07],maxDensity:[2.12,2.02,1.9],sensitivity:[.92,1.02,1.14],midExposure:.3,gamma:[.88,.92,.95],toe:.2,shoulder:.24,grainRms:.018,grainScale:1.12,halation:[1,.56,.3]},
 {id:"expired-consumer",name:"Expired consumer colour negative",version:1,kind:"colour-negative",baseFog:[.16,.12,.105],maxDensity:[1.9,1.72,1.8],sensitivity:[1.12,.91,.84],midExposure:.42,gamma:[.82,.86,.9],toe:.28,shoulder:.32,grainRms:.028,grainScale:1.35,halation:[1,.62,.36]},
 {id:"e6-daylight-slide",name:"Daylight reversal / E-6-inspired",version:1,kind:"colour-reversal",baseFog:[.035,.032,.04],maxDensity:[2.25,2.2,2.16],sensitivity:[1.02,1,.98],midExposure:.36,gamma:[1.16,1.2,1.18],toe:.1,shoulder:.16,grainRms:.008,grainScale:.78,halation:[.72,.38,.18]},
 {id:"integral-instant",name:"Integral instant colour",version:1,kind:"integral-colour",baseFog:[.12,.11,.13],maxDensity:[1.82,1.78,1.68],sensitivity:[1.08,1,.88],midExposure:.39,gamma:[.84,.87,.9],toe:.22,shoulder:.28,grainRms:.017,grainScale:1.45,halation:[.82,.48,.24]},
 {id:"silver-gelatin",name:"Panchromatic silver-gelatin negative",version:1,kind:"silver-negative",baseFog:[.055,.055,.055],maxDensity:[1.88,1.88,1.88],sensitivity:[1,1,1],midExposure:.33,gamma:[1.02,1.02,1.02],toe:.14,shoulder:.2,grainRms:.016,grainScale:1.1,halation:[.55,.55,.55]}
];
const PAPER_MATERIALS=[
 {id:"rc-colour-gloss",name:"Resin-coated colour gloss",version:1,kind:"colour-paper",whitePoint:[.96,.95,.91],baseFog:[.025,.026,.03],maxDensity:[1.75,1.72,1.66],sensitivity:[1.03,1,.94],midExposure:.31,gamma:[1.02,1.04,1.02],fiberStrength:.008,tooth:.015,gloss:.9,surfaceRelief:.12,fibreDirection:.12,dotGain:.035,inkAbsorption:[.94,.95,.97],inkSpread:.22,subsurfaceScatter:.012,subsurfaceScatterRadius:.65},
 {id:"fibre-silver-warm",name:"Warm fibre-based silver gelatin",version:1,kind:"silver-paper",whitePoint:[.96,.94,.88],baseFog:[.035,.034,.032],maxDensity:[1.92,1.92,1.92],sensitivity:[1,1,1],midExposure:.28,gamma:[1.12,1.12,1.12],fiberStrength:.025,tooth:.055,gloss:.42,surfaceRelief:.28,fibreDirection:.32,dotGain:.045,inkAbsorption:[1,1,1],inkSpread:.48,subsurfaceScatter:.035,subsurfaceScatterRadius:1.1},
 {id:"matte-cotton",name:"Matte cotton rag",version:1,kind:"pigment-paper",whitePoint:[.91,.89,.82],baseFog:[.03,.034,.045],maxDensity:[1.55,1.5,1.4],sensitivity:[.96,1,.92],midExposure:.34,gamma:[.96,.98,1],fiberStrength:.045,tooth:.085,gloss:.12,surfaceRelief:.52,fibreDirection:.48,dotGain:.085,inkAbsorption:[1.06,1.04,1],inkSpread:.82,subsurfaceScatter:.065,subsurfaceScatterRadius:1.55},
 {id:"newsprint",name:"Uncoated newsprint",version:1,kind:"uncoated-paper",whitePoint:[.78,.73,.61],baseFog:[.065,.07,.078],maxDensity:[1.32,1.28,1.17],sensitivity:[1.08,1,.86],midExposure:.38,gamma:[.82,.85,.88],fiberStrength:.07,tooth:.13,gloss:.04,surfaceRelief:.68,fibreDirection:.62,dotGain:.18,inkAbsorption:[1.16,1.12,1.06],inkSpread:1.25,subsurfaceScatter:.095,subsurfaceScatterRadius:2.1},
 {id:"office-copier",name:"Warm office copier stock",version:1,kind:"copier-paper",whitePoint:[.94,.93,.88],baseFog:[.035,.038,.045],maxDensity:[1.7,1.68,1.62],sensitivity:[1,1,.97],midExposure:.33,gamma:[1,1,1],fiberStrength:.035,tooth:.06,gloss:.08,surfaceRelief:.34,fibreDirection:.38,dotGain:.13,inkAbsorption:[1.02,1.01,1],inkSpread:.62,subsurfaceScatter:.045,subsurfaceScatterRadius:1.25}
];
const XEROX_MACHINES=[
 {id:"office-copier-generation-1",name:"Office copier / first generation",version:1,threshold:.28,gain:1.34,edgeSpread:.18,backgroundLift:.025,noise:.012,tonerDensity:.91,registration:.2,scanMtf:.72},
 {id:"office-copier-generation-2",name:"Office copier / second generation",version:1,threshold:.31,gain:1.46,edgeSpread:.28,backgroundLift:.045,noise:.024,tonerDensity:.88,registration:.42,scanMtf:.57},
 {id:"cheap-copy-shop",name:"Low-cost copy shop",version:1,threshold:.34,gain:1.55,edgeSpread:.36,backgroundLift:.065,noise:.035,tonerDensity:.94,registration:.7,scanMtf:.48}
];
const PRINT_SYSTEMS=[
 {id:"risograph-three-colour",name:"Three-colour risograph",version:1,screenFrequency:72,screenMode:"am",dotGain:.14,inkDensity:.88,registration:.85,blackGeneration:.28,trapEfficiency:.84,trapCompensation:.34,edgeSpread:1.1,absorption:[[.08,.62,.72],[.74,.1,.42],[.82,.72,.08],[.96,.94,.86]]},
 {id:"offset-cmyk",name:"Sheet-fed offset CMYK",version:1,screenFrequency:110,screenMode:"am",dotGain:.085,inkDensity:.96,registration:.18,blackGeneration:.88,trapEfficiency:.92,trapCompensation:.22,edgeSpread:.55,absorption:[[.06,.62,.78],[.76,.08,.42],[.82,.75,.04],[.98,.97,.92]]},
 {id:"cheap-duplicator",name:"Stencil duplicator / rough spot ink",version:1,screenFrequency:48,screenMode:"fm",dotGain:.2,inkDensity:.82,registration:1.4,blackGeneration:.12,trapEfficiency:.78,trapCompensation:.42,edgeSpread:1.65,absorption:[[.12,.55,.72],[.68,.12,.42],[.78,.65,.12],[.9,.88,.76]]}
];
const OPTICAL_MATERIALS=[
 {id:"coated-spherical",name:"Coated spherical photographic lens",version:1,halationScale:[.22,.72,2.1],halationWeight:[.56,.3,.14],spectralSpread:[1,.55,.24],veil:.025,aberration:.12},
 {id:"uncoated-vintage",name:"Uncoated vintage lens",version:1,halationScale:[.35,1,2.8],halationWeight:[.42,.36,.22],spectralSpread:[1,.7,.4],veil:.065,aberration:.24},
 {id:"soft-filter",name:"Weak diffusion filter",version:1,halationScale:[.18,.58,1.55],halationWeight:[.62,.28,.1],spectralSpread:[.9,.64,.4],veil:.035,aberration:.06}
];
global.ELIFiltersMaterialProfiles={FILM_MATERIALS,PAPER_MATERIALS,XEROX_MACHINES,PRINT_SYSTEMS,OPTICAL_MATERIALS};
})(window);
