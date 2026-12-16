const widgetFontOptions={
 xiaolai:{label:'小赖字体',family:'XiaolaiFont',file:'assets/小赖字体_常规.woff2',weight:'400 900'},
 youai:{label:'有爱圆体',family:'YouaiFont',file:'assets/有爱圆体 CN Extended Bold.ttf',weight:'400 900'}
};
let activeWidgetFont='xiaolai';
const loadedWidgetFonts=new Set();
const loadingWidgetFonts=new Map();
const fontAssetURL=src=>typeof embeddedAssets!=='undefined'?(embeddedAssets[src]||src):(globalThis.staticAssetBase?new URL(src,globalThis.staticAssetBase).href:src);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export const widgetFontIds=Object.keys(widgetFontOptions);
export const widgetFontLabel=id=>widgetFontOptions[id]?.label||widgetFontOptions.xiaolai.label;
export const widgetFontId=()=>activeWidgetFont;
export const widgetFontStack=(id=activeWidgetFont)=>`"${widgetFontOptions[id]?.family||widgetFontOptions.xiaolai.family}","Microsoft YaHei",system-ui,sans-serif`;
export function ensureWidgetFont(id=activeWidgetFont){
 const fontId=Object.hasOwn(widgetFontOptions,id)?id:'xiaolai';
 if(loadedWidgetFonts.has(fontId))return Promise.resolve(true);
 if(loadingWidgetFonts.has(fontId))return loadingWidgetFonts.get(fontId);
 const task=(async()=>{
  if(typeof FontFace==='undefined'||!document.fonts)return false;
  const option=widgetFontOptions[fontId];
  for(let attempt=0;attempt<3;attempt++){
   try{
    let source=`url("${fontAssetURL(option.file)}")`;
    if(typeof embeddedAssets==='undefined'&&globalThis.staticAssetBase){
     const bases=globalThis.staticAssetBases?.length?globalThis.staticAssetBases:[globalThis.staticAssetBase],url=new URL(option.file,bases[attempt%bases.length]);if(attempt)url.searchParams.set('_retry',String(attempt));
     const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),45000);
     try{
      const response=await fetch(url,{signal:controller.signal});
      if(!response.ok)throw Error('字体下载失败');
      source=await response.arrayBuffer();
     }finally{clearTimeout(timeout);}
    }
    const face=new FontFace(option.family,source,{weight:option.weight});
    const loaded=await face.load();
    document.fonts.add(loaded);
    loadedWidgetFonts.add(fontId);
    return true;
   }catch(error){
    if(attempt===2){console.warn('字体加载失败，已使用系统字体：',option.label,error);return false;}
    await wait(300*2**attempt);
   }
  }
  return false;
 })().finally(()=>loadingWidgetFonts.delete(fontId));
 loadingWidgetFonts.set(fontId,task);
 return task;
}
export function setWidgetFont(id='xiaolai'){
 activeWidgetFont=Object.hasOwn(widgetFontOptions,id)?id:'xiaolai';
 document.documentElement.style.setProperty('--widget-font',widgetFontStack());
 return activeWidgetFont;
}
export async function loadWidgetFonts(){
 setWidgetFont(activeWidgetFont);
 void ensureWidgetFont(activeWidgetFont);
 return true;
}
