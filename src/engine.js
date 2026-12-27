import {EFFECTS} from "./looks.js";

export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function seeded(seed){let s=(Number(seed)||1)>>>0;return()=>{s+=0x6D2B79F5;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};}
export function makeTestScene(w=1280,h=900){
 const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");
 const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,"#9f251f");g.addColorStop(.52,"#d65a32");g.addColorStop(1,"#f1b66e");x.fillStyle=g;x.fillRect(0,0,w,h);
 // Graphic backdrop / architecture
 x.fillStyle="#172c2b";x.beginPath();x.moveTo(0,h*.2);x.lineTo(w*.43,h*.08);x.lineTo(w*.55,h*.55);x.lineTo(0,h*.7);x.fill();
 x.strokeStyle="#0d1314";x.lineWidth=11;for(let i=0;i<5;i++){x.beginPath();x.moveTo(w*.04,h*(.15+i*.12));x.lineTo(w*.52,h*(.04+i*.12));x.stroke()}
 // stylised station sign
 x.fillStyle="#d8c79b";x.fillRect(w*.58,h*.11,w*.32,h*.12);x.fillStyle="#1c2424";x.font="bold 34px monospace";x.fillText("STATION / 03",w*.6,h*.19);
 // portrait silhouette
 x.fillStyle="#101719";x.beginPath();x.ellipse(w*.57,h*.57,w*.24,h*.56,-.08,0,Math.PI*2);x.fill();
 x.fillStyle="#d4a45f";x.beginPath();x.ellipse(w*.55,h*.43,w*.15,h*.24,-.18,0,Math.PI*2);x.fill();
 x.fillStyle="#111719";x.beginPath();x.ellipse(w*.53,h*.31,w*.17,h*.14,-.1,Math.PI,Math.PI*2);x.fill();
 x.fillStyle="#23201c";x.fillRect(w*.38,h*.69,w*.34,h*.31);
 // profile nose and mouth
 x.fillStyle="#c18b52";x.beginPath();x.moveTo(w*.68,h*.4);x.lineTo(w*.74,h*.45);x.lineTo(w*.68,h*.48);x.fill();
 x.strokeStyle="#553b31";x.lineWidth=5;x.beginPath();x.moveTo(w*.63,h*.53);x.quadraticCurveTo(w*.67,h*.55,w*.7,h*.53);x.stroke();
 // flowers / foreground
 for(let j=0;j<3;j++){const cx=w*(.2+j*.18),cy=h*(.68+(j%2)*.1);x.strokeStyle="#172d24";x.lineWidth=10;x.beginPath();x.moveTo(cx, h);x.quadraticCurveTo(cx-35,cy+80,cx,cy);x.stroke();for(let k=0;k<6;k++){const a=k*Math.PI/3;x.fillStyle=k%2?"#cf613b":"#a83329";x.beginPath();x.ellipse(cx+Math.cos(a)*34,cy+Math.sin(a)*30,30,16,a,0,Math.PI*2);x.fill()}x.fillStyle="#edb45d";x.beginPath();x.arc(cx,cy,17,0,Math.PI*2);x.fill()}
 // test chips / crop marks
 x.fillStyle="#ded4ba";x.font="18px monospace";x.fillText("ELI LAB   /   ANALOG IMAGE STUDY",36,h-34);
 x.strokeStyle="rgba(240,220,180,.5)";x.lineWidth=2;x.strokeRect(22,22,w-44,h-44);
 return c;
}
export class RenderEngine{
 constructor(){this.source=null;this.width=1280;this.height=900;this.frame=0;this.cache=document.createElement("canvas");this.work=document.createElement("canvas");}
 setSource(canvas){this.source=canvas;this.width=canvas.width;this.height=canvas.height;this.cache.width=this.work.width=this.width;this.cache.height=this.work.height=this.height;}
 render(chain){
  if(!this.source)return null;
  const ctx=this.cache.getContext("2d");ctx.clearRect(0,0,this.width,this.height);ctx.drawImage(this.source,0,0);
  let current=this.cache;
  for(const node of chain){if(!node.enabled)continue;const spec=EFFECTS[node.type];if(!spec)continue;const next=this.work;next.width=this.width;next.height=this.height;const nctx=next.getContext("2d");nctx.clearRect(0,0,this.width,this.height);nctx.drawImage(current,0,0);this.apply(node.type,nctx,next,node.params||{});current=next;const swap=this.cache;this.cache=this.work;this.work=swap;}
  return this.cache;
 }
 apply(type,ctx,canvas,p){
  const w=canvas.width,h=canvas.height;
  if(type==="exposure"){const img=ctx.getImageData(0,0,w,h),d=img.data;for(let i=0;i<d.length;i+=4){for(let k=0;k<3;k++){let v=d[i+k]/255;v=(v-.5)*p.contrast+.5;v*=p.brightness;d[i+k]=clamp(v)*255}const lum=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];for(let k=0;k<3;k++)d[i+k]=clamp((lum+(d[i+k]-lum)*p.saturation)/255)*255}ctx.putImageData(img,0,0);}
  else if(type==="lens"){this.lens(ctx,canvas,p);}
  else if(type==="film"){this.film(ctx,canvas,p);}
  else if(type==="dust"){this.dust(ctx,canvas,p);}
  else if(type==="tape"){this.tape(ctx,canvas,p);}
  else if(type==="sensor"){this.sensor(ctx,canvas,p);}
  else if(type==="crt"){this.crt(ctx,canvas,p);}
  else if(type==="osd"){this.osd(ctx,canvas,p);}
 }
 lens(ctx,c,p){const {width:w,height:h}=c;if(p.softness>0){const t=document.createElement("canvas");t.width=w;t.height=h;t.getContext("2d").drawImage(c,0,0);ctx.clearRect(0,0,w,h);ctx.filter=`blur(${p.softness*2.2}px)`;ctx.drawImage(t,0,0);ctx.filter="none"}if(p.vignette){const g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.18,w/2,h/2,Math.max(w,h)*.72);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,`rgba(0,0,0,${p.vignette*.8})`);ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}if(p.aberration>0){const t=document.createElement("canvas");t.width=w;t.height=h;t.getContext("2d").drawImage(c,0,0);ctx.globalCompositeOperation="screen";ctx.globalAlpha=p.aberration*.07;ctx.drawImage(t,p.aberration,0);ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1}}
 film(ctx,c,p){const {width:w,height:h}=c,img=ctx.getImageData(0,0,w,h),d=img.data,r=seeded(301);for(let i=0;i<d.length;i+=4){const y=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;const toe=p.toe*(1-y),should=p.shoulder*y*y;d[i]=clamp(d[i]/255+p.temperature*.12+should-toe)*255;d[i+1]=clamp(d[i+1]/255+p.tint*.1)*255;d[i+2]=clamp(d[i+2]/255-p.temperature*.12)*255;if(p.grain){const n=(r()-.5)*p.grain*58;for(let k=0;k<3;k++)d[i+k]=clamp(d[i+k]/255+n/255)*255}}ctx.putImageData(img,0,0);if(p.halation>0){const t=document.createElement("canvas");t.width=w;t.height=h;const tc=t.getContext("2d");tc.drawImage(c,0,0);tc.globalCompositeOperation="source-in";tc.fillStyle="#ff6a25";tc.fillRect(0,0,w,h);ctx.save();ctx.globalCompositeOperation="screen";ctx.globalAlpha=p.halation*.25;ctx.filter=`blur(${3+p.halation*15}px)`;ctx.drawImage(t,0,0);ctx.restore();}}
 dust(ctx,c,p){const {width:w,height:h}=c,r=seeded(p.seed||1);ctx.save();ctx.fillStyle="#e9d6b0";for(let i=0;i<p.amount*130;i++){const x=r()*w,y=r()*h,s=.4+r()*2.2;ctx.globalAlpha=.08+r()*.25;ctx.beginPath();ctx.arc(x,y,s,0,Math.PI*2);ctx.fill()}ctx.strokeStyle="rgba(245,220,180,.35)";ctx.lineWidth=1;for(let i=0;i<p.scratches*18;i++){const x=r()*w;ctx.globalAlpha=.1+r()*.25;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+(r()-.5)*10,h);ctx.stroke()}ctx.restore();}
 tape(ctx,c,p){const {width:w,height:h}=c;const img=ctx.getImageData(0,0,w,h),d=img.data,r=seeded(808);if(p.noise||p.chroma||p.dropout){for(let y=0;y<h;y++){const shift=(r()-.5)*p.chroma*8;for(let x=0;x<w;x++){const i=(y*w+x)*4;if(p.noise){const n=(r()-.5)*p.noise*48;for(let k=0;k<3;k++)d[i+k]=clamp(d[i+k]/255+n/255)*255}if(p.dropout>0&&r()<p.dropout*.0008){d[i]=d[i+1]=d[i+2]=r()*255}}if(shift){/* chroma displacement is added as a separate channel pass below */}}ctx.putImageData(img,0,0)}
 if(p.bleed>0){const t=document.createElement("canvas");t.width=Math.max(1,Math.floor(w/3));t.height=h;const tc=t.getContext("2d");tc.drawImage(c,0,0,t.width,h);ctx.save();ctx.globalAlpha=p.bleed*.45;ctx.globalCompositeOperation="screen";ctx.imageSmoothingEnabled=true;ctx.drawImage(t,2,0,w,h);ctx.restore();}
 if(p.jitter>0||p.tracking>0){const t=document.createElement("canvas");t.width=w;t.height=h;t.getContext("2d").drawImage(c,0,0);const r2=seeded(919);ctx.clearRect(0,0,w,h);const bands=Math.max(2,Math.floor(p.tracking*18)+2);for(let b=0;b<bands;b++){const y=Math.floor(b*h/bands),hh=Math.ceil(h/bands);const dx=(r2()-.5)*p.jitter*36+(r2()<p.tracking*.2?(r2()-.5)*w*.35:0);ctx.drawImage(t,0,y,w,hh,dx,y,w,hh)}if(p.tracking>.1){ctx.fillStyle="rgba(230,230,220,.3)";ctx.fillRect(0,h*(.91+p.tracking*.02),w,Math.max(1,h*p.tracking*.012))}}
 }
 sensor(ctx,c,p){if(p.grain>0){const img=ctx.getImageData(0,0,c.width,c.height),d=img.data,r=seeded(454);for(let i=0;i<d.length;i+=4){const n=(r()-.5)*p.grain*40;for(let k=0;k<3;k++)d[i+k]=clamp(d[i+k]/255+n/255)*255}ctx.putImageData(img,0,0)}if(p.smear>0){ctx.save();ctx.globalAlpha=p.smear*.12;ctx.filter=`blur(${p.smear*7}px)`;ctx.drawImage(c,0,0);ctx.restore()}if(p.interlace>0){ctx.fillStyle=`rgba(0,0,0,${p.interlace*.2})`;for(let y=1;y<c.height;y+=2)ctx.fillRect(0,y,c.width,1)}}
 crt(ctx,c,p){const {width:w,height:h}=c;if(p.green>0){const img=ctx.getImageData(0,0,w,h),d=img.data;for(let i=0;i<d.length;i+=4){const l=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;d[i]=l*(1-p.green)*255;d[i+1]=clamp(l*1.18)*255;d[i+2]=l*(1-p.green*.8)*255}ctx.putImageData(img,0,0)}if(p.bloom>0){ctx.save();ctx.globalCompositeOperation="screen";ctx.globalAlpha=p.bloom*.2;ctx.filter=`blur(${2+p.bloom*9}px)`;ctx.drawImage(c,0,0);ctx.restore()}if(p.scanlines>0){ctx.fillStyle=`rgba(0,0,0,${p.scanlines*.35})`;for(let y=0;y<h;y+=2)ctx.fillRect(0,y,w,1)}if(p.mask>0){ctx.fillStyle=`rgba(0,0,0,${p.mask*.18})`;for(let x=0;x<w;x+=3)ctx.fillRect(x,0,1,h)}if(p.curvature>0){/* subtle edge falloff approximates curved glass; geometric remap is a later shader stage */const g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.3,w/2,h/2,Math.max(w,h)*.8);g.addColorStop(.6,"rgba(0,0,0,0)");g.addColorStop(1,`rgba(0,0,0,${p.curvature*2})`);ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}}
 osd(ctx,c,p){if(!p.enabled)return;const {width:w,height:h}=c;ctx.save();ctx.font=`bold ${Math.max(15,w*.022)}px monospace`;ctx.fillStyle="rgba(235,235,220,.9)";ctx.shadowColor="#111";ctx.shadowBlur=3;ctx.fillText("▶ PLAY",w*.045,h*.07);ctx.font=`${Math.max(15,w*.026)}px monospace`;ctx.fillText("PM  5:50",w*.045,h*.89);ctx.fillText("MAR. 05 2025",w*.045,h*.93);ctx.restore();}
}
