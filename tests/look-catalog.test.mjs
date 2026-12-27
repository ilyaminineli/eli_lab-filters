import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window={};
const context={window,Float32Array,Map,Math,Number,Object,Array,RangeError,TypeError,Error};
for(const path of [
 "../src/utils.js",
 "../src/material-fields.js",
 "../src/material-profiles.js",
 "../src/material-processes.js",
 "../src/looks.js"
]){
 vm.runInNewContext(readFileSync(new URL(path,import.meta.url),"utf8"),context,{filename:path});
}
const {LOOKS,EFFECTS}=window.ELIFiltersCatalog;
const {PROCESS_DEFS,validateMaterialGraph}=window.ELIFiltersMaterialProcesses;

test("every preset uses registered stages from exactly one processing domain",()=>{
 let materialLooks=0,legacyLooks=0;
 for(const look of LOOKS){
  const domains=new Set(look.chain.map(([type])=>EFFECTS[type]?.domain||"legacy"));
  assert.equal(domains.size,1,look.name+" must not mix processing domains");
  for(const [type] of look.chain)assert.ok(EFFECTS[type],look.name+" references unknown stage "+type);
  if(domains.has("material")){
   materialLooks++;
   const stages=look.chain.map(([type,params],index)=>({id:look.id+"-"+index,type,parameters:params}));
   assert.ok(stages.every(node=>PROCESS_DEFS[node.type]),look.name+" contains an unimplemented material process");
   assert.equal(validateMaterialGraph(stages).valid,true,look.name+" has an invalid representation sequence");
  }else legacyLooks++;
 }
 assert.ok(materialLooks>=5);
 assert.ok(legacyLooks>=3);
});

test("material stages expose typed controls and defaults for inspector rendering",()=>{
 for(const [type,definition] of Object.entries(EFFECTS)){
  if(definition.domain!=="material")continue;
  assert.ok(PROCESS_DEFS[type],type+" must have a process evaluator");
  assert.ok(definition.defaults&&typeof definition.defaults==="object",type+" needs defaults");
  assert.ok(definition.controls&&typeof definition.controls==="object",type+" needs inspector controls");
  for(const key of Object.keys(definition.controls))assert.ok(Object.hasOwn(definition.defaults,key),type+" control "+key+" needs a default");
 }
});
