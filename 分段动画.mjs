import {stackPoints,numericError} from './输入与堆叠.mjs';
import {progressiveStackPoints,FALL_IMPACT_RATIO} from './掉落动画.mjs';

const precise=n=>Number(n.toFixed(8));
function nonnegative(value,label,quantity=false){const error=numericError(value,quantity);if(error)throw Error(label+'：'+error);return Number(value);}
export function readMealEvent(row,index,lastMinute){
 const {time}=row;
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error(`第${index+1}餐请填写有效时间`);
 const clockMinute=Number(time.slice(0,2))*60+Number(time.slice(3));
 // 时钟回到更小数值时按跨过午夜处理，例如 23:59 后的 01:10 属于次日。
 let minute=clockMinute+(lastMinute<0?0:Math.floor(lastMinute/1440)*1440);
 if(minute<lastMinute)minute+=Math.ceil((lastMinute-minute)/1440)*1440;
 if(![0,1,'0','1'].includes(row.side))throw Error('请选择进餐人');
 const kcal=nonnegative(row.kcal,`第${index+1}餐热量`);
 if(!String(row.name??'').trim())throw Error(`第${index+1}餐请填写名称`);
 if(!row.img)throw Error(`第${index+1}餐请上传餐食图片`);
 return {side:Number(row.side),time,minute,dayOffset:Math.floor(minute/1440),meal:{replyId:row.id,name:String(row.name).trim(),kcal,img:row.img,preset:row.preset,kind:'image',custom:Boolean(row.custom)}};
}
export function createSequence({mode,initial=[0,0],stages=[],events=[],food}){
 if(!['staged','linked'].includes(mode))throw Error('请选择有效的视频模式');
 const unitKcal=Number(food.kcal);if(!(unitKcal>0))throw Error('请选择换算食物');
 let quantities=mode==='staged'?initial.map((n,s)=>nonnegative(n,(s?'好友':'本人')+'起始数量',true)):[0,0];
 let totals=quantities.map(n=>precise(n*unitKcal)),meals=[null,null],clock=null;
 const initialState={quantities:[...quantities],totals:[...totals],meals:[...meals],clock:mode==='linked'?(events[0]?.time||null):clock};
 const records=mode==='staged'?stages:events;if(!records.length)throw Error(mode==='staged'?'请至少添加一次增加':'请至少添加一条餐次');
 const steps=[];let cursor=.35,lastClock=-1;
 for(let i=0;i<records.length;i++){
  const row=records[i],before={quantities:[...quantities],totals:[...totals],meals:[...meals],clock};let delta;
  if(mode==='staged'){
   delta=row.increments.map((n,s)=>nonnegative(n,'第'+(i+1)+'次'+(s?'好友':'本人')+'增加数量',true));
   quantities=quantities.map((n,s)=>precise(n+delta[s]));totals=quantities.map(n=>precise(n*unitKcal));
  }else{
   const {side,time,minute,meal}=readMealEvent(row,i,lastClock);lastClock=minute;clock=time;
   totals=[...totals];totals[side]=precise(totals[side]+meal.kcal);quantities=totals.map(n=>precise(n/unitKcal));
   meals=[...meals];meals[side]=meal;
   delta=quantities.map((n,s)=>precise(n-before.quantities[s]));
  }
  quantities.forEach((n,s)=>nonnegative(n,(s?'好友':'本人')+'累计数量',true));
  const fromCounts=before.quantities.map(n=>stackPoints(n).length),toCounts=quantities.map(n=>stackPoints(n).length),added=Math.max(...toCounts.map((n,s)=>n-fromCounts[s]));
  const interval=added<=30?.22:Math.max(.025,6/added),motion=.52+Math.max(0,added-1)*interval;
  steps.push({before,after:{quantities:[...quantities],totals:[...totals],meals:[...meals],clock},delta,fromCounts,toCounts,start:cursor,motion,interval,end:cursor+motion+.9});cursor+=motion+.9;
 }
 // 最终几何仅用于最终结果；播放几何根据当前出现数量独立计算。
 return {mode,initial:initialState,steps,sides:quantities.map(n=>stackPoints(n)),duration:cursor+.3,final:steps.at(-1).after};
}
export function sampleSequence(plan,time){
 let state=plan.initial,active=null;
 for(const step of plan.steps){if(time<step.start)break;active=step;state=step.after;if(time<step.end)break;}
 if(!active)return {...state,positions:state.quantities.map(n=>stackPoints(n)),delta:[0,0],step:-1};
 const elapsed=time-active.start,progress=Math.max(0,Math.min(1,elapsed/active.motion));
 // 按首次触地计入本轮新增量，轻弹不重复计数；不足一份的换算仍保留小数。
 const gains=active.delta.map((delta,s)=>{
  const count=active.toCounts[s]-active.fromCounts[s];
  if(!count)return precise(delta*progress);
  const impact=.52*FALL_IMPACT_RATIO,landed=elapsed<impact?0:Math.min(count,Math.floor((elapsed-impact+1e-9)/active.interval)+1);
  return landed===count?delta:Math.min(delta,landed);
 });
 const quantities=active.before.quantities.map((n,s)=>precise(n+gains[s]));
 const totals=active.after.totals.map((n,s)=>{
  const ratio=active.delta[s]?gains[s]/active.delta[s]:1;
  return ratio===1?n:Math.round(active.before.totals[s]+(n-active.before.totals[s])*ratio);
 });
 const positions=active.toCounts.map((count,s)=>progressiveStackPoints(count,active.fromCounts[s],elapsed,{lead:0,interval:active.interval,fall:.52}));
 return {...active.after,quantities,totals,positions,delta:time<active.end?gains:[0,0],step:plan.steps.indexOf(active)};
}
