(function(global){
const {clamp,seeded}=window.ELIFiltersUtils;
const {FILM_STOCKS,LENS_PROFILES,VIDEO_STANDARDS,CRT_PROFILES,CRT_MASKS}=window.ELIFiltersProfiles;
function getPixels(ctx,c){return ctx.getImageData(0,0,c.width,c.height);}
function sample(data,w,h,x,y,k){
 x=clamp(x,0,w-1);y=clamp(y,0,h-1);
 const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),fx=x-x0,fy=y-y0;
 const i00=(y0*w+x0)*4+k,i10=(y0*w+x1)*4+k,i01=(y1*w+x0)*4+k,i11=(y1*w+x1)*4+k;
 return(data[i00]*(1-fx)+data[i10]*fx)*(1-fy)+(data[i01]*(1-fx)+data[i11]*fx)*fy;
}
function copyToScratch(source,scratch){
 if(source===scratch)throw new Error("Scratch buffer cannot alias source");
 scratch.width=source.width;scratch.height=source.height;
 const s=scratch.getContext("2d",{willReadFrequently:true});s.clearRect(0,0,scratch.width,scratch.height);s.drawImage(source,0,0);return s;
}
function exposure(ctx,c,p){
 const im=getPixels(ctx,c),d=im.data;
 for(let i=0;i<d.length;i+=4){
  let r=clamp(((d[i]/255-.5)*p.contrast+.5)*p.brightness),g=clamp(((d[i+1]/255-.5)*p.contrast+.5)*p.brightness),b=clamp(((d[i+2]/255-.5)*p.contrast+.5)*p.brightness),l=.2126*r+.7152*g+.0722*b;
  d[i]=clamp(l+(r-l)*p.saturation)*255;d[i+1]=clamp(l+(g-l)*p.saturation)*255;d[i+2]=clamp(l+(b-l)*p.saturation)*255;
 }
 ctx.putImageData(im,0,0);
}
function anamorphicStreak(ctx,c,scratch,intensity){
 if(intensity<=0)return;
 const s=copyToScratch(c,scratch),im=s.getImageData(0,0,c.width,c.height),d=im.data;
 for(let i=0;i<d.length;i+=4){
  const lum=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;
  const a=clamp((lum-.72)/.28);
  d[i]=255;d[i+1]=Math.round(190+45*lum);d[i+2]=Math.round(145+100*lum);d[i+3]=Math.round(a*220);
 }
 s.putImageData(im,0,0);
 ctx.save();ctx.globalCompositeOperation="screen";ctx.globalAlpha=intensity*.34;ctx.filter="blur(2px)";
 ctx.drawImage(scratch,0,c.height*.475,c.width,c.height*.05);ctx.restore();
}
function lens(ctx,source,c,p,scratch){
 const w=c.width,h=c.height,src=getPixels(ctx,source).data,dst=ctx.createImageData(w,h),out=dst.data;
 const profile=LENS_PROFILES[Math.round(p.profile)||0]||LENS_PROFILES[0];
 const dist=p.distortion+profile.distortion,chrom=p.chromatic*profile.chromatic;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const nx=(x/(w-1)-.5)*2,ny=(y/(h-1)-.5)*2,r2=nx*nx+ny*ny,r=Math.sqrt(r2);
  const angle=Math.atan2(ny,nx)+profile.swirl*r2*.35,rad=r*(1+dist*r2);
  const wx=Math.cos(angle)*rad,wy=Math.sin(angle)*rad,sx=(wx*.5+.5)*(w-1),sy=(wy*.5+.5)*(h-1);
  const offset=(chrom+profile.coma*r2)*r*.78,i=(y*w+x)*4;
  out[i]=sample(src,w,h,sx+nx*offset,sy+ny*offset,0);
  out[i+1]=sample(src,w,h,sx,sy,1);
  out[i+2]=sample(src,w,h,sx-nx*offset,sy-ny*offset,2);
  out[i+3]=255;
 }
 ctx.putImageData(dst,0,0);
 const vignette=p.vignette*profile.vignette;
 if(vignette>0){
  const g=ctx.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.14,w*.5,h*.5,Math.max(w,h)*.72);
  g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,"+(vignette*.82)+")");
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 }
 if(p.softness>0){
  copyToScratch(c,scratch);ctx.save();ctx.globalAlpha=p.softness*.28;ctx.filter="blur("+(1+p.softness*3)+"px)";ctx.drawImage(scratch,0,0);ctx.restore();
 }
 anamorphicStreak(ctx,c,scratch,profile.streak);
}
function glow(ctx,source,c,scratch,threshold,intensity,radius,color){
 if(intensity<=0)return;
 const s=copyToScratch(source,scratch),im=s.getImageData(0,0,c.width,c.height),d=im.data;
 for(let i=0;i<d.length;i+=4){
  const l=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255,a=clamp((l-threshold)/Math.max(.01,1-threshold));
  d[i]=255;d[i+1]=Math.round(100+(1-color/90)*70);d[i+2]=Math.round(35+color);d[i+3]=Math.round(a*255);
 }
 s.putImageData(im,0,0);
 ctx.save();ctx.globalCompositeOperation="screen";ctx.globalAlpha=intensity;ctx.filter="blur("+(2+radius*24)+"px)";ctx.drawImage(scratch,0,0);ctx.restore();
}
function film(ctx,source,c,scratch,p,seed){
 const im=getPixels(ctx,c),d=im.data,rng=seeded(seed),w=c.width,h=c.height;
 const stock=FILM_STOCKS[Math.round(p.stock)||0]||FILM_STOCKS[0];
 const cell=1+Math.round(p.grainSize*5),cols=Math.ceil(w/cell),noise=new Float32Array(cols*Math.ceil(h/cell));
 for(let i=0;i<noise.length;i++)noise[i]=(rng()-.5)*p.grain*68;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,l=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255,n=noise[Math.floor(y/cell)*cols+Math.floor(x/cell)],fine=(rng()-.5)*p.grain*18;
  const toe=p.toe*(1-l)*(1-l),shoulder=p.shoulder*l*l,cross=p.crossProcess;
  const grainBase=(n+fine)/255,chroma=(rng()-.5)*p.chromaGrain*34;
  const input=[d[i]/255,d[i+1]/255,d[i+2]/255],curve=[],out=[];
  for(let k=0;k<3;k++){
   const crossover=stock.shadow[k]*(1-l)*(1-l)+stock.mid[k]*4*l*(1-l)+stock.highlight[k]*l*l;
   let v=.5+(input[k]+crossover-.5)*stock.contrast;
   v+=k===0?shoulder-toe+p.temperature*.13:k===1?p.tint*.1:-shoulder*.3-toe*.25-p.temperature*.13;
   if(k===0)v+=cross*(l-.5)*.12;
   if(k===2)v-=cross*(l-.5)*.1;
   curve[k]=clamp(v);
  }
  const curveLuma=.2126*curve[0]+.7152*curve[1]+.0722*curve[2];
  for(let k=0;k<3;k++){
   const grainNoise=grainBase*stock.grain[k]+(k===0?chroma/255:k===2?-chroma/255:0);
   const chromaAdjusted=curveLuma+(curve[k]-curveLuma)*stock.saturation*(1+cross*.12);
   out[k]=clamp(chromaAdjusted*(1-p.fade)+p.fade*.48+grainNoise);
  }
  d[i]=out[0]*255;d[i+1]=out[1]*255;d[i+2]=out[2]*255;
 }
 ctx.putImageData(im,0,0);
 halation(ctx,c,{threshold:.66,strength:p.halation*.52*stock.halation,radius:13,warmth:.78},seed);
}
const effectCanvasPool=new Map();
function pooledCanvas(key,width,height){
 let canvas=effectCanvasPool.get(key);
 if(!canvas){canvas=document.createElement("canvas");effectCanvasPool.set(key,canvas);}
 if(canvas.width!==width)canvas.width=width;
 if(canvas.height!==height)canvas.height=height;
 return canvas;
}
function halation(ctx,c,p,seed=1){
 const strength=clamp(p.strength??0);
 if(strength<=0)return;
 const w=c.width,h=c.height,scale=Math.min(1,768/Math.max(w,h));
 const mw=Math.max(1,Math.round(w*scale)),mh=Math.max(1,Math.round(h*scale));
 const mask=pooledCanvas("halation-mask",mw,mh),mctx=mask.getContext("2d",{willReadFrequently:true});
 mctx.clearRect(0,0,mw,mh);mctx.drawImage(c,0,0,mw,mh);
 const image=mctx.getImageData(0,0,mw,mh),d=image.data,threshold=clamp(p.threshold??.58,.05,.99),warmth=clamp(p.warmth??.72);
 for(let i=0;i<d.length;i+=4){
  const l=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;
  const knee=clamp((l-threshold)/Math.max(.01,1-threshold));
  const soft=knee*knee*(3-2*knee);
  d[i]=255;d[i+1]=Math.round(104+warmth*94);d[i+2]=Math.round(32+(1-warmth)*104);
  d[i+3]=Math.round(Math.pow(soft,1.28)*255);
 }
 mctx.putImageData(image,0,0);
 const radius=Math.max(.5,Number(p.radius)||12);
 const passes=[
  {blur:Math.max(.55,radius*.16),alpha:.34},
  {blur:Math.max(1,radius*.62),alpha:.5},
  {blur:Math.max(2,radius*1.85),alpha:.28}
 ];
 ctx.save();ctx.globalCompositeOperation="screen";
 for(const pass of passes){
  ctx.globalAlpha=strength*pass.alpha;
  ctx.filter="blur("+pass.blur+"px)";
  ctx.drawImage(mask,0,0,w,h);
 }
 ctx.restore();ctx.filter="none";
}
function diffusion(ctx,source,c,p){
 const w=c.width,h=c.height,radius=Math.max(.25,Number(p.radius)||1.5);
 const blurCanvas=pooledCanvas("diffusion-blur",w,h),bctx=blurCanvas.getContext("2d",{willReadFrequently:true});
 bctx.clearRect(0,0,w,h);bctx.save();bctx.filter="blur("+radius+"px)";bctx.drawImage(source,0,0);bctx.restore();
 const softness=clamp(p.softness??.1),clarity=clamp(p.clarity??.08);
 if(softness===0&&clarity===0)return;
 const original=source.getContext("2d",{willReadFrequently:true}).getImageData(0,0,w,h);
 const blurred=bctx.getImageData(0,0,w,h),out=ctx.createImageData(w,h),a=original.data,b=blurred.data,d=out.data;
 for(let i=0;i<d.length;i+=4){
  const protect=1-clamp(p.highlightProtect??.25)*Math.max(0,(.2126*a[i]+.7152*a[i+1]+.0722*a[i+2])/255-.72)*2;
  for(let k=0;k<3;k++){
   const soft=softness*protect,detail=clarity;
   d[i+k]=clamp((a[i+k]+(b[i+k]-a[i+k])*soft+(a[i+k]-b[i+k])*detail)/255)*255;
  }
  d[i+3]=a[i+3];
 }
 ctx.putImageData(out,0,0);
}
function noiseField(grid,width,height,x,y){
 if(!grid||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||!Number.isFinite(x)||!Number.isFinite(y))return 0;
 const gx=clamp(x/width,0,1)*(grid.width-1),gy=clamp(y/height,0,1)*(grid.height-1),x0=Math.floor(gx),y0=Math.floor(gy),x1=Math.min(grid.width-1,x0+1),y1=Math.min(grid.height-1,y0+1),fx=gx-x0,fy=gy-y0;
 const a=grid.data[y0*grid.width+x0]*(1-fx)+grid.data[y0*grid.width+x1]*fx;
 const b=grid.data[y1*grid.width+x0]*(1-fx)+grid.data[y1*grid.width+x1]*fx;
 return a*(1-fy)+b*fy;
}
function grime(ctx,c,p,seed){
 const w=c.width,h=c.height,area=w*h,rng=seeded((Number(p.seed)||1)+seed+1901);
 const image=getPixels(ctx,c),d=image.data;
 const gw=Math.max(12,Math.min(72,Math.round(w/24))),gh=Math.max(10,Math.min(54,Math.round(h/24)));
 const grid={width:gw,height:gh,data:new Float32Array(gw*gh)};
 for(let i=0;i<grid.data.length;i++)grid.data[i]=rng()*2-1;
 const fine=clamp(p.fineNoise??.18)*24*clamp(p.strength??.5);
 const mottle=clamp(p.mottle??.35)*17*clamp(p.strength??.5);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,field=noiseField(grid,w,h,x,y),n=(rng()-.5)*fine+field*mottle;
  if(!Number.isFinite(n))throw new Error("Surface grime generated a non-finite field sample at "+x+","+y);
  for(let k=0;k<3;k++)d[i+k]=clamp(d[i+k]/255+n/255)*255;
 }
 ctx.putImageData(image,0,0);
 const strength=clamp(p.strength??.5);
 if(strength<=0)return;
 ctx.save();
 const smudges=Math.floor(clamp(p.smudges??.2)*26*strength);
 for(let i=0;i<smudges;i++){
  const x=rng()*w,y=rng()*h,r=12+rng()*Math.max(18,Math.min(w,h)*.15);
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  const alpha=(.025+rng()*.075)*strength;
  g.addColorStop(0,"rgba(12,11,10,"+alpha+")");g.addColorStop(.5,"rgba(20,18,16,"+(alpha*.35)+")");g.addColorStop(1,"rgba(20,18,16,0)");
  ctx.globalCompositeOperation="multiply";ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 }
 ctx.globalCompositeOperation="source-over";
 const dust=Math.floor(clamp(p.dust??.25)*Math.min(2200,Math.max(100,area/760))*strength);
 for(let i=0;i<dust;i++){
  const x=rng()*w,y=rng()*h,size=.35+rng()*2.2*(.4+strength),white=rng()>.62;
  ctx.globalAlpha=(.12+rng()*.38)*strength;
  ctx.fillStyle=white?"#f5eee0":"#080808";ctx.beginPath();ctx.ellipse(x,y,size,size*(.45+rng()),rng()*Math.PI,0,Math.PI*2);ctx.fill();
 }
 const fibers=Math.floor(clamp(p.fibers??.12)*Math.min(320,area/5000)*strength);
 ctx.lineWidth=.45+rng()*.8;ctx.strokeStyle="#e8e1d3";
 for(let i=0;i<fibers;i++){const x=rng()*w,y=rng()*h,len=2+rng()*Math.min(34,w*.025);ctx.globalAlpha=(.08+rng()*.2)*strength;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+(rng()-.5)*len,y+len*.35,x+(rng()-.5)*len,y+len);ctx.stroke();}
 const scratches=Math.floor(clamp(p.scratches??.1)*36*strength);
 for(let i=0;i<scratches;i++){
  const x=rng()*w,y=rng()*h,len=h*(.025+rng()*.42),dx=(rng()-.5)*w*.012;
  ctx.globalAlpha=(.12+rng()*.28)*strength;ctx.strokeStyle=rng()>.5?"#eee5d2":"#080808";ctx.lineWidth=.4+rng()*1.25;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+len);ctx.stroke();
 }
 ctx.globalAlpha=1;
 const edge=clamp(p.edgeWear??.15);
 if(edge>0){
  const g=ctx.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.28,w*.5,h*.5,Math.max(w,h)*.76);
  g.addColorStop(.52,"rgba(0,0,0,0)");g.addColorStop(.83,"rgba(13,12,11,"+(edge*.055)+")");g.addColorStop(1,"rgba(13,12,11,"+(edge*.27)+")");
  ctx.globalCompositeOperation="multiply";ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 }
 ctx.restore();
}
function xerox(ctx,c,p,seed){
 const w=c.width,h=c.height,source=getPixels(ctx,c),d=source.data,out=ctx.createImageData(w,h),o=out.data,rng=seeded(seed+311);
 const threshold=clamp(p.threshold??.53),contrast=Math.max(.1,p.contrast??1.6),posterize=clamp(p.posterize??.7),edgeInk=clamp(p.edgeInk??.5),halftone=clamp(p.halftone??.12),paperTint=clamp(p.paperTint??.5),inkDensity=clamp(p.inkDensity??.9);
 const paper=[244-9*paperTint,243-13*paperTint,237-18*paperTint],ink=[12+20*(1-inkDensity),13+18*(1-inkDensity),14+15*(1-inkDensity)];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,lum=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
  const right=(y*w+Math.min(w-1,x+1))*4,down=(Math.min(h-1,y+1)*w+x)*4;
  const edge=Math.min(1,(Math.abs(lum-(.2126*d[right]+.7152*d[right+1]+.0722*d[right+2]))+Math.abs(lum-(.2126*d[down]+.7152*d[down+1]+.0722*d[down+2])))/72);
  const v=clamp(((lum/255-.5)*contrast+.5)),binary=v>=threshold?1:.025;
  let tone=v*(1-posterize)+binary*posterize;
  const screen=(Math.sin(x*.82)*Math.sin(y*.82)+1)*.5;
  tone=clamp(tone-(screen-.5)*halftone*.42-edge*edgeInk*.68+(rng()-.5)*.018);
  for(let k=0;k<3;k++)o[i+k]=clamp((ink[k]+(paper[k]-ink[k])*tone)/255)*255;
  o[i+3]=d[i+3];
 }
 ctx.putImageData(out,0,0);
}
function lightLeak(ctx,c,p){
 if(p.amount<=0)return;
 const x=c.width*p.x,y=c.height*p.y,r=Math.max(c.width,c.height)*p.size,g=ctx.createRadialGradient(x,y,0,x,y,r),h=p.hue;
 g.addColorStop(0,"hsla("+h+",95%,68%,"+(p.amount*.56)+")");
 g.addColorStop(Math.max(.05,p.softness*.48),"hsla("+(h+15)+",90%,52%,"+(p.amount*.3)+")");
 g.addColorStop(1,"hsla("+(h+35)+",95%,35%,0)");
 ctx.save();ctx.globalCompositeOperation="screen";ctx.fillStyle=g;ctx.fillRect(0,0,c.width,c.height);ctx.restore();
}
function gate(ctx,source,c,p,seed,scratch){
 const rng=seeded((p.seed||1)+seed+71),w=c.width,h=c.height;
 if(p.weave>0||p.rotation>0){
  copyToScratch(source,scratch);
  const temp=scratch,dx=(rng()-.5)*p.weave*12,dy=(rng()-.5)*p.weave*10,a=(rng()-.5)*p.rotation;
  ctx.save();ctx.clearRect(0,0,w,h);ctx.translate(w/2+dx,h/2+dy);ctx.rotate(a);ctx.drawImage(temp,-w/2,-h/2);ctx.restore();
 }
 ctx.save();
 for(let i=0;i<p.dust*180;i++){const x=rng()*w,y=rng()*h,s=.3+rng()*2.2;ctx.fillStyle=rng()>.5?"rgba(242,225,190,.58)":"rgba(10,9,8,.45)";ctx.beginPath();ctx.arc(x,y,s,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle="rgba(241,222,184,.35)";ctx.lineWidth=1;
 for(let i=0;i<p.scratches*22;i++){const x=rng()*w;ctx.globalAlpha=.15+rng()*.28;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+(rng()-.5)*8,h);ctx.stroke();}
 ctx.restore();
}
function tape(ctx,source,c,p,seed){
 const w=c.width,h=c.height,total=w*h,src=getPixels(ctx,source).data,outImage=ctx.createImageData(w,h),out=outImage.data,rng=seeded(seed+808);
 const standard=VIDEO_STANDARDS[Math.round(p.standard)||0]||VIDEO_STANDARDS[0];
 const yy=new Uint8ClampedArray(total),uu=new Uint8ClampedArray(total),vv=new Uint8ClampedArray(total);
 for(let i=0,j=0;i<src.length;i+=4,j++){
  const r=src[i],g=src[i+1],b=src[i+2];
  yy[j]=.299*r+.587*g+.114*b;
  uu[j]=128-.168736*r-.331264*g+.5*b;
  vv[j]=128+.5*r-.418688*g-.081312*b;
 }
 const chromaRadius=Math.min(6,Math.round(standard.chromaRadius+p.chromaSoftness*4));
 const lumaRadius=Math.min(3,Math.round(standard.lumaRadius+p.lumaSoftness*2));
 const basePhase=p.phaseError*Math.PI/180*standard.phaseSensitivity;
 const delay=Math.round(p.chromaDelay),dropRows=new Uint8Array(h),dropStart=new Int32Array(h),dropLength=new Int32Array(h),shiftRows=new Float32Array(h),phaseRows=new Float32Array(h),trackRows=new Float32Array(h);
 for(let y=0;y<h;y++){
  const wave=Math.sin((y+seed)*.017)*p.timeBase*7;
  shiftRows[y]=(rng()-.5)*p.jitter*20+wave+(rng()-.5)*p.timeBase*7;
  phaseRows[y]=basePhase+(rng()-.5)*p.chromaNoise*.055+(standard.pal?(y%2===0?1:-1)*basePhase*.08:0);
  trackRows[y]=(rng()-.5)*p.tracking*75;
  if(rng()<p.dropout*.045){dropRows[y]=1;dropStart[y]=Math.floor(rng()*w);dropLength[y]=Math.floor(w*(.015+rng()*.18)*p.dropout);}
 }
 for(let y=0;y<h;y++){
  const row=y*w,phase=phaseRows[y],cs=Math.cos(phase),sn=Math.sin(phase);
  const trackingBand=p.tracking>0&&Math.sin(y*.021+seed*.013)>.93-p.tracking*.42;
  for(let x=0;x<w;x++){
   let sx=Math.round(x+shiftRows[y]+(trackingBand?trackRows[y]:0));sx=Math.max(0,Math.min(w-1,sx));
   let Y=0;for(let k=-lumaRadius;k<=lumaRadius;k++)Y+=yy[row+Math.max(0,Math.min(w-1,sx+k))];Y/=lumaRadius*2+1;
   const cx=Math.max(0,Math.min(w-1,sx-delay));
   let U=0,V=0,count=0;
   for(let k=-chromaRadius;k<=chromaRadius;k++){
    const ix=row+Math.max(0,Math.min(w-1,cx+k));U+=uu[ix]-128;V+=vv[ix]-128;count++;
   }
   U/=count;V/=count;
   if(p.chromaBleed>0){const left=row+Math.max(0,cx-2),right=row+Math.min(w-1,cx+2);U=U*(1-p.chromaBleed*.45)+((uu[left]-128)+(uu[right]-128))*.5*p.chromaBleed*.45;V=V*(1-p.chromaBleed*.45)+((vv[left]-128)+(vv[right]-128))*.5*p.chromaBleed*.45;}
   const phaseU=U*cs-V*sn,phaseV=U*sn+V*cs;
   const noiseY=(rng()-.5)*p.lumaNoise*44,noiseC=(rng()-.5)*p.chromaNoise*48;
   const isDrop=dropRows[y]&&x>=dropStart[y]&&x<dropStart[y]+dropLength[y];
   const i=(row+x)*4;
   if(isDrop){const flicker=rng()>.5?238:16;out[i]=flicker;out[i+1]=flicker;out[i+2]=flicker;out[i+3]=255;continue;}
   const chromaGain=standard.chromaGain;
   out[i]=clamp((Y+noiseY+1.402*(phaseV+noiseC)*chromaGain)/255)*255;
   out[i+1]=clamp((Y+noiseY-.344136*(phaseU+noiseC)*chromaGain-.714136*(phaseV+noiseC)*chromaGain)/255)*255;
   out[i+2]=clamp((Y+noiseY+1.772*(phaseU+noiseC)*chromaGain)/255)*255;
   out[i+3]=255;
  }
 }
 ctx.putImageData(outImage,0,0);
 if(p.tracking>0){ctx.save();ctx.fillStyle="rgba(220,225,214,"+(p.tracking*.28)+")";ctx.fillRect(0,h*(.88-p.tracking*.08),w,Math.max(1,h*p.tracking*.012));ctx.restore();}
 if(p.headSwitch>0){ctx.fillStyle="rgba(8,8,8,"+(p.headSwitch*.72)+")";ctx.fillRect(0,h*.972,w,h*.028);}
}
function sensor(ctx,source,c,p,seed,scratch){
 const im=getPixels(ctx,source),d=im.data,rng=seeded(seed+404),w=c.width,h=c.height;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,l=(d[i]+d[i+1]+d[i+2])/765,n=(rng()-.5)*p.gainNoise*(18+(1-l)*60),cn=(rng()-.5)*p.chromaNoise*24;
  d[i]=clamp(d[i]/255+n/255+cn/255)*255;d[i+1]=clamp(d[i+1]/255+n/255)*255;d[i+2]=clamp(d[i+2]/255+n/255-cn/255)*255;
  if(p.interlace>0&&y%2===1)for(let k=0;k<3;k++)d[i+k]*=(1-p.interlace*.24);
 }
 ctx.putImageData(im,0,0);
 if(p.smear>0){
  copyToScratch(c,scratch);const si=scratch.getContext("2d").getImageData(0,0,w,h).data;
  ctx.save();ctx.globalAlpha=p.smear*.18;
  for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=8){const i=(y*w+x)*4;if(si[i]+si[i+1]+si[i+2]>690){ctx.fillStyle="rgba(235,220,175,.2)";ctx.fillRect(x,y,2+p.smear*16,h-y);}}
  ctx.restore();
 }
 if(p.highlightStreak>0){copyToScratch(c,scratch);ctx.save();ctx.globalCompositeOperation="screen";ctx.globalAlpha=p.highlightStreak*.2;ctx.filter="blur(7px)";ctx.drawImage(scratch,0,0);ctx.restore();}
}
function crt(ctx,source,c,p,scratch){
 const w=c.width,h=c.height,profile=CRT_PROFILES[Math.round(p.displayProfile)||0]||CRT_PROFILES[0],mask=CRT_MASKS[Math.round(p.maskPattern)||0]||CRT_MASKS[0];
 const curvature=p.curvature*profile.curvature;
 if(curvature>0){
  const src=getPixels(ctx,source).data,dst=ctx.createImageData(w,h),out=dst.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const nx=(x/(w-1)-.5)*2,ny=(y/(h-1)-.5)*2,f=1+curvature*(nx*nx+ny*ny),sx=(nx*f*.5+.5)*(w-1),sy=(ny*f*.5+.5)*(h-1),i=(y*w+x)*4;
   for(let ch=0;ch<4;ch++)out[i+ch]=sample(src,w,h,sx,sy,ch);
  }
  ctx.putImageData(dst,0,0);
 }
 if(p.green>0||p.phosphor>0||p.mask>0||p.gamma!==1||profile.gamma!==1){
  const im=getPixels(ctx,c),d=im.data,gamma=Math.max(.2,p.gamma*profile.gamma);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4,l0=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255,l=Math.pow(clamp(l0),1/gamma);
   const original=[d[i]/255,d[i+1]/255,d[i+2]/255];
   const base=original.map((v,k)=>Math.pow(clamp(p.green>0?v*(1-p.green)+l*[.12,1,.2][k]*p.green:v),1/gamma));
   let gains=[1,1,1];
   if(mask.pattern==="grille"){const t=x%3;gains=t===0?[1,.32,.28]:t===1?[.3,1,.32]:[.28,.34,1];}
   else if(mask.pattern==="shadow"){const t=(x+Math.floor(y/2))%3,slot=y%3===0?.78:1;gains=(t===0?[1,.4,.38]:t===1?[.38,1,.42]:[.4,.42,1]).map(v=>v*slot);}
   else {const t=x%3,slot=y%4===0?.68:1;gains=(t===0?[1,.45,.4]:t===1?[.42,1,.45]:[.45,.48,1]).map(v=>v*slot);}
   for(let k=0;k<3;k++){const phosphorGain=1+(gains[k]-1)*p.phosphor*p.mask;d[i+k]=clamp(base[k]*(1-p.mask*.18*profile.mask)*phosphorGain)*255;}
  }
  ctx.putImageData(im,0,0);
 }
 const scan=p.scanlines*profile.scanlines;
 if(scan>0){ctx.fillStyle="rgba(0,0,0,"+(scan*.42)+")";for(let y=0;y<h;y+=2)ctx.fillRect(0,y,w,1);}
 const beam=p.beam;
 if(beam>0){for(let y=0;y<h;y++){const b=.025+Math.pow(Math.max(0,Math.sin(y/h*Math.PI*2)),8)*beam*.085;ctx.fillStyle="rgba(255,255,255,"+b+")";ctx.fillRect(0,y,w,1);}}
 glow(ctx,c,c,scratch,.55,p.bloom*.32*profile.bloom,.28,28);
 if(curvature>0){const g=ctx.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.28,w*.5,h*.5,Math.max(w,h)*.72);g.addColorStop(.55,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,"+(curvature*2.1)+")");ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
}
function print(ctx,c,p,seed){
 const im=getPixels(ctx,c),d=im.data,w=c.width,h=c.height,rng=seeded(seed+212);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,noise=(rng()-.5)*p.paper*18,dot=Math.sin(x*.7)*Math.sin(y*.7)*p.dotGain*.055;for(let k=0;k<3;k++)d[i+k]=clamp(d[i+k]/255*(1-p.inkDensity*.14)+noise/255-dot)*255;}
 ctx.putImageData(im,0,0);
 if(p.paper>0){ctx.save();ctx.globalCompositeOperation="multiply";ctx.fillStyle="rgba(224,204,162,"+(p.paper*.16)+")";ctx.fillRect(0,0,w,h);ctx.restore();}
 if(p.edgeDarkening>0){const g=ctx.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.26,w*.5,h*.5,Math.max(w,h)*.72);g.addColorStop(.55,"rgba(40,25,12,0)");g.addColorStop(1,"rgba(40,25,12,"+(p.edgeDarkening*.42)+")");ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
}
function osd(ctx,c,p){
 if(!p.enabled)return;
 const w=c.width,h=c.height,scale=w/1280,style=Math.round(p.style||0);
 ctx.save();ctx.globalAlpha=p.opacity;ctx.fillStyle="#f2f0df";ctx.shadowColor="#090909";ctx.shadowBlur=3*scale;ctx.font=(style===2?"bold ":"")+Math.max(14,25*scale)+"px monospace";
 ctx.fillText(style===1?"REC ●":"▶ PLAY",w*.045,h*.07);ctx.font=Math.max(16,30*scale)+"px monospace";
 ctx.fillText(style===2?"SP  00:14:32":"PM  5:50",w*.045,h*.89);ctx.fillText(style===2?"CH 03 / AUTO":"MAR. 05 2025",w*.045,h*.935);ctx.restore();
}
function applyEffect(type,source,target,p,scratch,seed=1){
 const ctx=target.getContext("2d",{willReadFrequently:true});
 switch(type){
  case"exposure":exposure(ctx,target,p);break;
  case"lens":lens(ctx,source,target,p,scratch);break;
  case"film":film(ctx,source,target,scratch,p,seed);break;
  case"halation":halation(ctx,target,p,seed);break;
  case"diffusion":diffusion(ctx,source,target,p);break;
  case"grime":grime(ctx,target,p,seed);break;
  case"xerox":xerox(ctx,target,p,seed);break;
  case"bloom":glow(ctx,source,target,scratch,p.threshold,p.intensity,p.radius,p.color);break;
  case"lightLeak":lightLeak(ctx,target,p);break;
  case"gate":gate(ctx,source,target,p,seed,scratch);break;
  case"tape":tape(ctx,source,target,p,seed);break;
  case"sensor":sensor(ctx,source,target,p,seed,scratch);break;
  case"crt":crt(ctx,source,target,p,scratch);break;
  case"print":print(ctx,target,p,seed);break;
  case"osd":osd(ctx,target,p);break;
 }
}
global.ELIFiltersEffects={applyEffect};
})(window);
