import {readMealEvent} from './分段动画.mjs';

const REPLAY_LANE_WIDTH=175;
const REPLAY_LANE_STEP=189;
const REPLAY_CONTENT_WIDTH=151;

export function createMealReplay(events,{allowEmpty=false}={}){
 if(!events.length){
  if(!allowEmpty)throw Error('请至少添加一条餐次');
  const empty={totals:[0,0],counts:[0,0],clock:null};
  return {steps:[],laneMeals:[[],[]],initial:empty,final:empty,duration:0};
 }
 const totals=[0,0],laneMeals=[[],[]];
 const initial={totals:[...totals],counts:[0,0],clock:events[0].time};
 const pace=Math.max(.72,Math.min(.94,15/events.length));
 const motion=Math.min(.39,pace*.66);
 let lastMinute=-1;
 const steps=events.map((row,index)=>{
  const {side,time,minute,meal}=readMealEvent(row,index,lastMinute);
  lastMinute=minute;
  const before=[...totals];
  totals[side]=Number((totals[side]+meal.kcal).toFixed(8));
  if(totals[side]>Number.MAX_SAFE_INTEGER)throw Error('累计热量数值过大，无法准确显示');
  laneMeals[side].push(meal);
  const start=.55+index*pace;
  return {start,motion,end:start+pace,side,meal,before,after:{totals:[...totals],counts:laneMeals.map(items=>items.length),clock:time}};
 });
 const last=steps.at(-1);
 return {initial,steps,laneMeals,final:last.after,duration:last.end+2};
}

export function sampleMealReplay(plan,time){
 let step=null;
 for(const candidate of plan.steps){
  if(candidate.start>time)break;
  step=candidate;
 }
 if(!step)return {...plan.initial,laneMeals:plan.laneMeals,entry:null};
 const progress=Math.max(0,Math.min(1,(time-step.start)/step.motion));
 const rawRoll=Math.max(0,Math.min(1,(time-step.start-step.motion)/Math.min(.42,(step.end-step.start-step.motion)*.85)));
 const rollProgress=1-(1-rawRoll)**3;
 const totals=progress<1?[...step.before]:[...step.after.totals];
 let calorieRoll=null;
 if(progress===1&&rawRoll<1&&step.meal.kcal>0){
  const from=step.before[step.side],to=step.after.totals[step.side];
  const precision=Math.max(caloriePrecision(from),caloriePrecision(to));
  totals[step.side]=Number((from+(to-from)*rollProgress).toFixed(precision));
  calorieRoll={side:step.side,from,to,progress:rollProgress};
 }
 return {
  ...step.after,
  totals,calorieRoll,
  laneMeals:plan.laneMeals,
  entry:time<step.end?{
   side:step.side,progress,kcal:step.meal.kcal,
   layoutProgress:Math.max(0,Math.min(1,(time-step.start-step.motion)/Math.min(.18,(step.end-step.start-step.motion)*.75)))
  }:null
 };
}

function caloriePrecision(value){
 return value.toFixed(8).split('.')[1].replace(/0+$/,'').length;
}

export function calorieRollModel(from,to,progress){
 const precision=Math.max(caloriePrecision(from),caloriePrecision(to));
 const fromText=from.toFixed(precision),toText=to.toFixed(precision);
 const length=Math.max(fromText.split('.')[0].length,toText.split('.')[0].length);
 const oldText=fromText.padStart(length+(precision?precision+1:0),'0');
 const newText=toText.padStart(oldText.length,'0');
 const padding=oldText.length-fromText.length;
 const columns=Array.from(newText,(value,index)=>{
  if(value==='.')return {point:true};
  const start=Number(oldText[index]),end=Number(value);
  let steps=(end-start+10)%10;
  if(steps===0&&oldText.slice(0,index)!==newText.slice(0,index))steps=10;
  return {start,steps,leading:index<padding};
 });
 return {columns,fromText,toText,progress:Math.max(0,Math.min(1,progress))};
}

export function drawCalorieRoll(ctx,model,x,y,size,color,weight=700,maxWidth=Infinity){
 ctx.save();ctx.font=weight+' '+size+'px '+widgetFontStack();
 ctx.fillStyle=color;ctx.textBaseline='top';ctx.textAlign='left';
 const fromWidth=ctx.measureText(model.fromText).width,toWidth=ctx.measureText(model.toText).width;
 const width=fromWidth+(toWidth-fromWidth)*model.progress;
 const visibleWidth=Math.min(width,maxWidth);
 const metrics=ctx.measureText('0');
 const inkTop=Number.isFinite(metrics.actualBoundingBoxAscent)?-metrics.actualBoundingBoxAscent:0;
 const inkBottom=Number.isFinite(metrics.actualBoundingBoxDescent)?metrics.actualBoundingBoxDescent:size;
 const lineHeight=Math.max(1,inkBottom-inkTop);
 ctx.translate(x,y);ctx.scale(width?visibleWidth/width:1,1);
 if(model.progress===0||model.progress===1){
  ctx.fillText(model.progress===0?model.fromText:model.toText,0,0);
 }else{
  const digitWidth=ctx.measureText('0').width,pointWidth=ctx.measureText('.').width;
  const fullWidth=model.columns.reduce((sum,col)=>sum+(col.point?pointWidth:digitWidth),0);
  ctx.beginPath();ctx.rect(0,inkTop-.5,width,lineHeight+1);ctx.clip();
  let left=width-fullWidth;
  for(const column of model.columns){
   const cellWidth=column.point?pointWidth:digitWidth;
   if(column.point){ctx.fillText('.',left,0);}
   else{
    const position=column.steps*model.progress,whole=Math.floor(position),fraction=position-whole;
    const digit=(column.start+whole)%10;
    ctx.save();ctx.beginPath();ctx.rect(left,inkTop-.5,cellWidth,lineHeight+1);ctx.clip();
    if(!(column.leading&&whole===0&&digit===0))ctx.fillText(String(digit),left,-fraction*lineHeight);
    if(fraction>0)ctx.fillText(String((digit+1)%10),left,(1-fraction)*lineHeight);
    ctx.restore();
   }
   left+=cellWidth;
  }
 }
 ctx.restore();return visibleWidth;
}

// 两列各自找能容纳当前贴纸的网格，另一列加入餐食时不移动本列。
export function replayGrid(count,width,height){
 if(!count)return [];
 if(count<=3){
  const size=Math.min(112,width,height/(3*1.06));
  return Array.from({length:count},(_,index)=>({x:0,y:index*size*1.06,width:size,height:size*1.06}));
 }
 const minimumColumns=count<7?2:3;
 let columns=minimumColumns,best=0;
 for(let candidate=minimumColumns;candidate<=Math.max(minimumColumns,count);candidate++){
  const size=Math.min(112,width/candidate,height/Math.ceil(count/candidate)/1.06);
  if(size>best+.001){best=size;columns=candidate;}
  if(width/candidate<best)break;
 }
 const cellHeight=best*1.06;
 return Array.from({length:count},(_,index)=>({
  x:(index%columns)*best,
  y:Math.floor(index/columns)*cellHeight,
  width:best,height:cellHeight
 }));
}

export function createReplayPlacement(){
 return {order:'info-first',info:{x:19,dy:0},food:{x:19,dy:0},time:{dx:0,dy:0}};
}

function replayPhaseCells(count,width,height,entry){
 const target=replayGrid(count,width,height);
 // 第四餐开始出现即使用新网格，不能先画出四餐单列再等落位重排。
 if(!entry||!count||count>=4)return target;
 const previous=replayGrid(count-1,width,height);
 const size=previous[0]?.width??replayGrid(1,width,height)[0].width;
 const columns=Math.max(1,previous.filter(cell=>cell.y===0).length);
 const incoming={x:((count-1)%columns)*size,y:Math.min(Math.floor((count-1)/columns)*size*1.06,height-size*1.06),width:size,height:size*1.06};
 const staged=[...previous,incoming];
 const progress=entry.progress<1?0:(entry.layoutProgress??1);
 const ease=progress*progress*(3-2*progress);
 return target.map((cell,index)=>Object.fromEntries(
  Object.keys(cell).map(key=>[key,staged[index][key]+(cell[key]-staged[index][key])*ease])
 ));
}

// 回复是餐项的一部分，布局时就计入下一餐之前的高度，不叠在餐图上。
function replayReplyGrid(count,width,height,replyHeights){
 if(!count)return [];
 if(!replyHeights?.some(value=>value>0))return replayGrid(count,width,height);
 const minimumColumns=count<4?1:count<7?2:3;
 let best=null;
 for(let columns=minimumColumns;columns<=Math.max(minimumColumns,count);columns++){
  const rowFactors=[];
  for(let index=0;index<count;index++){
   const factor=1.06+(replyHeights[index]>0?(replyHeights[index]+16)/112:0),row=Math.floor(index/columns);
   rowFactors[row]=Math.max(rowFactors[row]||0,factor);
  }
  const size=Math.min(112,(width-(columns-1)*4)/columns,height/rowFactors.reduce((sum,value)=>sum+value,0));
  if(size<=0)break;
  if(!best||size>best.size+.001)best={columns,size,rowFactors};
  if((width-columns*4)/(columns+1)<best.size)break;
 }
 let rowY=0;
 const offsets=best.rowFactors.map(factor=>{const y=rowY;rowY+=factor*best.size;return y;});
 return Array.from({length:count},(_,index)=>{
  const scale=best.size/112,replyHeight=Math.max(0,replyHeights[index]||0),foodHeight=best.size*1.06;
  return {x:(index%best.columns)*(best.size+4),y:offsets[Math.floor(index/best.columns)],width:best.size,
   height:foodHeight+(replyHeight?(replyHeight+16)*scale:0),foodHeight,
   replyScale:scale,replyY:foodHeight+9*scale,replyHeight:replyHeight*scale};
 });
}

function measureReplayReplies(scene,ui){
 if(!ui.measureReply)return null;
 const mealHeights=(scene?.laneMeals||[[],[]]).map(rows=>rows.map(meal=>Math.max(0,ui.measureReply('event:'+meal.replyId,112)?.height||0)));
 const dayHeights=[0,1].map(side=>Math.max(0,ui.measureReply('day:'+side,REPLAY_LANE_WIDTH-16)?.height||0));
 return mealHeights.some(rows=>rows.some(height=>height>0))||dayHeights.some(height=>height>0)?{mealHeights,dayHeights}:null;
}

export function replayLayout(counts,desktop,showTime=true,placement=createReplayPlacement(),entry=null,replyLayout=null){
 const timeY=desktop.statusBar?62:24;
 const timeSize=placement.time?.size??38,timeHeight=placement.time?.size===undefined?48:timeSize+Math.max(6,timeSize*.1)*2+4,timeWidth=placement.time?.size===undefined?140:Math.min(350,timeSize*3.5+16);
 const top=timeY+(showTime?timeHeight+14:0);
 const bottom=desktop.search?688:desktop.dock?740:848;
 const gap=14,infoHeight=replyLayout?Math.max(90,72+Math.max(0,...replyLayout.dayHeights)+10):90;
 const maxBodyHeight=bottom-top-infoHeight-gap-42-68;
 const cells=counts.map((count,side)=>replyLayout?replayReplyGrid(count,REPLAY_CONTENT_WIDTH,maxBodyHeight,replyLayout.mealHeights[side]):replayPhaseCells(count,REPLAY_CONTENT_WIDTH,maxBodyHeight,entry?.side===side?entry:null));
 function bodyHeight(grids){
  const minimumBodyHeight=(Math.max(...counts)<4?2:1)*112*1.06;
  return Math.max(minimumBodyHeight,...grids.map(grid=>{
   return Math.max(0,...grid.map(cell=>cell.y+cell.height));
  }));
 }
 let body=bodyHeight(cells);
 if(!replyLayout&&entry&&entry.progress<1&&counts[entry.side]<4){
  const before=[...counts];before[entry.side]=Math.max(0,before[entry.side]-1);
  const previous=bodyHeight(before.map(count=>replayGrid(count,REPLAY_CONTENT_WIDTH,maxBodyHeight))),ease=1-(1-entry.progress)**3;
  body=previous+(body-previous)*ease;
 }
 const frameHeight=body+68,foodHeight=frameHeight+42;
 const foodFirst=placement.order==='food-first';
 const base={info:foodFirst?top+foodHeight+gap:top,food:foodFirst?top:top+infoHeight+gap};
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
 const columnX=clamp(placement.info.x,10,28);
 const items={
  info:{id:'info',x:columnX,y:clamp(base.info+placement.info.dy,top,bottom-infoHeight),width:364,height:infoHeight},
  food:{id:'food',x:columnX,y:clamp(base.food+placement.food.dy,top,bottom-foodHeight),width:364,height:foodHeight}
 };
 const first=items[foodFirst?'food':'info'],second=items[foodFirst?'info':'food'];
 second.y=Math.max(second.y,first.y+first.height+gap);
 if(second.y+second.height>bottom){
  second.y=bottom-second.height;
  first.y=Math.min(first.y,second.y-gap-first.height);
 }
 const safeTop=desktop.statusBar?55:12;
 let time=null;
 if(showTime){
  const width=timeWidth,height=timeHeight;
  const desiredY=clamp(timeY+(placement.time?.dy??0),safeTop,bottom-height);
  const gaps=[
   [safeTop,first.y-8-height],
   [first.y+first.height+8,second.y-8-height],
   [second.y+second.height+8,bottom-height]
  ].filter(([start,end])=>end>=start);
  const candidates=gaps.map(([start,end])=>clamp(desiredY,start,end));
  const y=candidates.length?candidates.reduce((best,value)=>Math.abs(value-desiredY)<Math.abs(best-desiredY)?value:best,candidates[0]):desiredY;
  time={id:'time',x:clamp(columnX+(364-width)/2+(placement.time?.dx??0),8,394-width),y,width,height};
 }
 return {items,time,base,top,safeTop,bottom,timeY,frameHeight,bodyHeight:body,maxBodyHeight,cells,...(replyLayout?{replyLayout,infoHeight}:{})};
}

export function moveReplayCard(placement,id,x,y,counts,desktop,showTime,replyLayout=null){
 const layout=replayLayout(counts,desktop,showTime,placement,null,replyLayout);
 if(id==='time')return {...placement,time:{...placement.time,dx:Math.max(8,Math.min(394-layout.time.width,x))-(layout.items.info.x+(364-layout.time.width)/2),dy:y-layout.timeY}};
 const columnX=Math.max(10,Math.min(28,x));
 return {
  ...placement,
  info:{...placement.info,x:columnX},food:{...placement.food,x:columnX},
  [id]:{x:columnX,dy:y-layout.base[id]}
 };
}

export function swapReplayCards(placement,counts,desktop,showTime,replyLayout=null){
 const layout=replayLayout(counts,desktop,showTime,placement,null,replyLayout);
 const offset=Math.min(layout.items.info.y,layout.items.food.y)-layout.top;
 return {
  ...placement,
  order:placement.order==='info-first'?'food-first':'info-first',
  info:{x:layout.items.info.x,dy:offset},food:{x:layout.items.food.x,dy:offset}
 };
}

function drawReplaySticker(ctx,food,box,ui,side){
 const {x,y,width,height}=box;
 const showLabel=width>=35;
 const labelSize=Math.max(7,Math.min(12,width*.128));
 const badgeSize=Math.max(7,Math.min(11,width*.125));
 const badgeHeight=badgeSize+7;
 const imageTop=showLabel?badgeHeight*.55:2;
 const imageHeight=height-imageTop-(showLabel?labelSize+9:4);
 ui.drawFood(ctx,food,x+3,y+imageTop,Math.max(1,width-9),Math.max(1,imageHeight));
 if(!showLabel)return;
 const label=food.kcal+' kcal';
 const badgeWidth=Math.min(width-4,label.length*badgeSize*.55+12);
 const badgeX=x+width-badgeWidth-2,badgeY=y+1,radius=Math.min(6,badgeHeight/2);
 ctx.save();
 ctx.shadowColor='rgba(29,51,66,.12)';ctx.shadowBlur=2;ctx.shadowOffsetY=1;
 ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(badgeX-1,badgeY-1,badgeWidth+2,badgeHeight+2,radius+1);ctx.fill();
 ctx.shadowColor='transparent';ctx.fillStyle=side?'#fff6cd':'#d8edff';
 ctx.beginPath();ctx.roundRect(badgeX,badgeY,badgeWidth,badgeHeight,radius);ctx.fill();ctx.restore();
 ui.fitText(ctx,label,badgeX+badgeWidth/2,badgeY+3,badgeWidth-6,badgeSize,side?'#80551a':'#245f85','center',true);
 ui.fitText(ctx,food.name,x+width/2,y+imageTop+imageHeight+3,width-5,labelSize,'#171717','center');
}

export function drawMealReplay(ctx,scene,people,desktop,ui){
 const showTime=ui.showTime!==false;
 // 以整段视频的最终餐次预留格子：可见餐数仅控制揭示，不改变卡片和已有餐图几何。
 const geometryCounts=scene?.laneMeals?.map(rows=>rows.length)??scene?.counts??[0,0];
 const replyLayout=measureReplayReplies(scene,ui);
 const layout=replayLayout(geometryCounts,desktop,showTime,ui.placement,null,replyLayout);
 const {timeY,frameHeight}=layout;
 const infoY=layout.items.info.y,infoX=layout.items.info.x;
 const frameY=layout.items.food.y+13,frameX=layout.items.food.x;
 const bodyTop=frameY+28,bodyHeight=frameHeight-68;
 for(let side=0;side<2;side++){
  const infoLeft=infoX+side*REPLAY_LANE_STEP;
  const foodLeft=frameX+side*REPLAY_LANE_STEP;
  const entry=scene?.entry?.side===side?scene.entry:null;
  const increment=entry?.progress===1?entry.kcal:0;
  ui.drawInfo(ctx,infoLeft,infoY,side,REPLAY_LANE_WIDTH,increment,layout.infoHeight||90);
  ui.drawFrame(ctx,foodLeft,frameY,frameHeight,side,REPLAY_LANE_WIDTH);
  const x=foodLeft+12,width=REPLAY_CONTENT_WIDTH;
  const count=scene?.counts[side]??0;
  const cells=layout.cells[side];
  const span=Math.max(0,...cells.map(cell=>cell.x+cell.width));
  const inset=Math.max(0,(width-span)/2);
  const moving=entry&&entry.progress<1;
  const ease=moving?1-(1-entry.progress)**3:1;
  ctx.save();
  ctx.beginPath();ctx.rect(x,bodyTop,width,bodyHeight);ctx.clip();
  for(let index=0;index<count;index++){
   const cell=cells[index];
   const interpolate=(from,to)=>from+(to-from)*ease;
   drawReplaySticker(ctx,scene.laneMeals[side][index],{
    x:x+inset+cell.x,
    y:bodyTop+(moving&&index===count-1?interpolate(bodyHeight,cell.y):cell.y),
    width:cell.width,height:cell.foodHeight||cell.height
   },ui,side);
   const meal=scene.laneMeals[side][index];
   if(replyLayout){
    if(cell.replyHeight>0){
     ctx.save();ctx.translate(x+inset+cell.x,bodyTop+cell.y+cell.replyY);ctx.scale(cell.replyScale,cell.replyScale);
     ui.reply?.(ctx,'event:'+meal.replyId,{x:0,y:0,width:112,side,minY:0,maxY:cell.replyHeight/cell.replyScale,tail:'up'});ctx.restore();
    }
   }else ui.reply?.(ctx,'event:'+meal.replyId,{x:x+inset+cell.x,y:bodyTop+cell.y+cell.height*.5,width:Math.max(52,cell.width),side,minY:bodyTop,maxY:bodyTop+bodyHeight});
  }
  ctx.restore();
  if(replyLayout){
   if(replyLayout.dayHeights[side]>0)ui.reply?.(ctx,'day:'+side,{x:infoLeft+8,y:infoY+72,width:REPLAY_LANE_WIDTH-16,side,minY:infoY+72,maxY:infoY+(layout.infoHeight||90)-10});
  }else ui.reply?.(ctx,'day:'+side,{x:infoLeft+8,y:infoY+65,width:REPLAY_LANE_WIDTH-16,side,minY:infoY+65,maxY:frameY+23});
 }
 // 时间最后绘制，保留手动位置时也不会被信息卡或餐食框覆盖。
 if(showTime){if(ui.drawTime){const box=ui.drawTime(ctx,scene?.clock||'--:--',layout.time);if(box)layout.time={...layout.time,...box};}else ui.fitText(ctx,scene?.clock||'--:--',layout.time.x+layout.time.width/2,layout.time.y,layout.time.width,38,'#171717','center',true);}
 ui.text(ctx,'恰饭啦',frameX+182,frameY+frameHeight+15,11,ui.brandColor,'center');
 return layout;
}
import {widgetFontStack} from './字体设置.mjs';
