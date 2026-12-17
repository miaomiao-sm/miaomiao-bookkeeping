import {createCatchPlan,bookkeepingStageOptions,bookkeepingAssetStage} from './双人接食.mjs';
import {createReceiptPlan} from './小票打印.mjs';
import {createFallPlan} from './掉落动画.mjs';
import {createSequence} from './分段动画.mjs';
import {quantityDisplay} from './换算规则.mjs';
import {createMealReplay} from './双人回放.mjs';

export function setupVideoModes(api){
 const $=api.$,esc=api.escape;let nextId=0,nextSlotId=0,cache=null,configRevision=0,initializedStages=false,initializedEvents=false,initializedCatchSlots=false,activeEvent=null;
 const assetStage=value=>Math.max(0,Math.min(5,Number.isFinite(Number(value))?Math.round(Number(value)):0));
 const hintSize=value=>Math.max(10,Math.min(28,Number.isFinite(Number(value))?Math.round(Number(value)):16));
 const config={initial:['0','0'],stages:[],events:[],catchSlots:[]},pending=new Map();
 const mode=()=>api.isCatch()?'catch':api.isReceipt()?'receipt':api.isReplay()?'replay':$('#animation-mode').value;
 const usesMeals=()=>['linked','replay','receipt','catch'].includes(mode());
 const chronologicalCatch=()=>mode()==='catch'&&(api.catchOrder?.()||'paired')==='chronological';
 const chronologicalPig=()=>chronologicalCatch()&&(api.catchStyle?.()||'stall')==='pig-growth';
 const pigMood=value=>['none','question','sweat','both','bubble','swear','dizzy'].includes(value)?value:'none';
 const newEvent=(side,time,example)=>{const f=example||api.meals[side].foods[0];return {id:++nextId,side:String(side),time,name:f.name,kcal:String(f.kcal),img:f.img,preset:f.preset,custom:Boolean(f.custom)};};
 const newCatchSide=(side,time,example,eat=false)=>({...newEvent(side,time,example),eat,pigMood:'none',hintText:'又花钱啦',hintSize:16,assetStage:0,stageLabel:''});
 const newCatchSlot=(time='12:00')=>({id:++nextSlotId,time,sides:[newCatchSide(0,time,null,false),newCatchSide(1,time,null,false)]});
 const catchSlotEvents=()=>config.catchSlots.flatMap(slot=>slot.sides.map((row,side)=>{
  const role=api.catchRole?.(side)||'钱袋';
  return {...row,pigMood:pigMood(row.pigMood),hintText:String(row.hintText||'').trim().slice(0,40),hintSize:hintSize(row.hintSize),assetStage:bookkeepingAssetStage(role,row.assetStage),stageLabel:String(row.stageLabel||'').trim(),side:String(side),time:slot.time,skip:!row.eat,slotId:slot.id};
 }));
 const currentEvents=(includeSkipped=false)=>{
  const rows=chronologicalCatch()?catchSlotEvents():config.events;
  return includeSkipped?rows:rows.filter(row=>!row.skip);
 };
 const storedCatchRows=()=>config.catchSlots.flatMap(slot=>slot.sides);
 const allStoredRows=()=>[...config.events,...storedCatchRows()];
 const findEvent=id=>allStoredRows().find(row=>row.id===Number(id));
 const releaseIfUnused=(src,except)=>{if(src&&!allStoredRows().some(row=>row!==except&&row.img===src))api.release(src);};
 const mealMinute=value=>/^([01]\d|2[0-3]):[0-5]\d$/.test(value??'')?Number(value.slice(0,2))*60+Number(value.slice(3)):null;
 const mealTime=minute=>{const normalized=((Math.round(minute)%1440)+1440)%1440;return String(Math.floor(normalized/60)).padStart(2,'0')+':'+String(normalized%60).padStart(2,'0');};
 function insertionTime(index){
  const before=config.events[index],after=config.events[index+1],left=mealMinute(before?.time),right=mealMinute(after?.time);
  if(left===null)return before?.time||'';
  if(after&&right!==null){const absoluteRight=right<left?right+1440:right;return mealTime(Math.floor((left+absoluteRight)/2));}
  return mealTime(left+60);
 }
 function initializeMealEvents(){if(!initializedEvents){initializedEvents=true;config.events=[newEvent(0,'09:00'),newEvent(1,'12:00'),newEvent(0,'18:00',api.exampleSalmon),newEvent(1,'19:00',api.exampleMilkTea||api.meals[0].foods[0])];}}
 function initializeCatchSlots(){
  if(initializedCatchSlots)return;
  initializeMealEvents();initializedCatchSlots=true;config.catchSlots=[];
  for(const source of config.events){
   let slot=config.catchSlots.find(item=>item.time===source.time&&!item.sides[Number(source.side)].eat);
   if(!slot){slot=newCatchSlot(source.time);config.catchSlots.push(slot);}
   const side=Number(source.side),target=slot.sides[side],id=target.id;
     slot.sides[side]={...structuredClone(source),id,side:String(side),time:slot.time,eat:true,pigMood:'none',hintText:'又花钱啦',hintSize:16,assetStage:assetStage(source.assetStage),stageLabel:String(source.stageLabel||'')};
  }
 }
 function syncMealTimeHints(){
  if(!usesMeals())return;
  if(chronologicalCatch()){
   config.catchSlots.forEach(slot=>{
    const input=$('#sequence-fields').querySelector('[data-catch-slot-time="'+slot.id+'"]');
    const hint=$('#sequence-fields').querySelector('[data-catch-slot-time-error="'+slot.id+'"]');if(!input||!hint)return;
    const error=mealMinute(slot.time)===null?'请填写有效的消费时间。':'';
    input.setCustomValidity(error);hint.textContent=error;hint.hidden=!error;
   });
   return;
  }
  config.events.forEach((row,index)=>{
   const input=$('#sequence-fields').querySelector('[data-sequence-field="time"][data-record="'+row.id+'"]');
   const hint=$('#sequence-fields').querySelector('[data-event-time-error="'+row.id+'"]');if(!input||!hint)return;
   const value=mealMinute(row.time);
   const error=value===null?'请填写有效的消费时间。':'';
   input.setCustomValidity(error);hint.textContent=error;hint.hidden=!error;
  });
 }
 function initialize(){
  if(mode()==='staged'&&!initializedStages){initializedStages=true;const q=api.quantities(),part=q.map(n=>Number((n/3).toFixed(2)));config.stages=[0,1,2].map(i=>({id:++nextId,increments:q.map((n,s)=>String(i===2?Number((n-part[s]*2).toFixed(8)):part[s]))}));}
  if(usesMeals())initializeMealEvents();
  if(chronologicalCatch())initializeCatchSlots();
 }
 function invalidate(){configRevision++;cache=null;}
 function plan(){
  initialize();
  const selectedMode=mode(),catchOrder=selectedMode==='catch'?(api.catchOrder?.()||'paired'):'',key=selectedMode+':'+catchOrder+':'+configRevision+':'+api.food().id+':'+api.quantities().join(',');
  if(cache?.key===key)return cache.plan;
  const events=selectedMode==='catch'&&catchOrder==='chronological'?currentEvents(true):config.events;
  const result=selectedMode==='single'?createFallPlan(api.quantities()):selectedMode==='catch'?createCatchPlan(events,{orderMode:catchOrder}):selectedMode==='receipt'?createReceiptPlan(config.events):selectedMode==='replay'?createMealReplay(config.events):createSequence({mode:selectedMode,...config,food:api.food()});const decorated=api.decoratePlan?api.decoratePlan(result,events.filter(row=>!row.skip)):result;cache={key,plan:decorated};return decorated;
 }
 function previewPlan(){
  initialize();const events=mode()==='catch'&&chronologicalCatch()?currentEvents(true):config.events;
  if(usesMeals()&&!events.length){
   if(mode()==='catch')return createCatchPlan([],{allowEmpty:true,orderMode:api.catchOrder?.()||'paired'});
   if(mode()==='receipt')return createReceiptPlan([],{allowEmpty:true});
   if(mode()==='replay')return createMealReplay([],{allowEmpty:true});
   const empty={totals:[0,0],quantities:[0,0],meals:[null,null],clock:null};
   return {initial:empty,final:empty,steps:[],duration:0};
  }
  return plan();
 }
 const numeric=(label,value,field,index)=>`<label>${label}<input type="number" min="0" step="any" required value="${esc(value)}" data-sequence-field="${field}" data-record="${index}"></label>`;
  const catchMealEditorHTML=(row,side,slotIndex)=>{
    const person=side?'好友':'本人',eat=row.eat;
    const role=api.catchRole?.(side)||'钱袋',stages=bookkeepingStageOptions(role),selectedStage=bookkeepingAssetStage(role,row.assetStage),stateOptions=stages.map((label,index)=>`<option value="${index}" ${selectedStage===index?'selected':''}>${esc(label)}</option>`).join('');
    const mood=pigMood(row.pigMood),moodOptions=[['none','不显示'],['question','问号'],['sweat','流汗'],['both','流汗 + 问号'],['bubble','对话框']].map(([value,label])=>`<option value="${value}" ${mood===value?'selected':''}>${label}</option>`).join('');
    return `<section class="catch-time-side ${eat?'is-eating':'is-empty'}" data-sequence-id="${row.id}" data-image-job="event:${row.id}"><div class="catch-time-side-top"><strong>${person}</strong><label>这个时间点<select data-sequence-field="eat" data-record="${row.id}"><option value="yes" ${eat?'selected':''}>有消费</option><option value="no" ${eat?'':'selected'}>无消费</option></select></label></div><label class="catch-asset-stage">本时间点吐出后，${esc(role)}变成<select data-sequence-field="assetStage" data-record="${row.id}">${stateOptions}</select></label><label class="catch-asset-stage-label">这个时间点的状态文案<input type="text" maxlength="20" value="${esc(row.stageLabel||'')}" placeholder="留空自动显示所选状态" data-sequence-field="stageLabel" data-record="${row.id}"></label><div class="catch-pig-mood"><label>记账搭子提示<select data-sequence-field="pigMood" data-record="${row.id}">${moodOptions}</select></label><div class="catch-bubble-settings" ${mood==='bubble'?'':'hidden'}><label>对话框文字<input type="text" maxlength="40" value="${esc(row.hintText||'又花钱啦')}" data-sequence-field="hintText" data-record="${row.id}"></label><label>对话框字号 <output>${hintSize(row.hintSize)} px</output><input type="range" min="10" max="28" step="1" value="${hintSize(row.hintSize)}" data-sequence-field="hintSize" data-record="${row.id}"></label><p class="smallhint">文字固定使用与消费物品名称一致的加粗字重。</p></div></div>${eat?`<div class="foodhead"><img src="${esc(api.imageSrc(row.img))}" alt="时间点${slotIndex+1}${person}消费物品"><label>消费物品名称<input required value="${esc(row.name)}" data-sequence-field="name" data-record="${row.id}"></label></div>${numeric('本次金额（元）',row.kcal,'kcal',row.id)}<div class="uploadline"><label class="upload">照片自动抠图<input type="file" accept="image/*" data-event-upload="cutout" data-record="${row.id}"></label><label class="upload">照片不抠图<input type="file" accept="image/*" data-event-upload="original" data-record="${row.id}"></label></div>`:'<div class="catch-empty-meal">这一侧本时间点没有消费；时间点结束后仍会切换到上面选择的搭子状态、文案与提示。</div>'}</section>`;
  };
  const catchTimelineHTML=()=>`<p class="smallhint">每个时间点同时设置双方是否消费，以及物品吐出后搭子要切换到的状态。物品按真实时间和同一时间的真实顺序从底部搭子吐出并向上排列；状态默认都是第一阶段。</p><div class="sequence-list catch-time-list">${config.catchSlots.map((slot,i)=>`<section class="sequence-row catch-timepoint" data-catch-slot="${slot.id}"><div class="sequence-top"><strong>时间点 ${i+1}</strong><div class="sequence-row-actions"><button type="button" class="mini" data-preview-slot="${slot.id}">预览时间点</button><button type="button" class="mini" data-remove-slot="${slot.id}">移除</button></div></div><label class="catch-time-input">消费时间<input type="time" required value="${esc(slot.time)}" data-catch-slot-time="${slot.id}"></label><p class="event-time-error" data-catch-slot-time-error="${slot.id}" role="status" hidden></p><div class="catch-time-sides">${slot.sides.map((row,side)=>catchMealEditorHTML(row,side,i)).join('')}</div><button type="button" class="insert-event" data-insert-slot="${slot.id}" aria-label="在时间点${i+1}后添加时间点">＋ 在此后添加时间点</button></section>`).join('')}</div><button type="button" id="add-catch-slot">＋ 添加时间点</button>`;
 function renderEditor(){
  initialize();const selectedMode=mode();$('#sequence-fields').hidden=selectedMode==='single';
  if(selectedMode==='staged')$('#sequence-fields').innerHTML=`<p class="smallhint">从起始数量开始，按列表逐次增加；这里填写每次新增量。上方手填数量仅用于默认模式。</p><div class="two">${config.initial.map((n,s)=>numeric((s?'好友':'本人')+'起始数量（<span data-sequence-unit></span>）',n,'initial',s)).join('')}</div><div class="sequence-list">${config.stages.map((row,i)=>`<section class="sequence-row" data-sequence-id="${row.id}"><div class="sequence-top"><strong>第${i+1}次增加</strong><button type="button" class="mini" data-remove-stage="${row.id}">移除</button></div><div class="two">${row.increments.map((n,s)=>numeric((s?'好友':'本人')+'新增（<span data-sequence-unit></span>）',n,'increment-'+s,row.id)).join('')}</div></section>`).join('')}</div><button type="button" id="add-stage">＋ 添加一次增加</button>`;
  else if(selectedMode==='catch'&&chronologicalCatch())$('#sequence-fields').innerHTML=catchTimelineHTML();
   else if(usesMeals())$('#sequence-fields').innerHTML=`<p class="smallhint">按实际发生顺序填写；时间可以跨过午夜，例如 23:59 后继续填写 01:10 会自动视为次日。同一分钟按列表顺序出现。</p><div class="sequence-list">${config.events.map((row,i)=>`<section class="sequence-row" data-sequence-id="${row.id}" data-image-job="event:${row.id}"><div class="sequence-top"><strong>第${i+1}笔</strong><div class="sequence-row-actions"><button type="button" class="mini" data-preview-event="${row.id}">预览本笔</button><button type="button" class="mini" data-remove-event="${row.id}">移除</button></div></div><div class="two"><label>消费时间<input type="time" required value="${esc(row.time)}" data-sequence-field="time" data-record="${row.id}"></label><label>谁消费的<select data-sequence-field="side" data-record="${row.id}"><option value="0" ${row.side==='0'?'selected':''}>本人</option><option value="1" ${row.side==='1'?'selected':''}>好友</option></select></label></div><div class="foodhead"><img src="${esc(api.imageSrc(row.img))}" alt="第${i+1}笔消费物品"><label>消费物品名称<input required value="${esc(row.name)}" data-sequence-field="name" data-record="${row.id}"></label></div>${numeric('本次金额（元）',row.kcal,'kcal',row.id)}<p class="event-time-error" data-event-time-error="${row.id}" role="status" hidden></p><div class="uploadline"><label class="upload">照片自动抠图<input type="file" accept="image/*" data-event-upload="cutout" data-record="${row.id}"></label><label class="upload">照片不抠图<input type="file" accept="image/*" data-event-upload="original" data-record="${row.id}"></label></div><button type="button" class="insert-event" data-insert-event="${row.id}" aria-label="在第${i+1}笔后添加消费">＋ 在此后添加一笔</button></section>`).join('')}</div><button type="button" id="add-event">＋ 添加一笔</button>`;
  else $('#sequence-fields').replaceChildren();api.renderJobs();
 }
 function changed(){invalidate();api.changed();}
 $('#animation-mode').addEventListener('change',()=>{
  api.stop();renderEditor();invalidate();
  if(mode()==='linked'){api.useLinkedLayout();$('#videoTarget').value='phone';}
  api.changed();
  if(usesMeals())api.status('双人饮食回放与餐次整套联动共用下方的餐次记录。');
  else api.status('已切换视频模式。');
 });
 $('#show-increment').addEventListener('input',()=>api.displayChanged());
 $('#sequence-fields').addEventListener('focusin',e=>{const row=e.target.closest('[data-sequence-id]');if(row)activeEvent=Number(row.dataset.sequenceId);});
 $('#sequence-fields').addEventListener('input',e=>{
  const el=e.target;
  if(el.dataset.catchSlotTime){const slot=config.catchSlots.find(row=>row.id===Number(el.dataset.catchSlotTime));if(slot){slot.time=el.value;slot.sides.forEach(row=>row.time=el.value);changed();}return;}
  const field=el.dataset.sequenceField;if(!field)return;
  if(field==='initial')config.initial[Number(el.dataset.record)]=el.value;
  else if(field.startsWith('increment-'))config.stages.find(r=>r.id===Number(el.dataset.record)).increments[Number(field.at(-1))]=el.value;
  else {const row=findEvent(el.dataset.record);if(row)row[field]=field==='eat'?el.value==='yes':field==='assetStage'?assetStage(el.value):field==='hintSize'?hintSize(el.value):field==='pigMood'?pigMood(el.value):el.value;}
  changed();
  if(field==='pigMood'){
   const settings=el.closest('.catch-pig-mood')?.querySelector('.catch-bubble-settings');if(settings)settings.hidden=pigMood(el.value)!=='bubble';
  }
  if(field==='hintSize'){const output=el.closest('label')?.querySelector('output');if(output)output.textContent=hintSize(el.value)+' px';}
  if(field==='eat'){api.stop();renderEditor();}
 });
 $('#sequence-fields').addEventListener('click',e=>{
  const el=e.target.closest('button');if(!el)return;
  if(el.dataset.previewEvent){api.previewStep(config.events.findIndex(r=>r.id===Number(el.dataset.previewEvent)));return;}
  if(el.dataset.previewSlot){
   const events=currentEvents(true),slot=config.catchSlots.find(row=>row.id===Number(el.dataset.previewSlot)),event=slot?.sides.find(row=>row.eat);
   if(event)api.previewStep(events.findIndex(row=>row.id===event.id));else api.status('这个时间点双方都选择了无消费，画面会保持不变。');
   return;
  }
  let addedEvent=null;
  let addedSlot=null;
  if(el.id==='add-stage')config.stages.push({id:++nextId,increments:['1','0']});
  else if(el.id==='add-event'){const last=mealMinute(config.events.at(-1)?.time),minute=last===null?720:last+60;addedEvent=newEvent(0,mealTime(minute));config.events.push(addedEvent);}
  else if(el.id==='add-catch-slot'){const last=mealMinute(config.catchSlots.at(-1)?.time),minute=last===null?720:last+60;addedSlot=newCatchSlot(mealTime(minute));config.catchSlots.push(addedSlot);}
  else if(el.dataset.insertEvent){const index=config.events.findIndex(row=>row.id===Number(el.dataset.insertEvent));if(index<0)return;const before=config.events[index];addedEvent=newEvent(Number(before.side)===1?1:0,insertionTime(index));config.events.splice(index+1,0,addedEvent);}
  else if(el.dataset.insertSlot){const index=config.catchSlots.findIndex(row=>row.id===Number(el.dataset.insertSlot));if(index<0)return;const left=mealMinute(config.catchSlots[index]?.time),right=mealMinute(config.catchSlots[index+1]?.time);let minute=left===null?720:left+60;if(right!==null){const absoluteRight=right<left?right+1440:right;minute=Math.floor((left+absoluteRight)/2);}addedSlot=newCatchSlot(mealTime(minute));config.catchSlots.splice(index+1,0,addedSlot);}
  else if(el.dataset.removeStage)config.stages=config.stages.filter(r=>r.id!==Number(el.dataset.removeStage));
  else if(el.dataset.removeEvent){const row=config.events.find(r=>r.id===Number(el.dataset.removeEvent));config.events=config.events.filter(r=>r!==row);if(row)releaseIfUnused(row.img,row);}
  else if(el.dataset.removeSlot){const slot=config.catchSlots.find(row=>row.id===Number(el.dataset.removeSlot));config.catchSlots=config.catchSlots.filter(row=>row!==slot);if(slot)slot.sides.forEach(row=>releaseIfUnused(row.img,row));}
  else return;
  api.stop();renderEditor();changed();
  if(addedEvent){
   activeEvent=addedEvent.id;
   const card=$('#sequence-fields').querySelector('[data-sequence-id="'+addedEvent.id+'"]');
   card?.scrollIntoView({behavior:'smooth',block:'center'});
   card?.querySelector('[data-sequence-field="time"]')?.focus({preventScroll:true});
    api.status('已添加第'+(config.events.indexOf(addedEvent)+1)+'笔消费，请填写时间、名称和金额。');
  }
  if(addedSlot){
   const card=$('#sequence-fields').querySelector('[data-catch-slot="'+addedSlot.id+'"]');
   card?.scrollIntoView({behavior:'smooth',block:'center'});
   card?.querySelector('[data-catch-slot-time]')?.focus({preventScroll:true});
   api.status('已添加时间点，请设置时间，并分别选择本人和好友是否有消费。');
  }
 });
 $('#sequence-fields').addEventListener('change',async e=>{
  const el=e.target,file=el.files?.[0];if(!file)return;const row=findEvent(el.dataset.record);if(!row)return;
  api.stop();activeEvent=row.id;const jobKey='event:'+row.id,isCutout=el.dataset.eventUpload==='cutout';api.setJob(jobKey,isCutout?'正在准备照片，请稍候…':'正在读取原图，不进行抠图…');const token=(pending.get(row.id)||0)+1;pending.set(row.id,token);api.busy(1);el.disabled=true;
  try{const src=await api.processImage(file,el.dataset.eventUpload,message=>{if(pending.get(row.id)===token&&config.events.includes(row))api.setJob(jobKey,message);});
   if(pending.get(row.id)!==token||!allStoredRows().includes(row)){api.release(src);return;}
   const oldImage=row.img;row.img=src;row.custom=isCutout;delete row.preset;releaseIfUnused(oldImage,row);
   const rows=currentEvents().filter(item=>item.side===row.side),synced=api.imageUploaded?.({src,side:Number(row.side),index:rows.findIndex(item=>item.id===row.id),source:api.uploadSource?.()||mode()});
   const thumb=$('#sequence-fields').querySelector('[data-sequence-id="'+row.id+'"] .foodhead img');if(thumb)thumb.src=src;
    changed();api.setJob(jobKey,isCutout?'已完成：这笔消费已自动抠图并添加白色描边。':'已完成：这笔消费已使用原图，不做抠图。','success');
   if(activeEvent===row.id){const rows=chronologicalCatch()?currentEvents(true):currentEvents(),index=rows.findIndex(item=>item.id===row.id);if(['replay','receipt','catch'].includes(mode()))api.previewStep(index);else if(mode()==='linked'&&api.isLinkedLayout())api.previewMeal(Number(row.side),index);}
    api.status((isCutout?'消费物品图片已更新，并完成自动抠图。':'消费物品图片已更新，当前使用原图且不抠图。')+(synced?' 同一图片已同步到其他素材类别。':''));
  }catch(error){if(pending.get(row.id)===token&&allStoredRows().includes(row)){const message=(error.message||'图片处理失败')+'；旧图片已保留，可重新选择同一文件重试。';api.setJob(jobKey,message,'error');api.status(message);}}
  finally{el.disabled=false;el.value='';api.busy(-1);}
 });
 function sync(){
  syncMealTimeHints();
  const selectedMode=mode(),replay=['replay','receipt','catch'].includes(selectedMode),active=api.hasConvert()||replay;
  $('#increment-setting').hidden=selectedMode==='single'||replay;
  $('#clock').closest('label').hidden=active&&usesMeals()&&!api.isReplay()&&!api.isReceipt()&&!api.isCatch();
  $('#fields').querySelectorAll('.smallhint').forEach(el=>{el.hidden=active&&selectedMode!=='single';});
  $('#videoTarget').disabled=usesMeals();if(usesMeals())$('#videoTarget').value='phone';
  // 隐藏不参与当前模式的数据输入，防止把默认餐食误认为联动餐次。
  $('#fields').querySelectorAll('input[data-key^="quantity:"]').forEach(el=>{el.closest('label').hidden=active&&selectedMode!=='single';});
  $('#fields').querySelectorAll('output[id^="calories-"]').forEach(el=>{el.closest('label').hidden=active&&selectedMode!=='single';});
  $('#fields').querySelectorAll('input[data-key^="total:"]').forEach(el=>{el.closest('label').hidden=active&&selectedMode==='linked';});
  $('#fields').querySelectorAll('.food').forEach(el=>{el.hidden=active&&selectedMode==='linked';});
  $('#sequence-fields').querySelectorAll('[data-sequence-unit]').forEach(el=>el.textContent=api.food().unit);
  let error='';try{const p=plan();if(selectedMode==='linked'&&!api.isLinkedLayout())throw Error('整套联动需要“热量换算＋双小卡”组合，请切换组合。');
   const seconds=`视频约 ${p.duration.toFixed(1)} 秒。`;
   $('#sequence-summary').textContent=selectedMode==='single'?'':replay
    ?`最终：本人 ${p.final.counts[0]} 笔 · ¥${p.final.totals[0]}，好友 ${p.final.counts[1]} 笔 · ¥${p.final.totals[1]}。${seconds}`
    :`最终：本人${quantityDisplay(p.final.quantities[0],api.food().unit)} · ${p.final.totals[0]} kcal；好友${quantityDisplay(p.final.quantities[1],api.food().unit)} · ${p.final.totals[1]} kcal。${seconds}`;
  }catch(e){error=e.message;$('#sequence-summary').textContent='';}
  $('#sequence-error').textContent=active?error:'';return active?error:'';
 }
 function captureDraft(){return structuredClone({config,nextId,nextSlotId,initializedStages,initializedEvents,initializedCatchSlots,activeEvent});}
 function restoreDraft(value){
  config.initial=[...value.config.initial];config.stages=structuredClone(value.config.stages);config.events=structuredClone(value.config.events);config.catchSlots=structuredClone(value.config.catchSlots||[]);
  config.catchSlots.forEach(slot=>slot.sides.forEach((row,side)=>{row.pigMood=pigMood(row.pigMood);row.hintText=String(row.hintText||'又花钱啦').slice(0,40);row.hintSize=hintSize(row.hintSize);row.assetStage=bookkeepingAssetStage(api.catchRole?.(side)||'钱袋',row.assetStage);row.stageLabel=String(row.stageLabel||'').slice(0,20);}));
  nextId=value.nextId;nextSlotId=value.nextSlotId??Math.max(0,...config.catchSlots.map(row=>row.id||0));initializedStages=value.initializedStages;initializedEvents=value.initializedEvents;initializedCatchSlots=value.initializedCatchSlots??Boolean(config.catchSlots.length);activeEvent=value.activeEvent;
  pending.clear();invalidate();renderEditor();
 }
 function setSyncedImage(side,index,src){initialize();const rows=currentEvents().filter(row=>Number(row.side)===Number(side)),row=rows[Math.min(Math.max(0,Number(index)||0),Math.max(0,rows.length-1))];if(!row||row.img===src)return null;const stored=findEvent(row.id)||row,old=stored.img;stored.img=src;stored.custom=true;delete stored.preset;invalidate();renderEditor();return old;}
 renderEditor();return {invalidate,events:()=>{initialize();return currentEvents();},captureDraft,restoreDraft,setSyncedImage,mode,plan,previewPlan,sync,refreshCategory:()=>{invalidate();renderEditor();},usesImage:src=>allStoredRows().some(row=>row.img===src),previewStep:index=>api.previewStep(index),showIncrement:()=>$('#show-increment').checked};
}
