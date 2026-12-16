const meal=(side,y=90)=>({id:'meal-'+side,type:'meal',side,x:side?211:21,y,width:170,height:170});
const large=type=>({id:type,type,side:0,x:19,y:90,width:364,height:382});
export const layoutPresets=[
 {id:'meal',label:'最新一餐',items:[meal(0),meal(1)]},
 {id:'convert',label:'热量换算',items:[large('convert')]},
 {id:'table',label:'双人餐桌',items:[large('table')]},
 {id:'convert-meal',label:'热量换算＋双小卡',items:[large('convert'),meal(0,512),meal(1,512)]},
 {id:'table-meal',label:'双人餐桌＋双小卡',items:[large('table'),meal(0,512),meal(1,512)]}
];
export function createLayouts(){return Object.fromEntries(layoutPresets.map(p=>[p.id,p.items.map(item=>({...item}))]));}
export function itemLabel(item){return item.type==='meal'?(item.side?'好友最新一餐':'本人最新一餐'):item.type==='convert'?'热量换算':'双人餐桌';}
export function minItemY(desktop=true){return desktop?62:18;}
export function maxItemY(item,desktop=true){return desktop?702-item.height-18:856-item.height-18;}
export function clampPosition(item,x,y,desktop=true){return{x:Math.round(Math.max(0,Math.min(402-item.width,x))),y:Math.round(Math.max(minItemY(desktop),Math.min(maxItemY(item,desktop),y))) };}
export function finishDrop(items,id,pointX,pointY,dx,dy,origin,desktop=true,snapped=null){
 const original=origin.find(i=>i.id===id),item=items.find(i=>i.id===id);if(!original||!item)return 'cancel';
 const target=origin.find(i=>i.id!==id&&pointX>=i.x&&pointX<=i.x+i.width&&pointY>=i.y&&pointY<=i.y+i.height);
 const largeItem=items.find(i=>i.type!=='meal'),smallItems=items.filter(i=>i.type==='meal');
 if(target&&original.type==='meal'&&target.type==='meal'){
  const other=items.find(i=>i.id===target.id);item.x=target.x;item.y=target.y;other.x=original.x;other.y=original.y;return 'swap';
 }
 const row=origin.filter(i=>i.type==='meal');const overSmallRow=original.type!=='meal'&&row.length===2&&pointX>=Math.min(...row.map(i=>i.x))&&pointX<=Math.max(...row.map(i=>i.x+i.width))&&pointY>=Math.min(...row.map(i=>i.y))&&pointY<=Math.max(...row.map(i=>i.y+i.height));
 if(largeItem&&smallItems.length===2&&(overSmallRow||(target&&original.type==='meal'&&target.type!=='meal'))){
  const wasOnTop=origin.find(i=>i.id===largeItem.id).y<Math.min(...row.map(i=>i.y));
  largeItem.y=wasOnTop?302:90;for(const small of smallItems)small.y=wasOnTop?90:512;return 'rows';
 }
 return moveItem(items,id,snapped?.x??pointX-dx,snapped?.y??pointY-dy,desktop)?'move':'cancel';
}
export function moveItem(items,id,x,y,desktop=true){const item=items.find(i=>i.id===id);if(!item)return false;const next={...item,x:Math.round(Math.max(0,Math.min(402-item.width,x))),y:Math.round(Math.max(minItemY(desktop),Math.min(maxItemY(item,desktop),y)))};const collides=items.some(other=>other.id!==id&&next.x<other.x+other.width+6&&next.x+next.width+6>other.x&&next.y<other.y+other.height+18+6&&next.y+next.height+18+6>other.y);if(collides)return false;item.x=next.x;item.y=next.y;return true;}

export function fitDesktopLayouts(states){
 let changed=false;
 for(const preset of layoutPresets){const items=states[preset.id];let next=items.map(item=>({...item,...clampPosition(item,item.x,item.y,true)}));
 const overlaps=next.some((a,i)=>next.some((b,j)=>i!==j&&a.x<b.x+b.width+6&&a.x+a.width+6>b.x&&a.y<b.y+b.height+24&&a.y+a.height+24>b.y));
 if(overlaps){next=preset.items.map(item=>({...item}));const oldLarge=items.find(i=>i.type!=='meal'),oldSmall=items.filter(i=>i.type==='meal').sort((a,b)=>a.x-b.x);if(oldSmall.length===2){next.filter(i=>i.type==='meal').forEach(i=>i.x=oldSmall[0].id===i.id?21:211);if(oldLarge&&oldLarge.y>Math.min(...oldSmall.map(i=>i.y))){next.find(i=>i.type!=='meal').y=302;next.filter(i=>i.type==='meal').forEach(i=>i.y=90);}}}
 for(const item of items){const target=next.find(i=>i.id===item.id);if(item.x!==target.x||item.y!==target.y)changed=true;item.x=target.x;item.y=target.y;}
 }return changed;
}

function alignmentFits(items,id,position,desktop){
 const copy=items.map(item=>({...item}));return moveItem(copy,id,position.x,position.y,desktop);
}
export function alignPosition(items,id,x,y,{desktop=true,previous=null,tolerance=6,release=10}={}){
 const item=items.find(i=>i.id===id),raw=clampPosition(item,x,y,desktop),empty={...raw,guides:[],locks:{}};
 // 拖到其他组件上的换位手势优先，不用吸附掩盖重叠。
 if(!alignmentFits(items,id,raw,desktop))return empty;
 const margin=items.some(i=>i.type!=='meal')?19:21;
 const references={x:[{at:0,anchor:0,key:'canvas-outer-left',label:'画布左边对齐',priority:2},{at:402,anchor:1,key:'canvas-outer-right',label:'画布右边对齐',priority:2},{at:201,anchor:.5,key:'canvas-x-mid',label:'画布水平居中',priority:1},{at:margin,anchor:0,key:'canvas-left',label:'左侧边距对齐',priority:2},{at:402-margin,anchor:1,key:'canvas-right',label:'右侧边距对齐',priority:2}],y:[{at:437,anchor:.5,key:'canvas-y-mid',label:'画布垂直居中',priority:1},{at:minItemY(desktop),anchor:0,key:'canvas-top',label:'顶部边界对齐',priority:2},{at:maxItemY(item,desktop)+item.height,anchor:1,key:'canvas-bottom',label:'底部边界对齐',priority:2}]};
 for(const other of items){if(other.id===id)continue;for(const axis of ['x','y'])for(const anchor of [0,.5,1])references[axis].push({at:other[axis]+anchor*(axis==='x'?other.width:other.height),anchor,key:other.id+'-'+axis+'-'+anchor,label:axis==='x'?(anchor===0?'左边对齐':anchor===1?'右边对齐':'横向中心对齐'):(anchor===0?'顶边对齐':anchor===1?'底边对齐':'纵向中心对齐'),priority:0});}
 const pick=axis=>{
  const size=axis==='x'?item.width:item.height;
  const candidates=references[axis].map(ref=>({...ref,value:Math.round(ref.at-ref.anchor*size),distance:Math.abs(ref.at-ref.anchor*size-raw[axis]),axis})).filter(ref=>{const proposed={...raw,[axis]:ref.value};return proposed[axis]===clampPosition(item,proposed.x,proposed.y,desktop)[axis];});
  const held=candidates.find(ref=>ref.key===previous?.[axis]?.key&&ref.distance<=release);if(held)return held;
  return candidates.filter(ref=>ref.distance<=tolerance).sort((a,b)=>a.distance-b.distance||a.priority-b.priority)[0];
 };
 const sx=pick('x'),sy=pick('y'),variants=[[sx,sy],[sx,null],[null,sy]];
 for(const [ax,ay]of variants){if(!ax&&!ay)continue;const point={x:ax?.value??raw.x,y:ay?.value??raw.y};if(!alignmentFits(items,id,point,desktop))continue;const guides=[ax,ay].filter(Boolean);return {...point,guides,locks:{x:ax||null,y:ay||null}};}
 return empty;
}
