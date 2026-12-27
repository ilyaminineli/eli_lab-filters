(function(global){
"use strict";
const catalog=global.ELIFiltersCatalog;
if(!catalog||!catalog.EFFECTS)throw new Error("Filter catalogue must load before the registry");
const DOMAIN={
 material:{label:"MATERIAL PROCESS",description:"Typed fields with explicit representation transitions",order:0},
 imageEffect:{label:"IMAGE EFFECT",description:"Legacy Canvas/RGB processing and creative finishing",order:1},
 utility:{label:"OVERLAY / UTILITY",description:"Non-material overlays and interface elements",order:2}
};
const CATEGORY={
 OPTICS:"OPTICAL SYSTEMS",PHOTO:"TONE & COLOUR",FILM:"FILM LOOK & TRANSPORT",
 TAPE:"ELECTRONIC / TAPE MEDIA",VIDEO:"VIDEO CAPTURE",DISPLAY:"DISPLAY SYSTEMS",
 PRINT:"PRINT / REPROGRAPHY",OVERLAY:"OVERLAYS",PHOTOCHEMISTRY:"PHOTOCHEMISTRY",
 SURFACE:"SUBSTRATES & SURFACES",REPROGRAPHY:"PRINTING & REPROGRAPHY",CAPTURE:"CAPTURE SYSTEMS"
};
const CANONICAL={
 halation:"optical-halation",diffusion:"crisp-diffusion",
 "optical-halation":"optical-halation","crisp-diffusion":"crisp-diffusion"
};
const entries=Object.entries(catalog.EFFECTS).map(([id,spec])=>{
 const domain=spec.domain==="material"?"material":id==="osd"?"utility":"imageEffect";
 return Object.freeze({id,name:spec.name,family:spec.family,domain,
  domainLabel:DOMAIN[domain].label,category:CATEGORY[spec.family]||"CREATIVE FINISHING",
  canonicalId:CANONICAL[id]||id,compatibilityId:id,description:DOMAIN[domain].description,
  order:DOMAIN[domain].order});
});
const byId=Object.freeze(Object.fromEntries(entries.map(entry=>[entry.id,entry])));
const groups=Object.freeze(Object.keys(DOMAIN).map(domain=>Object.freeze({
 domain,label:DOMAIN[domain].label,description:DOMAIN[domain].description,
 entries:Object.freeze(entries.filter(entry=>entry.domain===domain).sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name)))
})).filter(group=>group.entries.length));
function get(id){return byId[id]||null;}
function validate(){
 const errors=[];
 for(const [id,spec] of Object.entries(catalog.EFFECTS)){
  const entry=byId[id];
  if(!entry)errors.push("Missing registry entry: "+id);
  if(!spec.defaults||!spec.controls)errors.push("Incomplete effect schema: "+id);
  if(entry&&entry.compatibilityId!==id)errors.push("Compatibility ID mismatch: "+id);
 }
 return {valid:errors.length===0,errors,count:entries.length,groups:groups.length};
}
global.ELIFiltersRegistry=Object.freeze({entries:Object.freeze(entries),byId,groups,get,validate,domains:DOMAIN});
})(window);
