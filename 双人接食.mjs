import {readMealEvent} from './分段动画.mjs';
import {calorieRollModel,drawCalorieRoll} from './双人回放.mjs';
import {widgetFontStack} from './字体设置.mjs';

export const catchPigRole='成长猪';
export const catchCustomRole='自定义上传';
export const catchAsset=name=>'assets/双人接食/'+name;
export const bookkeepingBubbleAssets=['assets/记账搭子/bubble-3d-1.png','assets/记账搭子/bubble-3d-2.png','assets/记账搭子/bubble-3d-3.png'];
const bookkeepingRoles={
 钱袋:{prefix:'money',stages:['鼓鼓钱袋','开始变瘦','只剩一半','快见底了','空空钱袋','彻底花光']},
 房子:{prefix:'home',stages:['豪华别墅','城市大平层','普通楼房','破旧小区','毛坯房','桥洞居住']},
 出行:{prefix:'travel',stages:['百万豪车','宝马','五菱宏光','两轮电动车','自行车','步行']},
 橘猫:{prefix:'orange-cat',stages:['皇冠富足','咖啡消费','努力打工','口袋空空','只剩空碗'],transparent:true},
 银虎斑:{prefix:'silver-tabby',stages:['王座富足','开心购物','优惠券生活','菜篮生活','钱包空空'],transparent:true},
 灰白猫:{prefix:'gray-white-cat',stages:['富足','消费中','持续支出','余额见底'],transparent:true},
 三花猫:{prefix:'calico-cat',stages:['富足','消费中','持续支出','余额见底'],transparent:true}
};
export const catchRoles=Object.keys(bookkeepingRoles);
export const bookkeepingStageOptions=role=>[...(bookkeepingRoles[role]?.stages||bookkeepingRoles.钱袋.stages)];
export function bookkeepingAssetStage(role,value){
 const max=Math.max(0,bookkeepingStageOptions(role).length-1);
 return Math.max(0,Math.min(max,Number.isFinite(Number(value))?Math.round(Number(value)):0));
}
const bookkeepingCrops={
 'money-1':[.08,0,.84,1],'money-2':[.04,0,.91,1],'money-3':[.1,0,.78,1],
 'money-4':[.15,0,.73,1],'money-5':[.18,0,.72,1],'money-6':[.18,0,.64,1],
 'home-1':[.03,0,.94,1],'home-2':[.28,0,.71,1],'home-3':[.27,0,.72,1],
 'home-4':[.16,0,.83,1],'home-5':[.22,0,.68,1],'home-6':[.03,0,.94,1],
 'travel-1':[.05,0,.9,1],'travel-2':[.05,0,.9,1],'travel-3':[.05,0,.9,1],
 'travel-4':[.08,0,.84,1],'travel-5':[.08,0,.84,1],'travel-6':[.08,0,.84,1]
};
const bookkeepingBottomCrops={
 'gray-white-cat-1':.86,'gray-white-cat-2':.869,'gray-white-cat-3':.851,'gray-white-cat-4':.814,
 'calico-cat-1':.862,'calico-cat-2':.863,'calico-cat-3':.849,'calico-cat-4':.826
};
const bookkeepingAsset=(role,stage)=>{
 const config=bookkeepingRoles[role]||bookkeepingRoles.钱袋,index=Math.max(1,Math.min(config.stages.length,Number(stage)||1));
 return `assets/记账搭子/${config.prefix}-${index}.png`;
};
export function catchRoleAssets(roles){return [...new Set(roles.flatMap(role=>bookkeepingStageOptions(role).map((_,index)=>bookkeepingAsset(role,index+1))))];}
const pigMoods=new Set(['none','question','sweat','both','bubble','swear','dizzy']);
const normalizePigMood=value=>pigMoods.has(value)?value:'none';
const normalizeAssetStage=value=>Math.max(0,Math.min(5,Number.isFinite(Number(value))?Math.round(Number(value)):0));
const normalizeHintText=value=>String(value||'').trim().slice(0,40);
const normalizeHintSize=value=>Math.max(10,Math.min(28,Number.isFinite(Number(value))?Math.round(Number(value)):16));
const formatMoney=value=>{
 const amount=Number(value);
 return Number.isFinite(amount)?amount.toLocaleString('zh-CN',{useGrouping:false,minimumFractionDigits:0,maximumFractionDigits:2}):'0';
};
export function createCatchPlan(events,{allowEmpty=false,orderMode='paired'}={}){
 if(!events.length){
  if(!allowEmpty)throw Error('请至少添加一条餐次');
  const empty={totals:[0,0],counts:[0,0],clock:null,pigMoods:['none','none'],hintTexts:['',''],hintSizes:[16,16],assetStages:[0,0],stageLabels:['','']};
  return {steps:[],laneSteps:[[],[]],laneMeals:[[],[]],groups:[],rounds:[],initial:empty,final:empty,duration:0,orderMode};
 }
 if(!['paired','chronological'].includes(orderMode))throw Error('请选择有效的视频接食顺序');
 let minute=-1,dayOffset=0,previousClock=null;
 const records=events.map((row,index)=>{
  if(orderMode==='paired'){
    const record=readMealEvent(row,index,minute);minute=record.minute;return {...record,pigMood:normalizePigMood(row.pigMood),sourceIndex:index};
  }
  let record;
  if(row.skip){
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time??''))throw Error(`第${index+1}个时间点请填写有效时间`);
   if(![0,1,'0','1'].includes(row.side))throw Error('请选择进餐人');
   const clockMinute=Number(row.time.slice(0,2))*60+Number(row.time.slice(3));
     record={side:Number(row.side),time:row.time,minute:clockMinute,dayOffset:0,meal:null,skip:true,pigMood:normalizePigMood(row.pigMood),hintText:normalizeHintText(row.hintText),hintSize:normalizeHintSize(row.hintSize),assetStage:normalizeAssetStage(row.assetStage),stageLabel:String(row.stageLabel||'').trim()};
    }else record={...readMealEvent(row,index,-1),pigMood:normalizePigMood(row.pigMood),hintText:normalizeHintText(row.hintText),hintSize:normalizeHintSize(row.hintSize),assetStage:normalizeAssetStage(row.assetStage),stageLabel:String(row.stageLabel||'').trim()};
  const clockMinute=record.minute;
  // 同一天内允许按人物分组填写；只有明显跨过午夜时才进入次日。
  if(previousClock!==null&&previousClock-clockMinute>720)dayOffset++;
  previousClock=clockMinute;
  return {...record,minute:clockMinute+dayOffset*1440,dayOffset,sourceIndex:index};
 });
 if(orderMode==='chronological')records.sort((a,b)=>a.minute-b.minute||a.sourceIndex-b.sourceIndex);
 const chronologicalTiming=[],chronologicalGroups=[];
 if(orderMode==='chronological'){
  let cursor=.6,index=0;
  while(index<records.length){
   const first=index,minute=records[index].minute;
   while(index<records.length&&records[index].minute===minute)index++;
    const start=cursor,groupIndex=chronologicalGroups.length,sidePositions=[0,0],recordIndexes=[],moods=['none','none'],hintTexts=['',''],hintSizes=[16,16],assetStages=[null,null],stageLabels=[null,null];
   for(let recordIndex=first;recordIndex<index;recordIndex++){
      const item=records[recordIndex];moods[item.side]=normalizePigMood(item.pigMood);hintTexts[item.side]=normalizeHintText(item.hintText);hintSizes[item.side]=normalizeHintSize(item.hintSize);assetStages[item.side]=normalizeAssetStage(item.assetStage);stageLabels[item.side]=String(item.stageLabel||'').trim();if(item.skip)continue;
    const side=item.side,groupPosition=sidePositions[side]++;
    recordIndexes.push(recordIndex);
    chronologicalTiming[recordIndex]={start:start+groupPosition*1.25,groupIndex,groupPosition};
   }
   const roundCount=Math.max(1,...sidePositions),end=start+roundCount*1.25;
     chronologicalGroups.push({index:groupIndex,start,end,minute,time:records[first].time,recordIndexes,sideCounts:sidePositions,roundCount,moods,hintTexts,hintSizes,assetStages,stageLabels});
   cursor=end;
  }
 }
 const totals=[0,0],counts=[0,0],laneMeals=[[],[]],laneSteps=[[],[]];
 const steps=records.flatMap((record,index)=>{
  if(record.skip)return [];
  const before=[...totals];totals[record.side]=Number((totals[record.side]+record.meal.kcal).toFixed(8));
  if(!Number.isSafeInteger(Math.floor(totals[record.side])))throw Error('累计热量数值过大，无法准确显示');
  const laneIndex=counts[record.side];
  counts[record.side]++;laneMeals[record.side].push(record.meal);
  const timing=chronologicalTiming[index],start=timing?.start??(.6+laneIndex*1.65),chronological=orderMode==='chronological';
  const step={...record,...timing,laneIndex,start,motion:chronological ? .82 : .42,consume:chronological ? .18 : .14,chew:.22,roll:chronological ? .14 : .4,shiftStart:chronological ? 1 : .78,shiftDuration:chronological ? .25 : .52,end:start+(chronological ? 1.25 : 1.65),before,after:{totals:[...totals],counts:[...counts],clock:record.time}};
  laneSteps[record.side].push(step);return [step];
 });
 const groups=chronologicalGroups.map(group=>({...group,steps:steps.filter(step=>step.groupIndex===group.index)}));
 const roundTotals=[0,0];
 const roundCounts=[0,0];
 let rounds;
 if(orderMode==='chronological'){
  rounds=[];
  for(const group of groups)for(let groupPosition=0;groupPosition<group.roundCount;groupPosition++){
   const before=[...roundTotals],beforeCounts=[...roundCounts],members=[null,null];
   for(const step of group.steps)if(step.groupPosition===groupPosition)members[step.side]=step;
   members.forEach((step,side)=>{if(step){roundTotals[side]=Number((roundTotals[side]+step.meal.kcal).toFixed(8));roundCounts[side]++;}});
   rounds.push({index:rounds.length,groupIndex:group.index,groupPosition,start:group.start+groupPosition*1.25,end:group.start+(groupPosition+1)*1.25,before,after:[...roundTotals],beforeCounts,afterCounts:[...roundCounts],members});
  }
 }else rounds=Array.from({length:Math.max(...counts)},(_,index)=>{
   const before=[...roundTotals],beforeCounts=[...roundCounts],members=laneSteps.map(rows=>rows[index]||null);
   members.forEach((step,side)=>{if(step){roundTotals[side]=Number((roundTotals[side]+step.meal.kcal).toFixed(8));roundCounts[side]++;}});
   return {index,start:.6+index*1.65,end:.6+(index+1)*1.65,before,after:[...roundTotals],beforeCounts,afterCounts:[...roundCounts],members};
  });
 const finalPigMoods=groups.reduce((result,group)=>group.moods?.map(normalizePigMood)||result,['none','none']);
 const finalHintTexts=groups.reduce((result,group)=>group.hintTexts?.map(normalizeHintText)||result,['','']);
 const finalHintSizes=groups.reduce((result,group)=>group.hintSizes?.map(normalizeHintSize)||result,[16,16]);
 const finalAssetStages=groups.reduce((result,group)=>result.map((value,side)=>group.assetStages?.[side]===null||group.assetStages?.[side]===undefined?value:normalizeAssetStage(group.assetStages[side])),[0,0]);
 const finalStageLabels=groups.reduce((result,group)=>result.map((value,side)=>group.stageLabels?.[side]===null||group.stageLabels?.[side]===undefined?value:String(group.stageLabels[side]||'').trim()),['','']);
 const final={totals:[...totals],counts:[...counts],clock:records.at(-1).time,pigMoods:finalPigMoods,hintTexts:finalHintTexts,hintSizes:finalHintSizes,assetStages:finalAssetStages,stageLabels:finalStageLabels};
 return {steps,laneSteps,laneMeals,groups,rounds,initial:{totals:[0,0],counts:[0,0],clock:records[0].time,pigMoods:['none','none'],hintTexts:['',''],hintSizes:[16,16],assetStages:[0,0],stageLabels:['','']},final,duration:rounds.at(-1).end+1.4,orderMode};
}
export function sampleCatch(plan,time){
 let round=null;for(const candidate of plan.rounds){if(candidate.start>time)break;round=candidate;}
 const totals=round?[...round.before]:[0,0],counts=[0,0],mealCountProgress=[0,0],calorieRolls=[null,null],entries=[null,null];
 const lanes=plan.laneMeals.map((rows,side)=>{
  const beforeCount=round?.beforeCounts?.[side]??Math.min(round?.index??0,rows.length);
  const index=Math.min(beforeCount,rows.length),step=round?.members[side];
  if(!step){counts[side]=index;mealCountProgress[side]=index;return {side,index,shift:0,entry:null};}
  const elapsed=time-step.start,impact=step.motion+step.consume;
  const raw=Math.max(0,Math.min(1,(elapsed-impact)/step.roll)),ease=1-(1-raw)**3;
  totals[side]=Number((round.before[side]+step.meal.kcal*ease).toFixed(8));counts[side]=index+(elapsed>=impact?1:0);mealCountProgress[side]=index+ease;
  if(elapsed>=impact&&raw<1&&step.meal.kcal>0)calorieRolls[side]={side,from:round.before[side],to:round.after[side],progress:ease};
  const shiftRaw=Math.max(0,Math.min(1,(elapsed-step.shiftStart)/step.shiftDuration)),shift=shiftRaw*shiftRaw*(3-2*shiftRaw);
  const entry=elapsed<step.end-step.start?{side,meal:step.meal,progress:Math.max(0,Math.min(1,elapsed/step.motion)),consumeProgress:Math.max(0,Math.min(1,(elapsed-step.motion)/step.consume)),opacity:Math.max(0,1-Math.max(0,elapsed-step.motion)/step.consume),mouthOpen:!(elapsed>=impact&&elapsed<impact+step.chew),increment:elapsed>=impact?step.meal.kcal:0}:null;
  entries[side]=entry;return {side,index,shift,entry,consumed:elapsed>=impact};
 });
 const ratioProgress=round?1-(1-Math.max(0,Math.min(1,(time-round.start-.56)/.4)))**3:0;
 const ratio=round?catchShare(round.before)+(catchShare(round.after)-catchShare(round.before))*ratioProgress:.5;
 const latestStep=round?.members.filter(Boolean).sort((a,b)=>b.minute-a.minute)[0];
 const laneClocks=plan.laneSteps.map((steps,side)=>{
  const active=round?.members?.[side];if(active)return active.time;
  const beforeCount=round?.beforeCounts?.[side]??0;
  return (beforeCount>0?steps[Math.min(beforeCount-1,steps.length-1)]:steps[0])?.time||'--:--';
 });
 const currentGroup=plan.orderMode==='chronological'?plan.groups.find(group=>time<group.end):null;
 const activeRound=round&&time<round.end?round:null;
 const waitingRounds=plan.orderMode==='chronological'?plan.rounds.filter(candidate=>candidate.start>time).map(candidate=>candidate.members.map(step=>step?.meal||null)):[];
 const queueElapsed=activeRound?time-activeRound.start:0,queueShiftRaw=Math.max(0,Math.min(1,(queueElapsed-1)/.25)),queueShift=queueShiftRaw*queueShiftRaw*(3-2*queueShiftRaw);
 const currentPigMoods=['none','none'],pigMoodPops=[1,1],hintTexts=['',''],hintSizes=[16,16],assetStages=[0,0],assetStageTransitions=[null,null],stageLabels=['',''];
 if(plan.orderMode==='chronological')for(const group of plan.groups){
  if(time<group.start)break;
  for(let side=0;side<2;side++){
   const next=normalizePigMood(group.moods?.[side]),changed=next!==currentPigMoods[side];
   currentPigMoods[side]=next;
   hintTexts[side]=normalizeHintText(group.hintTexts?.[side]);
   hintSizes[side]=normalizeHintSize(group.hintSizes?.[side]);
   if(changed&&next!=='none'){
    const raw=Math.max(0,Math.min(1,(time-group.start)/.34));
    pigMoodPops[side]=raw===1?1:1+(2.70158*(raw-1)**3+1.70158*(raw-1)**2);
   }
  }
  const transitionStart=group.end-.25;
  for(let side=0;side<2;side++){
   const selected=group.assetStages?.[side];if(selected===null||selected===undefined)continue;
   const from=assetStages[side],to=normalizeAssetStage(selected);
   if(time<transitionStart)continue;
   const raw=Math.max(0,Math.min(1,(time-transitionStart)/.25)),progress=raw<.5?4*raw*raw*raw:1-(-2*raw+2)**3/2;
   if(from!==to&&raw<1)assetStageTransitions[side]={from,to,progress};
   assetStages[side]=to;
   stageLabels[side]=String(group.stageLabels?.[side]||'').trim();
  }
 }
 return {time,totals,counts,mealCountProgress,finalTotals:[...plan.final.totals],finalCounts:[...plan.final.counts],pigMoods:currentPigMoods,pigMoodPops,hintTexts,hintSizes,assetStages,assetStageTransitions,stageLabels,clock:latestStep?.time||currentGroup?.time||plan.initial.clock,laneMeals:plan.laneMeals,waitingRounds,queueCount:plan.rounds.length,queueOccupied:activeRound?1:0,queueShift,lanes,entries,entry:entries.find(Boolean)||null,calorieRolls,calorieRoll:calorieRolls.find(Boolean)||null,laneClocks,ratio,orderMode:plan.orderMode};
}
export function catchShare(totals){const sum=totals[0]+totals[1];return sum?Math.max(.2,Math.min(.8,totals[0]/sum)):.5;}
export function catchLongGeometry(plan,roles=['奶牛猫','手提袋'],getImage=()=>null,rowSpacing=132,customRoles=[]){
 const ratio=catchShare(plan.final.totals),widths=[326*ratio,326*(1-ratio)];
  const roleHeight=Math.max(...roles.map((role,side)=>{
  if(role===catchPigRole)return 128;
  if(role===catchCustomRole){const custom=customRoles[side],img=custom&&getImage(custom.mode==='original'?custom.original:custom.cutout);return img?Math.min(246,widths[side]-18)*img.height/img.width:90;}
  const variant=widths[side]<124?'窄':widths[side]>202?'宽':'常规';
  const img=getImage(catchAsset(`${role}-${variant}-张嘴-${side?'右':'左'}.png`));
  return img?Math.min(246,widths[side]-18)*img.height/img.width:90;
 }));
 const height=Math.max(874*360/402,292+Math.max(...plan.final.counts)*rowSpacing+roleHeight+48);
 return {width:360,height,counts:plan.final.counts,ratio:catchShare(plan.final.totals)};
}

export function catchStageGeometry(height){return {floorY:height-18,baseY:height-58.25,baseHeight:71.25};}
export function catchColumnLayout(count,box,bodyTop=292,rowSpacing=132){
 const bottom=(box.openY??box.y)-16,contentHeight=Math.max(0,count*rowSpacing-10);
 const top=Math.max(bodyTop,bottom-contentHeight);
 return {top,bottom,rows:Array.from({length:count},(_,index)=>({y:top+index*rowSpacing,height:rowSpacing-10}))};
}

function catchChronologicalQueueLayout(box,count,bodyTop=292){
 const bottom=(box.openY??box.y)-16,spacing=122,scale=1,itemHeight=122,foodHeight=88;
 return {bottom,spacing,scale,itemHeight,foodHeight,firstY:bottom-itemHeight};
}

// 原始张嘴 PNG 内的开口位置。以角色自身坐标定位，不能用角色头顶作为落点。
const catchMouthAnchors={
 '奶牛猫':{x:.5,y:.54,w:.48,h:.56},
 '手提袋':{x:.5,y:.43,w:.43,h:.22,bin:true},
 '鲨鱼':{x:.56,y:.49,w:.3,h:.17},
 '柴犬':{x:.5,y:.68,w:.53,h:.46},
 '马桶':{x:.62,y:.73,w:.4,h:.16},
 '黄脸':{x:.5,y:.7,w:.6,h:.4},
 '成长猪':{x:.5,y:.55,w:.34,h:.31}
};
export function catchBiteGeometry(box,entry,bodyTop=292){
 const anchor=box.customRole?{x:Number(box.customRole.mouthX)||.5,y:Number(box.customRole.mouthY)||.65,w:.19,h:.13}:catchMouthAnchors[box.role],mx=box.customRole?anchor.x:(box.side?1-anchor.x:anchor.x);
 let mouth={x:box.x+box.width*mx,y:box.y+box.height*anchor.y,width:box.width*anchor.w,height:box.height*anchor.h,bin:Boolean(anchor.bin)};
 if(box.rotation){
  const cx=box.x+box.width/2,cy=box.y+box.height/2,dx=mouth.x-cx,dy=mouth.y-cy,cos=Math.cos(box.rotation),sin=Math.sin(box.rotation);
  mouth={...mouth,x:cx+dx*cos-dy*sin,y:cy+dx*sin+dy*cos,width:Math.abs(cos)*mouth.width+Math.abs(sin)*mouth.height,height:Math.abs(sin)*mouth.width+Math.abs(cos)*mouth.height};
 }
 const width=entry.origin?.width??Math.min(112,box.width),height=entry.origin?.height??88,progress=entry.progress,consume=entry.consumeProgress||0;
 const approach=Math.max(0,Math.min(1,(progress-.55)/.45)),ease=approach*approach*(3-2*approach);
 const fit=Math.min(1,mouth.width*.66/width,mouth.height*.66/height);
 const scale=(1+(fit-1)*ease)*(1-consume*.85);
 const startY=entry.origin?entry.origin.y+height/2:bodyTop+8+height/2;
 const startX=entry.origin?.x!==undefined?entry.origin.x+width/2:mouth.x;
 const centerX=startX+(mouth.x-startX)*progress**1.45;
 const centerY=startY+(mouth.y-startY)*progress**1.45+consume*mouth.height*.65;
 return {mouth,centerX,x:centerX-width*scale/2,y:centerY-height*scale/2,width:width*scale,height:height*scale,labelOpacity:Math.max(0,1-approach*2),consume};
}

function drawCatchBite(c,entry,box,ui){
 const bite=catchBiteGeometry(box,entry),m=bite.mouth;
 c.save();c.globalAlpha=entry.opacity;
 if(bite.consume>0){
  c.beginPath();
  if(m.bin)c.rect(m.x-m.width/2,0,m.width,m.y+m.height/2);
  else c.ellipse(m.x,m.y,m.width/2,m.height/2,0,0,Math.PI*2);
  c.clip();
 }
 const imageBounds=ui.food(c,entry.meal,bite.x,bite.y,bite.width,bite.height)||{x:bite.x,y:bite.y,width:bite.width,height:bite.height};
 c.globalAlpha*=bite.labelOpacity;
 if(bite.labelOpacity>0){
  ui.fitText(c,entry.meal.name,bite.centerX,bite.y+bite.height+5,Math.min(112,box.width),11,'#171717','center');
  ui.text(c,entry.meal.kcal+' kcal',bite.centerX,bite.y+bite.height+22,10,'#8b8b91','center');
 }
 c.restore();return imageBounds;
}

function drawCatchCalories(c,total,roll,side,color,ui,increment=0){
 c.save();
 const model=roll?calorieRollModel(roll.from,roll.to,roll.progress):null;
 c.font='700 23px '+widgetFontStack();
 const fromWidth=c.measureText(model?.fromText??String(total)).width,toWidth=c.measureText(model?.toText??String(total)).width;
 c.font='500 10px '+widgetFontStack();const unitWidth=c.measureText('kcal').width;
 const scale=Math.min(1,90/(Math.max(fromWidth,toWidth)+4+unitWidth));
 const width=(fromWidth+(toWidth-fromWidth)*(model?.progress??0))*scale,gap=4*scale;
 const x=side?292-width-gap-unitWidth*scale:80,y=173;
 let drawnWidth=width;
 if(model)drawnWidth=drawCalorieRoll(c,model,x,y,23*scale,color,700);
 else ui.text(c,total,x,y,23*scale,color,'left',true);
 const baselineOffset=(font,label)=>{
  c.font=font;c.textBaseline='alphabetic';const a=c.measureText(label).actualBoundingBoxAscent;
  c.textBaseline='top';return a-c.measureText(label).actualBoundingBoxAscent;
 };
 const baseline=y+baselineOffset(`700 ${23*scale}px ${widgetFontStack()}`,'0');
 const unitY=baseline-baselineOffset(`500 ${10*scale}px ${widgetFontStack()}`,'kcal');
 ui.text(c,'kcal',x+drawnWidth+gap,unitY,10*scale,'#171717');
 if(increment>0){
  const label='+'+increment,maxWidth=side?90:100;
  c.font='500 12px '+widgetFontStack();
  const labelWidth=Math.min(c.measureText(label).width,maxWidth);
  const incrementX=Math.max(x,Math.min(x+drawnWidth+2,(side?292:180)-labelWidth));
  ui.fitText(c,label,incrementX,y-5,maxWidth,12,'#e53935','left');
 }
 c.restore();
}

function pigGrowthScale(total,finalTotal,count,finalCount){
 const calorieProgress=finalTotal>0?Math.max(0,total)/finalTotal:0;
 const mealProgress=finalCount>0?Math.max(0,count)/finalCount:0;
 // 角色大小以热量差为主，餐数只保留少量影响；避免低热量但餐数相同时看起来几乎一样大。
 return .45+1.35*Math.min(1,.92*calorieProgress+.08*mealProgress);
}

function growthLaneShare(scene){
 const totals=scene.totals||[0,0],counts=scene.counts||[0,0];
 const finalTotal=Math.max(1,...(scene.finalTotals||totals)),finalCount=Math.max(1,...(scene.finalCounts||counts));
 const scores=[0,1].map(side=>.9*(Math.max(0,totals[side]||0)/finalTotal)+.1*(Math.max(0,counts[side]||0)/finalCount));
 return Math.max(.25,Math.min(.75,.5+(scores[0]-scores[1])*.34));
}

function pigBoxForLane(side,left,right,bottom,scene,role=catchPigRole,ui=null,{mouthOpen=true,chew=false,mood='none',customRole=null}={}){
 const laneWidth=right-left,total=scene.totals?.[side]||0,count=scene.counts?.[side]||0;
 const finalTotal=Math.max(1,...(scene.finalTotals||scene.totals||[total])),finalCount=Math.max(1,...(scene.finalCounts||scene.counts||[count]));
 const growth=pigGrowthScale(total,finalTotal,count,finalCount);
 let width=Math.min(laneWidth-14,104*growth),height=width*.92,src=null;
 if(role===catchCustomRole){
  src=customRole?.mode==='original'?customRole?.original:customRole?.cutout||customRole?.original;
  const img=ui?.getImage?.(src);
  if(img){
   const ratio=img.height/img.width;
   height=96*growth;width=height/Math.max(.01,ratio);
   if(width>laneWidth-14){width=laneWidth-14;height=width*ratio;}
  }
 }else if(role!==catchPigRole){
  // 成长样式固定使用同一套角色原图，仅用一个缩放系数同步改变宽高。
  // “窄／常规／宽”素材的原始宽高比不同，随接食框切换会造成只横向变宽的错觉。
  const variant='常规';
  src=catchAsset(`${role}-${variant}-${mouthOpen&&!chew?'张嘴':'闭嘴'}-${side?'右':'左'}.png`);
  const img=ui?.getImage?.(src);
  if(img){
   const ratio=img.height/img.width;
   height=96*growth;width=height/Math.max(.01,ratio);
   if(width>laneWidth-14){width=laneWidth-14;height=width*ratio;}
   if(mood==='dizzy'&&height>laneWidth-14){const fit=(laneWidth-14)/height;width*=fit;height*=fit;}
  }
 }
 const dizzy=mood==='dizzy',rotation=dizzy?(side?Math.PI/2:-Math.PI/2):0;
 const y=dizzy?bottom-(height+width)/2:bottom-height;
 const openY=dizzy?bottom-width:bottom-height;
 return {role,side,src,x:left+(laneWidth-width)/2,y,width,height,openY,growth,rotation,dizzy,customRole};
}

function drawPigMood(c,box,mood='none',pop=1){
 if(mood==='none'||mood==='dizzy')return;
 const scale=Math.max(.05,pop||1),cx=box.x+box.width*.5,top=box.y-box.height*.04;
 c.save();c.translate(cx,top);c.scale(scale,scale);
 if(mood==='question'||mood==='both'){
  const shift=box.side?box.width*.22:-box.width*.22;
  c.fillStyle='#302b31';c.textAlign='center';c.textBaseline='middle';c.font=`800 ${Math.max(14,box.width*.17)}px system-ui,-apple-system,'Segoe UI','Microsoft YaHei',sans-serif`;
  c.save();c.rotate(-.15);c.fillText('?',shift-box.width*.18,-box.height*.05);c.restore();
  c.font=`800 ${Math.max(18,box.width*.22)}px system-ui,-apple-system,'Segoe UI','Microsoft YaHei',sans-serif`;
  c.save();c.rotate(.12);c.fillText('?',shift,-box.height*.14);c.restore();
  c.font=`800 ${Math.max(12,box.width*.14)}px system-ui,-apple-system,'Segoe UI','Microsoft YaHei',sans-serif`;
  c.fillText('?',shift+box.width*.18,box.height*.01);
 }
 if(mood==='sweat'||mood==='both'){
  const drop=(x,y,size,flip=1)=>{c.save();c.translate(x,y);c.scale(flip,1);c.fillStyle='#63c8ef';c.strokeStyle='#2c91bd';c.lineWidth=Math.max(1,box.width*.012);c.beginPath();c.moveTo(0,-size);c.bezierCurveTo(size*.85,-size*.15,size*.72,size*.8,0,size);c.bezierCurveTo(-size*.72,size*.8,-size*.85,-size*.15,0,-size);c.closePath();c.fill();c.stroke();c.restore();};
  drop(-box.width*.42,box.height*.08,Math.max(5,box.width*.065),-1);
  drop(box.width*.43,box.height*.17,Math.max(4,box.width*.052),1);
 }
 if(mood==='swear'){
  c.fillStyle='#302b31';c.textAlign='center';c.textBaseline='middle';c.font=`900 ${Math.max(15,box.width*.18)}px system-ui,-apple-system,'Segoe UI','Microsoft YaHei',sans-serif`;
  c.save();c.rotate(-.07);c.fillText('￥#%@',0,-box.height*.14);c.restore();
 }
 c.restore();
}

function drawSpiralEye(c,x,y,r,phase=0){
 c.save();c.translate(x,y);c.rotate(phase);c.strokeStyle='#423238';c.lineWidth=Math.max(1.2,r*.18);c.lineCap='round';c.beginPath();
 for(let angle=0;angle<=Math.PI*4.5;angle+=.18){const radius=r*(angle/(Math.PI*4.5)),px=Math.cos(angle)*radius,py=Math.sin(angle)*radius;if(angle===0)c.moveTo(px,py);else c.lineTo(px,py);}
 c.stroke();c.restore();
}

function drawGrowthPig(c,box,{mouthOpen=false,chew=false,mood='none',moodPop=1,time=0,redFaceLevel=0}={}){
 const {x,y,width:w,height:h}=box,line=Math.max(1.2,w*.018),red=Math.max(0,Math.min(1,Number(redFaceLevel)||0)),pink=`rgb(${Math.round(245-57*red)},${Math.round(165-145*red)},${Math.round(173-125*red)})`,dark='#423238';
 c.save();
 if(box.rotation){const cx=x+w/2,cy=y+h/2;c.translate(cx,cy);c.rotate(box.rotation);c.translate(-cx,-cy);}
 c.lineJoin='round';c.lineCap='round';c.strokeStyle=dark;c.lineWidth=line;
 // 耳朵
 c.fillStyle=pink;
 c.beginPath();c.moveTo(x+w*.14,y+h*.2);c.quadraticCurveTo(x+w*.02,y+h*.02,x+w*.28,y+h*.11);c.closePath();c.fill();c.stroke();
 c.beginPath();c.moveTo(x+w*.86,y+h*.2);c.quadraticCurveTo(x+w*.98,y+h*.02,x+w*.72,y+h*.11);c.closePath();c.fill();c.stroke();
 // 圆润身体
 c.beginPath();c.moveTo(x+w*.5,y+h*.08);c.bezierCurveTo(x+w*.82,y+h*.05,x+w*.94,y+h*.3,x+w*.91,y+h*.67);c.bezierCurveTo(x+w*.89,y+h*.91,x+w*.72,y+h*.94,x+w*.5,y+h*.91);c.bezierCurveTo(x+w*.28,y+h*.94,x+w*.11,y+h*.91,x+w*.09,y+h*.67);c.bezierCurveTo(x+w*.06,y+h*.3,x+w*.18,y+h*.05,x+w*.5,y+h*.08);c.closePath();c.fill();c.stroke();
 // 蹄子
 for(const cx of [.28,.72]){c.fillStyle=`rgb(${Math.round(247-42*red)},${Math.round(181-136*red)},${Math.round(187-122*red)})`;c.beginPath();c.ellipse(x+w*cx,y+h*.89,w*.11,h*.075,0,0,Math.PI*2);c.fill();c.stroke();c.beginPath();c.moveTo(x+w*cx,y+h*.85);c.lineTo(x+w*cx,y+h*.91);c.stroke();}
 // 眼睛
 if(mood==='dizzy'){
  drawSpiralEye(c,x+w*.34,y+h*.38,w*.07,time*7);
  drawSpiralEye(c,x+w*.66,y+h*.38,w*.07,-time*7);
 }else if(chew){
  for(const cx of [.34,.66]){c.beginPath();c.arc(x+w*cx,y+h*.39,w*.055,0,Math.PI);c.stroke();}
 }else{
  for(const cx of [.34,.66]){c.fillStyle='#fff';c.beginPath();c.arc(x+w*cx,y+h*.38,w*.075,0,Math.PI*2);c.fill();c.stroke();c.fillStyle=dark;c.beginPath();c.arc(x+w*(cx+(cx<.5?.018:-.018)),y+h*.39,w*.026,0,Math.PI*2);c.fill();}
 }
 // 鼻子
 c.fillStyle=`rgb(${Math.round(245-40*red)},${Math.round(143-111*red)},${Math.round(154-96*red)})`;c.beginPath();c.ellipse(x+w*.5,y+h*.52,w*.14,h*.095,0,0,Math.PI*2);c.fill();c.stroke();
 c.fillStyle=dark;for(const cx of [.455,.545]){c.beginPath();c.ellipse(x+w*cx,y+h*.525,w*.014,h*.022,0,0,Math.PI*2);c.fill();}
 if(red>0){
  c.save();c.globalAlpha=.86*red;c.fillStyle='#df1238';c.shadowColor='rgba(223,18,56,.78)';c.shadowBlur=w*.075;
  for(const cx of [.25,.75]){c.beginPath();c.ellipse(x+w*cx,y+h*.59,w*.085,h*.047,0,0,Math.PI*2);c.fill();}
  c.restore();
 }
 // 嘴部状态
 if(mouthOpen){
  c.fillStyle=dark;c.beginPath();c.ellipse(x+w*.5,y+h*.67,w*.145,h*.14,0,0,Math.PI*2);c.fill();c.stroke();
  c.fillStyle='#f17f91';c.beginPath();c.ellipse(x+w*.5,y+h*.73,w*.08,h*.045,0,0,Math.PI*2);c.fill();
 }else if(chew){
  c.beginPath();c.arc(x+w*.5,y+h*.66,w*.065,.1,Math.PI-.1);c.stroke();
  c.fillStyle='#f48d99';for(const cx of [.25,.75]){c.globalAlpha=.6;c.beginPath();c.ellipse(x+w*cx,y+h*.59,w*.07,h*.035,0,0,Math.PI*2);c.fill();}c.globalAlpha=1;
 }else{
  c.beginPath();c.arc(x+w*.5,y+h*.63,w*.07,.08,Math.PI-.08);c.stroke();
 }
 c.restore();drawPigMood(c,box,mood,moodPop);
}

const redRoleCanvases=[null,null];
function redRoleImageSource(box,ui,redFaceLevel){
 const level=Math.max(0,Math.min(1,Number(redFaceLevel)||0)),img=ui.getImage?.(box.src);
 if(!img)return null;
 if(level<=.001)return img;
 const sw=img.naturalWidth||img.videoWidth||img.width||1,sh=img.naturalHeight||img.videoHeight||img.height||1,scale=Math.min(1,512/Math.max(sw,sh)),width=Math.max(1,Math.round(sw*scale)),height=Math.max(1,Math.round(sh*scale));
 let layer=redRoleCanvases[box.side];
 if(!layer){layer=document.createElement('canvas');redRoleCanvases[box.side]=layer;}
 if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height;}
 const lc=layer.getContext('2d');lc.clearRect(0,0,width,height);lc.globalCompositeOperation='source-over';lc.globalAlpha=1;lc.drawImage(img,0,0,width,height);
 lc.globalCompositeOperation='source-atop';lc.fillStyle=`rgba(190,4,36,${(.68*level).toFixed(3)})`;lc.fillRect(0,0,width,height);lc.globalCompositeOperation='source-over';
 return layer;
}
function drawRedRoleImage(c,box,ui,redFaceLevel){
 const image=redRoleImageSource(box,ui,redFaceLevel);
 if(image)c.drawImage(image,box.x,box.y,box.width,box.height);
 else ui.draw(c,box.src,box.x,box.y,box.width,box.height);
}

function drawCustomRoleMouth(c,box,ui,{mouthOpen=false,chew=false,redFaceLevel=0}={}){
 const openness=mouthOpen?1:chew?.18:0;if(openness<=.001)return;
 const image=redRoleImageSource(box,ui,redFaceLevel);if(!image)return;
 const iw=image.naturalWidth||image.videoWidth||image.width||1,ih=image.naturalHeight||image.videoHeight||image.height||1;
 const mouthX=Math.max(.05,Math.min(.95,Number(box.customRole?.mouthX)||.5)),mouthY=Math.max(.08,Math.min(.94,Number(box.customRole?.mouthY)||.65));
 const mx=box.x+box.width*mouthX,my=box.y+box.height*mouthY,base=Math.max(1,Math.min(box.width,box.height));
 const rx=Math.max(3.5,base*.075),ry=Math.max(2.5,base*.045),zoneRx=rx*1.75,zoneRy=ry*2.65,gap=ry*(.25+.78*openness);
 c.save();c.beginPath();c.ellipse(mx,my,zoneRx,zoneRy,0,0,Math.PI*2);c.clip();c.clearRect(mx-zoneRx-2,my-zoneRy-2,zoneRx*2+4,zoneRy*2+4);
 const cavity=c.createLinearGradient(mx,my-ry,mx,my+ry);cavity.addColorStop(0,'#24171c');cavity.addColorStop(.58,'#3a2027');cavity.addColorStop(1,'#6d3540');
 c.fillStyle=cavity;c.beginPath();c.moveTo(mx-rx,my);c.bezierCurveTo(mx-rx*.72,my-ry*.92,mx+rx*.72,my-ry*.92,mx+rx,my);c.bezierCurveTo(mx+rx*.72,my+ry*(.78+.25*openness),mx-rx*.72,my+ry*(.78+.25*openness),mx-rx,my);c.closePath();c.fill();
 const top=my-zoneRy,bottom=my+zoneRy,steps=Math.max(24,Math.ceil(zoneRy*2)),strip=(bottom-top)/steps;
 c.imageSmoothingEnabled=true;
 for(let index=0;index<steps;index++){
  const y=top+index*strip,center=y+strip/2,distance=Math.min(1,Math.abs(center-my)/zoneRy),influence=(1-distance)**1.65,direction=center<my?-1:1,shift=direction*gap*influence;
  const sourceY=Math.max(0,(y-box.y)/box.height*ih),sourceBottom=Math.min(ih,(y+strip+1-box.y)/box.height*ih),sourceHeight=Math.max(.01,sourceBottom-sourceY);
  c.drawImage(image,0,sourceY,iw,sourceHeight,box.x,y+shift,box.width,strip+1.25);
 }
 c.restore();
}

function drawRoleBlush(c,box,level){
 level=Math.max(0,Math.min(1,Number(level)||0));if(level<=.001)return;
 const mouthX=box.customRole?Number(box.customRole.mouthX)||.5:.5,mouthY=box.customRole?Number(box.customRole.mouthY)||.65:.57,spread=Math.min(.2,Math.max(.1,box.width>box.height?.14:.18));
 c.save();c.globalAlpha=.82*level;c.fillStyle='#df1238';c.shadowColor='rgba(223,18,56,.78)';c.shadowBlur=Math.max(3,box.width*.072);
 for(const cx of [mouthX-spread,mouthX+spread]){c.beginPath();c.ellipse(box.x+box.width*cx,box.y+box.height*(mouthY-.055),Math.max(4,box.width*.065),Math.max(2.5,box.height*.035),0,0,Math.PI*2);c.fill();}
 c.restore();
}

function drawGrowthRole(c,box,ui,{mouthOpen=false,chew=false,mood='none',moodPop=1,time=0,redFaceLevel=0}={}){
 if(box.role===catchPigRole){drawGrowthPig(c,box,{mouthOpen,chew,mood,moodPop,time,redFaceLevel});return;}
 c.save();
 if(box.rotation){const cx=box.x+box.width/2,cy=box.y+box.height/2;c.translate(cx,cy);c.rotate(box.rotation);c.translate(-cx,-cy);}
 drawRedRoleImage(c,box,ui,redFaceLevel);
 if(box.customRole)drawCustomRoleMouth(c,box,ui,{mouthOpen,chew,redFaceLevel});
 drawRoleBlush(c,box,redFaceLevel);
 if(mood==='dizzy'){
  drawSpiralEye(c,box.x+box.width*.36,box.y+box.height*.38,Math.max(5,box.width*.065),time*7);
  drawSpiralEye(c,box.x+box.width*.64,box.y+box.height*.38,Math.max(5,box.width*.065),-time*7);
 }
 c.restore();drawPigMood(c,box,mood,moodPop);
}

function accumulatedRedFaceLevel(scene,side,enabled){
 if(!enabled)return 0;
 const meals=Math.max(0,Number(scene.mealCountProgress?.[side]??scene.counts?.[side])||0);
 // 每一餐吞入时都继续增加红度；采用渐近曲线，第一餐只红一部分，后续餐次仍会持续加深。
 return 1-Math.exp(-.58*meals);
}

export function catchReplyAnchor(meal,side,slot,imageBounds,opacity=1){
 const food=imageBounds||slot;
 return {meal,side,x:slot.x,width:slot.width,y:food.y-84,aboveY:food.y-4,imageBounds:food,replyOpacity:opacity,tailTarget:{x:food.x+food.width*.78,y:food.y+food.height*.1}};
}

const bookkeepingTransparentCache=new Map();
function bookkeepingTransparentImage(src,ui){
 const image=ui.getImage?.(src);if(!image)return null;
 const role=Object.values(bookkeepingRoles).find(item=>src.includes('/'+item.prefix+'-'));
 if(role?.transparent)return image;
 const cached=bookkeepingTransparentCache.get(src);if(cached)return cached;
 const width=image.naturalWidth||image.width||1,height=image.naturalHeight||image.height||1,layer=document.createElement('canvas');
 layer.width=width;layer.height=height;
 const lc=layer.getContext('2d',{willReadFrequently:true});lc.drawImage(image,0,0,width,height);
 try{
  const pixels=lc.getImageData(0,0,width,height),data=pixels.data;
   const seen=new Uint8Array(width*height),queue=new Int32Array(width*height);let head=0,tail=0;
   const background=index=>{const offset=index*4,r=data[offset],g=data[offset+1],b=data[offset+2];return Math.min(r,g,b)>226&&Math.max(r,g,b)-Math.min(r,g,b)<30;};
   const add=index=>{if(index<0||index>=seen.length||seen[index]||!background(index))return;seen[index]=1;queue[tail++]=index;};
   for(let x=0;x<width;x++){add(x);add((height-1)*width+x);}
   for(let y=0;y<height;y++){add(y*width);add(y*width+width-1);}
   while(head<tail){
    const index=queue[head++],x=index%width,y=Math.floor(index/width);data[index*4+3]=0;
    if(x>0)add(index-1);if(x+1<width)add(index+1);if(y>0)add(index-width);if(y+1<height)add(index+width);
   }
  let minX=width,minY=height,maxX=-1,maxY=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>8){
   if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
  }
  lc.putImageData(pixels,0,0);
  if(maxX>=minX&&maxY>=minY)layer.bookkeepingBounds={x:minX,y:minY,width:maxX-minX+1,height:maxY-minY+1};
 }catch{}
 bookkeepingTransparentCache.set(src,layer);return layer;
}
function bookkeepingStage(role,index=0){
 const stages=bookkeepingStageOptions(role);index=bookkeepingAssetStage(role,index);
 return {progress:stages.length>1?index/(stages.length-1):0,index,label:stages[index]};
}
function drawBookkeepingAsset(c,ui,role,stage,x,bottom,width,{scale=1,alpha=1,offsetY=0}={}){
 const src=bookkeepingAsset(role,stage.index+1),image=bookkeepingTransparentImage(src,ui);if(!image)return null;
 const sourceWidth=image.width||1,sourceHeight=image.height||1,bounds=image.bookkeepingBounds;
 const assetKey=src.split('/').at(-1)?.replace(/\.png$/i,''),bottomCrop=bookkeepingBottomCrops[assetKey]||1,croppedSourceHeight=Math.max(1,Math.floor(sourceHeight*bottomCrop));
 const padding=bounds?Math.max(2,Math.round(Math.max(bounds.width,bounds.height)*.018)):0;
 const sx=bounds?Math.max(0,bounds.x-padding):0,sy=bounds?Math.max(0,bounds.y-padding):0;
 const sw=bounds?Math.min(sourceWidth-sx,bounds.width+padding*2):sourceWidth,sh=bounds?Math.min(croppedSourceHeight-sy,bounds.height+padding*2):croppedSourceHeight;
 const ratio=sh/sw,moneyScale=role==='钱袋'?1-stage.progress*.38:1,w=width*moneyScale*scale,h=w*ratio,y=bottom-h+offsetY;
 c.save();c.globalAlpha=alpha;c.drawImage(image,sx,sy,sw,sh,x-w/2,y,w,h);c.restore();return {x:x-w/2,y,width:w,height:h,cx:x,cy:y+h/2};
}
function drawBookkeepingAssetState(c,ui,role,index,transition,x,bottom,width){
 index=bookkeepingAssetStage(role,index);
 if(transition)transition={...transition,from:bookkeepingAssetStage(role,transition.from),to:bookkeepingAssetStage(role,transition.to)};
 if(!transition||transition.from===transition.to)return drawBookkeepingAsset(c,ui,role,bookkeepingStage(role,index),x,bottom,width);
 const p=Math.max(0,Math.min(1,transition.progress)),lift=Math.sin(p*Math.PI)*7;
 const oldBox=drawBookkeepingAsset(c,ui,role,bookkeepingStage(role,transition.from),x,bottom,width,{scale:1-.13*p,alpha:1-p,offsetY:lift});
 const pop=p<.7?.82+Math.sin(p/.7*Math.PI)*.22:1+(1-p)*.04;
 const newBox=drawBookkeepingAsset(c,ui,role,bookkeepingStage(role,transition.to),x,bottom,width,{scale:pop,alpha:p,offsetY:-lift*.35});
 return p<.45?oldBox:newBox;
}
function wrapBookkeepingHint(c,text,maxWidth,maxLines=3){
 const chars=[...String(text||'')],lines=[];let line='';
 for(const char of chars){
  const next=line+char;
  if(line&&c.measureText(next).width>maxWidth){lines.push(line);line=char;if(lines.length===maxLines-1)break;}
  else line=next;
 }
 const used=lines.join('').length;
 if(line&&lines.length<maxLines)lines.push(line);
 if(used+line.length<chars.length&&lines.length){
  let last=lines.at(-1);
  while(last&&c.measureText(last+'…').width>maxWidth)last=last.slice(0,-1);
  lines[lines.length-1]=(last||'')+'…';
 }
 return lines.length?lines:['又花钱啦'];
}
function drawBookkeepingHint(c,box,mood='none',pop=1,text='',fontSize=16,laneLeft=0,laneRight=360,bodyTop=105,bubbleStyle='1',ui=null){
 if(!box||mood==='none')return;
 if(mood!=='bubble'){drawPigMood(c,{...box,y:box.y+Math.min(14,box.height*.1)},mood,pop);return;}
 const scale=Math.max(.05,pop||1),size=Math.max(10,Math.min(28,Number(fontSize)||16)),maxWidth=Math.max(62,Math.min(132,laneRight-laneLeft-18));
 c.save();c.font=`800 ${size}px ${widgetFontStack()}`;
 const lines=wrapBookkeepingHint(c,text||'又花钱啦',maxWidth-22,3),lineHeight=size*1.16;
 const textWidth=Math.max(...lines.map(line=>c.measureText(line).width)),width=Math.max(64,Math.min(maxWidth,textWidth+22)),height=Math.max(34,lines.length*lineHeight+14);
 const styleIndex=Math.max(0,Math.min(2,Math.round(Number(bubbleStyle)||1)-1)),bubbleImage=ui?.getImage?.(bookkeepingBubbleAssets[styleIndex]);
 if(bubbleImage){
  const bubbleWidth=Math.max(86,Math.min(maxWidth,textWidth+30)),bubbleHeight=Math.max(58,Math.min(96,bubbleWidth*.67+(lines.length-1)*8),lines.length*lineHeight+28);
  const preferredX=box.side?box.x+box.width*.18-bubbleWidth:box.x+box.width*.82;
  const x=Math.max(laneLeft+5,Math.min(laneRight-bubbleWidth-5,preferredX)),y=Math.max(bodyTop+5,box.y-bubbleHeight+5),tailOnLeft=box.cx<x+bubbleWidth/2;
  c.translate(x+bubbleWidth/2,y+bubbleHeight/2);c.scale(scale,scale);c.translate(-x-bubbleWidth/2,-y-bubbleHeight/2);
  c.save();
  if(tailOnLeft)c.drawImage(bubbleImage,x,y,bubbleWidth,bubbleHeight);
  else{c.translate(x+bubbleWidth,y);c.scale(-1,1);c.drawImage(bubbleImage,0,0,bubbleWidth,bubbleHeight);}
  c.restore();
  c.fillStyle='#171717';c.textAlign='center';c.textBaseline='middle';c.font=`800 ${size}px ${widgetFontStack()}`;
  const textY=y+bubbleHeight*.43;
  lines.forEach((line,index)=>c.fillText(line,x+bubbleWidth/2,textY+(index-(lines.length-1)/2)*lineHeight));
  c.restore();return;
 }
 const preferredX=box.side?box.x+box.width*.18-width:box.x+box.width*.82;
 const x=Math.max(laneLeft+7,Math.min(laneRight-width-7,preferredX)),y=Math.max(bodyTop+8,box.y-height-18);
 const tailOnLeft=box.cx<x+width/2,tailX=tailOnLeft?x+width*.31:x+width*.69,tailDirection=tailOnLeft?-1:1;
 c.translate(x+width/2,y+height/2);c.scale(scale,scale);c.translate(-x-width/2,-y-height/2);
 const bubblePath=()=>{
  c.beginPath();c.moveTo(x+width*.18,y+height*.06);
  c.bezierCurveTo(x+width*.04,y+height*.14,x-width*.015,y+height*.38,x+width*.015,y+height*.58);
  c.bezierCurveTo(x+width*.045,y+height*.82,x+width*.22,y+height*.97,x+width*.47,y+height*.99);
  c.bezierCurveTo(x+width*.74,y+height*1.02,x+width*.94,y+height*.88,x+width*.985,y+height*.62);
  c.bezierCurveTo(x+width*1.025,y+height*.36,x+width*.93,y+height*.13,x+width*.76,y+height*.055);
  c.bezierCurveTo(x+width*.59,y-height*.02,x+width*.34,y-height*.015,x+width*.18,y+height*.06);c.closePath();
 };
 const fill=c.createRadialGradient(x+width*.43,y+height*.28,1,x+width*.5,y+height*.49,Math.max(width*.62,height*.92));
 fill.addColorStop(0,'#ffffff');fill.addColorStop(.48,'#fbfbfb');fill.addColorStop(.72,'#e9e9e9');fill.addColorStop(.88,'#c8c8c8');fill.addColorStop(1,'#8d8d8d');
 const tailFill=c.createLinearGradient(tailX,y+height-2,tailX+tailDirection*18,y+height+18);
 tailFill.addColorStop(0,'#eeeeee');tailFill.addColorStop(.52,'#c1c1c1');tailFill.addColorStop(1,'#858585');
 c.save();c.shadowColor='rgba(22,22,22,.24)';c.shadowBlur=9;c.shadowOffsetX=tailDirection*.6;c.shadowOffsetY=2.8;
 c.fillStyle=tailFill;c.lineJoin='round';c.beginPath();
 c.moveTo(tailX-tailDirection*8,y+height-5);
 c.bezierCurveTo(tailX-tailDirection*5,y+height+5,tailX+tailDirection*2,y+height+10,tailX+tailDirection*17,y+height+13);
 c.bezierCurveTo(tailX+tailDirection*9,y+height+6,tailX+tailDirection*7,y+height-1,tailX+tailDirection*6,y+height-7);
 c.closePath();c.fill();
 c.fillStyle=fill;bubblePath();c.fill();c.restore();
 c.save();bubblePath();c.clip();
 const topGlow=c.createLinearGradient(0,y,0,y+height*.56);topGlow.addColorStop(0,'rgba(255,255,255,.94)');topGlow.addColorStop(.55,'rgba(255,255,255,.18)');topGlow.addColorStop(1,'rgba(255,255,255,0)');
 c.fillStyle=topGlow;c.beginPath();c.ellipse(x+width*.48,y+height*.23,width*.34,height*.18,0,0,Math.PI*2);c.fill();
 const lowerShade=c.createLinearGradient(0,y+height*.58,0,y+height);lowerShade.addColorStop(0,'rgba(80,80,80,0)');lowerShade.addColorStop(1,'rgba(70,70,70,.22)');
 c.fillStyle=lowerShade;c.fillRect(x-2,y+height*.54,width+4,height*.5);c.restore();
 c.save();c.strokeStyle='rgba(255,255,255,.82)';c.lineWidth=1.15;c.lineCap='round';c.beginPath();c.moveTo(x+width*.23,y+height*.1);c.bezierCurveTo(x+width*.39,y+height*.015,x+width*.61,y+height*.02,x+width*.75,y+height*.09);c.stroke();c.restore();
 c.fillStyle='#171717';c.textAlign='center';c.textBaseline='middle';c.font=`800 ${size}px ${widgetFontStack()}`;
 lines.forEach((line,index)=>c.fillText(line,x+width/2,y+height/2+(index-(lines.length-1)/2)*lineHeight));
 c.restore();
}
function drawMoneyBurst(c,box,progress){
 if(!box)return;
 for(let index=0;index<7;index++){
  const p=(progress*1.8+index/7)%1,angle=-Math.PI*.96+index/6*Math.PI*.92,radius=18+p*58;
  const x=box.cx+Math.cos(angle)*radius,y=box.cy+Math.sin(angle)*radius-p*18;
  c.save();c.globalAlpha=Math.sin(p*Math.PI);c.translate(x,y);c.rotate(angle+p*1.8);c.fillStyle=index%2?'#ff8fa0':'#ffc1cb';c.strokeStyle='#332d31';c.lineWidth=1.2;c.beginPath();c.roundRect(-9,-5,18,10,2);c.fill();c.stroke();c.fillStyle='#fff';c.font=`800 7px ${widgetFontStack()}`;c.textAlign='center';c.textBaseline='middle';c.fillText('¥',0,.5);c.restore();
 }
}
function drawHanddrawnRoundRect(c,x,y,width,height,radius,color,lineWidth=5){
 c.save();c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';
 for(const [dx,dy,alpha,scale,bend] of [[0,0,.78,1,1.1],[1.2,-.7,.42,.7,-1],[-.8,.9,.28,.52,.65]]){
  const left=x+dx,top=y+dy,right=x+width-dx,bottom=y+height-dy,r=Math.min(radius,width/2,height/2);
  c.globalAlpha=alpha;c.lineWidth=lineWidth*scale;c.beginPath();
  c.moveTo(left+r,top);c.quadraticCurveTo((left+right)/2,top+bend,right-r,top);
  c.quadraticCurveTo(right,top,right,top+r);c.quadraticCurveTo(right+bend,(top+bottom)/2,right,bottom-r);
  c.quadraticCurveTo(right,bottom,right-r,bottom);c.quadraticCurveTo((left+right)/2,bottom-bend,left+r,bottom);
  c.quadraticCurveTo(left,bottom,left,bottom-r);c.quadraticCurveTo(left-bend,(top+bottom)/2,left,top+r);c.quadraticCurveTo(left,top,left+r,top);c.stroke();
 }
 c.restore();
}
function drawBookkeepingMeal(c,ui,meal,cx,cy,maxWidth,{scale=1,alpha=1,rotation=0}={}){
 const baseWidth=Math.max(62,Math.min(126,maxWidth)),width=baseWidth*scale;
 const imageSize=Math.max(48,Math.min(72,baseWidth*.62))*scale;
 const nameSize=Math.max(12,Math.min(14,baseWidth*.12))*scale;
 const amountSize=Math.max(12,Math.min(14,baseWidth*.115))*scale;
 const labelGap=5*scale,lineGap=4*scale,height=imageSize+nameSize+amountSize+labelGap+lineGap;
 c.save();c.globalAlpha=alpha;c.translate(cx,cy);c.rotate(rotation);
 const top=-height/2;
 c.save();c.shadowColor='rgba(36,39,42,.18)';c.shadowBlur=5*scale;c.shadowOffsetY=2*scale;
 ui.food(c,meal,-imageSize/2,top,imageSize,imageSize);c.restore();
 const nameY=top+imageSize+labelGap,amountY=nameY+nameSize+lineGap;
 ui.fitText(c,meal.name||'消费',0,nameY,width,nameSize,'#252225','center',true);
 ui.fitText(c,'-¥'+formatMoney(meal.kcal),0,amountY,width,amountSize,'#e65f54','center',true);
 c.restore();
 return {x:cx-width/2,y:cy-height/2,width,height};
}
function drawBookkeepingStack(c,ui,scene,side,left,right,assetBox,entry){
 const rows=scene.laneMeals?.[side]||[],lane=scene.lanes?.[side]||{index:0,consumed:false},settled=Math.max(0,Math.min(rows.length,scene.counts?.[side]||0));
 const stackTop=105,stackBottom=assetBox?Math.max(274,assetBox.y-10):332;
 const itemWidth=Math.max(62,right-left-22),center=(left+right)/2;
 const sampleHeight=Math.max(96,Math.min(109,Math.min(126,itemWidth)*.62+37)),spacing=sampleHeight+12;
 const firstCenter=stackBottom-sampleHeight/2;
 const active=entry&&!(lane.consumed||entry.consumeProgress>=1);
 const p=active?Math.max(0,Math.min(1,entry.progress)):0,ease=1-(1-p)**3,shift=active?ease*spacing:0;
 for(let offset=0;offset<settled;offset++){
  const meal=rows[settled-1-offset],cy=firstCenter-spacing*offset-shift;
  if(cy+sampleHeight/2<stackTop)continue;
  drawBookkeepingMeal(c,ui,meal,center,cy,itemWidth);
 }
 if(!active||!assetBox)return;
 const endY=firstCenter,startY=assetBox.y+assetBox.height*.2;
 const x=center,y=startY+(endY-startY)*ease;
 const scale=.5+.5*ease,alpha=Math.min(1,p*7);
 drawBookkeepingMeal(c,ui,entry.meal,x,y,itemWidth,{scale,alpha});
}
function drawBookkeepingStatsPanel(c,settings){
 const style=settings.summaryStyle||'plain',x=7,y=5,width=346,height=88;
 c.save();c.shadowColor='rgba(52,81,94,.18)';c.shadowBlur=8;c.shadowOffsetY=3;
 let fill='#fff';
 if(style==='gradient'){fill=c.createLinearGradient(x,y,x+width,y);fill.addColorStop(0,settings.summaryStartColor||'#eef9ff');fill.addColorStop(1,settings.summaryEndColor||'#fff6df');}
 c.fillStyle=fill;c.beginPath();c.roundRect(x,y,width,height,25);c.fill();c.restore();
 if(style==='outline')drawHanddrawnRoundRect(c,x,y,width,height,25,settings.summaryBorderColor||'#63c7ef',4.6);
 else{c.save();c.strokeStyle='rgba(91,189,229,.42)';c.lineWidth=1.3;c.beginPath();c.roundRect(x,y,width,height,25);c.stroke();c.restore();}
}
function drawBookkeepingLane(c,ui,side,left,right,top,bottom,settings){
 const style=settings.boxStyle||'plain',width=right-left,color=side?(settings.rightBoxColor||'#f2bd32'):(settings.leftBoxColor||'#55bde8');
 let fill='rgba(255,255,255,.91)';
 if(style==='gradient'){fill=c.createLinearGradient(0,top,0,bottom);fill.addColorStop(0,'rgba(255,255,255,.97)');fill.addColorStop(1,color);}
 ui.round(c,left,top,width,bottom-top,15,fill);
 if(style==='outline')drawHanddrawnRoundRect(c,left,top,width,bottom-top,15,color,6.4);
 else{c.save();c.strokeStyle=style==='gradient'?color+'aa':'rgba(94,124,137,.2)';c.lineWidth=style==='gradient'?1.8:1.1;c.beginPath();c.roundRect(left,top,width,bottom-top,15);c.stroke();c.restore();}
}

function drawPigGrowthCatchScene(c,scene,people,settings,ui,{height=874*360/402,long=false}={}){
 height=480;
 if(settings.background&&ui.cover)ui.cover(c,settings.background,0,0,360,height);
 const share=Math.max(.2,Math.min(.8,scene.ratio??growthLaneShare(scene))),split=8+344*share,gap=5,laneEdges=[[8,split-gap/2],[split+gap/2,352]],bottom=470,bodyTop=105;
 drawBookkeepingStatsPanel(c,settings);
 const accent=settings.kcalColor||'#f26b16';
 ui.avatar(c,people[0].avatar,20,18,48);ui.avatar(c,people[1].avatar,292,18,48);
 ui.fitText(c,people[0].name,78,16,88,14,'#171717','left',true);ui.fitText(c,people[1].name,282,16,88,14,'#171717','right',true);
 ui.fitText(c,`¥${formatMoney(scene.totals[0])}`,78,37,96,24,accent,'left',true);ui.fitText(c,`¥${formatMoney(scene.totals[1])}`,282,37,96,24,accent,'right',true);
 ui.fitText(c,'VS',180,30,44,24,settings.vsColor||'#f26b16','center',true);
 for(let side=0;side<2;side++){
   const goal=Math.max(0,Number(people[side]?.goal)||0),total=Math.max(0,Number(scene.totals?.[side])||0),trackX=side?190:78,trackWidth=92,align=side?'right':'left',labelX=side?282:78;
  const percent=goal>0?Math.round(total/goal*100):0;
  const overBudget=goal>0&&total>goal,budgetColor=overBudget?'#e60012':(side?'#f2bd32':'#55bde8');
   ui.fitText(c,`预算 ¥${formatMoney(goal)} · ${percent}%`,labelX,65,trackWidth,10.5,overBudget?'#d60000':'#5f656a',align,true);
   ui.round(c,trackX,81,trackWidth,7,3.5,overBudget?'rgba(230,0,18,.18)':'rgba(122,135,143,.18)');
  const progress=goal>0?Math.min(1,total/goal):0;
   if(progress>0)ui.round(c,side?trackX+trackWidth-trackWidth*progress:trackX,81,trackWidth*progress,7,Math.min(3.5,trackWidth*progress/2),budgetColor);
 }
 for(let side=0;side<2;side++){
  const [left,right]=laneEdges[side];drawBookkeepingLane(c,ui,side,left,right,bodyTop,bottom,settings);
 }

 const roleBoxes=[],columns=[{rows:[]},{rows:[]}];
 for(let side=0;side<2;side++){
   const [left,right]=laneEdges[side],role=settings.roles[side]||'钱袋',stageIndex=bookkeepingAssetStage(role,scene.assetStages?.[side]??0),rawTransition=long?null:scene.assetStageTransitions?.[side],transition=rawTransition?{...rawTransition,from:bookkeepingAssetStage(role,rawTransition.from),to:bookkeepingAssetStage(role,rawTransition.to)}:null,stage=bookkeepingStage(role,transition?.to??stageIndex),entry=scene.entries?.[side]??(scene.entry?.side===side?scene.entry:null);
   const center=(left+right)/2,assetWidth=Math.max(48,Math.min(122,right-left-28)),showStageLabel=settings.stageLabelVisible!==false,assetBottom=showStageLabel?430:462;
    const changing=Boolean(transition&&transition.from!==transition.to),shakeProgress=changing?Math.max(0,Math.min(1,transition.progress)):0,shakeEnvelope=Math.sin(shakeProgress*Math.PI);
   const shakeX=Math.sin(shakeProgress*Math.PI*10)*(side?-1:1)*4.2*shakeEnvelope;
   const shakeY=-Math.abs(Math.sin(shakeProgress*Math.PI*8))*1.8*shakeEnvelope;
   c.save();c.beginPath();c.roundRect(left,bodyTop,right-left,bottom-bodyTop,15);c.clip();
   const assetBox=drawBookkeepingAssetState(c,ui,role,stageIndex,transition,center+shakeX,assetBottom+shakeY,assetWidth);
  roleBoxes.push({...assetBox,role,side,openY:assetBox?.y||330});
  if(showStageLabel){
   const customLabel=String(scene.stageLabels?.[side]||'').trim(),label=customLabel||stage.label,labelWidth=Math.min(94,right-left-14);
   if(settings.stageLabelBackground!==false)ui.round(c,center-labelWidth/2,438,labelWidth,25,13,settings.stageLabelBackgroundColor||'#5f5d60');
   ui.fitText(c,label,center,444,Math.max(42,labelWidth-10),9.5,settings.stageLabelTextColor||'#fff','center',true);
  }
  drawBookkeepingStack(c,ui,scene,side,left,right,assetBox,long?null:entry);
  if(role==='钱袋'&&entry&&!long)drawMoneyBurst(c,assetBox,Math.max(0,entry.progress+(entry.consumeProgress||0)));
   drawBookkeepingHint(c,assetBox,scene.pigMoods?.[side]||'none',scene.pigMoodPops?.[side]??1,scene.hintTexts?.[side]||'',scene.hintSizes?.[side]??16,left,right,bodyTop,settings.bubbleStyle||'1',ui);
  if(!entry&&!scene.counts?.[side])ui.fitText(c,'等待第一笔消费',center,210,Math.max(48,right-left-18),10,'#9a9498','center');
  c.restore();
 }
 if(ui.showTime){
  const label=(scene.clock||'--:--').replace(/^0(?=\d:)/,'');if(ui.drawTime)ui.drawTime(c,label,{side:'shared',x:126,y:101,width:108,height:48,size:30,lineX:split},360,height);
 }
 return {height,ratio:share,bodyTop,bodyBottom:bottom,edges:[8,split,352],laneEdges,roleBoxes,columns,stage:{floorY:bottom,baseY:bottom,baseHeight:0}};
}

// 店铺顶部、立柱、底座分别来自原版独立透明素材，中段只沿纵向延展。
export function drawCatchScene(c,scene,people,settings,ui,{height=874*360/402,long=false}={}){
 if(scene.orderMode==='chronological'&&settings.chronologicalStyle==='pig-growth')return drawPigGrowthCatchScene(c,scene,people,settings,ui,{height,long});
 const image=(name,x,y,w,h)=>ui.draw(c,catchAsset(name),x,y,w,h);
 c.fillStyle='#f6f5f3';c.fillRect(0,0,360,height);
 const system=(label,x,y,size,align='left')=>{c.save();c.font=`500 ${size}px system-ui,-apple-system,'Segoe UI','Microsoft YaHei',sans-serif`;c.textBaseline='top';c.textAlign=align;c.fillStyle='#171717';c.fillText(label,x,y);c.restore();};
 if(settings.statusBar!==false){system(settings.clock||'13:25',24,9,12);system('64%',336,9,11,'right');image('状态信号.svg',269,9,36,14);}
 const headerShift=0;
 const date=new Date(settings.date+'T12:00:00');
 if(settings.showDateRow??settings.showHeader!==false){
 image('返回.svg',16,47,14,21);image('设置.svg',323,46,21,21);
 system(Number.isNaN(+date)?'':`${date.getMonth()+1}月${date.getDate()}日`,180,48,17,'center');
 }
 if(settings.showFriends??settings.showHeader!==false){
 if(ui.drawFriends)ui.drawFriends(c);
 else{
 const monday=new Date(date);monday.setDate(date.getDate()-(date.getDay()+6)%7);
 for(let i=0;i<7;i++){
  const x=26+i*51.3,d=new Date(monday);d.setDate(monday.getDate()+i);const selected=d.toDateString()===date.toDateString();
  ui.text(c,['一','二','三','四','五','六','日'][i],x,88,12,'#606367','center');
  if(selected||(d<date&&(i===0||i===2)))image('日历猫爪.png',x-16,106,32,32);
  else ui.text(c,d.getDate(),x,113,14,d>date?'#a0a0a0':'#171717','center',true);
  if(selected){c.fillStyle='#09b7f3';c.beginPath();c.arc(x,140,2,0,Math.PI*2);c.fill();}
 }
 }
 }
 c.save();c.translate(0,-headerShift);height+=headerShift;
 const timeOffset=0;

 c.save();c.translate(0,timeOffset);height-=timeOffset;
 const stage=catchStageGeometry(height),ratio=scene.ratio??catchShare(scene.totals),edges=[17,17+326*ratio,343],bottom=stage.floorY,bodyTop=292,chronological=scene.orderMode==='chronological';
 c.fillStyle='#e6f7ff';c.fillRect(17,254,edges[1]-17,bottom-254);
 c.fillStyle='#fff8df';c.fillRect(edges[1],254,343-edges[1],bottom-254);
 c.save();c.beginPath();c.rect(17,254,326,bottom-254);c.clip();c.globalAlpha=.09;
 image('顶棚投影.png',.5,273,357,41.5);image('立柱投影.png',4,273,36,bottom-270);
 c.translate(360,0);c.scale(-1,1);image('立柱投影.png',4,273,36,bottom-270);c.restore();
 const roleBoxes=settings.roles.map((role,side)=>{
  const laneWidth=edges[side+1]-edges[side],variant=laneWidth<124?'窄':laneWidth>202?'宽':'常规';
   if(role===catchPigRole)return pigBoxForLane(side,edges[side],edges[side+1],bottom,scene);
  if(role===catchCustomRole){
   const customRole=settings.customRoles?.[side],src=customRole?.mode==='original'?customRole?.original:customRole?.cutout||customRole?.original,img=ui.getImage(src),width=Math.min(246,laneWidth-18),h=img?width*img.height/img.width:90;
   return {src,role,side,x:edges[side]+(laneWidth-width)/2,y:bottom-h,width,height:h,openY:bottom-h,customRole};
  }
  const openSrc=catchAsset(`${role}-${variant}-张嘴-${side?'右':'左'}.png`);
  const entry=scene.entries?.[side]??(scene.entry?.side===side?scene.entry:null);
  const src=!long&&entry?.mouthOpen===false?catchAsset(`${role}-${variant}-闭嘴-${side?'右':'左'}.png`):openSrc,img=ui.getImage(src),openImage=ui.getImage(openSrc);
  const width=Math.min(246,laneWidth-18),h=img?width*img.height/img.width:70;
  const openHeight=openImage?width*openImage.height/openImage.width:h;
  return {src,role,side,x:edges[side]+(laneWidth-width)/2,y:bottom-h,width,height:h,openY:bottom-openHeight};
 });
 const replyAnchors=[],replyBand=ui.replyBand||0,rowSpacing=132+replyBand;
 const columns=scene.laneMeals.map((rows,side)=>catchColumnLayout(rows.length,roleBoxes[side],bodyTop,rowSpacing));
 c.save();c.beginPath();c.rect(19,283,322,Math.max(1,bottom-283));c.clip();
 if(long){
  for(let side=0;side<2;side++){
   const rows=scene.laneMeals[side],left=edges[side]+9,width=edges[side+1]-edges[side]-18;
   if(!rows.length)ui.fitText(c,'今天还没记录',left+width/2,columns[side].bottom-18,width,12,'#8a9297','center');
   rows.forEach((meal,index)=>{
    const y=columns[side].rows[rows.length-1-index].y+replyBand;
    const slot={x:left+2,y:y+2,width:width-4,height:88},bounds=ui.food(c,meal,slot.x,slot.y,slot.width,slot.height);
    replyAnchors.push(catchReplyAnchor(meal,side,slot,bounds));
    ui.fitText(c,meal.name,left+width/2,y+95,width,11,'#171717','center');
    ui.text(c,meal.kcal+' kcal',left+width/2,y+112,10,'#8b8b91','center');
   });
  }
 }else if(!chronological){
  // 两列从初始画面就排好队；底部餐食被吞入后，后续餐食整列下移一格。
  for(let side=0;side<2;side++){
   const rows=scene.laneMeals[side],box=roleBoxes[side],lane=scene.lanes?.[side]||{index:0,shift:0,entry:null};
   const left=edges[side]+9,width=edges[side+1]-edges[side]-18,firstY=box.openY-16-122;
   for(let index=lane.index;index<rows.length;index++){
    if(index===lane.index&&(lane.entry||lane.consumed))continue;
    const y=firstY-(index-lane.index)*rowSpacing+lane.shift*rowSpacing;
    if(y+132<bodyTop)continue;
    const meal=rows[index],slot={x:left+2,y:y+2,width:width-4,height:88},bounds=ui.food(c,meal,slot.x,slot.y,slot.width,slot.height);
    replyAnchors.push(catchReplyAnchor(meal,side,slot,bounds));
    ui.fitText(c,meal.name,left+width/2,y+95,width,11,'#171717','center');
    ui.text(c,meal.kcal+' kcal',left+width/2,y+112,10,'#8b8b91','center');
   }
  }
 }else{
  // 一个共享时间模式：时间点是统一的纵向队列；两边同一行同步下落，不吃的一侧保留空位。
  for(let side=0;side<2;side++){
   const rows=scene.waitingRounds||[],box=roleBoxes[side];
   const left=edges[side]+9,width=edges[side+1]-edges[side]-18;
   const occupied=scene.queueOccupied||0;
   const queue=catchChronologicalQueueLayout(box,scene.queueCount||rows.length,bodyTop);
   for(let index=0;index<rows.length;index++){
    const meal=rows[index]?.[side];if(!meal)continue;
    const y=queue.firstY-(index+occupied)*queue.spacing+(scene.queueShift||0)*queue.spacing;
    if(y+queue.itemHeight<bodyTop)continue;
    const slot={x:left+2,y:y+2,width:width-4,height:queue.foodHeight},bounds=ui.food(c,meal,slot.x,slot.y,slot.width,slot.height);
    replyAnchors.push(catchReplyAnchor(meal,side,slot,bounds));
    ui.fitText(c,meal.name,left+width/2,y+queue.foodHeight+7*queue.scale,width,Math.max(6,11*queue.scale),'#171717','center');
    ui.text(c,meal.kcal+' kcal',left+width/2,y+queue.foodHeight+24*queue.scale,Math.max(6,10*queue.scale),'#8b8b91','center');
   }
  }
 }
 c.restore();
 image('店铺立柱.png',-11,282,382,Math.max(1,bottom-282));
 image('店铺底座.png',-11,stage.baseY,382,stage.baseHeight);
 for(const box of roleBoxes){
  const entry=scene.entries?.[box.side]??(scene.entry?.side===box.side?scene.entry:null);
  if(box.role===catchPigRole)drawGrowthPig(c,box,{mouthOpen:!long&&Boolean(entry?.mouthOpen),chew:!long&&entry?.mouthOpen===false,mood:scene.pigMoods?.[box.side]||'none',moodPop:scene.pigMoodPops?.[box.side]??1});
  else if(box.role===catchCustomRole)drawGrowthRole(c,box,ui,{mouthOpen:!long&&Boolean(entry?.mouthOpen),chew:!long&&entry?.mouthOpen===false});
  else ui.draw(c,box.src,box.x,box.y,box.width,box.height);
 }
 // 下落餐食位于角色前景，抵达真实嘴部开口后向内缩入，并由开口边缘裁切。
 if(!long)for(let side=0;side<2;side++){
  const entry=scene.entries?.[side]??(scene.entry?.side===side?scene.entry:null),box=roleBoxes[side];
  if(entry?.opacity>0){
   const width=edges[side+1]-edges[side]-22;
   const queue=chronological?catchChronologicalQueueLayout(box,scene.queueCount||scene.laneMeals[side].length,bodyTop):null;
   const origin={x:edges[side]+11,width,height:queue?.foodHeight??88,y:(queue?.firstY??box.openY-16-122)+2};
   const bounds=drawCatchBite(c,{...entry,origin},box,ui);
   replyAnchors.push(catchReplyAnchor(entry.meal,side,{x:edges[side]+11,width:edges[side+1]-edges[side]-22},bounds,entry.opacity));
  }
 }
 image('店铺雨棚.png',-11,213,382,70.8);
 image('双方统计板.png',0,150,360,97.33);
 for(let side=0;side<2;side++){
  const person=people[side],ax=side?296:20,nx=side?276:80,align=side?'right':'left',total=scene.totals[side],over=total>person.goal;
  ui.avatar(c,person.avatar,ax,169,44);ui.round(c,ax,205,44,17,9,side?'#fff6cd':'#d8edff');ui.fitText(c,person.name,ax+22,207,40,10,'#171717','center');
  const roll=scene.calorieRolls?.[side]??(scene.calorieRoll?.side===side?scene.calorieRoll:null);
  const entry=scene.entries?.[side]??(scene.entry?.side===side?scene.entry:null);
  drawCatchCalories(c,total,roll,side,over?'#d73535':'#171717',ui,long?0:entry?.increment||0);
  const percent=person.goal>0?Math.round(total/person.goal*100):null;
  ui.fitText(c,`目标 ${person.goal} · ${percent===null?'—':percent+'%'}`,nx,201,85,9,'#7c7c9b',align);
  const budgetOver=person.goal>0&&total>person.goal,budgetBarColor=budgetOver?'#e60012':(side?'#ffbf12':'#09b7f3');
  const px=side?200:80;ui.round(c,px,218,80,9,4.5,budgetOver?'rgba(230,0,18,.18)':'#ececec');
  const progress=person.goal>0?Math.min(1,total/person.goal):0;
  if(progress>0)ui.round(c,px,218,80*progress,9,Math.min(4.5,40*progress),budgetBarColor);
 }
 // 仅为画面中仍存在的餐食绘制回复；吞入后不生成残留气泡。
 for(const anchor of replyAnchors){
  const facing=replyAnchors.some(other=>other.side!==anchor.side&&Math.abs(other.aboveY-anchor.aboveY)<84&&ui.hasReply?.('event:'+other.meal.replyId));
  c.save();c.globalAlpha*=anchor.replyOpacity;
  ui.reply?.(c,'event:'+anchor.meal.replyId,{...anchor,allowOverflow:!facing,align:'right',tail:'down',minY:bodyTop,maxY:anchor.aboveY});c.restore();
 }
 for(let side=0;side<2;side++)ui.reply?.(c,'day:'+side,{x:side?191:19,y:239,width:150,side,minY:239,maxY:290});
 c.restore();c.restore();
 if(ui.showTime){
  const timeSides=Array.isArray(ui.timeSides)&&ui.timeSides.length?ui.timeSides:[0,1];
  if(timeSides.includes('shared')){
   const label=(scene.clock||'--:--').replace(/^0(?=\d:)/,'');
   if(ui.drawTime)ui.drawTime(c,label,{side:'shared',x:122,y:168,width:116,height:62,size:38,lineX:edges[1]},360,height);
  }else for(const side of timeSides.filter(side=>side===0||side===1)){
   const label=(scene.laneClocks?.[side]||'--:--').replace(/^0(?=\d:)/,'');
   if(ui.drawTime)ui.drawTime(c,label,{side,x:side?199:44,y:168,width:116,height:62,size:38,lineX:edges[1]},360,height);
  }
 }
 return {height:height+timeOffset-headerShift,ratio,bodyTop:bodyTop+timeOffset,bodyBottom:Math.min(...roleBoxes.map(box=>box.openY))-16,edges,roleBoxes,columns,stage};
}
