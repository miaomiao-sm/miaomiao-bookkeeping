import {stackPoints} from './输入与堆叠.mjs';
import {hasSoftwareMp4,recordSoftwareMp4} from './MP4导出.mjs';
import {standardizeMp4} from './标准MP4封装.mjs';

export const FALL_IMPACT_RATIO=.78;

// 绘制／编码卡顿时保留中间画面，不用经过的墙钟时间跳过餐次。
export function createAnimationClock(maxStep=.05){
 let previous=null,elapsed=0;
 return now=>{if(previous!==null)elapsed+=Math.min(maxStep,Math.max(0,(now-previous)/1000));previous=now;return elapsed;};
}

// 沿用静态换算图的数量与落点，不另改业务换算规则。
export function createFallPlan(quantities){
 const sides=quantities.map(n=>stackPoints(n)),count=Math.max(...sides.map(p=>p.length));
 const interval=count<=30?.22:Math.max(.025,6/count),lead=.3,fall=.52,hold=1;
 return {sides,count,interval,lead,fall,duration:lead+Math.max(0,count-1)*interval+fall+hold};
}
export function fallingPoint(point,index,time,plan){
 const [x,y,size]=point,start=plan.lead+index*plan.interval,progress=(time-start)/plan.fall;
 if(progress<0)return null;
 if(progress>=1)return point;
 // 加速落下，最后轻弹一下；先到底层，再逐个往上堆。
 const hit=FALL_IMPACT_RATIO,from=-size-8;
 const py=progress<hit?from+(y-from)*(progress/hit)**2:y-Math.sin((progress-hit)/(1-hit)*Math.PI)*Math.min(8,size*.09);
 return [x,py,size];
}
// 只按当前已开始掉落的图案排版；到第7个才对本侧做平滑收缩。
export function progressiveStackPoints(finalCount,initialCount,time,{lead=0,interval=.22,fall=.52}={}){
 const added=finalCount-initialCount,started=time<lead?0:Math.min(added,Math.floor((time-lead+1e-9)/interval)+1),count=initialCount+started;
 let points=stackPoints(count);
 if(started>0&&count>6){const before=stackPoints(count-1),start=lead+(started-1)*interval,p=Math.max(0,Math.min(1,(time-start)/Math.min(.18,interval))),ease=p*p*(3-2*p);points=points.map((point,i)=>i<before.length?point.map((n,j)=>before[i][j]+(n-before[i][j])*ease):point);}
 return points.map((point,i)=>i<initialCount?point:fallingPoint(point,i-initialCount,time,{lead,interval,fall})).filter(Boolean);
}
export function sampleFallSide(plan,side,time){return progressiveStackPoints(plan.sides[side].length,0,time,plan);}
// 每帧按动画时间采样，编码耗时不会改变成片时间轴。
export function canExportMp4(){return hasSoftwareMp4();}
export async function recordAnimation(surface,drawFrame,duration,options={}){
 if(!Number.isFinite(duration)||duration<=0)throw Error('视频时长无效，请检查动画设置');
 const result=await recordSoftwareMp4(surface,drawFrame,duration,options);
 result.blob=await standardizeMp4(result.blob,{...options,expectedFrameRate:30,expectedSamples:result.frames});
 return result;
}
