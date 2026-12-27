const {LOOKS,EFFECTS}=window.ELIFiltersCatalog;
const {RenderEngine,seeded}=window.ELIFiltersEngine;
const {createSampleScene,composeScene}=window.ELIFiltersScene;
const $=s=>document.querySelector(s),engine=new RenderEngine();
let chain=[],selected=null,view="compare",wipe=42,layers=[];
const clone=v=>JSON.parse(JSON.stringify(v));
const uid=()=>"fx-"+Math.random().toString(36).slice(2,10);
const status=t=>$("#status").textContent=t;
function loadSource(canvas,name){engine.setSource(canvas);$("#previewFrame").style.aspectRatio=canvas.width+" / "+canvas.height;$("#sourceName").textContent=name;$("#sourceSize").textContent=canvas.width+" × "+canvas.height;$("#previewResolution").textContent=canvas.width+" × "+canvas.height;for(const id of ["sourceCanvas","outputCanvas"]){const c=$("#"+id);c.width=canvas.width;c.height=canvas.height;}$("#sourceCanvas").getContext("2d").drawImage(canvas,0,0);render();}
function rebuildScene(){if(layers.length)loadSource(composeScene(layers),"SAMPLE SCENE / PATHS CROSSING");}
function render(){const result=engine.render(chain),c=$("#outputCanvas"),ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);if(result)ctx.drawImage(result,0,0);updatePreviewMode();}
function updatePreviewMode(){const wipeEl=$("#sourceWipe"),line=$("#wipeLine"),shownWipe=view==="source"?100:wipe;wipeEl.style.clipPath="inset(0 "+(100-shownWipe)+"% 0 0)";wipeEl.style.display=view==="output"?"none":"block";line.style.display=view==="compare"?"flex":"none";line.style.left=wipe+"%";$("#outputCanvas").style.visibility=view==="source"?"hidden":"visible";$("#previewLabel").textContent=view==="compare"?"SOURCE / OUTPUT WIPE":view.toUpperCase();$("#wipeRange").disabled=view!=="compare";}
function allLooks(){let saved=[];try{saved=JSON.parse(localStorage.getItem("eli-filters-saved-looks")||"[]");}catch{}return [...LOOKS,...saved];}
function renderLookList(){const looks=allLooks();$("#lookList").innerHTML=looks.map((l,i)=>'<button class="look-card" data-look-index="'+i+'"><span class="look-card-top"><b>'+l.name+'</b><i>'+(l.type||"USER")+'</i></span><small>'+l.description+'</small></button>').join("");document.querySelectorAll("[data-look-index]").forEach(b=>b.onclick=()=>applyLook(looks[Number(b.dataset.lookIndex)]));}
function applyLook(look){chain=look.chain.map(([type,params])=>({id:uid(),type,params:Object.assign({},EFFECTS[type]?.defaults||{},clone(params)),enabled:true}));selected=chain[0]?.id||null;renderStack();renderInspector();render();status("LOOK LOADED / "+look.name);}
function renderLayers(){const host=$("#sceneLayers");if(!layers.length){host.innerHTML='<div class="layer-row"><span class="layer-name">01 / IMAGE INPUT</span><span class="layer-kind">RASTER</span></div>';return;}host.innerHTML=layers.slice().reverse().map(layer=>'<div class="layer-row '+(layer.visible?"":"layer-hidden")+'" data-layer="'+layer.id+'"><button class="layer-toggle" title="Toggle visibility">'+(layer.visible?"●":"○")+'</button><span class="layer-name">'+layer.name+'</span><span class="layer-kind">'+layer.kind+'</span><input class="layer-opacity" type="range" min="0" max="1" step=".01" value="'+layer.opacity+'" aria-label="Layer opacity"></div>').join("");host.querySelectorAll(".layer-row[data-layer]").forEach(row=>{const layer=layers.find(x=>x.id===row.dataset.layer);row.querySelector(".layer-toggle").onclick=()=>{layer.visible=!layer.visible;renderLayers();rebuildScene();};row.querySelector(".layer-opacity").oninput=e=>{layer.opacity=Number(e.target.value);rebuildScene();};});}
function renderStack(){const host=$("#effectStack");host.innerHTML=chain.map((n,i)=>'<div class="effect-row '+(n.id===selected?"selected ":"")+(n.enabled?"":"disabled")+'" data-id="'+n.id+'"><button class="effect-select" title="Select effect"><span class="drag-mark">⠿</span><span class="effect-index">'+String(i+1).padStart(2,"0")+'</span><span class="effect-name">'+EFFECTS[n.type].name+'</span><span class="effect-family">'+EFFECTS[n.type].family+'</span></button><button class="move-effect" data-dir="-1" title="Move earlier">↑</button><button class="move-effect" data-dir="1" title="Move later">↓</button><button class="bypass" title="Bypass">'+(n.enabled?"●":"○")+'</button><button class="remove" title="Remove">×</button></div>').join("")||'<p class="empty-state">The chain is empty. Add an effect or load a look.</p>';
 host.querySelectorAll(".effect-row").forEach(row=>{const id=row.dataset.id;row.querySelector(".effect-select").onclick=()=>{selected=id;renderStack();renderInspector();};row.querySelector(".bypass").onclick=()=>{const n=chain.find(x=>x.id===id);n.enabled=!n.enabled;renderStack();render();};row.querySelector(".remove").onclick=()=>{chain=chain.filter(x=>x.id!==id);if(selected===id)selected=chain[0]?.id||null;renderStack();renderInspector();render();};row.querySelectorAll(".move-effect").forEach(b=>b.onclick=()=>{const i=chain.findIndex(x=>x.id===id),j=i+Number(b.dataset.dir);if(j<0||j>=chain.length)return;[chain[i],chain[j]]=[chain[j],chain[i]];renderStack();render();});});
}
function renderInspector(){
 const n=chain.find(x=>x.id===selected);
 if(!n){$("#inspectorType").textContent="NO SELECTION";$("#inspectorContent").innerHTML='<p class="empty-state">Select a stage in the signal chain to inspect its parameters.</p>';return;}
 const spec=EFFECTS[n.type];$("#inspectorType").textContent=spec.family;
 const controls=Object.entries(spec.controls).map(([key,setting])=>{
  const label=key.replace(/[A-Z]/g,m=>" "+m).toUpperCase(),value=n.params[key]??spec.defaults[key]??0;
  if(setting&&setting.type==="select"){
   return '<label class="control select-control"><span><b>'+label+'</b></span><select data-param="'+key+'">'+setting.options.map((option,index)=>'<option value="'+index+'" '+(Number(value)===index?"selected":"")+'>'+option+'</option>').join("")+'</select></label>';
  }
  const [min,max,step]=setting;
  return '<label class="control"><span><b>'+label+'</b><output>'+Number(value).toFixed(2)+'</output></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" data-param="'+key+'"></label>';
 }).join("");
 $("#inspectorContent").innerHTML='<div class="inspector-top"><b>'+spec.name+'</b><button id="resetEffect" class="micro-button">RESET PARAMETERS</button></div>'+controls;
 $("#resetEffect").onclick=()=>{n.params=clone(spec.defaults);renderInspector();render();};
 $("#inspectorContent").querySelectorAll("[data-param]").forEach(control=>{
  const update=()=>{n.params[control.dataset.param]=Number(control.value);const output=control.parentElement.querySelector("output");if(output)output.value=Number(control.value).toFixed(2);render();};
  control.addEventListener(control.tagName==="SELECT"?"change":"input",update);
 });
}
function addEffect(type){chain.push({id:uid(),type,params:clone(EFFECTS[type].defaults),enabled:true});selected=chain.at(-1).id;renderStack();renderInspector();render();}
$("#addEffect").onclick=()=>{$("#effectChoices").innerHTML=Object.entries(EFFECTS).map(([type,s])=>'<button type="button" data-add="'+type+'"><b>'+s.name+'</b><small>'+s.family+'</small></button>').join("");$("#effectChoices").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{$("#effectDialog").close();addEffect(b.dataset.add);});$("#effectDialog").showModal();};
$("#imageInput").onchange=e=>{const file=e.target.files?.[0];if(!file)return;const img=new Image();img.onload=()=>{const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext("2d").drawImage(img,0,0);layers=[];renderLayers();loadSource(c,file.name);URL.revokeObjectURL(img.src);status("IMAGE LOADED / LOCAL");};img.onerror=()=>status("IMAGE DECODE FAILED");img.src=URL.createObjectURL(file);};
$("#wipeRange").oninput=e=>{wipe=Number(e.target.value);updatePreviewMode();};
let dragging=false;$("#previewFrame").addEventListener("pointerdown",e=>{if(view!=="compare")return;dragging=true;$("#previewFrame").setPointerCapture(e.pointerId);updateWipe(e);});$("#previewFrame").addEventListener("pointermove",e=>{if(dragging)updateWipe(e);});$("#previewFrame").addEventListener("pointerup",()=>dragging=false);$("#previewFrame").addEventListener("pointercancel",()=>dragging=false);
function updateWipe(e){const r=$("#previewFrame").getBoundingClientRect();wipe=Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100));$("#wipeRange").value=wipe;updatePreviewMode();}
document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{view=b.dataset.view;document.querySelectorAll("[data-view]").forEach(x=>x.classList.toggle("active",x===b));updatePreviewMode();});
function randomize(){
 const seed=Number($("#variationSeed").value)||1,amount=Number($("#variationAmount").value),rng=seeded(seed);
 for(const node of chain){
  for(const [key,setting] of Object.entries(EFFECTS[node.type].controls)){
   if(!Array.isArray(setting)||key==="seed")continue;
   const [min,max]=setting,delta=(rng()-.5)*(max-min)*amount*.22;
   node.params[key]=Math.max(min,Math.min(max,Number(node.params[key])+delta));
  }
 }
 engine.seed=seed;renderStack();renderInspector();render();status("VARIATION APPLIED / SEED "+seed);
}
$("#randomize").onclick=randomize;$("#variationAmount").oninput=e=>$("#variationValue").textContent=Number(e.target.value).toFixed(2);
$("#saveLook").onclick=()=>{if(!chain.length){status("NOTHING TO SAVE");return;}const name=prompt("Name this look:","MY ANALOG LOOK");if(!name)return;let saved=[];try{saved=JSON.parse(localStorage.getItem("eli-filters-saved-looks")||"[]");}catch{}saved.push({id:"user-"+Date.now(),name:name.toUpperCase(),type:"USER",description:"User-created signal chain",chain:chain.map(n=>[n.type,clone(n.params)])});try{localStorage.setItem("eli-filters-saved-looks",JSON.stringify(saved));}catch(error){status("LOCAL STORAGE UNAVAILABLE");return;}renderLookList();status("LOOK SAVED LOCALLY");};
$("#resetLook").onclick=()=>{chain=[];selected=null;renderStack();renderInspector();render();status("SIGNAL CHAIN CLEARED");};
$("#exportImage").onclick=()=>{const data=engine.exportPNG(chain);if(!data){status("NO OUTPUT");return;}const a=document.createElement("a");a.download="eli-lab-filters.png";a.href=data;a.click();status("PNG EXPORTED");};
$("#previewFrame").addEventListener("dragover",e=>{e.preventDefault();$("#previewFrame").classList.add("drag-over");});$("#previewFrame").addEventListener("dragleave",()=>$("#previewFrame").classList.remove("drag-over"));$("#previewFrame").addEventListener("drop",e=>{e.preventDefault();$("#previewFrame").classList.remove("drag-over");const file=e.dataTransfer.files?.[0];if(file&&file.type.startsWith("image/")){$("#imageInput").files=e.dataTransfer.files;$("#imageInput").dispatchEvent(new Event("change"));}});
async function init(){try{layers=await createSampleScene();renderLayers();rebuildScene();renderLookList();applyLook(LOOKS[0]);status("LOCAL PROCESSING / READY");}catch(error){console.error(error);status("SAMPLE SCENE ERROR");}}
init();