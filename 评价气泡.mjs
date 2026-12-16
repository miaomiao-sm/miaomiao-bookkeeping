import {replyReaction} from './表情回复素材.mjs';
// 评价属于推广作品数据，不改变 App 的回复业务规则。
const validReplyBackground=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
export function replyDefaults(start=0){return {enabled:false,reaction:'',text:'',start:String(Math.round(start*10)/10),duration:'3',hold:false,background:'#ffffff'};}
export function replyError(reply){
 if(!reply?.enabled)return '';
 if(reply.background!==undefined&&!validReplyBackground(reply.background))return '请选择有效的气泡底色';
 if(typeof reply.text!=='string')return '请填写有效的文字回复';
 if(reply.reaction&&!replyReaction(reply.reaction))return '请选择有效的表情';
 if(!reply.text.trim()&&!reply.reaction)return '请选择一个表情或填写文字回复';
 if([...reply.text].length>80)return '评价内容最多80字';
 for(const [key,label,min] of [['start','出现时间',0],['duration','显示时长',.1]]){
  if(key==='duration'&&reply.hold)continue;
  if(String(reply[key]??'').trim()===''||!Number.isFinite(Number(reply[key]))||Number(reply[key])<min||Number(reply[key])>600)return label+'请填写'+min+'～600秒';
 }
 return '';
}
export function replyWindow(reply,mealAppears=0){
 const start=Math.max(Number(reply.start),mealAppears);
 return {start,end:reply.hold?Infinity:start+Number(reply.duration)};
}
export function replyVisible(reply,time,mealAppears=0){
 if(!reply?.enabled||replyError(reply))return false;
 if(time===null)return true; // 静态图展示所有开启的评价。
 const window=replyWindow(reply,mealAppears);return time>=window.start&&time<window.end;
}
export function extendReplyPlan(plan,entries){
 let duration=plan.duration;
 for(const {reply,appears=0} of entries){if(!reply?.enabled||replyError(reply))continue;const window=replyWindow(reply,appears);duration=Math.max(duration,Number.isFinite(window.end)?window.end+.3:window.start+2);}
 return {...plan,duration};
}
export function validateReplyState(value){
 if(value===undefined)return true;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>1000)return false;
 return Object.entries(value).every(([key,r])=>/^(day:[01](?::[1-9]\d*)?|event:\d+|meal:[01]:\d+|table:[01]:\d+)$/.test(key)&&(!key.startsWith('day:')||key.split(':').length<3||Number.isSafeInteger(Number(key.split(':')[2])))&&r&&typeof r.enabled==='boolean'&&typeof r.text==='string'&&[...r.text].length<=80&&typeof r.start==='string'&&typeof r.duration==='string'&&typeof r.hold==='boolean'&&(r.reaction===undefined||typeof r.reaction==='string'&&(!r.reaction||Boolean(replyReaction(r.reaction))))&&(r.background===undefined||validReplyBackground(r.background)));
}

function replyBubbleColors(background){
 const fill=validReplyBackground(background)?background:'#ffffff';
 const rgb=hex=>[1,3,5].map(index=>parseInt(hex.slice(index,index+2),16));
 const luminance=hex=>rgb(hex).map(value=>{const s=value/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
 const level=luminance(fill),contrast=color=>(Math.max(level,luminance(color))+.05)/(Math.min(level,luminance(color))+.05);
 // 优先原稿深文字；中间亮度色值改用黑或白，避免自选深色后文字不清楚。
 const text=contrast('#171717')>=4.5?'#171717':contrast('#ffffff')>=contrast('#000000')?'#ffffff':'#000000';
 const caption=contrast('#606367')>=4.5?'#606367':text;
 const ink=rgb(text),border='#'+rgb(fill).map((value,index)=>Math.round(value*.67+ink[index]*.33).toString(16).padStart(2,'0')).join('');
 return {fill,border,text,caption};
}
// 主体与尾巴共用一条闭合轮廓；尾根沿直边平滑接入，不画内部基线。
export function traceReplyBubblePath(c,{x,y,width,height,tail='up',rightAligned=false,tailTarget=null}){
 const radius=Math.min(11,width/2,height/2),up=tail==='up',sign=up?-1:1,edge=up?y:y+height;
 const half=Math.min(5,Math.max(0,(width-radius*2-4)/2)),direction=up?1:-1;
 const preferred=rightAligned?x+width-19:x+19;
 const validTarget=Number.isFinite(tailTarget?.x)&&Number.isFinite(tailTarget?.y)&&(tailTarget.y-edge)*sign>=3;
 const desiredX=validTarget?tailTarget.x:preferred,tipY=validTarget?tailTarget.y:edge+sign*(up?7:6);
 const center=Math.max(x+radius+half+2,Math.min(x+width-radius-half-2,validTarget?desiredX:preferred));
 // 目标很偏时仍朝目标方向指示，但收短横向斜量，避免小气泡拖出细长针状尾。
 const slant=Math.max(3,Math.min(9,Math.abs(tipY-edge)*.85)),tipX=Math.max(center-slant,Math.min(center+slant,desiredX));
 function appendTail(){
  if(half<1.5)return;
  const shoulder=Math.min(2.5,half*.55),cap=Math.min(.75,half*.2,Math.abs(tipY-edge)*.15);
  const start=center-direction*half,end=center+direction*half;
  c.lineTo(start,edge);
  // The cap's control point is beyond the tip; its actual midpoint touches tipY.
  const beforeX=tipX-direction*cap,afterX=tipX+direction*cap,nearY=tipY-sign*cap;
  c.bezierCurveTo(start+direction*shoulder,edge,tipX-direction*cap*1.65,tipY-sign*cap*2.3,beforeX,nearY);
  c.quadraticCurveTo(tipX,tipY+sign*cap,afterX,nearY);
  c.bezierCurveTo(tipX+direction*cap*1.65,tipY-sign*cap*2.3,end-direction*shoulder,edge,end,edge);
 }
 c.beginPath();c.moveTo(x+radius,y);
 if(up)appendTail();
 c.lineTo(x+width-radius,y);c.quadraticCurveTo(x+width,y,x+width,y+radius);
 c.lineTo(x+width,y+height-radius);c.quadraticCurveTo(x+width,y+height,x+width-radius,y+height);
 if(!up)appendTail();
 c.lineTo(x+radius,y+height);c.quadraticCurveTo(x,y+height,x,y+height-radius);
 c.lineTo(x,y+radius);c.quadraticCurveTo(x,y,x+radius,y);c.closePath();
}

export function drawReplyBubble(c,reply,{x,y,width=145,side=0,minY=0,maxY=Infinity,tail='up',align='auto',aboveY=null,tailTarget=null,caption='',time=null,appears=0,getImage=()=>null}={}){
 if(!replyVisible(reply,time,appears))return null;
 c.save();const size=13.5,pad=reply.reaction&&!reply.text.trim()?7:9,maxWidth=Math.max(34,width),reaction=replyReaction(reply.reaction),image=reaction?getImage(reaction.file):null;
 // 原图等比绘制；文字与表情同一行，可各自独立存在。
 const graphicWidth=reaction?Math.min(20*reaction.width/reaction.height,maxWidth*.48):0;
 const graphicHeight=reaction?graphicWidth*reaction.height/reaction.width:0;
 const hasText=Boolean(reply.text.trim()),gap=reaction&&hasText?7:0,limit=Math.max(14,maxWidth-pad*2-graphicWidth-gap);
 c.font='600 '+size+'px '+widgetFontStack();c.textBaseline='top';c.textAlign='left';
 const lines=[];let line='';
 for(const ch of reply.text.trim()){
  if(ch==='\n'){lines.push(line);line='';continue;}
  if(line&&c.measureText(line+ch).width>limit){const chars=Array.from(line);if(/[，。！？、；：…,.!?;:%）】》」』]/.test(ch)&&chars.length>1){const last=chars.pop();lines.push(chars.join(''));line=last+ch;}else if(/[（【《「『“‘]$/.test(line)&&chars.length>1){const last=chars.pop();lines.push(chars.join(''));line=last+ch;}else{lines.push(line);line=ch;}}else line+=ch;
 }if(line)lines.push(line);
 const visible=lines.slice(0,3);if(lines.length>3){let last=visible[2];while(last&&c.measureText(last+'…').width>limit)last=last.slice(0,-1);visible[2]=last+'…';}
 const textWidth=Math.max(0,...visible.map(l=>c.measureText(l).width)),rowHeight=Math.max(graphicHeight,visible.length*17);
 const w=Math.min(maxWidth,Math.max(reaction&&!hasText?34:48,textWidth+graphicWidth+gap+pad*2)),h=rowHeight+pad*2+(caption?14:0);
 const rightAligned=align==='right'||align==='auto'&&side===1;
 x=rightAligned?x+maxWidth-w:x;
 if(aboveY!==null){y=aboveY-h;if(y<minY){c.restore();return null;}}
 y=Math.max(minY,Math.min(maxY-h,y));
 const opacity=time===null?1:Math.min(1,Math.max(0,(time-replyWindow(reply,appears).start)/.16));
 const colors=replyBubbleColors(reply.background);
 c.globalAlpha*=opacity;c.shadowColor='rgba(27,51,68,.22)';c.shadowBlur=5;c.shadowOffsetY=2;c.fillStyle=colors.fill;
 traceReplyBubblePath(c,{x,y,width:w,height:h,tail,rightAligned,tailTarget});c.fill();c.shadowColor='transparent';c.strokeStyle=colors.border;c.lineWidth=1.2;c.lineJoin='round';c.lineCap='round';c.stroke();
 if(caption){c.font='400 9px '+widgetFontStack();let label=caption;while(label&&c.measureText(label).width>w-pad*2)label=label.slice(0,-1);c.fillStyle=colors.caption;c.fillText(label===caption?label:label.slice(0,-1)+'…',x+pad,y+pad);}
 const contentY=y+pad+(caption?14:0);
 if(image)c.drawImage(image,hasText?x+pad:x+(w-graphicWidth)/2,contentY+(rowHeight-graphicHeight)/2,graphicWidth,graphicHeight);
 c.font='600 '+size+'px '+widgetFontStack();c.fillStyle=colors.text;
 visible.forEach((text,index)=>c.fillText(text,x+pad+graphicWidth+gap,contentY+(rowHeight-visible.length*17)/2+index*17));c.restore();
 return {x,y,width:w,height:h};
}
import {widgetFontStack} from './字体设置.mjs';
