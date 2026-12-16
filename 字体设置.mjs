const widgetFontOptions={
 xiaolai:{label:'小赖字体',family:'XiaolaiFont',file:'assets/小赖字体_常规.woff2',weight:'400 900'},
 youai:{label:'有爱圆体',family:'YouaiFont',file:'assets/有爱圆体 CN Extended Bold.ttf',weight:'400 900'}
};
let activeWidgetFont='xiaolai';
const fontAssetURL=src=>typeof embeddedAssets==='undefined'?src:(embeddedAssets[src]||src);
export const widgetFontIds=Object.keys(widgetFontOptions);
export const widgetFontLabel=id=>widgetFontOptions[id]?.label||widgetFontOptions.xiaolai.label;
export const widgetFontId=()=>activeWidgetFont;
export const widgetFontStack=(id=activeWidgetFont)=>`"${widgetFontOptions[id]?.family||widgetFontOptions.xiaolai.family}","Microsoft YaHei",system-ui,sans-serif`;
export function setWidgetFont(id='xiaolai'){
 activeWidgetFont=Object.hasOwn(widgetFontOptions,id)?id:'xiaolai';
 document.documentElement.style.setProperty('--widget-font',widgetFontStack());
 return activeWidgetFont;
}
export async function loadWidgetFonts(){
 const faces=Object.values(widgetFontOptions).map(option=>new FontFace(option.family,`url("${fontAssetURL(option.file)}")`,{weight:option.weight}));
 await Promise.all(faces.map(face=>face.load().then(loaded=>document.fonts.add(loaded))));
 setWidgetFont(activeWidgetFont);
}
