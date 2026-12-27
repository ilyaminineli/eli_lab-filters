(function(global){
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function seeded(seed=1){let s=(Number(seed)||1)>>>0;return()=>{s+=0x6D2B79F5;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};}
global.ELIFiltersUtils={clamp,seeded};
})(window);
