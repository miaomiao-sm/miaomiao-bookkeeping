import {replyError,replyVisible} from './评价气泡.mjs';

// 保留旧单条 key；扩展条目按对象原有插入顺序排列，避免删除或改时间后乱序。
export function catchDailyReplyKeys(state,side){
 if(!state||typeof state!=='object'||Array.isArray(state))return [];
 if(side!==0&&side!==1&&side!=='0'&&side!=='1')return [];
 const base='day:'+side,prefix=base+':';
 return Object.keys(state).filter(key=>{
  if(key===base)return true;
  if(!key.startsWith(prefix))return false;
  const suffix=key.slice(prefix.length);
  return /^[1-9]\d*$/.test(suffix)&&Number.isSafeInteger(Number(suffix));
 });
}

function catchDailySortedEntries(state,side){
 return catchDailyReplyKeys(state,side)
  .map((key,index)=>({key,reply:state[key],index,start:Number(state[key]?.start)}))
  .filter(entry=>entry.reply?.enabled===true&&!replyError(entry.reply))
  .sort((a,b)=>a.start-b.start||a.index-b.index);
}

export function selectedCatchDailyReply(state,side,time){
 const entries=catchDailySortedEntries(state,side);
 if(time===null)return entries.at(-1)||null;
 if(!Number.isFinite(time))return null;
 let selected=null;
 for(const entry of entries){if(entry.start>time)break;selected=entry;}
 // 先选最后开始的条目，再判断是否结束，结束后不能回退到更早的评价。
 return selected&&replyVisible(selected.reply,time,0)?selected:null;
}

export function catchDailyPlanEntries(state){
 const entries=[];
 for(const side of [0,1]){
  const last=catchDailySortedEntries(state,side).at(-1);
  // 较早条目都被后来条目的开始时间截断，只有最后一条可能延长片尾。
  if(last)entries.push({reply:last.reply,appears:0});
 }
 return entries;
}
