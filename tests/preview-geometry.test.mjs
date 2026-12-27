import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window={};
vm.runInNewContext(readFileSync(new URL("../src/preview-geometry.js",import.meta.url),"utf8"),{window,Math,Number,RangeError});
const G=window.ELIFiltersPreviewGeometry;

test("contain viewport matches the true displayed bounds for letterboxed images",()=>{
 const rect=G.containRect(1200,600,3000,1000);
 assert.equal(rect.width,1200);
 assert.equal(rect.height,400);
 assert.equal(rect.left,0);
 assert.equal(rect.top,100);
 const portrait=G.containRect(1200,600,1000,3000);
 assert.equal(portrait.width,200);
 assert.equal(portrait.height,600);
 assert.equal(portrait.left,500);
 assert.equal(portrait.top,0);
});

test("wipe pointer mapping ignores letterbox margins and clamps to the image",()=>{
 const rect=G.containRect(1200,600,3000,1000);
 assert.equal(G.percentFromClientX(90,100,rect),0);
 assert.equal(G.percentFromClientX(700,100,rect),50);
 assert.equal(G.percentFromClientX(1300,100,rect),100);
 assert.equal(G.percentFromClientX(700,100,{left:0,top:0,width:1000,height:500}),60);
 assert.equal(G.percentFromClientX(1300,100,rect),100);
});

test("wipe handle coordinates round-trip against the contained image, not frame bounds",()=>{
 const rect=G.containRect(1200,600,1000,3000);
 for(const percent of [0,12.5,42,50,87.5,100]){
  const client=G.clientXFromPercent(240,rect,percent);
  assert.ok(Math.abs(G.percentFromClientX(client,240,rect)-percent)<1e-9);
 }
});

test("rejects invalid viewport and source geometry",()=>{
 assert.throws(()=>G.containRect(0,600,100,100),/positive finite/);
 assert.throws(()=>G.containRect(1200,600,0,100),/positive finite/);
});
