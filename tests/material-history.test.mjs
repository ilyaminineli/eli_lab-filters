import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window={};
const document={
 createElement(){
  return {
   width:0,height:0,
   getContext(){
    return {
     drawImage(source){this.source=source;},
     getImageData(x,y,width,height){
      const data=new Uint8ClampedArray(width*height*4);
      for(let i=0;i<data.length;i+=4){data[i]=(i/4)%251;data[i+1]=73;data[i+2]=129;data[i+3]=255;}
      return {data};
     }
    };
   }
  };
 }
};
vm.runInNewContext(readFileSync(new URL("../src/material-history.js",import.meta.url),"utf8"),{
 window,document,JSON,Math,Number,Object,Array,Set,String,TypeError,RangeError,Error
});
const H=window.ELIFiltersMaterialHistory;
const source={fingerprint:"sampled-fnv1a-v1:abc12345",name:"Eikyotan source",width:640,height:480};
const recipe=(type,seed=null)=>[{id:"node-"+type,type,version:1,domain:"material",enabled:true,seed,parameters:{strength:.4}}];

test("creates a source root and main branch without storing pixel data",()=>{
 const history=H.createHistory(source);
 assert.equal(history.format,"ELI_MATERIAL_HISTORY");
 assert.equal(history.formatVersion,1);
 assert.equal(history.activeNodeId,"source");
 assert.equal(history.nodes.length,1);
 assert.equal(history.nodes[0].sourceFingerprint,source.fingerprint);
 assert.equal(history.branches[0].headNodeId,"source");
 assert.equal(JSON.stringify(history).includes("Uint8Array"),false);
});

test("appends immutable recipe descriptors and returns ordered lineage",()=>{
 const history=H.createHistory(source);
 const node=H.appendArtifact(history,{
  label:"Negative development",recipe:recipe("film-develop"),
  engineSeed:314,outputRepresentation:"negative-density",
  diagnostics:[{type:"film-develop",valid:true,stats:{nonFiniteValues:0}}]
 });
 assert.equal(node.id,"artifact-00001");
 assert.equal(node.parentId,"source");
 assert.equal(node.engineSeed,314);
 assert.equal(node.recipe[0].seed,null);
 assert.equal(node.recipeHash.length,8);
 assert.deepEqual(Array.from(H.getLineage(history,node.id),item=>item.id),["source",node.id]);
 assert.equal(H.getNode(history,node.id).diagnostics[0].stats.nonFiniteValues,0);
});

test("branches preserve prior history and do not rewrite the original generation",()=>{
 const history=H.createHistory(source);
 const first=H.appendArtifact(history,{label:"First print",recipe:recipe("digital-to-paper",13)});
 const second=H.appendArtifact(history,{label:"First scan",recipe:recipe("scanner-capture",27)});
 const originalHead=history.branches[0].headNodeId;
 const branch=H.createBranch(history,first.id,"Matte-paper variation");
 assert.equal(branch.rootNodeId,first.id);
 assert.equal(history.activeNodeId,first.id);
 const variation=H.appendArtifact(history,{label:"Matte reprint",recipe:recipe("silver-gelatin-print",null)});
 assert.equal(variation.parentId,first.id);
 assert.equal(variation.branchId,branch.id);
 assert.equal(history.branches[0].headNodeId,originalHead);
 assert.equal(history.branches[1].headNodeId,variation.id);
 assert.deepEqual(Array.from(H.getLineage(history,variation.id),item=>item.id),["source",first.id,variation.id]);
 assert.deepEqual(Array.from(H.getLineage(history,second.id),item=>item.id),["source",first.id,second.id]);
});

test("prevents appending onto a non-head historical artifact without forking",()=>{
 const history=H.createHistory(source);
 const first=H.appendArtifact(history,{label:"Generation 1",recipe:recipe("xerox-generation")});
 H.appendArtifact(history,{label:"Generation 2",recipe:recipe("xerox-generation")});
 history.activeNodeId=first.id;
 assert.throws(()=>H.appendArtifact(history,{label:"Bad append",recipe:recipe("scanner-capture")}),/Branch from this historical node/);
});

test("validates source identity and dimensions before importing provenance",()=>{
 const history=H.createHistory(source);
 const document=H.serializeHistory(history);
 assert.equal(H.validateDocument(document,source.fingerprint,640,480).source.name,source.name);
 assert.throws(()=>H.validateDocument(document,"different-fingerprint",640,480),/different source image/);
 assert.throws(()=>H.validateDocument(document,source.fingerprint,1280,720),/dimensions do not match/);
});

test("rejects duplicate IDs, broken parents and cyclic imported histories",()=>{
 const history=H.createHistory(source);
 const duplicate=H.serializeHistory(history);
 duplicate.nodes.push({...duplicate.nodes[0]});
 assert.throws(()=>H.validateDocument(duplicate,source.fingerprint,640,480),/duplicate node ID/);
 const broken=H.serializeHistory(history);
 broken.nodes.push({id:"artifact-x",kind:"artifact",parentId:"missing",branchId:"branch-0001",sourceFingerprint:source.fingerprint,recipe:recipe("film-develop")});
 assert.throws(()=>H.validateDocument(broken,source.fingerprint,640,480),/parent that has not appeared/);
 const cyclic=H.serializeHistory(history);
 cyclic.nodes.push({id:"artifact-a",kind:"artifact",parentId:"artifact-b",branchId:"branch-0001",sourceFingerprint:source.fingerprint,recipe:recipe("film-develop")});
 cyclic.nodes.push({id:"artifact-b",kind:"artifact",parentId:"artifact-a",branchId:"branch-0001",sourceFingerprint:source.fingerprint,recipe:recipe("film-develop")});
 assert.throws(()=>H.validateDocument(cyclic,source.fingerprint,640,480),/parent that has not appeared/);
});

test("history export preserves lineage, branch heads and recipe hashes",()=>{
 const history=H.createHistory(source);
 const first=H.appendArtifact(history,{label:"Negative",recipe:recipe("film-develop",7)});
 H.createBranch(history,first.id,"Xerox study");
 H.appendArtifact(history,{label:"Copy generation 1",recipe:recipe("xerox-generation",19)});
 const exported=H.serializeHistory(history);
 const imported=H.validateDocument(JSON.parse(JSON.stringify(exported)),source.fingerprint,640,480);
 assert.equal(imported.nodes.length,3);
 assert.equal(imported.branches.length,2);
 assert.equal(imported.activeNodeId,"artifact-00002");
 assert.equal(imported.nodes[1].recipeHash,exported.nodes[1].recipeHash);
 assert.deepEqual(Array.from(H.getLineage(imported,imported.activeNodeId),node=>node.id),["source","artifact-00001","artifact-00002"]);
});

test("reports children and branch ownership for genealogy navigation",()=>{
 const history=H.createHistory(source);
 const first=H.appendArtifact(history,{label:"Print",recipe:recipe("digital-to-paper")});
 const branch=H.createBranch(history,first.id,"Scan variant");
 const copy=H.appendArtifact(history,{label:"Scan",recipe:recipe("scanner-capture")});
 assert.equal(H.getChildren(history,first.id).length,1);
 assert.equal(H.getChildren(history,first.id)[0].id,copy.id);
 assert.equal(H.getBranchForNode(history,copy.id).name,branch.name);
});

test("fingerprints are reproducible and include original dimensions",()=>{
 const canvas={width:640,height:480,getContext(){return {drawImage(){},getImageData(){return {data:new Uint8ClampedArray(96*96*4).fill(127)};}};}};
 const first=H.fingerprintCanvas(canvas),second=H.fingerprintCanvas(canvas);
 assert.equal(first,second);
 assert.match(first,/^sampled-fnv1a-v1:/);
 assert.notEqual(H.fingerprintCanvas({...canvas,width:641}),first);
});

test("replays a committed lineage from the immutable source with recorded seeds",()=>{
 const history=H.createHistory(source);
 const first=H.appendArtifact(history,{
  label:"Negative",engineSeed:314,recipe:[
   {id:"film",type:"film-develop",domain:"material",enabled:true,seed:null,parameters:{delta:1}},
   {id:"halation",type:"optical-halation",domain:"material",enabled:true,seed:9,parameters:{delta:2}}
  ]
 });
 const second=H.appendArtifact(history,{
  label:"Print",engineSeed:77,recipe:[
   {id:"paper",type:"silver-gelatin-print",domain:"material",enabled:true,seed:null,parameters:{delta:3}}
  ]
 });
 const root={width:source.width,height:source.height,value:5};
 const replay=H.replayHistory(history,second.id,root,()=>({
  input:null,seed:1,
  setSource(canvas){this.input=canvas;},
  render(nodes){
   let value=this.input.value;
   nodes.forEach((node,index)=>{if(node.enabled!==false)value+=(node.seed??this.seed+index*97)+Number(node.params.delta||0);});
   return {width:source.width,height:source.height,value};
  }
 }));
 assert.equal(replay.canvas.value,5+(314+1)+(9+2)+(77+3));
 assert.deepEqual(Array.from(replay.replayed),[first.id,second.id]);
 assert.deepEqual(Array.from(replay.lineage),["source",first.id,second.id]);
 assert.equal(root.value,5);
});

test("replay refuses a source with different dimensions",()=>{
 const history=H.createHistory(source);
 assert.throws(()=>H.replayHistory(history,"source",{width:1,height:1},()=>({})),/dimensions do not match/);
});

test("profile snapshots survive export and are injected into replayed operators",()=>{
 const history=H.createHistory(source);
 const filmSnapshot={id:"film-custom",version:4,midExposure:.19,gamma:[.7,.8,.9]};
 const paperSnapshot={id:"paper-custom",version:7,whitePoint:[.9,.8,.7],inkSpread:1.22};
 const artifact=H.appendArtifact(history,{
  label:"Calibrated transfer",engineSeed:912,
  recipe:[{id:"film",type:"film-develop",seed:null,parameters:{filmProfile:0},profileRefs:[
   {parameter:"filmProfile",id:filmSnapshot.id,version:filmSnapshot.version,snapshot:filmSnapshot},
   {parameter:"paperProfile",id:paperSnapshot.id,version:paperSnapshot.version,snapshot:paperSnapshot}
  ]}]
 });
 const exported=H.serializeHistory(history);
 const imported=H.validateDocument(JSON.parse(JSON.stringify(exported)),source.fingerprint,640,480);
 let captured=null;
 H.replayHistory(imported,artifact.id,{width:640,height:480,value:1},()=>({
  setSource(value){this.source=value;},
  render(nodes){captured=nodes[0].params.__profileSnapshots;return {width:640,height:480,value:this.source.value};}
 }));
 assert.equal(captured.filmProfile.id,"film-custom");
 assert.equal(captured.filmProfile.version,4);
 assert.equal(captured.paperProfile.id,"paper-custom");
 assert.equal(captured.paperProfile.inkSpread,1.22);
});

test("rejects malformed or changed material profile snapshots",()=>{
 const history=H.createHistory(source);
 const artifact=H.appendArtifact(history,{
  label:"Profiled transfer",recipe:[{id:"film",type:"film-develop",seed:1,parameters:{filmProfile:0},profileRefs:[
   {parameter:"filmProfile",id:"film-v1",version:1,snapshot:{id:"film-v1",version:1}}
  ]}]
 });
 const exported=H.serializeHistory(history);
 exported.nodes.find(node=>node.id===artifact.id).recipe[0].profileRefs[0].snapshot.id="different";
 assert.throws(()=>H.validateDocument(exported,source.fingerprint,640,480),/invalid profile snapshot/);
});
