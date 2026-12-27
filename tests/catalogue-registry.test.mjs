import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const window={};
const context={window,Math,Object,Array,String,Error};
for(const path of ["../src/looks.js","../src/filter-registry.js"]){
 vm.runInNewContext(readFileSync(new URL(path,import.meta.url),"utf8"),context,{filename:path});
}
const {EFFECTS,LOOKS}=window.ELIFiltersCatalog;
const registry=window.ELIFiltersRegistry;

test("registry covers every existing effect ID without renaming compatibility keys",()=>{
 const report=registry.validate();
 assert.equal(report.valid,true,report.errors.join("\n"));
 assert.equal(registry.entries.length,Object.keys(EFFECTS).length);
 for(const id of Object.keys(EFFECTS)){
  assert.equal(registry.get(id).compatibilityId,id);
  assert.ok(EFFECTS[id].defaults);
  assert.ok(EFFECTS[id].controls);
 }
});

test("typed material operators, image effects and utility overlays are separated",()=>{
 for(const [id,spec] of Object.entries(EFFECTS)){
  const entry=registry.get(id);
  if(spec.domain==="material")assert.equal(entry.domain,"material",id);
  else if(id==="osd")assert.equal(entry.domain,"utility");
  else assert.equal(entry.domain,"imageEffect",id);
 }
 assert.ok(registry.groups.find(group=>group.domain==="material").entries.length>0);
 assert.ok(registry.groups.find(group=>group.domain==="imageEffect").entries.length>0);
 assert.ok(registry.groups.find(group=>group.domain==="utility").entries.some(entry=>entry.id==="osd"));
});

test("legacy optical duplicates retain their IDs and point to typed canonical concepts",()=>{
 assert.equal(registry.get("halation").canonicalId,"optical-halation");
 assert.equal(registry.get("diffusion").canonicalId,"crisp-diffusion");
 assert.ok(EFFECTS.halation&&EFFECTS.diffusion);
 assert.ok(EFFECTS["optical-halation"]&&EFFECTS["crisp-diffusion"]);
});

test("all built-in look recipes still resolve every stage through the unchanged effect catalogue",()=>{
 for(const look of LOOKS)for(const [id] of look.chain)assert.ok(EFFECTS[id],"Unresolved "+look.id+" stage "+id);
});
