(function(global){
const {EFFECTS}=window.ELIFiltersCatalog;
const {applyEffect}=window.ELIFiltersEffects;
const {seeded}=window.ELIFiltersUtils;

class RenderEngine{
 constructor(){this.source=null;this.width=1280;this.height=900;this.buffers=[document.createElement("canvas"),document.createElement("canvas")];this.scratch=document.createElement("canvas");this.seed=1;this.lastOutput=null;}
 setSource(canvas){this.source=canvas;this.width=canvas.width;this.height=canvas.height;for(const b of this.buffers){b.width=this.width;b.height=this.height;}this.scratch.width=this.width;this.scratch.height=this.height;this.lastOutput=canvas;}
 render(chain){
  if(!this.source)return null;
  let input=this.source,pass=0;
  for(const node of chain){if(!node.enabled||!EFFECTS[node.type])continue;
   const output=this.buffers[pass%2];if(output===input)throw new Error("Render graph buffer alias detected");
   const ctx=output.getContext("2d",{willReadFrequently:true});ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";ctx.clearRect(0,0,this.width,this.height);ctx.drawImage(input,0,0);
   const params=Object.assign({},EFFECTS[node.type].defaults,node.params||{});\n   applyEffect(node.type,input,output,params,this.scratch,this.seed+(node.seed||pass*97));
   input=output;pass++;
  }
  this.lastOutput=input;return input;
 }
 exportPNG(chain){const output=this.render(chain);return output?output.toDataURL("image/png"):null;}
}
global.ELIFiltersEngine={RenderEngine,seeded};
})(window);
