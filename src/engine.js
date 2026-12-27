(function(global){
const {EFFECTS}=window.ELIFiltersCatalog;
const {applyEffect}=window.ELIFiltersEffects;
const {seeded}=window.ELIFiltersUtils;
const Material=window.ELIFiltersMaterialProcesses;
class RenderEngine{
 constructor(){
  this.source=null;this.width=1280;this.height=900;
  this.buffers=[document.createElement("canvas"),document.createElement("canvas")];
  this.scratch=document.createElement("canvas");this.seed=1;this.lastOutput=null;
  this.lastMaterialState=null;this.lastMaterialDiagnostics=[];this.lastRenderError=null;
 }
 setSource(canvas){
  this.source=canvas;this.width=canvas.width;this.height=canvas.height;
  for(const b of this.buffers){b.width=this.width;b.height=this.height;}
  this.scratch.width=this.width;this.scratch.height=this.height;this.lastOutput=canvas;
  this.lastMaterialState=null;this.lastMaterialDiagnostics=[];this.lastRenderError=null;
 }
 render(chain){
  if(!this.source)return null;
  let input=this.source,pass=0,materialState=null;
  this.lastMaterialState=null;this.lastMaterialDiagnostics=[];this.lastRenderError=null;
  const flushMaterial=()=>{
   if(!materialState)return;
   input=Material.renderMaterialState(materialState);
   this.lastMaterialState=materialState;
   this.lastMaterialDiagnostics=materialState.diagnostics.slice();
   materialState=null;
  };
  for(const node of chain){
   const migrated=window.ELIFiltersRegistry?.migrateNode(node)||node;
   const spec=EFFECTS[migrated.type];
   if(!node.enabled||!spec)continue;
   const params=Object.assign({},spec.defaults,migrated.params||{});
   if(spec.domain==="material"){
    if(!materialState)materialState=Material.createStateFromCanvas(input,{retainAllFields:false,microscopeMaxSide:384});
    try{Material.applyMaterialProcess(materialState,Object.assign({},migrated,{parameters:params,seed:node.seed??this.seed+pass*97}));}
    catch(error){
     this.lastMaterialState=materialState;this.lastMaterialDiagnostics=materialState.diagnostics.slice();
     this.lastRenderError={nodeId:node.id,type:node.type,message:error.message};
     throw error;
    }
    pass++;continue;
   }
   flushMaterial();
   const output=this.buffers[pass%2];
   if(output===input)throw new Error("Render graph buffer alias detected");
   const ctx=output.getContext("2d",{willReadFrequently:true});
   ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";
   ctx.clearRect(0,0,this.width,this.height);ctx.drawImage(input,0,0);
   applyEffect(migrated.type,input,output,params,this.scratch,this.seed+(node.seed||pass*97));
   input=output;pass++;
  }
  flushMaterial();
  this.lastOutput=input;return input;
 }
 inspect(){return {diagnostics:this.lastMaterialDiagnostics,state:this.lastMaterialState,error:this.lastRenderError};}
 exportPNG(chain){const output=this.render(chain);return output?output.toDataURL("image/png"):null;}
}
global.ELIFiltersEngine={RenderEngine,seeded};
})(window);
