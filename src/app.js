const {LOOKS,EFFECTS}=window.ELIFiltersCatalog;
const {RenderEngine,seeded}=window.ELIFiltersEngine;
const {createSampleScene,composeScene}=window.ELIFiltersScene;
const History=window.ELIFiltersMaterialHistory;
const PreviewGeometry=window.ELIFiltersPreviewGeometry;
const $=s=>document.querySelector(s),engine=new RenderEngine();
let chain=[],selected=null,view="compare",wipe=42,layers=[];
let rootSourceCanvas=null,baseCanvas=null,history=null,compareLabel="ORIGINAL SOURCE";
const clone=v=>JSON.parse(JSON.stringify(v));
const uid=()=>"fx-"+Math.random().toString(36).slice(2,10);
const status=t=>$("#status").textContent=t;
function historyStorageKey(){return history?"eli-filters-material-history:"+history.source.fingerprint:null;}
function persistHistory(){
 if(!history)return;
 try{localStorage.setItem(historyStorageKey(),JSON.stringify(History.serializeHistory(history)));}catch(error){status("HISTORY NOT SAVED / "+error.message);}
}
function setCompareCanvas(canvas,label){
 compareLabel=label||"HISTORICAL ARTIFACT";
 const target=$("#sourceCanvas");
 if(target.width!==canvas.width)target.width=canvas.width;
 if(target.height!==canvas.height)target.height=canvas.height;
 const ctx=target.getContext("2d");ctx.clearRect(0,0,target.width,target.height);
 ctx.drawImage(canvas,0,0,canvas.width,canvas.height);
 updatePreviewMode();
}
function sourceHistory(source,name){
 const fingerprint=History.fingerprintCanvas(source),fresh=History.createHistory({fingerprint,width:source.width,height:source.height,name});
 try{
  const stored=localStorage.getItem("eli-filters-material-history:"+fingerprint);
  if(stored)return History.validateDocument(JSON.parse(stored),fingerprint,source.width,source.height);
 }catch(error){status("HISTORY RECOVERY FAILED / "+error.message);}
 return fresh;
}
function renderHistoryArtifact(nodeId){
 if(!rootSourceCanvas||!history)throw new Error("No source image is available for history replay");
 return History.replayHistory(history,nodeId,rootSourceCanvas,()=>new RenderEngine()).canvas;
}
function loadSource(canvas,name){
 if(!canvas||!Number.isSafeInteger(canvas.width)||!Number.isSafeInteger(canvas.height)||canvas.width<1||canvas.height<1)throw new TypeError("Imported image has invalid dimensions");
 const owned=document.createElement("canvas");owned.width=canvas.width;owned.height=canvas.height;
 owned.getContext("2d",{willReadFrequently:true}).drawImage(canvas,0,0,canvas.width,canvas.height);
 const nextHistory=sourceHistory(owned,name);
 rootSourceCanvas=owned;baseCanvas=owned;history=nextHistory;chain=[];selected=null;
 engine.setSource(owned);engine.seed=1;
 $("#previewFrame").style.aspectRatio=owned.width+" / "+owned.height;
 $("#sourceName").textContent=name;$("#sourceSize").textContent=owned.width+" × "+owned.height;$("#previewResolution").textContent=owned.width+" × "+owned.height;
 for(const id of ["sourceCanvas","outputCanvas"]){const target=$("#"+id);target.width=owned.width;target.height=owned.height;}
 setCompareCanvas(owned,"ORIGINAL SOURCE");
 const active=History.getNode(history,history.activeNodeId);
 if(active.kind==="artifact"){
  try{baseCanvas=renderHistoryArtifact(active.id);engine.setSource(baseCanvas);status("MATERIAL HISTORY RESTORED / "+active.label);}
  catch(error){history=History.createHistory({fingerprint:history.source.fingerprint,width:owned.width,height:owned.height,name});baseCanvas=owned;engine.setSource(owned);status("HISTORY REPLAY FAILED / "+error.message);}
 }
 wipe=42;$("#wipeRange").value=String(wipe);
 renderStack();renderInspector();render();renderLookList();renderHistory();updatePreviewMode();
}
function rebuildScene(){if(layers.length)loadSource(composeScene(layers),"SAMPLE SCENE / PATHS CROSSING");}
function render(){
 const output=$("#outputCanvas"),ctx=output.getContext("2d");
 ctx.clearRect(0,0,output.width,output.height);
 try{
  const result=engine.render(chain);
  if(result)ctx.drawImage(result,0,0);
  renderMicroscope();updatePreviewMode();
 }catch(error){
  renderMicroscope();status("PROCESS ERROR / "+error.message);
  updatePreviewMode();
 }
}
function drawMaterialThumbnail(field,canvas){
 const F=window.ELIFiltersMaterialFields,w=canvas.width,h=canvas.height;
 const ctx=canvas.getContext("2d"),image=ctx.createImageData(w,h),out=image.data,d=field.data,ch=field.channels;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const sx=Math.min(field.width-1,Math.floor((x+.5)*field.width/w)),sy=Math.min(field.height-1,Math.floor((y+.5)*field.height/h));
  const i=(sy*field.width+sx)*ch,j=(y*w+x)*4,a=field.alphaChannel===null?1:Math.max(0,Math.min(1,d[i+field.alphaChannel]));
  const cmyk=field.representation==="ink-coverage"&&ch>=5&&field.channelNames[3]==="black",black=cmyk?Math.max(0,Math.min(1,d[i+3])):0;
  for(let k=0;k<3;k++){
   let value=ch<=2?d[i]:d[i+k];
   if(cmyk)value=(1-Math.max(0,Math.min(1,value)))*(1-black);
   else if(field.representation==="negative-density")value=Math.pow(10,-Math.max(0,value));
   else if(field.representation==="ink-coverage")value=1-Math.max(0,Math.min(1,value));
   out[j+k]=Math.round(Math.max(0,Math.min(1,F.linearToSrgb(value)))*255);
  }
  out[j+3]=Math.round(a*255);
 }
 ctx.putImageData(image,0,0);
}
function renderMicroscope(){
 const host=$("#microscopeRows"),state=engine.lastMaterialState,entries=engine.lastMaterialDiagnostics||[];
 const statusEl=$("#microscopeStatus");
 if(!state||!entries.length){
  statusEl.textContent=engine.lastRenderError?"PROCESS FAILED":"NO FIELD DATA";
  host.innerHTML='<p class="empty-state">Select a physical process recipe to inspect radiance, negative density, paper reflectance and transfer outputs.</p>';
  return;
 }
 statusEl.textContent=entries.filter(x=>x.type!=="source").length+" PROCESSES / "+(entries.every(x=>x.valid)?"NUMERICALLY VALID":"FIELD ERROR");
 host.replaceChildren();
 entries.forEach(entry=>{
  const field=state.fields.get(entry.output)||state.previews?.get(entry.output),stats=entry.stats,row=document.createElement("article");
  row.className="microscope-row "+(entry.valid?"":"microscope-invalid");
  const thumb=document.createElement("canvas");thumb.width=144;thumb.height=88;thumb.className="microscope-thumb";
  drawMaterialThumbnail(field,thumb);
  const info=document.createElement("div");info.className="microscope-info";
  const title=document.createElement("strong");title.textContent=entry.type==="source"?"ORIGINAL INPUT":entry.type.toUpperCase().replace(/-/g," ");
  const rep=document.createElement("span");rep.className="microscope-representation";rep.textContent=entry.representation;
  const statsText=document.createElement("small");
  const lum=stats.luminance,alpha=stats.alpha;
  const channelSummary=field.channelNames.map((name,index)=>({name,index})).filter(item=>item.index!==field.alphaChannel).map(({name,index})=>{const item=stats.channelStats[index];return name.toUpperCase()+" "+(item.min===null?"—":item.min.toFixed(3)+"…"+item.max.toFixed(3));}).join(" / ");
  const luminanceText=lum?.mean===null||lum?.mean===undefined?"":"LUMA "+lum.mean.toFixed(3)+" · ";
  statsText.textContent=luminanceText+channelSummary+" · ALPHA "+(alpha?.mean===null||alpha?.mean===undefined?"—":alpha.mean.toFixed(3))+" · NON-FINITE "+stats.nonFiniteValues;
  const transition=document.createElement("small");transition.className="microscope-transition";const preview=field.metadata?.microscopePreview;transition.textContent=entry.input+"  →  "+entry.output+(preview?" · PREVIEW "+field.width+"×"+field.height+" / SOURCE "+preview.sourceWidth+"×"+preview.sourceHeight:"");
  info.append(title,rep,statsText,transition);
  const generations=field.metadata?.generationHistory;
  if(Array.isArray(generations)&&generations.length){
   const history=document.createElement("small");history.className="microscope-generation-history";
   history.textContent=generations.map(item=>"GEN "+item.generation+" · MTF "+item.scannerMtf.toFixed(2)+" · DENS "+item.meanInputOpticalDensity.toFixed(3)+" · TONER "+item.meanTonerCoverage.toFixed(3)).join("  /  ");
   info.append(history);
  }
  const stateLabel=document.createElement("span");stateLabel.className="microscope-validity";stateLabel.textContent=entry.valid?"VALID":"INVALID";
  row.append(thumb,info,stateLabel);host.append(row);
 });
}
const MATERIAL_PROFILE_BINDINGS={
 "optical-halation":[["opticalProfile","OPTICAL_MATERIALS"]],
 "film-develop":[["filmProfile","FILM_MATERIALS"]],
 "silver-gelatin-print":[["paperProfile","PAPER_MATERIALS"]],
 "digital-to-paper":[["paperProfile","PAPER_MATERIALS"]],
 "paper-surface":[["paperProfile","PAPER_MATERIALS"]],
 "ink-separation":[],
 "risograph-transfer":[["printSystem","PRINT_SYSTEMS"],["paperProfile","PAPER_MATERIALS"]],
 "xerox-generation":[["machineProfile","XEROX_MACHINES"],["paperProfile","PAPER_MATERIALS"]]
};
function captureProfileRefs(type,parameters){
 const library=window.ELIFiltersMaterialProfiles||{},bindings=MATERIAL_PROFILE_BINDINGS[type]||[];
 return bindings.flatMap(([parameter,collectionName])=>{
  const collection=library[collectionName],value=parameters[parameter];
  if(!Array.isArray(collection)||!collection.length)return [];
  const profile=Number.isInteger(value)?collection[value]:collection.find(item=>item.id===value);
  if(!profile)return [];
  return [{parameter,id:profile.id,version:Number(profile.version||1),snapshot:clone(profile)}];
 });
}
function compactDiagnostics(entries){
 return (entries||[]).map(entry=>({
  id:entry.id||null,type:entry.type||"process",input:entry.input||null,output:entry.output||null,
  representation:entry.representation||null,valid:entry.valid!==false,
  stats:entry.stats?{
   width:entry.stats.width,height:entry.stats.height,channels:entry.stats.channels,
   finiteValues:entry.stats.finiteValues,nonFiniteValues:entry.stats.nonFiniteValues,
   luminance:entry.stats.luminance?{min:entry.stats.luminance.min,max:entry.stats.luminance.max,mean:entry.stats.luminance.mean}:null,
   alpha:entry.stats.alpha?{min:entry.stats.alpha.min,max:entry.stats.alpha.max,mean:entry.stats.alpha.mean,transparentPixels:entry.stats.alpha.transparentPixels}:null
  }:null
 }));
}
function commitArtifact(){
 if(!history||!chain.length){status("NO UNCOMMITTED PROCESS CHAIN");return;}
 const label=prompt("Name this material artifact:", "TRANSFER "+String(history.nextNode).padStart(2,"0"));
 if(label===null)return;
 try{
  const output=engine.render(chain);if(!output)throw new Error("No rendered output");
  const diagnostics=engine.inspect().diagnostics;
  const recipe=chain.map((node,index)=>({
   id:node.id||"process-"+(index+1),type:node.type,version:EFFECTS[node.type]?.version||1,
   domain:EFFECTS[node.type]?.domain||"legacy",enabled:node.enabled!==false,
   seed:node.seed??null,parameters:clone(Object.assign({},EFFECTS[node.type]?.defaults||{},node.params||{})),profileRefs:captureProfileRefs(node.type,Object.assign({},EFFECTS[node.type]?.defaults||{},node.params||{}))
  }));
  const lastMaterial=diagnostics.filter(entry=>entry.type!=="source").at(-1),lastStage=chain.filter(node=>node.enabled!==false).at(-1);
  const artifact=History.appendArtifact(history,{
   label,recipe,engineSeed:engine.seed,outputRepresentation:lastStage&&EFFECTS[lastStage.type]?.domain==="material"?(lastMaterial?.representation||"unknown-material"):"display-rgb",
   diagnostics:compactDiagnostics(diagnostics),createdAt:new Date().toISOString(),
   note:"Committed from the FILTERS process workspace."
  });
  baseCanvas=output;engine.setSource(baseCanvas);chain=[];selected=null;
  persistHistory();renderStack();renderInspector();render();renderHistory();
  status("ARTIFACT COMMITTED / "+artifact.id);
 }catch(error){status("COMMIT FAILED / "+error.message);}
}
function branchFromArtifact(nodeId){
 if(!history)return;
 const node=History.getNode(history,nodeId),suggested=node.label+" / VARIATION";
 const name=prompt("Name the new material-history branch:",suggested);
 if(name===null)return;
 try{
  History.createBranch(history,nodeId,name);
  baseCanvas=renderHistoryArtifact(nodeId);engine.setSource(baseCanvas);engine.seed=1;chain=[];selected=null;
  persistHistory();renderStack();renderInspector();render();renderHistory();
  status("BRANCHED FROM "+node.id+" / "+name);
 }catch(error){status("BRANCH FAILED / "+error.message);}
}
function compareArtifact(nodeId){
 try{const node=History.getNode(history,nodeId);setCompareCanvas(renderHistoryArtifact(nodeId),node.label);updatePreviewMode();status("A/B BASELINE / "+node.id);}
 catch(error){status("COMPARE FAILED / "+error.message);}
}
function compareOriginal(){if(!rootSourceCanvas)return;setCompareCanvas(rootSourceCanvas,"ORIGINAL SOURCE");updatePreviewMode();}
function renderHistory(){
 const host=$("#historyRows"),statusEl=$("#historyStatus");if(!host||!history)return;
 const active=history.activeNodeId,branch=history.branches.find(item=>item.id===history.activeBranchId);
 statusEl.textContent=history.nodes.length+" ARTIFACT NODES / "+history.branches.length+" BRANCHES · ACTIVE "+(branch?.name||"—");
 host.replaceChildren();
 const sourceNode=History.getNode(history,"source"),sourceRow=document.createElement("article");sourceRow.className="history-node";
 const sourceDetail=document.createElement("div");sourceDetail.className="history-node-detail";
 const sourceTitle=document.createElement("strong");sourceTitle.textContent="ORIGINAL SOURCE";
 const sourceMeta=document.createElement("small");sourceMeta.textContent=sourceNode.width+"×"+sourceNode.height+" · IMMUTABLE INPUT";
 sourceDetail.append(sourceTitle,sourceMeta);
 const sourceActions=document.createElement("div");sourceActions.className="history-node-actions";
 const sourceCompare=document.createElement("button");sourceCompare.type="button";sourceCompare.textContent="A/B";sourceCompare.onclick=compareOriginal;
 const sourceBranch=document.createElement("button");sourceBranch.type="button";sourceBranch.textContent="BRANCH";sourceBranch.onclick=()=>branchFromArtifact("source");
 sourceActions.append(sourceCompare,sourceBranch);sourceRow.append(sourceDetail,sourceActions);host.append(sourceRow);
 history.branches.forEach(item=>{
  const heading=document.createElement("div");heading.className="history-branch-heading";
  const name=document.createElement("b");name.textContent=item.name;
  const head=document.createElement("small");const headNode=History.getNode(history,item.headNodeId);head.textContent="HEAD · "+headNode.label;
  const activeTag=document.createElement("i");activeTag.textContent=item.id===history.activeBranchId?"ACTIVE":"BRANCH";
  heading.append(name,head,activeTag);host.append(heading);
  const branchNodes=history.nodes.filter(node=>node.kind==="artifact"&&node.branchId===item.id);
  if(!branchNodes.length){
   const empty=document.createElement("small");empty.className="history-empty";empty.textContent="No committed transfers on this branch yet.";host.append(empty);
  }
  for(const node of branchNodes){
   const row=document.createElement("article");row.className="history-node"+(node.id===active?" history-node-active":"");
   const detail=document.createElement("div");detail.className="history-node-detail";
   const title=document.createElement("strong");title.textContent=node.label;
   const meta=document.createElement("small");meta.textContent=node.id+" · "+node.recipe.length+" PROCESS STAGES · "+node.outputRepresentation;
   detail.append(title,meta);
   const actions=document.createElement("div");actions.className="history-node-actions";
   const compare=document.createElement("button");compare.type="button";compare.textContent="A/B";compare.title="Compare this artifact with the current output";compare.onclick=()=>compareArtifact(node.id);
   const branchButton=document.createElement("button");branchButton.type="button";branchButton.textContent="BRANCH";branchButton.title="Continue from this historical artifact";branchButton.onclick=()=>branchFromArtifact(node.id);
   actions.append(compare,branchButton);row.append(detail,actions);host.append(row);
  }
 });
}
function exportHistory(){
 if(!history){status("NO MATERIAL HISTORY");return;}
 try{const blob=new Blob([JSON.stringify(History.serializeHistory(history),null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="eli-material-history.json";a.click();URL.revokeObjectURL(url);status("MATERIAL HISTORY EXPORTED");}
 catch(error){status("HISTORY EXPORT FAILED / "+error.message);}
}
function importHistoryFile(file){
 if(!file||!rootSourceCanvas)return;
 const reader=new FileReader();reader.onload=()=>{
  try{
   const fingerprint=History.fingerprintCanvas(rootSourceCanvas),doc=History.validateDocument(JSON.parse(String(reader.result)),fingerprint,rootSourceCanvas.width,rootSourceCanvas.height);
   history=doc;baseCanvas=renderHistoryArtifact(history.activeNodeId);engine.setSource(baseCanvas);chain=[];selected=null;
   persistHistory();renderStack();renderInspector();render();renderHistory();status("MATERIAL HISTORY IMPORTED / "+history.nodes.length+" NODES");
  }catch(error){status("HISTORY IMPORT FAILED / "+error.message);}
 };
 reader.readAsText(file);
}
function updatePreviewViewport(){
 const frame=$("#previewFrame"),image=$("#outputCanvas"),overlay=$("#sourceWipe"),line=$("#wipeLine"),rect=frame.getBoundingClientRect();
 if(!rect.width||!rect.height||!image.width||!image.height)return null;
 const fitted=PreviewGeometry.containRect(rect.width,rect.height,image.width,image.height);
 overlay.style.left=fitted.left+"px";overlay.style.top=fitted.top+"px";
 overlay.style.width=fitted.width+"px";overlay.style.height=fitted.height+"px";
 line.style.top=fitted.top+"px";line.style.height=fitted.height+"px";line.style.bottom="auto";
 return fitted;
}
function updatePreviewMode(){
 const wipeEl=$("#sourceWipe"),line=$("#wipeLine"),fitted=updatePreviewViewport();
 const shownWipe=view==="source"?100:wipe;
 wipeEl.style.clipPath="inset(0 "+(100-shownWipe)+"% 0 0)";
 wipeEl.style.display=view==="output"?"none":"block";
 line.style.display=view==="compare"?"flex":"none";
 if(fitted)line.style.left=(fitted.left+fitted.width*wipe/100)+"px";
 $("#outputCanvas").style.visibility=view==="source"?"hidden":"visible";
 $("#previewLabel").textContent=view==="compare"?"COMPARE / "+compareLabel+" ↔ CURRENT":view.toUpperCase();
 $("#wipeRange").disabled=view!=="compare";
}
function allLooks(){let saved=[];try{saved=JSON.parse(localStorage.getItem("eli-filters-saved-looks")||"[]");}catch{}return [...LOOKS,...saved];}
function drawLookPreview(canvas,look){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext("2d");
 if(!engine.source){ctx.fillStyle="#19191d";ctx.fillRect(0,0,w,h);return;}
 const source=document.createElement("canvas");source.width=w;source.height=h;
 source.getContext("2d").drawImage(engine.source,0,0,w,h);
 const previewEngine=new RenderEngine();previewEngine.setSource(source);previewEngine.seed=314;
 try{
  const nodes=look.chain.map(([type,params],index)=>({id:"preview-"+index,type,params,enabled:true,seed:params.seed??(index+31)}));
  const result=previewEngine.render(nodes);ctx.clearRect(0,0,w,h);if(result)ctx.drawImage(result,0,0,w,h);
 }catch(error){
  ctx.fillStyle="#171719";ctx.fillRect(0,0,w,h);ctx.fillStyle="#d18a73";ctx.font="10px monospace";ctx.fillText("PREVIEW ERROR",8,18);
 }
}
function renderLookList(){
 const looks=allLooks(),host=$("#lookList");host.replaceChildren();
 looks.forEach((look,index)=>{
  const button=document.createElement("button");button.className="look-card";button.type="button";button.dataset.lookIndex=index;
  const preview=document.createElement("canvas");preview.className="look-preview";preview.width=220;preview.height=124;preview.setAttribute("aria-hidden","true");
  drawLookPreview(preview,look);
  const meta=document.createElement("span");meta.className="look-card-meta";
  const top=document.createElement("span");top.className="look-card-top";
  const name=document.createElement("b");name.textContent=look.name;
  const type=document.createElement("i");type.textContent=look.type||"USER";
  top.append(name,type);
  const description=document.createElement("small");description.textContent=look.description||"User-created signal chain";
  meta.append(top,description);button.append(preview,meta);
  button.addEventListener("click",()=>applyLook(look));host.append(button);
 });
}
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
async function decodeImportedImage(file){
 if(!file||(file.type&&!file.type.startsWith("image/")))throw new TypeError("Choose a supported raster image file");
 if(typeof createImageBitmap==="function"){
  try{return await createImageBitmap(file,{imageOrientation:"from-image"});}
  catch(firstError){
   try{return await createImageBitmap(file);}
   catch(secondError){/* Fall through to the Image decoder for SVG / browser-specific formats. */}
  }
 }
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.decoding="async";image.src=url;
  if(typeof image.decode==="function")await image.decode();
  else await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("Browser could not decode this image"));});
  if(!image.naturalWidth||!image.naturalHeight)throw new Error("Decoded image has empty dimensions");
  return {width:image.naturalWidth,height:image.naturalHeight,drawTo(ctx){ctx.drawImage(image,0,0);},close(){}};
 }finally{URL.revokeObjectURL(url);}
}
$("#imageInput").onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 status("DECODING IMAGE / "+file.name);
 let bitmap=null;
 try{
  bitmap=await decodeImportedImage(file);
  const width=bitmap.width||bitmap.naturalWidth,height=bitmap.height||bitmap.naturalHeight;
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)throw new Error("Image decoder returned invalid dimensions");
  const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(bitmap.drawTo)bitmap.drawTo(ctx);else ctx.drawImage(bitmap,0,0,width,height);
  layers=[];renderLayers();loadSource(canvas,file.name);
  const megapixels=width*height/1e6;
  status("IMAGE LOADED / "+width+"×"+height+(megapixels>24?" · LARGE SOURCE / MATERIAL FIELD LIMIT 24 MP":" · ORIENTATION NORMALIZED"));
 }catch(error){status("IMAGE IMPORT FAILED / "+error.message);}
 finally{bitmap?.close?.();e.target.value="";}
};
$("#wipeRange").oninput=e=>{wipe=Number(e.target.value);updatePreviewMode();};
let dragging=false;$("#previewFrame").addEventListener("pointerdown",e=>{if(view!=="compare")return;dragging=true;$("#previewFrame").setPointerCapture(e.pointerId);updateWipe(e);});$("#previewFrame").addEventListener("pointermove",e=>{if(dragging)updateWipe(e);});$("#previewFrame").addEventListener("pointerup",()=>dragging=false);$("#previewFrame").addEventListener("pointercancel",()=>dragging=false);
function updateWipe(e){const r=$("#previewFrame").getBoundingClientRect(),fitted=updatePreviewViewport();if(!fitted)return;wipe=PreviewGeometry.percentFromClientX(e.clientX,r.left,fitted);$("#wipeRange").value=String(wipe);updatePreviewMode();}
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
$("#saveLook").onclick=()=>{if(!chain.length){status("NOTHING TO SAVE");return;}const name=prompt("Name this look:","MY ANALOG LOOK");if(!name)return;let saved=[];try{saved=JSON.parse(localStorage.getItem("eli-filters-saved-looks")||"[]");}catch{}saved.push({id:"user-"+Date.now(),name:name.toUpperCase(),type:"USER",description:"User-created signal chain",preview:{version:1,kind:"portrait",palette:{paper:"#756c62",ink:"#181716",light:"#ded3c3",accent:"#4b4c48"},seed:1},chain:chain.map(n=>[n.type,clone(n.params)])});try{localStorage.setItem("eli-filters-saved-looks",JSON.stringify(saved));}catch(error){status("LOCAL STORAGE UNAVAILABLE");return;}renderLookList();status("LOOK SAVED LOCALLY");};
$("#resetLook").onclick=()=>{chain=[];selected=null;renderStack();renderInspector();render();status("SIGNAL CHAIN CLEARED");};
const HENKEI_EFFECT_TYPES={
 exposure:"tone-exposure",lens:"lens-optics",film:"film-emulsion",bloom:"highlight-bloom",
 lightLeak:"light-leak",gate:"gate-weave",tape:"tape-transport",sensor:"sensor-response",
 crt:"crt-display",print:"print-response",osd:"camcorder-osd",halation:"halation",
 diffusion:"optical-diffusion",grime:"surface-grime",xerox:"xerox-transfer",
 "optical-halation":"material-optical-halation","crisp-diffusion":"material-crisp-diffusion",
 "film-develop":"film-development","silver-gelatin-print":"negative-paper-transfer",
 "digital-to-paper":"digital-paper-transfer","paper-surface":"paper-microstructure",
 "xerox-generation":"xerographic-generation","scanner-capture":"scanner-capture"
};
const HENKEI_EFFECT_STATUS={
 halation:"adapter-required",
 lightLeak:"pending-port",gate:"pending-port",film:"pending-port",
 exposure:"pending-port",lens:"pending-port",sensor:"pending-port",tape:"pending-port",
 crt:"pending-port",print:"pending-port",osd:"pending-port",bloom:"pending-port",
 diffusion:"pending-port",grime:"pending-port",xerox:"pending-port"
};
function buildLookDocument(name,lookChain,preview){
 const lookId=String(name||"custom-look").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const effects=lookChain.map((node,index)=>{
  const sourceType=node.type,hostType=HENKEI_EFFECT_TYPES[sourceType];
  if(!hostType)throw new Error("No HENKEI type mapping for "+sourceType);
  return {
   id:lookId+"-"+hostType+"-"+String(index+1).padStart(2,"0"),
   type:hostType,sourceType,version:1,enabled:node.enabled!==false,order:index,
   seed:node.seed??null,stage:node.stage||"finish",
   parameters:clone(Object.assign({},EFFECTS[sourceType]?.defaults||{},node.params||{})),
   compatibility:HENKEI_EFFECT_STATUS[sourceType]||"pending-port"
  };
 });
 return {
  format:"ELI_LOOK",formatVersion:1,
  source:{application:"ELI LAB FILTERS",contract:"henkei-render-effect-descriptor"},
  target:{application:"HENKEI",workspace:"MATERIAL",projectFormat:"ELIHK"},
  preview:clone(preview||{version:1,kind:"portrait",palette:{paper:"#777777",ink:"#151515",light:"#dddddd",accent:"#454545"},seed:1}),
  id:lookId,name:String(name||"CUSTOM LOOK"),effects
 };
}
function downloadJSON(filename,value){
 const blob=new Blob([JSON.stringify(value,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
$("#exportLook").onclick=()=>{
 if(!chain.length){status("NOTHING TO EXPORT");return;}
 try{
  const exported=buildLookDocument("CUSTOM LOOK",chain,{version:1,kind:"portrait",palette:{paper:"#756c62",ink:"#181716",light:"#ded3c3",accent:"#4b4c48"},seed:1});
  downloadJSON("eli-look.json",exported);status("LOOK EXPORTED / ELI_LOOK 1 · HENKEI IDS");
 }catch(error){status("LOOK EXPORT FAILED / "+error.message);}
};
$("#importLook").onchange=e=>{
 const file=e.target.files?.[0];if(!file)return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const data=JSON.parse(String(reader.result));
   if(data.format!=="ELI_LOOK"||data.formatVersion!==1||!Array.isArray(data.effects))throw new Error("Unsupported ELI_LOOK document");
   const imported=data.effects.map(effect=>{
    const sourceType=effect.sourceType||effect.type;
    if(!EFFECTS[sourceType])throw new Error("Unsupported FILTERS effect type: "+sourceType);
    return {id:uid(),type:sourceType,enabled:effect.enabled!==false,params:Object.assign({},EFFECTS[sourceType].defaults,clone(effect.parameters||{}))};
   });
   chain=imported;selected=chain[0]?.id||null;renderStack();renderInspector();render();status("LOOK IMPORTED / "+data.name);
  }catch(error){status("LOOK IMPORT FAILED / "+error.message);}
  e.target.value="";
 };
 reader.readAsText(file);
};
$("#commitArtifact").onclick=commitArtifact;
$("#exportHistory").onclick=exportHistory;
$("#importHistory").onchange=e=>{importHistoryFile(e.target.files?.[0]);e.target.value="";};
$("#compareOriginal").onclick=compareOriginal;
$("#exportImage").onclick=()=>{const data=engine.exportPNG(chain);if(!data){status("NO OUTPUT");return;}const a=document.createElement("a");a.download="eli-lab-filters.png";a.href=data;a.click();status("PNG EXPORTED");};
$("#previewFrame").addEventListener("dragover",e=>{e.preventDefault();$("#previewFrame").classList.add("drag-over");});$("#previewFrame").addEventListener("dragleave",()=>$("#previewFrame").classList.remove("drag-over"));$("#previewFrame").addEventListener("drop",e=>{e.preventDefault();$("#previewFrame").classList.remove("drag-over");const file=e.dataTransfer.files?.[0];if(file&&file.type.startsWith("image/")){$("#imageInput").files=e.dataTransfer.files;$("#imageInput").dispatchEvent(new Event("change"));}});
async function init(){try{layers=await createSampleScene();renderLayers();rebuildScene();renderLookList();if(history?.activeNodeId==="source")applyLook(LOOKS[0]);else{renderStack();renderInspector();render();status("MATERIAL HISTORY RESTORED / READY");}}catch(error){console.error(error);status("SAMPLE SCENE ERROR");}}

const calibration=window.ELIFiltersPrintCalibration;
const calibrationCanvas=$("#calibrationScanCanvas");
const calibrationCtx=calibrationCanvas.getContext("2d");
let calibrationChart=null,calibrationImage=null,calibrationCorners=[],calibrationReport=null;
function calibrationStatus(message){$("#calibrationStatus").textContent=message;}
function drawCalibrationScan(){
 if(!calibrationImage){calibrationCanvas.width=800;calibrationCanvas.height=600;calibrationCtx.fillStyle="#111116";calibrationCtx.fillRect(0,0,800,600);return;}
 calibrationCanvas.width=calibrationImage.width;calibrationCanvas.height=calibrationImage.height;
 calibrationCtx.drawImage(calibrationImage,0,0);
 calibrationCorners.forEach((point,index)=>{
  const radius=Math.max(9,Math.min(calibrationCanvas.width,calibrationCanvas.height)*.009);
  calibrationCtx.strokeStyle="#d6e1bd";calibrationCtx.lineWidth=Math.max(2,radius*.2);
  calibrationCtx.beginPath();calibrationCtx.arc(point.x,point.y,radius,0,Math.PI*2);calibrationCtx.stroke();
  calibrationCtx.fillStyle="#d6e1bd";calibrationCtx.font="bold "+Math.max(14,radius*1.5)+"px monospace";
  calibrationCtx.fillText(String(index+1),point.x+radius+3,point.y-radius-3);
 });
 $("#calibrationPoints").textContent=calibrationCorners.length+"/4 FIDUCIALS MARKED";
 $("#calibrationMeasure").disabled=calibrationCorners.length!==4;
}
$("#calibrationChart").onclick=()=>{
 try{
  const canvas=document.createElement("canvas");canvas.width=1600;canvas.height=1200;
  calibrationChart=calibration.createChart(canvas);
  canvas.toBlob(blob=>{if(!blob){calibrationStatus("CHART EXPORT FAILED");return;}const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="eli-lab-CAL-01-print-reference.png";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);calibrationStatus("CAL-01 TARGET EXPORTED / 1600×1200");});
 }catch(error){calibrationStatus("CHART ERROR / "+error.message);}
};
$("#calibrationScan").onchange=event=>{
 const file=event.target.files?.[0];if(!file)return;
 const url=URL.createObjectURL(file),image=new Image();
 image.onload=()=>{
  URL.revokeObjectURL(url);
  if(image.width*image.height>24000000){calibrationStatus("SCAN EXCEEDS 24 MP LIMIT");return;}
  calibrationImage=image;calibrationCorners=[];calibrationReport=null;
  calibrationChart=calibrationChart||{version:calibration.VERSION,patches:calibration.PATCHES.map((patch,index)=>{
   const col=index%calibration.GRID.columns,row=Math.floor(index/calibration.GRID.columns),g=calibration.GRID,w=(g.width-g.gapX*(g.columns-1))/g.columns,h=(g.height-g.gapY*(g.rows-1))/g.rows;
   return {id:patch.id,rgb:patch.rgb,rect:{x:g.left+col*(w+g.gapX),y:g.top+row*(h+g.gapY),width:w,height:h}};
  })};
  drawCalibrationScan();$("#calibrationResults").replaceChildren();calibrationStatus("SCAN LOADED / MARK 4 FIDUCIALS");
 };
 image.onerror=()=>{URL.revokeObjectURL(url);calibrationStatus("UNABLE TO READ SCAN");};
 image.src=url;
};
calibrationCanvas.addEventListener("click",event=>{
 if(!calibrationImage||calibrationCorners.length>=4)return;
 const rect=calibrationCanvas.getBoundingClientRect();
 calibrationCorners.push({x:(event.clientX-rect.left)*calibrationCanvas.width/rect.width,y:(event.clientY-rect.top)*calibrationCanvas.height/rect.height});
 drawCalibrationScan();calibrationStatus(calibrationCorners.length===4?"FIDUCIALS READY / MEASURE":"FIDUCIAL "+calibrationCorners.length+" OF 4");
});
$("#calibrationReset").onclick=()=>{calibrationCorners=[];calibrationReport=null;drawCalibrationScan();$("#calibrationExport").disabled=true;$("#calibrationResults").innerHTML='<p class="empty-state">Fiducial points cleared. Mark the four chart corners again.</p>';calibrationStatus(calibrationImage?"SCAN LOADED / MARK 4 FIDUCIALS":"NO REFERENCE SCAN");};
$("#calibrationMeasure").onclick=()=>{
 try{
  if(!calibrationImage||calibrationCorners.length!==4)throw new Error("Load a scan and mark all four fiducials");
  const imageData=calibrationCtx.getImageData(0,0,calibrationCanvas.width,calibrationCanvas.height);
  calibrationReport=calibration.analyzeScan(imageData,calibrationChart,calibrationCorners,{stock:$("#calibrationStock").value,press:$("#calibrationPress").value,scanner:$("#calibrationScanner").value,filename:$("#calibrationScan").files?.[0]?.name||"",physicalReferenceConfirmed:$("#calibrationPhysicalConfirm").checked});
  const host=$("#calibrationResults");host.replaceChildren();
  const summary=document.createElement("div");summary.className="calibration-summary";
  summary.textContent=(calibrationReport.quality.physicalReference?"PHYSICAL SCAN DECLARED":"REFERENCE NOT DECLARED")+" · PATCH RMSE "+calibrationReport.quality.meanPatchRmse.toFixed(4)+" · "+calibrationReport.quality.patchCount+" PATCHES · BLACK OD "+calibrationReport.suggestions.blackOpticalDensity.map(v=>v.toFixed(2)).join(" / ")+" · CANVAS-SRGB · EDGE 10–90 "+(calibrationReport.edge.transitionWidthPx===null?"—":calibrationReport.edge.transitionWidthPx.toFixed(2)+" PX");
  host.append(summary);
  const table=document.createElement("div");table.className="calibration-measurements";
  calibrationReport.measurements.forEach(patch=>{
   const row=document.createElement("div");row.className="calibration-measurement";
   const name=document.createElement("strong");name.textContent=patch.id.toUpperCase();
   const values=document.createElement("span");values.textContent="REF "+patch.reference.map(v=>v.toFixed(3)).join(" / ")+" · SCAN "+patch.measured.map(v=>v.toFixed(3)).join(" / ");
   const delta=document.createElement("small");delta.textContent="Δ "+patch.delta.map(v=>(v>=0?"+":"")+v.toFixed(3)).join(" / ");
   row.append(name,values,delta);table.append(row);
  });
  host.append(table);
  $("#calibrationExport").disabled=false;calibrationStatus("MEASURED / CANVAS-SRGB REPORT READY");
 }catch(error){calibrationStatus("MEASUREMENT FAILED / "+error.message);}
};
$("#calibrationExport").onclick=()=>{
 if(!calibrationReport)return;
 const blob=new Blob([calibration.exportCalibration(calibrationReport)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="eli-lab-print-calibration.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);calibrationStatus("CALIBRATION REPORT EXPORTED");
};

init();
window.addEventListener("resize",()=>updatePreviewMode());
