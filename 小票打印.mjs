import {readMealEvent} from './分段动画.mjs';
import {calorieRollModel} from './双人回放.mjs';

const receiptHeader=142,receiptRow=64,receiptFooter=144;
const receiptClamp=value=>Math.max(0,Math.min(1,value));
const receiptPrecise=value=>Number(value.toFixed(8));
const receiptIncrementDuration=.75;
export function createReceiptPlan(events,{allowEmpty=false}={}){
 if(!events.length){
  if(!allowEmpty)throw Error('请至少添加一条餐次');
  const empty={totals:[0,0],counts:[0,0],clock:null};
  return {steps:[],lead:1.5,summaryStart:0,summaryDuration:1.9,header:receiptHeader,rowHeight:receiptRow,paperHeight:receiptHeader+receiptFooter,initial:empty,final:empty,duration:0};
 }
 const totals=[0,0],counts=[0,0];let previous=-1;
 const lead=1.5,pace=1.05,motion=.68;
 const steps=events.map((row,index)=>{
  const {side,time,minute,meal}=readMealEvent(row,index,previous);previous=minute;
  const before=[...totals];totals[side]=receiptPrecise(totals[side]+meal.kcal);counts[side]++;
  if(totals[side]>Number.MAX_SAFE_INTEGER)throw Error('累计热量数值过大，无法准确显示');
  return {side,meal,time,start:lead+index*pace,motion,end:lead+(index+1)*pace,before,
   paperY:receiptHeader+index*receiptRow,after:{totals:[...totals],counts:[...counts],clock:time}};
 });
 const summaryStart=steps.at(-1).end,summaryDuration=1.9;
 return {steps,lead,summaryStart,summaryDuration,header:receiptHeader,rowHeight:receiptRow,
  paperHeight:receiptHeader+events.length*receiptRow+receiptFooter,
  initial:{totals:[0,0],counts:[0,0],clock:events[0].time},final:steps.at(-1).after,
  duration:summaryStart+summaryDuration+2};
}
export function sampleReceipt(plan,time){
 const t=Math.max(0,time);let state=plan.initial,feed=plan.header*receiptClamp(t/plan.lead),roll=null,increment=null;
 for(let index=0;index<plan.steps.length;index++){
  const step=plan.steps[index];if(t<step.start)break;
  const progress=receiptClamp((t-step.start)/step.motion);
  feed=plan.header+index*plan.rowHeight+plan.rowHeight*progress;
  state={...state,clock:step.time};
  if(progress===1){
   state=step.after;
   const age=Math.max(0,t-step.start-step.motion);
   if(age<receiptIncrementDuration&&step.meal.kcal>0)increment={side:step.side,kcal:step.meal.kcal,age,progress:age/receiptIncrementDuration};
   const p=receiptClamp((t-step.start-step.motion)/.3);
   if(p<1&&step.meal.kcal>0){
    const ease=1-(1-p)**3;
    const totals=[...step.after.totals];totals[step.side]=receiptPrecise(step.before[step.side]+step.meal.kcal*ease);
    state={...state,totals};roll={side:step.side,from:step.before[step.side],to:step.after.totals[step.side],progress:ease};
   }
  }
 }
 const summaryProgress=receiptClamp((t-plan.summaryStart)/plan.summaryDuration);
 if(t>=plan.summaryStart){feed=plan.header+plan.steps.length*plan.rowHeight+receiptFooter*summaryProgress;state=plan.final;roll=null;}
 return {...state,feed,calorieRoll:roll,calorieIncrement:increment,summaryProgress,stampProgress:receiptClamp((summaryProgress-.62)/.25),plan};
}
export function receiptGeometry(desktop){
 const top=(desktop.statusBar?56:22)+(desktop.replayTime?(desktop.replayTimeBand||62):0);
 const bottom=desktop.search?680:desktop.dock?734:850;
 const slotY=bottom-142;
 return {top,bottom,slotY,paperX:27,paperWidth:348,printerX:0,printerY:slotY-4,printerWidth:402,printerHeight:126};
}
export function receiptDateLabel(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return '';
 const date=new Date(value+'T12:00:00');if(!Number.isFinite(date.getTime()))return '';
 return date.getFullYear()+'年'+(date.getMonth()+1)+'月'+date.getDate()+'日  周'+'日一二三四五六'[date.getDay()];
}
function receiptRule(c,x,y,width,dashed=false){
 c.save();c.strokeStyle='#c7c3b6';c.lineWidth=.7;c.setLineDash(dashed?[2,3]:[]);
 c.beginPath();c.moveTo(x,y);c.lineTo(x+width,y);c.stroke();c.restore();
}
function receiptWrap(c,label,width,size,maxLines=2){
 c.font='500 '+size+'px '+widgetFontStack();
 const lines=[];let line='';
 for(const char of Array.from(String(label).replace(/\s+/g,' '))){
  if(c.measureText(line+char).width>width&&line){lines.push(line);line='';}line+=char;
 }
 if(line)lines.push(line);
 if(lines.length>maxLines){lines.length=maxLines;let last=lines[maxLines-1];while(last&&c.measureText(last+'…').width>width)last=last.slice(0,-1);lines[maxLines-1]=last+'…';}
 return lines;
}
function receiptCalories(c,value,x,y,width,size,ui){
 c.save();c.font='700 '+size+'px '+widgetFontStack();
 const raw=c.measureText(String(value)).width,ratio=Math.min(1,(width-23)/raw);
 const numberWidth=raw*ratio;
 ui.text(c,value,x,y,size*ratio,'#202b35','left',true);
 ui.text(c,'大卡',x+numberWidth+3,y+size*ratio-9,9,'#858c8d');c.restore();
}
const receiptSegments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
function receiptSegmentDigit(c,value,x,y,w,h,bright=true){
 const coords={a:[2,1,w-2,1],b:[w-1,3,w-1,h/2-2],c:[w-1,h/2+2,w-1,h-3],d:[2,h-1,w-2,h-1],e:[1,h/2+2,1,h-3],f:[1,3,1,h/2-2],g:[2,h/2,w-2,h/2]};
 c.save();c.translate(x,y);c.lineWidth=2.7;c.lineCap='round';
 for(const [key,v] of Object.entries(coords)){
  const active=bright&&receiptSegments[Number(value)]?.includes(key);
  c.strokeStyle=active?'#f0ae46':'rgba(126,136,100,.10)';c.shadowColor=active?'rgba(238,163,48,.4)':'transparent';c.shadowBlur=active?1.5:0;
  c.beginPath();c.moveTo(v[0],v[1]);c.lineTo(v[2],v[3]);c.stroke();
 }
 c.restore();
}
function drawReceiptDigits(c,total,roll,x,y,maxWidth){
 const model=roll?calorieRollModel(roll.from,roll.to,roll.progress):null;
 const label=String(total),parts=label.split('.'),ghost=Math.max(0,4-parts[0].length);
 const columns=model?model.columns:Array.from('0'.repeat(ghost)+label,(ch,index)=>ch==='.'?{point:true}:{start:Number(ch),steps:0,leading:index<ghost});
 const digits=columns.reduce((n,col)=>n+(col.point?.4:1),0),width=digits*16-3;
 const ratio=Math.min(1,maxWidth/width);
 c.save();c.translate(x,y);c.scale(ratio,ratio);let left=0;
 // 字轮在各自屏幕数字行内裁切，屏幕标题不参与滚动。
 c.beginPath();c.rect(-2,-2,width+4,26);c.clip();
 for(const col of columns){
  if(col.point){c.fillStyle='#f0ae46';c.beginPath();c.arc(left+1,21,1.4,0,Math.PI*2);c.fill();left+=6.4;continue;}
  const position=col.steps*(model?.progress??1),whole=Math.floor(position),fraction=position-whole,digit=(col.start+whole)%10;
  c.save();c.beginPath();c.rect(left-2,-2,17,26);c.clip();
  receiptSegmentDigit(c,digit,left,-fraction*25,12,22,!(col.leading&&whole===0&&digit===0));
  if(fraction>0)receiptSegmentDigit(c,(digit+1)%10,left,(1-fraction)*25,12,22,true);
  c.restore();left+=16;
 }
 c.restore();return width*ratio;
}
function drawReceiptIncrement(c,increment,right,y,ui){
 const opacity=Math.min(1,increment.age/.08)*Math.min(1,(receiptIncrementDuration-increment.age)/.18);
 const rise=4*(1-(1-increment.progress)**2),label='+'+increment.kcal;
 c.save();c.globalAlpha*=Math.max(0,opacity);c.font='700 11px '+widgetFontStack();
 const scale=Math.min(1,49/c.measureText(label).width);
 c.translate(right,y-rise);c.scale(scale,scale);
 ui.text(c,label,0,0,11,'#ffd48a','right',true);c.restore();
}
let receiptLayer=null;
export function drawReceipt(c,scene,people,desktop,ui){
 const g=receiptGeometry({...desktop,replayTime:ui.showTime,replayTimeBand:ui.timeBand}),{paperX:x,paperWidth:w,slotY}=g,plan=scene.plan;
 if(!receiptLayer)receiptLayer=document.createElement('canvas');
 const scale=c.getTransform().a;
 const pixelWidth=Math.round(402*scale),pixelHeight=Math.round(874*scale);
 if(receiptLayer.width!==pixelWidth||receiptLayer.height!==pixelHeight){receiptLayer.width=pixelWidth;receiptLayer.height=pixelHeight;}
 const p=receiptLayer.getContext('2d');p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,pixelWidth,pixelHeight);p.scale(scale,scale);
 p.save();p.beginPath();p.rect(x-8,g.top,w+16,slotY-g.top);p.clip();
 const paperTop=slotY-scene.feed;
 ui.drawPaper(p,x,paperTop,w,plan.paperHeight);
 const visible=(y,h)=>paperTop+y+h>=g.top&&paperTop+y<=slotY;
 if(visible(0,receiptHeader)){
  p.save();p.font='700 25px '+widgetFontStack();p.textAlign='center';p.textBaseline='top';p.fillStyle='#202b35';p.letterSpacing='2px';p.fillText('饮食小票',201,paperTop+25);p.restore();
  ui.fitText(p,receiptDateLabel(ui.date),201,paperTop+61,w-36,10,'#65707a','center',true);
  receiptRule(p,x+15,paperTop+80,w-30,true);
  for(let side=0;side<2;side++){
   const left=x+20+side*172;
   ui.avatar(p,people[side].avatar,left,paperTop+98,27);
   ui.fitText(p,(people[side].name||(side?'好友':'我'))+(!side&&people[side].name!=='我'?'（我）':''),left+35,paperTop+99,111,13,'#27343a','left',true);
   ui.fitText(p,'目标 '+people[side].goal,left+35,paperTop+119,111,9,'#82867e','left');
  }
 }
 const center=x+w/2,rowsEnd=receiptHeader+plan.steps.length*receiptRow;
 if(plan.steps.length){p.save();p.strokeStyle='#9aa29c';p.lineWidth=1;p.lineCap='round';p.setLineDash([1,2.5]);p.beginPath();p.moveTo(center,paperTop+receiptHeader);p.lineTo(center,paperTop+rowsEnd-13);p.stroke();p.restore();}
 for(const step of plan.steps){
  if(!visible(step.paperY,receiptRow))continue;
  const yy=paperTop+step.paperY,left=step.side?center+31:x+16;
  p.fillStyle='#fffef6';p.beginPath();p.roundRect(center-18,yy+18,36,17,8);p.fill();
  p.strokeStyle='#d6d0bf';p.lineWidth=.6;p.stroke();
  ui.fitText(p,step.time.endsWith(':00')?Number(step.time.slice(0,2))+'点':step.time,center,yy+22,31,9,'#505b64','center',true);
  // 贴纸和文字各占独立区域，长餐名最多两行。
  ui.drawFood(p,step.meal,left,yy+3,48,51);
  const textX=left+54,textWidth=step.side?78:80,lines=receiptWrap(p,step.meal.name,textWidth,13,2);
  lines.forEach((line,i)=>ui.text(p,line,textX,yy+5+i*14,13,'#303b3b'));
  const kcalY=yy+8+lines.length*14;
  receiptCalories(p,step.meal.kcal,textX,kcalY,textWidth,17,ui);
 }
 const sy=paperTop+rowsEnd+8;
 if(visible(rowsEnd,receiptFooter)){
  receiptRule(p,x+14,sy,w-28);receiptRule(p,x+14,sy+3,w-28);
  for(let side=0;side<2;side++){
   const left=x+18+side*w/2;
   ui.text(p,'合计',left,sy+23,13,'#48545d');
   receiptCalories(p,plan.final.totals[side],left+33,sy+18,108,24,ui);
  }
  const diff=receiptPrecise(Math.abs(plan.final.totals[0]-plan.final.totals[1]));
  ui.fitText(p,'今天相差 '+diff+' 大卡',201,sy+68,w-30,13,'#65707a','center',true);
  receiptRule(p,x+16,sy+99,w-32,true);
  ui.fitText(p,'谢谢惠顾 · 每天都要好好吃饭',201,sy+113,w-32,9,'#93988f','center');
 }
 p.restore();
 // 顶端透明渐隐，背景仍由主画布承接。
 p.save();p.globalCompositeOperation='destination-in';
 const fade=p.createLinearGradient(0,g.top,0,g.top+30);fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,1)');
 p.fillStyle=fade;p.fillRect(0,g.top,402,874-g.top);p.restore();
 c.drawImage(receiptLayer,0,0,pixelWidth,pixelHeight,0,0,402,874);
 // 生图机身位于纸张前景；纸从顶部出纸口后方露出。
 ui.drawPrinter(c,g.printerX,g.printerY,g.printerWidth,g.printerHeight);
 const screenY=g.printerY+41;
 for(let side=0;side<2;side++){
  const left=side?261:24;
  ui.avatar(c,people[side].avatar,left,screenY,14);
  const increment=scene.calorieIncrement?.side===side?scene.calorieIncrement:null;
  ui.fitText(c,people[side].name||(side?'好友':'我'),left+18,screenY+2,increment?46:85,9,'#9ca5ae','left');
  if(increment)drawReceiptIncrement(c,increment,left+116,screenY+3,ui);
  const roll=scene.calorieRoll?.side===side?scene.calorieRoll:null;
  const digits=drawReceiptDigits(c,scene.totals[side],roll,left,screenY+22,102);
  ui.text(c,'大卡',left+digits+3,screenY+35,9,'#b8924d');
 }
 ui.text(c,'恰饭啦',201,g.bottom-12,11,ui.brandColor,'center');
 return g;
}
import {widgetFontStack} from './字体设置.mjs';
