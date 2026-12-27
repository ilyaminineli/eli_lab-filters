(function(global){
const clone=value=>JSON.parse(JSON.stringify(value));
const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
function safeLabel(value,fallback){
 const label=String(value??"").trim().slice(0,96);
 return label||fallback;
}
function hashString(text){
 let hash=2166136261;
 for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}
 return (hash>>>0).toString(16).padStart(8,"0");
}
function fingerprintCanvas(canvas){
 if(!canvas||!Number.isSafeInteger(canvas.width)||!Number.isSafeInteger(canvas.height)||canvas.width<1||canvas.height<1)throw new TypeError("A valid source canvas is required");
 const sampleCanvas=document.createElement("canvas");sampleCanvas.width=96;sampleCanvas.height=96;
 const sampleContext=sampleCanvas.getContext("2d",{willReadFrequently:true});
 sampleContext.drawImage(canvas,0,0,96,96);
 const data=sampleContext.getImageData(0,0,96,96).data;
 // A bounded spatial sample is an identity guard, not a cryptographic checksum.
 // Original dimensions are part of the key; raw source pixels are never persisted.
 const samples=8192,parts=[canvas.width+"x"+canvas.height];
 for(let i=0;i<samples;i++){
  const pixel=Math.floor((i+.5)*96*96/samples),offset=pixel*4;
  parts.push(data[offset]+","+data[offset+1]+","+data[offset+2]+","+data[offset+3]);
 }
 return "sampled-fnv1a-v1:"+hashString(parts.join("|"));
}
function createHistory(source){
 if(!source||!source.fingerprint||!Number.isSafeInteger(source.width)||!Number.isSafeInteger(source.height))throw new TypeError("Source metadata needs fingerprint and dimensions");
 const rootId="source";
 const main={id:"branch-0001",name:"MAIN",rootNodeId:rootId,headNodeId:rootId,createdAt:source.createdAt??null};
 return {
  format:"ELI_MATERIAL_HISTORY",formatVersion:1,revision:0,nextNode:1,nextBranch:2,
  source:{id:"source-"+source.fingerprint,name:safeLabel(source.name,"SOURCE"),fingerprint:source.fingerprint,width:source.width,height:source.height},
  branches:[main],
  nodes:[{id:rootId,kind:"source",label:safeLabel(source.name,"ORIGINAL SOURCE"),parentId:null,branchId:main.id,sourceFingerprint:source.fingerprint,width:source.width,height:source.height,createdAt:source.createdAt??null}],
  activeNodeId:rootId,activeBranchId:main.id
 };
}
function getNode(history,nodeId){
 const node=history.nodes.find(item=>item.id===nodeId);
 if(!node)throw new RangeError("Unknown material-history node: "+nodeId);
 return node;
}
function getBranch(history,branchId){
 const branch=history.branches.find(item=>item.id===branchId);
 if(!branch)throw new RangeError("Unknown material-history branch: "+branchId);
 return branch;
}
function getLineage(history,nodeId=history.activeNodeId){
 const lineage=[],seen=new Set();let node=getNode(history,nodeId);
 while(node){
  if(seen.has(node.id))throw new Error("Cycle detected in material history");
  seen.add(node.id);lineage.push(node);
  node=node.parentId?getNode(history,node.parentId):null;
 }
 return lineage.reverse();
}
function createBranch(history,fromNodeId,name){
 const parent=getNode(history,fromNodeId);
 const id="branch-"+String(history.nextBranch++).padStart(4,"0");
 const branch={id,name:safeLabel(name,"BRANCH "+(history.branches.length)),rootNodeId:parent.id,headNodeId:parent.id,createdAt:null};
 history.branches.push(branch);history.activeBranchId=id;history.activeNodeId=parent.id;history.revision++;
 return clone(branch);
}
function appendArtifact(history,artifact){
 const parentId=artifact.parentId??history.activeNodeId,parent=getNode(history,parentId);
 const branch=getBranch(history,artifact.branchId??history.activeBranchId);
 if(parentId!==history.activeNodeId)throw new Error("Artifact parent must be the active history node");
 if(branch.headNodeId!==parentId)throw new Error("Branch from this historical node before appending a new artifact");
 if(parent.sourceFingerprint!==history.source.fingerprint)throw new Error("Artifact source fingerprint mismatch");
 if(!Array.isArray(artifact.recipe)||artifact.recipe.length===0)throw new TypeError("An artifact needs at least one process in its recipe");
 const recipe=artifact.recipe.map((step,index)=>{
  if(!step||typeof step.type!=="string"||!step.type)throw new TypeError("Recipe step "+index+" has no process type");
  const catalogue=global.ELIFiltersCatalog?.EFFECTS;if(catalogue&&!own(catalogue,step.type))throw new Error("Cannot commit an unregistered process type: "+step.type);
  return {id:String(step.id||"process-"+(index+1)),type:step.type,version:Number(step.version||1),domain:step.domain||"legacy",enabled:step.enabled!==false,seed:step.seed===null||step.seed===undefined?null:Number(step.seed),parameters:clone(step.parameters||{}),profileRefs:clone(step.profileRefs||[])};
 });
 const id="artifact-"+String(history.nextNode++).padStart(5,"0");
 const node={
  id,kind:"artifact",label:safeLabel(artifact.label,"UNTITLED TRANSFER"),
  parentId,branchId:branch.id,sourceFingerprint:history.source.fingerprint,
  width:history.source.width,height:history.source.height,createdAt:artifact.createdAt??null,
  recipe,recipeHash:hashString(JSON.stringify(recipe)),
  outputRepresentation:String(artifact.outputRepresentation||"display-rgb"),engineSeed:Number(artifact.engineSeed??1),
  diagnostics:clone(artifact.diagnostics||[]),
  note:String(artifact.note||"").slice(0,500)
 };
 history.nodes.push(node);branch.headNodeId=id;history.activeNodeId=id;history.activeBranchId=branch.id;history.revision++;
 return clone(node);
}
function validateDocument(document,sourceFingerprint,width,height){
 if(!document||document.format!=="ELI_MATERIAL_HISTORY"||document.formatVersion!==1)throw new TypeError("Unsupported material-history document");
 if(!document.source||document.source.fingerprint!==sourceFingerprint)throw new Error("History belongs to a different source image");
 if(document.source.width!==width||document.source.height!==height)throw new Error("History source dimensions do not match the loaded image");
 if(!Array.isArray(document.nodes)||!Array.isArray(document.branches)||document.nodes.length<1||document.branches.length<1)throw new TypeError("Material history is missing nodes or branches");
 const ids=new Set(),sourceNodes=[],catalogue=global.ELIFiltersCatalog?.EFFECTS||null;
 for(const node of document.nodes){
  if(!node||typeof node.id!=="string"||ids.has(node.id))throw new TypeError("Material history contains an invalid or duplicate node ID");
  ids.add(node.id);
  if(node.kind==="artifact"){
   if(!Array.isArray(node.recipe)||!node.recipe.length)throw new TypeError("Artifact "+node.id+" has no recipe");
   if(!ids.has(node.parentId))throw new Error("Artifact "+node.id+" references a parent that has not appeared yet");
   if(node.sourceFingerprint!==sourceFingerprint)throw new Error("Artifact "+node.id+" belongs to another source");
   for(const step of node.recipe){
    if(!step||typeof step.type!=="string"||!step.type)throw new TypeError("Artifact "+node.id+" contains an invalid process descriptor");
    if(catalogue&&!own(catalogue,step.type))throw new Error("Artifact "+node.id+" uses an unavailable process type: "+step.type);
    if(!step.parameters||typeof step.parameters!=="object"||Array.isArray(step.parameters))throw new TypeError("Artifact "+node.id+" has invalid process parameters");\n    if(step.profileRefs!==undefined&&!Array.isArray(step.profileRefs))throw new TypeError("Artifact "+node.id+" has invalid profile references");\n    for(const ref of step.profileRefs||[])if(!ref||typeof ref.parameter!=="string"||typeof ref.id!=="string"||!ref.snapshot||ref.snapshot.id!==ref.id)throw new TypeError("Artifact "+node.id+" has an invalid profile snapshot");
   }
   if(node.recipeHash&&node.recipeHash!==hashString(JSON.stringify(node.recipe)))throw new Error("Artifact "+node.id+" recipe hash mismatch");
   if(node.engineSeed!==undefined&&!Number.isFinite(Number(node.engineSeed)))throw new TypeError("Artifact "+node.id+" has an invalid engine seed");
   if(node.outputRepresentation!==undefined&&typeof node.outputRepresentation!=="string")throw new TypeError("Artifact "+node.id+" has an invalid output representation");
  }else if(node.kind==="source"){
   sourceNodes.push(node);
   if(node.parentId!==null)throw new Error("Source node must not have a parent");
  }else throw new TypeError("Unknown material-history node kind");
 }
 if(sourceNodes.length!==1||sourceNodes[0].id!=="source"||sourceNodes[0].sourceFingerprint!==sourceFingerprint)throw new Error("Material history must contain exactly one matching source root");
 const branchIds=new Set();
 for(const branch of document.branches){
  if(!branch||typeof branch.id!=="string"||branchIds.has(branch.id))throw new TypeError("Invalid or duplicate branch ID");
  branchIds.add(branch.id);
  if(!ids.has(branch.rootNodeId)||!ids.has(branch.headNodeId))throw new Error("Branch "+branch.id+" references a missing node");
 }
 for(const node of document.nodes)if(node.kind==="artifact"&&!branchIds.has(node.branchId))throw new Error("Artifact "+node.id+" references an unknown branch");
 if(!ids.has(document.activeNodeId)||!branchIds.has(document.activeBranchId))throw new Error("Active material-history selection is invalid");
 const copy=clone(document);
 for(const node of copy.nodes)if(node.kind==="artifact")getLineage(copy,node.id);
 for(const branch of copy.branches){
  const lineage=getLineage(copy,branch.headNodeId);
  if(!lineage.some(node=>node.id===branch.rootNodeId))throw new Error("Branch "+branch.id+" head is not descended from its root");
  if(branch.headNodeId!==branch.rootNodeId&&getNode(copy,branch.headNodeId).branchId!==branch.id)throw new Error("Branch "+branch.id+" head is owned by another branch");
 }
 const maxNode=copy.nodes.reduce((max,node)=>{const match=/^artifact-(\d+)$/.exec(node.id);return match?Math.max(max,Number(match[1])):max;},0);
 const maxBranch=copy.branches.reduce((max,branch)=>{const match=/^branch-(\d+)$/.exec(branch.id);return match?Math.max(max,Number(match[1])):max;},0);
 copy.nextNode=Math.max(Number(copy.nextNode)||1,maxNode+1);
 copy.nextBranch=Math.max(Number(copy.nextBranch)||1,maxBranch+1);
 return copy;
}
function serializeHistory(history){
 // Validate structural consistency before allowing a document to leave the application.
 const copy=clone(history);
 if(!copy.source?.fingerprint||!copy.nodes?.length)throw new TypeError("Cannot export an incomplete material history");
 for(const node of copy.nodes)if(node.kind==="artifact"&&node.recipeHash!==hashString(JSON.stringify(node.recipe)))throw new Error("Recipe hash mismatch for "+node.id);
 return copy;
}
function replayHistory(history,nodeId,sourceCanvas,rendererFactory){
 if(!sourceCanvas||sourceCanvas.width!==history.source.width||sourceCanvas.height!==history.source.height)throw new Error("Loaded source dimensions do not match this material history");
 if(typeof rendererFactory!=="function")throw new TypeError("A renderer factory is required for history replay");
 const lineage=getLineage(history,nodeId);let canvas=sourceCanvas,replayed=[];
 for(const artifact of lineage){
  if(artifact.kind!=="artifact")continue;
  const renderer=rendererFactory();
  renderer.setSource(canvas);renderer.seed=Number(artifact.engineSeed??1);
  const recipe=artifact.recipe.map(step=>{
   const params=clone(step.parameters||{});
   if(step.profileRefs?.length){
    params.__profileSnapshots={};
    for(const ref of step.profileRefs)params.__profileSnapshots[ref.parameter]=clone(ref.snapshot);
   }
   return {id:step.id,type:step.type,enabled:step.enabled!==false,seed:step.seed,params};
  });
  const output=renderer.render(recipe);
  if(!output)throw new Error("History replay returned no output for "+artifact.id);
  canvas=output;replayed.push(artifact.id);
 }
 return {canvas,replayed,lineage:lineage.map(node=>node.id)};
}
function getChildren(history,nodeId){
 return history.nodes.filter(node=>node.parentId===nodeId).map(node=>clone(node));
}
function getBranchForNode(history,nodeId){
 const node=getNode(history,nodeId);
 const branch=history.branches.find(item=>item.id===node.branchId);
 return branch?clone(branch):null;
}
global.ELIFiltersMaterialHistory={fingerprintCanvas,createHistory,getNode,getBranch,getLineage,createBranch,appendArtifact,validateDocument,serializeHistory,getChildren,getBranchForNode,replayHistory};
})(window);
