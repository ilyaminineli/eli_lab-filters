(function(global){
function containRect(containerWidth,containerHeight,sourceWidth,sourceHeight){
 const values=[containerWidth,containerHeight,sourceWidth,sourceHeight];
 if(values.some(value=>!Number.isFinite(value)||value<=0))throw new RangeError("Contain viewport dimensions must be positive finite numbers");
 const scale=Math.min(containerWidth/sourceWidth,containerHeight/sourceHeight);
 const width=sourceWidth*scale,height=sourceHeight*scale;
 return {left:(containerWidth-width)/2,top:(containerHeight-height)/2,width,height,scale};
}
function clampPercent(value){return Math.max(0,Math.min(100,Number(value)||0));}
function percentFromClientX(clientX,frameLeft,viewport){
 return clampPercent((clientX-frameLeft-viewport.left)/viewport.width*100);
}
function clientXFromPercent(frameLeft,viewport,percent){
 return frameLeft+viewport.left+viewport.width*clampPercent(percent)/100;
}
global.ELIFiltersPreviewGeometry={containRect,clampPercent,percentFromClientX,clientXFromPercent};
})(window);
