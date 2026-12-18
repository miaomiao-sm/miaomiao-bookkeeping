import {catchDailyReplyKeys,selectedCatchDailyReply,catchDailyPlanEntries} from './全天评价.mjs';
import {replyReactions} from './表情回复素材.mjs';
import {replyDefaults,replyError,replyVisible,replyWindow,extendReplyPlan,validateReplyState,drawReplyBubble} from './评价气泡.mjs';
import {catchRoles,catchCustomRole,catchAsset,catchRoleAssets,bookkeepingBubbleAssets,sampleCatch,catchLongGeometry,drawCatchScene} from './双人接食.mjs';
import {setupDraftBox} from './本地草稿箱.mjs';
import {createReceiptPlan,sampleReceipt,drawReceipt} from './小票打印.mjs';
import {setupVideoModes} from './视频模式.js';
import {sampleSequence} from './分段动画.mjs';
import {sampleMealReplay,drawMealReplay,createReplayPlacement,moveReplayCard,swapReplayCards,calorieRollModel,drawCalorieRoll} from './双人回放.mjs';
import {createFallPlan,fallingPoint,canExportMp4,recordAnimation,createAnimationClock,sampleFallSide} from './掉落动画.mjs';
import {numericError,stackPoints} from './输入与堆叠.mjs';
import {layoutPresets,createLayouts,itemLabel,maxItemY,moveItem,clampPosition,finishDrop,minItemY,fitDesktopLayouts,alignPosition} from './组合布局.mjs';
import {removeFoodBackground} from './增强抠图.mjs';
import {makeSticker,drawSticker} from './贴纸处理.mjs';
import {reference,dockIcons,desktopBackground,desktopChrome} from './苹果桌面.js';
import {foods,fromQuantity,quantityDisplay,iconCount} from './换算规则.mjs';
import {APPROVAL_WIDTH,APPROVAL_HEIGHT,approvalAssetSources,setupApprovalTool,validateApprovalDraft} from './饮食审批.mjs';
import {ensureWidgetFont,loadWidgetFonts,setWidgetFont,widgetFontId,widgetFontIds,widgetFontLabel,widgetFontStack} from './字体设置.mjs';
import {setupExternalVideo} from './离线资源.mjs';
setupExternalVideo([{src:'assets/视频编码_H264MP4.js',ready:()=>typeof globalThis.HME?.createH264MP4Encoder==='function'},{src:'assets/视频封装_Mediabunny.js',ready:()=>Boolean(globalThis.Mediabunny)}]);
const $=s=>document.querySelector(s), canvas=$('#phone'), ctx=canvas.getContext('2d');
const staticAssetURL=(src,attempt=0)=>{
 const bases=globalThis.staticAssetBases?.length?globalThis.staticAssetBases:[globalThis.staticAssetBase].filter(Boolean);
 return bases.length&&typeof src==='string'&&!/^(?:blob:|data:|https?:)/.test(src)?new URL(src,bases[attempt%bases.length]).href:src;
};
const brandmark=$('.brandmark');if(brandmark)brandmark.src=staticAssetURL(brandmark.getAttribute('src'));
const standaloneCatchMode=document.body.dataset.standaloneCatch==='true';
const mobileDevice=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Macintosh/i.test(navigator.userAgent));
const clockField=$('#clock').closest('label'),clockHome=document.createComment('clock-home');clockField.before(clockHome);
const images=new Map(),imageLoads=new Map();let materialManifest=[],knownMaterialAssets=new Set();let template='meal',wallpaper=null,catchGrowthBackground=null,ready=false,busy=0,drag=null,layout='meal',selectedId='meal-0';
const layoutStates=createLayouts(),uploadRevisions=new Map(),imageJobs=new Map();
let category=standaloneCatchMode?'catch':'meal';
let catchCustomRoles=[{original:null,cutout:null,mode:'cutout',mouthX:.5,mouthY:.65},{original:null,cutout:null,mode:'cutout',mouthX:.5,mouthY:.65}];
const imageSyncSourceIds=new Set(['meal','table','catch','replay','receipt','approval','convert-meal','table-meal']);
let imageSync={enabled:false,source:'meal'};
let replyState={},replyUIKey='',activeFriend=0,friendSlots=Array(5).fill(null),ordinaryWorkspace=null,catchWorkspace=null;

let replayPlacement=createReplayPlacement(),replaySelected='info',replayGeometry=null;
const catchBrandLogo='assets/喵喵记账_品牌Logo.png',catchGrowthBrandDefault={x:151,y:657};
let catchGrowthBrandPlacement={...catchGrowthBrandDefault},catchBrandGeometry=null;
let timePlacements={},timeSizes={},timeStyles={},timeGeometry=null,timeGesture=null,receiptPlacement={x:0,y:0},receiptSceneGeometry=null;
const currentItems=()=>layoutStates[layout];
const selectedItem=()=>currentItems().find(i=>i.id===selectedId)||currentItems()[0];
const asset=(node,key)=>`assets/${node.replace(':','-')}_${key}${key.startsWith('imgEllipse')||key==='imgVector1'||(node==='1:1227'&&['img7','img9'].includes(key))?'.svg':'.png'}`;
const people=[{name:'我',total:0,goal:100,avatar:asset('1:1326','img3')},{name:'昵称...',total:0,goal:100,avatar:asset('1:1303','img3')}];
const mealData=[{foods:[{name:'早餐',kcal:18,img:asset('1:1227','img8'),kind:'image',preset:'plate'}]},{foods:[{name:'咖啡',kcal:32,img:asset('1:1227','img5'),kind:'image',preset:'latte'}]}];
const tables=[[
 {name:'早餐',kcal:18,img:asset('1:1227','img8'),style:'plate'},
 {name:'午餐',kcal:56,img:asset('1:1227','img6'),style:'salmon'}],[
 {name:'咖啡',kcal:32,img:asset('1:1227','img5'),style:'latte'},
 {name:'奶茶',kcal:26,img:asset('1:1227','img5'),style:'latte'}]];
let selectedFood=foods.find(f=>f.id==='noodles');
const conversion={...selectedFood,quantities:[6,4]};
let animationTime=null,fallPlan=null,previewFrame=0,recording=false,exportingImage=false,draftTransition=false,recordAbort=null,videoModes=null,approvalTool=null,animationScene=null,drafts=null;
const videoBatches=new Map(),STATIC_VIDEO_DURATION=3;
const replayMode=()=>category==='replay';
const receiptMode=()=>category==='receipt';
const receiptHeightScale=()=>Math.max(.65,Math.min(1,Number($('#receipt-height-scale')?.value)||1));
const catchMode=()=>category==='catch';
const catchDropOrder=()=>$('#replay-time-scope')?.value==='single'?'chronological':'paired';
const catchChronologicalStyle=()=>$('#catch-chronological-style')?.value||'stall';
const catchGrowthMode=()=>catchMode()&&catchDropOrder()==='chronological'&&catchChronologicalStyle()==='pig-growth';
const approvalMode=()=>category==='approval';
const timelineMode=()=>replayMode()||receiptMode()||catchMode()||approvalMode();
const phoneHint=()=>approvalMode()?'可直接点击同意／不同意；正文、图片、灰色说明、留言板、结果举牌和多人 VS 条均可拖动，空白处左右切卡':catchMode()?(catchGrowthMode()?'记账变化已嵌入完整手机桌面；时间和底部“喵喵记账”Logo均可直接拖动':'视频中逐笔消费；长图中保留全部记录，可向下滚动查看'):receiptMode()?'直接拖动纸张或机身，可自由调整整套小票机位置；时间单独拖动':replayMode()?'拖动两张卡片调整位置 · 拖到另一张上可上下换位':hasDesktopElements()?'拖到另一张组件上可换位 · 拖到空白处可微调':'纯组件画布 · 可拖到更靠上或靠下的位置';
function status(text){$('#status').textContent=text;}
const videoBatch=()=>videoBatches.get(category)||null;
const batchSnapshotsUseImage=src=>[...videoBatches.values()].some(batch=>batch.variants.some(variant=>JSON.stringify(variant.state).includes(src)));
const staticVideoMode=()=>!approvalMode()&&!timelineMode()&&!currentItems().some(item=>item.type==='convert');
const currentVideoPlan=()=>staticVideoMode()?{duration:STATIC_VIDEO_DURATION}:approvalMode()?approvalTool.plan():videoModes.plan();
function bundleFrom(row,approval=false){
 const fields=approval?['content','img','originalImg','cutoutImg','imageMode','syncName','syncKcal']:['name','kcal','img','kind','preset','custom','style'];
 return Object.fromEntries(fields.map(field=>[field,row[field]]));
}
function applyBundle(row,bundle,approval=false){
 const fields=approval?['content','img','originalImg','cutoutImg','imageMode','syncName','syncKcal']:['name','kcal','img','kind','preset','custom','style'];
 for(const field of fields){
  if(bundle[field]===undefined)delete row[field];
  else row[field]=bundle[field];
 }
}
function videoMealTargets(snapshot){
 const targets=[],addRows=rows=>rows?.forEach(row=>{if(row&&typeof row.img==='string')targets.push({row,approval:false});});
 const addSides=groups=>groups?.forEach(addRows);
 if(snapshot.category==='approval'){
  snapshot.approval?.pages?.forEach(row=>{if(row&&typeof row.img==='string')targets.push({row,approval:true});});
  return targets;
 }
 if(['catch','replay','receipt'].includes(snapshot.category)){
  if(snapshot.category==='catch'&&snapshot.controls?.['replay-time-scope']==='single'&&snapshot.video?.config?.catchSlots?.length){
   snapshot.video.config.catchSlots.forEach(slot=>slot.sides?.forEach(row=>{if(row?.eat&&typeof row.img==='string')targets.push({row,approval:false});}));
  }else addRows(snapshot.video?.config?.events);
  return targets;
 }
 if(snapshot.category==='convert-meal'&&snapshot.controls?.['animation-mode']==='linked'){
  addRows(snapshot.video?.config?.events);return targets;
 }
 if(snapshot.category==='table')addSides(snapshot.tables);
 else if(snapshot.category==='table-meal'){addSides(snapshot.tables);addSides(snapshot.mealData?.map(person=>person.foods));}
 else if(snapshot.category==='meal'||snapshot.category==='convert-meal')addSides(snapshot.mealData?.map(person=>person.foods));
 return targets;
}
function mealOrderSignature(targets){
 return targets.map(target=>JSON.stringify(bundleFrom(target.row,target.approval))).join('|');
}
function shuffleIndices(length){
 const values=Array.from({length},(_,index)=>index);
 for(let index=values.length-1;index>0;index--){const swap=Math.floor(Math.random()*(index+1));[values[index],values[swap]]=[values[swap],values[index]];}
 return values;
}
function randomizeVideoMeals(snapshot,usedOrders){
 const targets=videoMealTargets(snapshot),original=targets.map(target=>bundleFrom(target.row,target.approval));
 if(targets.length<2)return {mealCount:targets.length,unique:false};
 const identity=Array.from({length:targets.length},(_,index)=>index).join(',');
 let indices=null,signature='';
 for(let attempt=0;attempt<240;attempt++){
  const candidate=shuffleIndices(targets.length);
  if(candidate.join(',')===identity)continue;
  const candidateSignature=candidate.map(index=>JSON.stringify(original[index])).join('|');
  if(!usedOrders.has(candidateSignature)){indices=candidate;signature=candidateSignature;break;}
 }
 if(!indices){indices=shuffleIndices(targets.length);if(indices.join(',')===identity)indices.reverse();signature=indices.map(index=>JSON.stringify(original[index])).join('|');}
 targets.forEach((target,index)=>applyBundle(target.row,original[indices[index]],target.approval));
 snapshot.rawInputs=[];
 const unique=!usedOrders.has(signature);usedOrders.add(signature);return {mealCount:targets.length,unique};
}
function saveActiveVideoVariant(){
 const batch=videoBatch();if(!batch||batch.active<0||!batch.variants[batch.active])return;
 batch.variants[batch.active].state=captureDraftState();
}
function syncVideoBatchControls(blocked=false){
 const enabled=$('#multi-video-enabled').checked,controls=$('#multi-video-controls'),batch=videoBatch();
 controls.hidden=!enabled;
 const count=$('#multi-video-count'),create=$('#multi-video-create'),clear=$('#multi-video-clear'),download=$('#save-video-batch'),list=$('#multi-video-list'),summary=$('#multi-video-summary');
 count.disabled=blocked;create.disabled=blocked;clear.disabled=blocked||!batch;download.disabled=blocked||!batch?.variants.length||!canExportMp4();
 list.replaceChildren(...(batch?.variants||[]).map((variant,index)=>{
  const button=document.createElement('button');button.type='button';button.className='multi-video-version';button.dataset.videoVariant=String(index);button.setAttribute('aria-pressed',String(index===batch.active));button.textContent='视频 '+(index+1)+(index?' · 餐食已打乱':' · 原设置');button.disabled=blocked;return button;
 }));
 summary.textContent=!batch?'尚未生成多个视频版本。':`已生成 ${batch.variants.length} 个视频版本；每个版本含 ${batch.mealCount} 组可重新排列的餐食，当前可单独编辑各项设置。${batch.uniqueCount<batch.variants.length-1?` 餐食组合数量有限，其中 ${batch.uniqueCount+1} 个排列不重复。`:''}`;
 $('#save-video').textContent=enabled&&batch?'↓ 下载当前 MP4':'↓ 下载 MP4';
 download.textContent=batch?`↓ 批量下载 ${batch.variants.length} 个视频`:'↓ 批量下载全部视频';
}
async function createVideoBatch(){
 const requested=Number($('#multi-video-count').value);
 if(!Number.isInteger(requested)||requested<2||requested>10){status('视频数量需要填写2到10之间的整数。');return;}
 if(recording||busy||exportingImage||draftTransition)return;
 const base=captureDraftState(),targets=videoMealTargets(base),usedOrders=new Set([mealOrderSignature(targets)]),variants=[{state:base}],batchCategory=category;
 let uniqueCount=0;
 for(let index=1;index<requested;index++){
  const state=structuredClone(base),result=randomizeVideoMeals(state,usedOrders);if(result.unique)uniqueCount++;variants.push({state});
 }
 videoBatches.set(batchCategory,{active:0,mealCount:targets.length,uniqueCount,variants});
 syncVideoBatchControls();
 status(targets.length>1?`已按当前设置复制 ${requested} 个视频版本；后续版本已整组打乱餐食图片、名称和热量。`:`已复制 ${requested} 个视频版本；当前类别可重新排列的餐食不足2组，各版本仍可分别修改。`);
}
async function switchVideoVariant(index){
 const batch=videoBatch();if(!batch||!Number.isInteger(index)||index<0||index>=batch.variants.length||index===batch.active||recording||busy||exportingImage||draftTransition)return;
 const previous=captureDraftState(),previousIndex=batch.active;
 if(previousIndex>=0)batch.variants[previousIndex].state=previous;
 batch.active=index;draftTransition=true;$('main').inert=true;updateSaveState();status('正在切换到视频 '+(index+1)+'…');
 try{
  await applyDraftState(structuredClone(batch.variants[index].state));document.dispatchEvent(new Event('material-layout-change'));status('已切换到视频 '+(index+1)+'，现在修改的内容只保存到这个视频版本。');
 }catch(error){
  batch.active=previousIndex;try{await applyDraftState(previous);}catch{}status((error.message||'视频版本切换失败')+'；原内容已保留。');
 }finally{draftTransition=false;$('main').inert=false;updateSaveState();render();}
}
function clearVideoBatch(){
 const batch=videoBatch();if(!batch||recording||busy||exportingImage||draftTransition)return;
 saveActiveVideoVariant();videoBatches.delete(category);syncVideoBatchControls();status('已清空当前素材类别的多个视频版本，当前正在编辑的内容不变。');
}
function invalidEditorInput(){return [...document.querySelectorAll('#fields input,#people-fields input,#conversion-settings input,#clock,#receipt-settings input,#catch-settings input,#approval-settings input,#approval-settings textarea,#approval-settings select')].find(el=>!el.closest('[hidden]')&&!el.checkValidity());}
function updateSaveState(){syncReplyEditor();syncFriendPicker();const blocked=!ready||busy>0||recording||exportingImage||draftTransition;$('#draft-exit-edit').disabled=blocked;$('#image-sync-now').disabled=blocked;syncPeopleSettings();const sequenceError=approvalMode()?(approvalTool?.error()||''):(videoModes?.sync()||''),invalid=invalidEditorInput()||currentReplyError()||(catchMode()&&catchAssetError);$('#save').textContent=!ready?'素材加载中…':busy?'图片处理中…':(catchMode()?(catchGrowthMode()?'↓ 下载双人记账手机图':'↓ 下载完整长图'):'↓ 导出图片');$('#save').classList.toggle('is-busy',!ready||busy>0);$('#save').disabled=blocked||Boolean(invalid)||Boolean(sequenceError);syncAnimationControls();syncCatchGrowthBackgroundStatus();if(sequenceError&&ready&&!busy)status(sequenceError);if(invalid&&ready&&!busy)status((typeof invalid==='string'?invalid:invalid.validationMessage||'请修正当前输入')+'；修正后才能导出。');else if(ready&&!busy&&$('#status').textContent.endsWith('修正后才能导出。'))status('当前输入有效，可以导出。');}
function discardImage(src,{revoke=true}={}){
 const image=images.get(src);images.delete(src);imageLoads.delete(src);
 if(image){image.onload=image.onerror=null;image.removeAttribute('src');image.src='data:,';}
 if(revoke&&src?.startsWith('blob:'))URL.revokeObjectURL(src);
}
function releaseImage(src){if(!src?.startsWith('blob:'))return;const used=wallpaper===src||catchGrowthBackground===src||catchCustomRoles.some(role=>role.original===src||role.cutout===src)||people.some(p=>p.avatar===src)||mealData.some(p=>p.foods.some(f=>f.img===src))||tables.some(rows=>rows.some(f=>f.img===src))||videoModes?.usesImage(src)||approvalTool?.usesImage(src)||friendSlots.some(slot=>slot&&JSON.stringify(slot).includes(src))||[ordinaryWorkspace,catchWorkspace].some(workspace=>workspace&&JSON.stringify(workspace).includes(src))||batchSnapshotsUseImage(src);if(!used)discardImage(src);}
function syncedRow(rows,index){return rows?.[Math.min(Math.max(0,Number(index)||0),Math.max(0,(rows?.length||1)-1))]||null;}
function replaceSyncedRow(rows,index,src,oldSources){const row=syncedRow(rows,index);if(!row||row.img===src)return;oldSources.add(row.img);row.img=src;row.kind='image';row.custom=true;if(row.style==='one'||row.style==='two')row.style='plate';delete row.preset;}
function syncImageIntoSnapshot(state,{side,index,src},oldSources){
 if(!state)return;
 replaceSyncedRow(state.mealData?.[side]?.foods,index,src,oldSources);
 replaceSyncedRow(state.tables?.[side],index,src,oldSources);
 const eventRows=state.video?.config?.events?.filter(row=>Number(row.side)===Number(side));
 replaceSyncedRow(eventRows,index,src,oldSources);
 const approvalPage=state.approval?.pages?.[state.approval.active];
 if(approvalPage&&approvalPage.img!==src){oldSources.add(approvalPage.img);approvalPage.img=src;approvalPage.showImage=true;approvalPage.imageScale=1;}
}
function applySyncedImages(payloads){
 const rows=Array.isArray(payloads)?payloads.filter(item=>item?.src):[];
 if(!rows.length)return 0;
 const oldSources=new Set();
 for(const item of rows){
  const payload={side:Number(item.side)||0,index:Number(item.index)||0,src:item.src};
  replaceSyncedRow(mealData[payload.side]?.foods,payload.index,payload.src,oldSources);
  replaceSyncedRow(tables[payload.side],payload.index,payload.src,oldSources);
  const oldVideo=videoModes?.setSyncedImage(payload.side,payload.index,payload.src);if(oldVideo)oldSources.add(oldVideo);
  const oldApproval=approvalTool?.setSyncedImage(payload.src);if(oldApproval)oldSources.add(oldApproval);
  syncImageIntoSnapshot(ordinaryWorkspace,payload,oldSources);
  syncImageIntoSnapshot(catchWorkspace,payload,oldSources);
 }
 for(const item of rows)oldSources.delete(item.src);
 for(const old of oldSources)releaseImage(old);
 stopFallPreview();updateSaveState();render();return rows.length;
}
function syncUploadedImage({source,side=0,index=0,src}){
 if(!imageSync.enabled||imageSync.source!==source||!src)return false;
 return applySyncedImages([{side,index,src}])>0;
}
function existingSyncPayloads(source){
 const sourceState=source==='catch'
  ?(catchMode()?captureDraftState(false):catchWorkspace)
  :(catchMode()?ordinaryWorkspace:captureDraftState(false));
 if(!sourceState)return [];
 const payloads=new Map(),add=(side,index,row)=>{
  const src=row?.img;if(typeof src!=='string'||!src.startsWith('blob:'))return;
  payloads.set((Number(side)||0)+':'+(Number(index)||0),{side:Number(side)||0,index:Number(index)||0,src});
 };
 const addMealRows=()=>sourceState.mealData?.forEach((person,side)=>person.foods?.forEach((row,index)=>add(side,index,row)));
 const addTableRows=()=>sourceState.tables?.forEach((rows,side)=>rows?.forEach((row,index)=>add(side,index,row)));
 const addEventRows=()=>{
  const perSide=[0,0];
  for(const row of sourceState.video?.config?.events||[]){
   const side=Number(row.side)||0,index=perSide[side]||0;perSide[side]=index+1;add(side,index,row);
  }
 };
 if(source==='meal'||source==='convert-meal')addMealRows();
 else if(source==='table')addTableRows();
 else if(source==='table-meal'){addTableRows();addMealRows();}
 else if(['catch','replay','receipt'].includes(source))addEventRows();
 else if(source==='approval')add(0,0,sourceState.approval?.pages?.[sourceState.approval.active]);
 return [...payloads.values()].sort((a,b)=>a.side-b.side||a.index-b.index);
}
function fullSyncSourceState(source){
 const live=captureDraftState(false);
 if(source==='catch')return catchMode()?live:(catchWorkspace||live);
 return catchMode()?(ordinaryWorkspace||live):live;
}
function syncMealTime(value,index){
 if(/^([01]\d|2[0-3]):[0-5]\d$/.test(value||''))return value;
 const minute=(9*60+index*60)%1440;
 return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
}
function fullSyncBundle(source,state){
 if(!state)return null;
 const records=[],replies=state.replies||{};
 const add=(row,side,index,key,time)=>{
  if(!row||typeof row.img!=='string')return;
  const kcal=Number(row.kcal),record={
   side:Number(side)===1?1:0,index:Number(index)||0,time:syncMealTime(time??row.time,records.length),
   name:String(row.name??row.syncName??row.content??'餐食').trim()||'餐食',
   kcal:Number.isFinite(kcal)&&kcal>=0?kcal:0,img:row.img,kind:row.kind||'image',
   preset:row.preset,custom:Boolean(row.custom),style:row.style,
   reply:key&&replies[key]?structuredClone(replies[key]):null
  };
  records.push(record);
 };
 const addSideRows=(groups,prefix)=>{
  const max=Math.max(0,...groups.map(rows=>rows?.length||0));
  for(let index=0;index<max;index++)for(let side=0;side<2;side++){
   const row=groups[side]?.[index];if(row)add(row,side,index,`${prefix}:${side}:${index}`);
  }
 };
 if(source==='meal'||source==='convert-meal')addSideRows(state.mealData?.map(person=>person.foods)||[[],[]],'meal');
 else if(source==='table'||source==='table-meal')addSideRows(state.tables||[[],[]],'table');
 else if(source==='approval'){
  for(const [index,page] of (state.approval?.pages||[]).entries()){
   add({...page,name:page.syncName||page.content,kcal:page.syncKcal??0,custom:true},page.syncSide??0,index,null,page.syncTime);
  }
 }else if(source==='catch'&&state.controls?.['replay-time-scope']==='single'&&(state.video?.config?.catchSlots?.length||0)){
  for(const slot of state.video.config.catchSlots)for(const [side,row] of slot.sides.entries())if(row.eat)add(row,side,records.length,'event:'+row.id,slot.time);
 }else{
  const perSide=[0,0];
  for(const row of state.video?.config?.events||[]){
   const side=Number(row.side)===1?1:0,index=perSide[side]++;
   add(row,side,index,'event:'+row.id,row.time);
  }
 }
 const dailyReplies={};
 for(const [key,value] of Object.entries(replies))if(key.startsWith('day:'))dailyReplies[key]=structuredClone(value);
 return {records,people:structuredClone(state.people||[]),dailyReplies};
}
function syncedFood(record,{table=false}={}){
 const food={name:record.name,kcal:record.kcal,img:record.img,kind:'image',custom:Boolean(record.custom)};
 if(record.preset)food.preset=record.preset;
 if(table)food.style=['latte','salmon','plate'].includes(record.style)?record.style:'plate';
 return food;
}
function applyFullSyncBundle(state,bundle){
 if(!state||!bundle?.records?.length)return;
 const records=bundle.records.map(row=>structuredClone(row)),bySide=[records.filter(row=>row.side===0),records.filter(row=>row.side===1)];
 if(bundle.people?.length===2)state.people=structuredClone(bundle.people);
 for(let side=0;side<2;side++)if(bySide[side].length){
  state.mealData[side].foods=[syncedFood(bySide[side].at(-1))];
  state.tables[side]=bySide[side].slice(0,100).map(row=>syncedFood(row,{table:true}));
 }
 const video=state.video,config=video.config;
 let nextId=Math.max(0,...(config.stages||[]).map(row=>Number(row.id)||0));
 const eventRows=records.map(record=>{
  const row={id:++nextId,side:String(record.side),time:record.time,name:record.name,kcal:String(record.kcal),img:record.img,custom:Boolean(record.custom)};
  if(record.preset)row.preset=record.preset;
  return {record,row};
 });
 config.events=eventRows.map(item=>item.row);
 const fallback=bySide.map((rows,side)=>rows[0]||records[0]||{side,name:'餐食',kcal:0,img:state.mealData[side].foods[0].img,time:'12:00'});
 const slots=[];
 for(const record of records){
  let slot=slots.find(item=>item.time===record.time&&!item.records[record.side]);
  if(!slot){slot={id:slots.length+1,time:record.time,records:[null,null]};slots.push(slot);}
  slot.records[record.side]=record;
 }
 config.catchSlots=slots.map(slot=>({
  id:slot.id,time:slot.time,sides:slot.records.map((record,side)=>{
   const source=record||fallback[side],row={id:++nextId,side:String(side),time:slot.time,name:source.name,kcal:String(source.kcal),img:source.img,custom:Boolean(source.custom),eat:Boolean(record),pigMood:'none'};
   if(source.preset)row.preset=source.preset;
   return row;
  })
 }));
 video.nextId=nextId;video.nextSlotId=slots.length;video.initializedEvents=true;video.initializedCatchSlots=true;video.activeEvent=config.events[0]?.id??null;
 const nextReplies=structuredClone(bundle.dailyReplies||{});
 for(let side=0;side<2;side++){
  const latest=bySide[side].at(-1);if(latest?.reply)nextReplies[`meal:${side}:0`]=structuredClone(latest.reply);
  bySide[side].slice(0,100).forEach((record,index)=>{if(record.reply)nextReplies[`table:${side}:${index}`]=structuredClone(record.reply);});
 }
 eventRows.forEach(({record,row})=>{if(record.reply)nextReplies['event:'+row.id]=structuredClone(record.reply);});
 for(const slot of config.catchSlots)for(const row of slot.sides)if(row.eat){
  const record=records.find(item=>item.side===Number(row.side)&&item.time===slot.time);
  if(record?.reply)nextReplies['event:'+row.id]=structuredClone(record.reply);
 }
 state.replies=nextReplies;
 if(state.approval?.pages?.length){
  const bases=state.approval.pages;
  state.approval.pages=records.slice(0,30).map((record,index)=>{
   const page=structuredClone(bases[index]||bases[0]);
   page.id='approval-sync-'+(index+1);page.img=record.img;page.showImage=true;page.imageScale=1;
   page.content=`今天想吃一份${record.name}${record.kcal?`（${record.kcal} kcal）`:''}，可以吗？`;
   page.syncName=record.name;page.syncKcal=record.kcal;page.syncTime=record.time;page.syncSide=record.side;
   return page;
  });
  state.approval.active=0;
 }
 state.rawInputs=[];
}
function syncImageSyncControls(){
 const enabled=$('#image-sync-enabled'),source=$('#image-sync-source');
 enabled.checked=imageSync.enabled;source.value=imageSync.source;
}
function loadImage(src,requestSrc=src){
 if(images.has(src))return Promise.resolve(images.get(src));
 if(imageLoads.has(src))return imageLoads.get(src);
 const promise=(async()=>{
  let imageSrc=requestSrc,temporaryURL=null;
  if(globalThis.staticAssetBase&&/\.svg(?:$|[?#])/i.test(requestSrc)){
   const controller=new AbortController(),fetchTimeout=setTimeout(()=>controller.abort(),20000);
   try{
    const response=await fetch(requestSrc,{signal:controller.signal});
    if(!response.ok)throw Error('SVG 图片下载失败');
    temporaryURL=URL.createObjectURL(await response.blob());imageSrc=temporaryURL;
   }finally{clearTimeout(fetchTimeout);}
  }
  return new Promise((resolve,reject)=>{
    const i=new Image();i.decoding='async';if(/^https?:/i.test(imageSrc)&&new URL(imageSrc).origin!==location.origin)i.crossOrigin='anonymous';let settled=false;
    const finish=(error=null)=>{
     if(settled)return;settled=true;clearTimeout(timeout);i.onload=i.onerror=null;
     if(error){i.src='data:,';reject(error);return;}
     images.set(src,i);resolve(i);
    };
    const timeout=setTimeout(()=>finish(Error('图片加载超时')),30000);
    i.onload=()=>finish();i.onerror=()=>finish(Error('图片加载失败'));i.src=imageSrc;
  });
 })().finally(()=>imageLoads.delete(src));imageLoads.set(src,promise);return promise;
}
async function loadImagesStable(sources,{concurrency=5,retries=3}={}){
 const queue=[...new Set(sources.filter(Boolean))];let cursor=0;
 const worker=async()=>{
  while(cursor<queue.length){
   const src=queue[cursor++];let lastError=null;
   for(let attempt=0;attempt<=retries;attempt++){
    try{
     let requestSrc=staticAssetURL(src,attempt);
     if(attempt&&/^(?:https?:)?\/\//.test(new URL(src,document.baseURI).href)&&!src.startsWith('blob:')&&!src.startsWith('data:')){
      const retryURL=new URL(requestSrc,document.baseURI);retryURL.searchParams.set('_retry',String(attempt));requestSrc=retryURL.href;
     }
     await loadImage(src,requestSrc);lastError=null;break;
    }
    catch(error){
     lastError=error;
     if(attempt<retries)await new Promise(resolve=>setTimeout(resolve,250*2**attempt));
    }
   }
   if(lastError)throw lastError;
  }
 };
 await Promise.all(Array.from({length:Math.min(concurrency,queue.length)},worker));
}
function categoryResourceSources(id,state=null){
 const data=state||{people,mealData,tables,replies:replyState,video:videoModes?.captureDraft(),approval:approvalTool?.captureDraft(),controls:catchSettingsControls(),catchGrowthBackground,catchCustomRoles};
 const set=new Set([asset('1:1326','imgIOs'),asset('1:1303','img'),...dockIcons,...replyReactions.filter(item=>['heart','like','top'].includes(item.id)).map(item=>item.file)]);
 for(const person of data.people||[])set.add(person.avatar);
 const visit=value=>{if(!value||typeof value!=='object')return;for(const [key,item]of Object.entries(value)){if(['img','avatar','wallpaper'].includes(key)&&typeof item==='string')set.add(item);else if(item&&typeof item==='object')visit(item);}};
 if(id==='meal'||id.endsWith('-meal'))visit(data.mealData);
 if(id==='table'||id==='table-meal'){
  visit(data.tables);for(const key of ['img','img1','img2','img3','img7','img9','img10'])set.add(asset('1:1227',key));
 }
 if(id==='convert'||id==='convert-meal'){
  for(const key of ['img','img1','img2'])set.add(asset('1:1143',key));for(const food of foods)set.add(food.img);
 }
 if(['catch','replay','receipt','convert-meal'].includes(id))visit(data.video);
 if(id==='approval'){visit(data.approval);for(const src of approvalAssetSources)set.add(src);}
 // Defaults can be initialized when entering a timeline category for the first time.
 if(id!=='meal')for(const key of ['img5','img6','img8'])set.add(asset('1:1227',key));
 if(id==='meal')visit(data.mealData);
 for(const key of ['imgEllipse4','imgEllipse5','imgVector1'])set.add(asset('1:1227',key));
 for(const reply of Object.values(data.replies||{})){const item=replyReactions.find(item=>item.id===reply.reaction);if(reply.enabled&&item)set.add(item.file);}
 if(id==='receipt')for(const name of ['小票_白色双屏小厨师打印机_素材01.png','小票_浅米白纸张_素材01.png'])set.add('assets/'+name);
 if(id==='catch'){
  set.add(catchBrandLogo);
  // 独立记账版固定使用新的钱袋／房子／出行场景，不预加载原版接食角色。
  // 公开静态托管时可显著减少并发图片请求，避免 CDN 因瞬时请求过多断流。
  if(!standaloneCatchMode)for(const item of materialManifest)if(item.file.startsWith('双人接食/')&&!catchRoles.some(role=>item.file.startsWith('双人接食/'+role+'-')))set.add('assets/'+item.file);
  const controls=data.controls||{};for(const src of catchRoleAssets([controls['catch-role-0']||$('#catch-role-0').value,controls['catch-role-1']||$('#catch-role-1').value]))set.add(src);
  for(const src of bookkeepingBubbleAssets)set.add(src);
  if(data.catchGrowthBackground)set.add(data.catchGrowthBackground);
  for(const custom of data.catchCustomRoles||[])for(const src of [custom?.original,custom?.cutout])if(src)set.add(src);
 }
 return [...set].filter(Boolean);
}
function ensureCatchAppearanceControls(){
 const settings=$('#catch-settings'),advanced=$('#catch-advanced-settings');if(!settings||!advanced)return;
 advanced.classList.add('catch-appearance-settings');
 if(!$('#catch-summary-style')){
  advanced.querySelector('h3')?.insertAdjacentHTML('afterend','<div class="catch-style-card"><label>顶部统计板样式<select id="catch-summary-style"><option value="plain">白色圆角胶囊</option><option value="gradient">可调渐变胶囊</option><option value="outline">手绘边框胶囊</option></select></label><div id="catch-summary-gradient-colors" class="two" hidden><label>渐变左侧颜色<input id="catch-summary-start-color" type="color" value="#eef9ff"></label><label>渐变右侧颜色<input id="catch-summary-end-color" type="color" value="#fff6df"></label></div><div id="catch-summary-outline-color" hidden><label>手绘边颜色<input id="catch-summary-border-color" type="color" value="#63c7ef"></label></div></div>');
 }
 if(!$('#catch-stage-label-visible')){
  const summaryCard=$('#catch-summary-style')?.closest('.catch-style-card');
  summaryCard?.insertAdjacentHTML('afterend','<div class="catch-style-card"><label class="checkbox-setting"><input id="catch-stage-label-visible" type="checkbox" checked><span>显示搭子状态文字</span></label><div id="catch-stage-label-controls"><label class="checkbox-setting"><input id="catch-stage-label-background" type="checkbox" checked><span>显示状态文字底色</span></label><div class="two"><label>文字颜色<input id="catch-stage-label-text-color" type="color" value="#ffffff"></label><label id="catch-stage-label-background-color-setting">状态底色<input id="catch-stage-label-background-color" type="color" value="#5f5d60"></label></div><p class="smallhint">具体文案跟随每个时间点设置；留空时自动显示该时间点选择的状态。关闭状态文字后，搭子会自动向下移动填补空白。</p></div></div>');
 }
 if(!$('#catch-bubble-style')){
  const stageCard=$('#catch-stage-label-visible')?.closest('.catch-style-card');
  stageCard?.insertAdjacentHTML('afterend','<div class="catch-style-card"><label>立体对话框样式<select id="catch-bubble-style"><option value="1">立体气泡 1</option><option value="2">立体气泡 2</option><option value="3">立体气泡 3</option></select></label><p class="smallhint">仅在时间点的“记账搭子提示”选择“对话框”时显示；文字和字号仍在对应时间点中设置。</p></div>');
 }
 const boxLabel=advanced.querySelector(':scope > label');if(boxLabel?.firstChild)boxLabel.firstChild.textContent='左右资产区域样式';
 const boxOptions=$('#catch-growth-box-style')?.options;if(boxOptions){boxOptions[0].textContent='白色圆角底框';boxOptions[1].textContent='加宽手绘边框';boxOptions[2].textContent='纵向渐变填充';}
 $('#catch-growth-left-color').value='#55bde8';$('#catch-growth-right-color').value='#f2bd32';
 const colorLabels=$('#catch-gradient-colors')?.querySelectorAll('label');if(colorLabels?.length===2){colorLabels[0].firstChild.textContent='本人区域颜色';colorLabels[1].firstChild.textContent='好友区域颜色';}
 const hint=$('#catch-gradient-colors')?.nextElementSibling;if(hint?.classList.contains('smallhint'))hint.textContent='手绘边框已加宽；本人和好友可分别调色。渐变样式从白色过渡到所选颜色。';
 const previewLabel=$('#catch-preview')?.closest('label');if(advanced.parentElement!==settings)settings.insertBefore(advanced,previewLabel||null);
}
ensureCatchAppearanceControls();
function catchSettingsControls(){return {'catch-role-0':$('#catch-role-0').value,'catch-role-1':$('#catch-role-1').value,'catch-chronological-style':catchChronologicalStyle(),'catch-growth-red-face':$('#catch-growth-red-face').checked,'catch-growth-brand':$('#catch-growth-brand').checked,'catch-growth-brand-outline':$('#catch-growth-brand-outline').checked,'catch-growth-brand-icon-size':$('#catch-growth-brand-icon-size').value,'catch-growth-brand-text-size':$('#catch-growth-brand-text-size').value,'catch-pig-vs-color':$('#catch-pig-vs-color').value,'catch-pig-kcal-color':$('#catch-pig-kcal-color').value,'catch-growth-box-style':$('#catch-growth-box-style').value,'catch-growth-left-color':$('#catch-growth-left-color').value,'catch-growth-right-color':$('#catch-growth-right-color').value,'catch-summary-style':$('#catch-summary-style').value,'catch-summary-start-color':$('#catch-summary-start-color').value,'catch-summary-end-color':$('#catch-summary-end-color').value,'catch-summary-border-color':$('#catch-summary-border-color').value,'catch-stage-label-visible':$('#catch-stage-label-visible').checked,'catch-stage-label-background':$('#catch-stage-label-background').checked,'catch-stage-label-text-color':$('#catch-stage-label-text-color').value,'catch-stage-label-background-color':$('#catch-stage-label-background-color').value,'catch-bubble-style':$('#catch-bubble-style').value};}
async function ensureCategoryResources(id,state=null){await loadImagesStable(categoryResourceSources(id,state));}

function draw(c,src,x,y,w,h){const i=images.get(src);if(i)c.drawImage(i,x,y,w,h);}
function contain(c,src,x,y,w,h){const i=images.get(src);if(!i)return;const s=Math.min(w/i.width,h/i.height);c.drawImage(i,x+(w-i.width*s)/2,y+(h-i.height*s)/2,i.width*s,i.height*s);return {x:x+(w-i.width*s)/2,y:y+(h-i.height*s)/2,width:i.width*s,height:i.height*s};}
function cover(c,src,x,y,w,h){const i=images.get(src);if(!i)return;const s=Math.max(w/i.width,h/i.height);c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.drawImage(i,x+(w-i.width*s)/2,y+(h-i.height*s)/2,i.width*s,i.height*s);c.restore();}
function round(c,x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();}
function text(c,t,x,y,size=12,color='#171717',align='left',bold=false){c.font=`${bold?'700':'500'} ${size}px ${widgetFontStack()}`;c.textAlign=align;c.textBaseline='top';c.fillStyle=color;c.fillText(String(t),x,y);}
function fitText(c,t,x,y,w,size=12,color='#171717',align='center',bold=false){let label=String(t).replace(/\s+/g,' ');const measure=value=>{c.font=(bold?'700 ':'500 ')+size+'px '+widgetFontStack();return c.measureText(value).width;};while(measure(label)>w&&size>7)size-=.5;if(measure(label)>w){const chars=Array.from(label);let lo=0,hi=chars.length;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(measure(chars.slice(0,mid).join('')+'…')<=w)lo=mid;else hi=mid-1;}label=chars.slice(0,lo).join('')+'…';}text(c,label,x,y,size,color,align,bold);}
function avatar(c,src,x,y,size){c.save();c.beginPath();c.arc(x+size/2,y+size/2,size/2,0,Math.PI*2);c.clip();cover(c,src,x,y,size,size);c.restore();}
function header(c,type=template){for(let side=0;side<2;side++){const d={...people[side],total:currentTotal(side)},x=side?296:20;avatar(c,d.avatar,x,20,48);round(c,x+2,57,44,18,9,side?'#fff6cd':'#d8edff');fitText(c,d.name,x+24,60,40,10);text(c,'今日摄入',side?290:73.55,25,11.1,'#606367',side?'right':'left');c.font='700 17.756px '+widgetFontStack();const nw=c.measureText(String(d.total)).width,suffix='/'+d.goal+'kcal';c.font='500 9.988px '+widgetFontStack();const sw=c.measureText(suffix).width,ratio=Math.min(1,96/(nw+sw)),left=side?290-(nw+sw)*ratio:73.55;text(c,d.total,left,44,17.756*ratio,intakeColor(d.total,d.goal),'left',true);text(c,suffix,left+nw*ratio,44+6*ratio,9.988*ratio,'#606367');}}
function border(c,type){c.fillStyle='#fff';c.fillRect(type==='table'?9.5:10,12,345,type==='table'?348:361);const n=type==='table'?'1:1227':'1:1143';draw(c,asset(n,'img'),-9,-13,382,46);draw(c,asset(n,'img1'),-8.5,33,381,type==='table'?309:316);if(type==='table')draw(c,asset(n,'img2'),-9,342,382,48);else{c.save();c.translate(-9,395);c.scale(1,-1);draw(c,asset(n,'img'),0,0,382,46);c.restore();}c.save();c.beginPath();c.rect(176,type==='table'?32:26,12,type==='table'?305:330);c.clip();const y=type==='table'?32:20;draw(c,asset(n,type==='table'?'img3':'img2'),176.0,y,11.901,246.15);draw(c,asset(n,type==='table'?'img3':'img2'),176.0,type==='table'?277:277,11.901,246.15);c.restore();}
function drawDefaultFood(c,f,x,y,width,height){const shape=f.preset==='salmon'?{w:139.146,h:90.445,spec:[-.0757,-.092,1.1567,1.1852],outline:'imgEllipse5'}:f.preset==='latte'?{w:101.378,h:105.354,spec:[-.0543,-.1034,1.1532,1.1369],outline:'imgVector1'}:{w:138.152,h:88.457,spec:[-.0988,-.1567,1.1903,1.25],outline:'imgEllipse4'};const scale=Math.min(width/shape.w,height/shape.h),dx=x+(width-shape.w*scale)/2,dy=y+(height-shape.h*scale)/2;c.save();c.translate(dx,dy);c.scale(scale,scale);c.shadowColor='rgba(87,69,46,.18)';c.shadowBlur=3;c.shadowOffsetY=1;c.save();c.beginPath();c.rect(0,0,shape.w,shape.h);c.clip();draw(c,f.img,shape.w*shape.spec[0],shape.h*shape.spec[1],shape.w*shape.spec[2],shape.h*shape.spec[3]);c.restore();draw(c,asset('1:1227',shape.outline),0,0,shape.w,shape.h);c.restore();return {x:dx,y:dy,width:shape.w*scale,height:shape.h*scale};}
function small(c,s){const d={...people[s],total:currentTotal(s),foods:animationScene&&videoModes.mode()==='linked'?(animationScene.meals[s]?[animationScene.meals[s]]:[]):mealData[s].foods},f=d.foods[0];c.fillStyle='#fff';c.fillRect(s?6.5:7,s?9:6,s?156:155,s?152:156);draw(c,asset(s?'1:1303':'1:1326',s?'img':'imgIOs'),0,s?-.5:-1.5,171,s?171:172);avatar(c,d.avatar,16,14,30);fitText(c,d.total,138,19,84,21,intakeColor(d.total,d.goal),'right',true);text(c,'kcal',140,30,10);if(!f){fitText(c,'今天还没记录',85,88,140,13,'#707070');return;}if(f.kind==='text'){round(c,18,80,134,35,8,'#fff');fitText(c,f.name,85,88,128,20);}else if(f.custom)drawSticker(c,images.get(f.img),12,48,146,82);else if(f.preset)drawDefaultFood(c,f,12,48,146,82);else contain(c,f.img,12,48,146,82);fitText(c,f.name,85,132,146,11.5);text(c,`${f.kcal} kcal`,85,148,11,'#171717','center');}
function tableFood(c,f,x,y){let w=139.146,h=37.768;const style=f.kind==='text'?(f.style==='two'?'two':'one'):f.style;if(style==='latte'){w=101.378;h=105.354;}if(style==='salmon')h=90.445;if(style==='plate'){w=138.152;h=88.457;}const left=x+(162-w)/2;c.save();c.shadowColor='rgba(87,69,46,.3)';c.shadowBlur=4.473;c.shadowOffsetY=1.988;if(f.kind==='text'){const tw=139.146,th=f.style==='two'?58.84:34.77;draw(c,asset('1:1227',f.style==='two'?'img7':'img9'),left,y+2,tw,th);c.shadowColor='transparent';f.name.split('\n').slice(0,2).forEach((line,i)=>fitText(c,line,x+81,y+9+i*23.85,140,19.878));text(c,`${f.kcal} kcal`,x+81,y+(f.style==='two'?71.56:41.74),12.921,'#707070','center');}else{if(f.custom){drawSticker(c,images.get(f.img),left,y,w,h);}else{c.save();c.beginPath();c.rect(left,y,w,h);c.clip();const spec=style==='latte'?[-.0543,-.1034,1.1532,1.1369]:style==='salmon'?[-.0757,-.092,1.1567,1.1852]:[-.0988,-.1567,1.1903,1.25];draw(c,f.img,left+w*spec[0],y+h*spec[1],w*spec[2],h*spec[3]);c.restore();draw(c,asset('1:1227',style==='latte'?'imgVector1':style==='salmon'?'imgEllipse5':'imgEllipse4'),left,y,w,h);}c.shadowColor='transparent';fitText(c,f.name,x+81,y+h+3.976,158,12.921);text(c,`${f.kcal} kcal`,x+81,y+h+21.866,12.921,'#707070','center');}c.restore();return style==='latte'?145.11:style==='salmon'?130.201:style==='plate'?128.213:f.style==='two'?84.482:66.591;}
function table(c){border(c,'table');header(c,'table');for(let side=0;side<2;side++){const rows=tables[side],heights=rows.map(f=>f.style==='latte'?145.11:f.style==='salmon'?130.201:128.213),total=heights.reduce((a,b)=>a+b,0)+15.902*(rows.length-1),ratio=Math.min(1,260/total);c.save();c.translate(20+side*162+(162-162*ratio)/2,87);c.scale(ratio,ratio);let y=0;for(const [index,f] of rows.entries()){const height=tableFood(c,f,0,y);paintReply(c,'table:'+side+':'+index,{x:4,y:y+height*.35,width:154,side,maxY:y+height});y+=height+15.902;}c.restore();}draw(c,asset('1:1227','img10'),-10.5,352.89,384.02,31.22);}
const replyMeasureCanvas=document.createElement('canvas');replyMeasureCanvas.width=replyMeasureCanvas.height=1;
const replyMeasureContext=replyMeasureCanvas.getContext('2d'),replyMeasureCache=new Map();
function measureReplyLayout(key,width){
 const reply=replyState[key];if(!reply?.enabled||replyError(reply))return null;
 const signature=JSON.stringify([reply.text,reply.reaction,width]),cached=replyMeasureCache.get(key);
 if(cached?.signature===signature)return {...cached.size};
 const box=drawReplyBubble(replyMeasureContext,reply,{x:0,y:0,width,time:null});
 if(!box)return null;
 const size={width:box.width,height:box.height};replyMeasureCache.set(key,{signature,size});return {...size};
}
function conversionReplyLayout(side){
 if(category!=='convert-meal')return null;
 const day='day:'+side,linked=videoModes?.mode()==='linked';
 const mealKeys=linked?(videoModes?.events()||[]).filter(event=>Number(event.side)===side).map(event=>'event:'+event.id):['meal:'+side+':0'];
 const height=key=>measureReplyLayout(key,154)?.height||0;
 const dayHeight=height(day),mealHeight=Math.max(0,...mealKeys.map(height));
 if(!dayHeight&&!mealHeight)return null;
 const mealY=86+(dayHeight?dayHeight+10:0),top=mealY+(mealHeight?mealHeight+14:4);
 const meal=animationScene?.meals?.[side],mealKey=linked?(meal?'event:'+meal.replyId:null):mealKeys[0];
 return {day,dayHeight,mealKey,mealHeight,mealY,top};
}
function paintConversionReplies(c,side,band){
 if(!band)return;
 const x=side?190:20;
 if(band.dayHeight)paintReply(c,band.day,{x,y:86,width:154,side,tail:'up'});
 if(band.mealKey&&band.mealHeight){const linked=videoModes?.mode()==='linked';paintReply(c,band.mealKey,{x,y:band.mealY,width:154,side,tail:linked?'up':'down',...(linked?{tailTarget:{x:side?320:44,y:band.mealY-8}}:{})});}
}
function bowls(c,s){const n=animationScene?.quantities[s]??conversion.quantities[s],x=20+s*162,band=conversionReplyLayout(s);paintConversionReplies(c,s,band);if(numericError(n,true)){text(c,'数量超出预览范围',x+81,190,11,'#a04f3c','center');return;}const points=animationScene?.positions[s]??(fallPlan&&animationTime!==null?sampleFallSide(fallPlan,s,animationTime):stackPoints(n));c.save();c.beginPath();c.rect(x,band?band.top-8:79,162,band?286-(band.top-8):233);c.clip();const replyScale=band?Math.min(1,Math.max(1,286-band.top)/182.883):1;points.forEach((point,index)=>{const placed=point;if(placed){const [px,py,size=82.653]=placed;if(band)contain(c,conversion.img,x+(162-162*replyScale)/2+px*replyScale,band.top+py*replyScale,size*replyScale,size*replyScale);else contain(c,conversion.img,x+px,87+py,size,size);}});c.restore();const label=quantityDisplay(n,selectedFood.unit);c.font='700 18px '+widgetFontStack();const width=c.measureText(label).width+24;round(c,x+81-width/2,318,width,32,16,s?'#fcdf82':'#d8edff');text(c,label,x+81,323,18,'#171717','center',true);const delta=animationScene?.delta[s]||0;if(delta>0&&videoModes.showIncrement())text(c,'＋'+quantityDisplay(delta,selectedFood.unit).replace('≈',''),x+81,293,13,'#bc772b','center',true);}
function widget(type,s=0,scale=3){const c=document.createElement('canvas');c.width=(type==='meal'?170:364)*scale;c.height=(type==='meal'?170:382)*scale;const g=c.getContext('2d');g.scale(scale,scale);if(type==='meal'){small(g,s);if(category!=='convert-meal'){paintReply(g,'day:'+s,{x:10,y:45,width:150,side:s,maxY:90});const f=animationScene?.meals?.[s];paintReply(g,f?'event:'+f.replyId:'meal:'+s+':0',{x:10,y:94,width:150,side:s,maxY:150});}}else if(type==='table'){table(g);for(let side=0;side<2;side++)paintReply(g,'day:'+side,{x:16+side*168,y:74,width:154,side,maxY:119});}else{border(g,'convert');header(g,'convert');bowls(g,0);bowls(g,1);}return c;}
function updateAnimationScene(){
 animationScene=null;
 if(approvalMode())return;
 const replay=timelineMode();
 if(!videoModes||(!replay&&(!currentItems().some(i=>i.type==='convert')||videoModes.mode()==='single')))return;
 try{
  const plan=fallPlan||videoModes.previewPlan();
  animationScene=(catchMode()?sampleCatch:receiptMode()?sampleReceipt:replay?sampleMealReplay:sampleSequence)(plan,animationTime??plan.duration);
 }catch{/* 无效输入的提示由编辑区显示。 */}
}
function renderReplayFrame(){
 replayPlacement.time.size=replayTimeSize();
 replayGeometry=drawMealReplay(ctx,animationScene,people,desktopOptions(),{
  text,fitText,drawTime:(c,label,box)=>drawPositionedTime(c,label,{...box,size:replayTimeSize()},402,874),brandColor:wallpaper?'#fff':'#4b4b4f',
  showTime:$('#show-replay-time').checked,reply:paintReply,measureReply:measureReplyLayout,
  placement:drag?.kind==='replay'?drag.previewPlacement:replayPlacement,
  drawInfo:(c,x,y,side,width,increment,height=90)=>{
   const person=people[side],total=currentTotal(side);
   const roll=animationScene?.calorieRoll?.side===side?animationScene.calorieRoll:null;
   const sprite=images.get(side?asset('1:1303','img'):asset('1:1326','imgIOs'));
   drawReplayBorder(c,sprite,x,y,width,height);
   avatar(c,person.avatar,x+16,y+15,32);
   round(c,x+12,y+47,40,17,9,side?'#fff6cd':'#d8edff');
   fitText(c,person.name,x+32,y+49,36,10,'#171717','center');
   text(c,'今日摄入',x+56,y+14,10.5,'#606367');
   if(increment>0){
    c.font='500 10.5px '+widgetFontStack();
    const incrementX=x+56+c.measureText('今日摄入').width+3;
    const numberLabel='＋'+increment,unitSize=8.5;
    c.save();c.fillStyle='#c04b0d';c.textAlign='left';c.textBaseline='top';
    c.font='700 '+unitSize+'px '+widgetFontStack();
    const unitWidth=c.measureText('kcal').width;
    const numberBudget=width-12-(incrementX-x)-unitWidth-2;
    let numberSize=15,numberWidth;
    do{
     c.font='900 '+numberSize+'px '+widgetFontStack();
     numberWidth=c.measureText(numberLabel).width;
     if(numberWidth<=numberBudget||numberSize<=10)break;
     numberSize-=.5;
    }while(true);
    let visibleNumberWidth=Math.min(numberWidth,numberBudget);
    if(roll){
     const plusWidth=c.measureText('＋').width;
     c.fillText('＋',incrementX,y+12);
     visibleNumberWidth=plusWidth+drawCalorieRoll(c,calorieRollModel(0,increment,roll.progress),incrementX+plusWidth,y+12,numberSize,'#c04b0d',900,numberBudget-plusWidth);
    }else c.fillText(numberLabel,incrementX,y+12,numberBudget);
    c.font='700 '+unitSize+'px '+widgetFontStack();
    c.fillText('kcal',incrementX+visibleNumberWidth+2,y+12+numberSize-unitSize-1);
    c.restore();
   }
   const label=String(total),suffix='/'+person.goal+'kcal';
   const model=roll?calorieRollModel(roll.from,roll.to,roll.progress):null;
   c.font='700 18px '+widgetFontStack();
   const totalWidth=model?Math.max(c.measureText(model.fromText).width,c.measureText(model.toText).width):c.measureText(label).width;
   c.font='500 9px '+widgetFontStack();const suffixWidth=c.measureText(suffix).width;
   const scale=Math.min(1,(width-70)/(totalWidth+suffixWidth));
   let visibleTotalWidth=totalWidth*scale;
   if(model)visibleTotalWidth=drawCalorieRoll(c,model,x+56,y+36,18*scale,intakeColor(total,person.goal));
   else text(c,label,x+56,y+36,18*scale,intakeColor(total,person.goal),'left',true);
   text(c,suffix,x+56+visibleTotalWidth,y+36+6*scale,9*scale,'#606367');
  },
  drawFrame:(c,x,y,height,side,width)=>{
   const sprite=images.get(side?asset('1:1303','img'):asset('1:1326','imgIOs'));
   drawReplayBorder(c,sprite,x,y-13,width,height+21);
  },
  drawFood:(c,food,x,y,w,h)=>{
   if(food.custom)drawSticker(c,images.get(food.img),x,y,w,h);
   else if(food.preset)drawDefaultFood(c,food,x,y,w,h);
   else contain(c,food.img,x,y,w,h);
  }
 });
 syncReplayOutline();
}
// 保留原稿四角和边线，仅沿卡片内容方向延展中段。
function drawReplayBorder(c,sprite,x,y,width,height){
 if(!sprite)return;
 const corner=24;
 round(c,x+4,y+4,width-8,height-8,corner-4,'#fff');
 const sx=[0,sprite.width*corner/170,sprite.width*(1-corner/170),sprite.width];
 const sy=[0,sprite.height*corner/170,sprite.height*(1-corner/170),sprite.height];
 const dx=[x,x+corner,x+width-corner,x+width];
 const dy=[y,y+corner,y+height-corner,y+height];
 for(let row=0;row<3;row++)for(let col=0;col<3;col++){
  if(row===1&&col===1)continue;
  c.drawImage(sprite,sx[col],sy[row],sx[col+1]-sx[col],sy[row+1]-sy[row],dx[col],dy[row],dx[col+1]-dx[col],dy[row+1]-dy[row]);
 }
}
function syncReplayOutline(){
 if(replaySelected==='time'&&!replayGeometry.time){replaySelected='info';syncReplaySelection();}
 const card=replayCard(replaySelected),box=$('#selection-box');
 box.hidden=recording||animationTime!==null;
 Object.assign(box.style,{left:card.x/402*100+'%',top:card.y/874*100+'%',width:card.width/402*100+'%',height:card.height/874*100+'%'});
 $('#position').min=replaySelected==='time'?0:replayGeometry.top;
 $('#position').max=(replaySelected==='time'?874:replayGeometry.bottom)-card.height;
 $('#position').value=card.y;
 renderAlignment();
}
function syncReplaySelection(){
 const labels={info:'个人信息卡片',food:'饮食卡片',time:'回放时间'};
 $('#selection-title').textContent='正在调整：'+labels[replaySelected];
 const host=$('#component-picker');host.replaceChildren();
 const choices=[['info',labels.info],['food',labels.food]];
 if($('#show-replay-time').checked)choices.push(['time',labels.time]);
 for(const [id,label] of choices){
  const button=document.createElement('button');button.type='button';button.dataset.replayCard=id;
  button.textContent=label;button.setAttribute('aria-pressed',String(id===replaySelected));host.append(button);
 }
 const swap=document.createElement('button');swap.type='button';swap.dataset.replaySwap='true';swap.textContent='上下换位';host.append(swap);
 $('.selection-panel .smallhint').textContent='选中卡片或时间后拖动调整位置；两张卡片始终保持对齐。';
}
function replayCard(id){return id==='time'?replayGeometry.time:replayGeometry.items[id];}
function replayCounts(){return animationScene?.laneMeals?.map(rows=>rows.length)??animationScene?.counts??[0,0];}
function swapReplayPosition(){
 stopFallPreview();render();
 replayPlacement=swapReplayCards(replayPlacement,replayCounts(),desktopOptions(),$('#show-replay-time').checked,replayGeometry?.replyLayout);
 render();status('信息卡片与饮食卡片已上下换位。');
}
function beginReplayDrag(event){
 if(recording||!ready)return;
 stopFallPreview();render();
 const cursor=point(event);
 const editable=[...Object.values(replayGeometry.items),replayGeometry.time].filter(Boolean);
 const card=editable.find(item=>cursor.x>=item.x&&cursor.x<=item.x+item.width&&cursor.y>=item.y&&cursor.y<=item.y+item.height);
 if(!card)return;
 if(card.id==='time'){beginTimeDrag(event);return;}
 replaySelected=card.id;
 drag={kind:'replay',id:card.id,start:cursor,dx:cursor.x-card.x,dy:cursor.y-card.y,moved:false,
  origin:replayPlacement,originGeometry:replayGeometry,previewPlacement:replayPlacement,guides:[]};
 syncReplaySelection();canvas.setPointerCapture(event.pointerId);render();
}
function moveReplayDrag(event){
 const cursor=point(event);drag.moved=drag.moved||Math.hypot(cursor.x-drag.start.x,cursor.y-drag.start.y)>4;
 if(!drag.moved)return;
 const other=drag.originGeometry.items[drag.id==='info'?'food':'info'];
 drag.swapped=cursor.x>=other.x&&cursor.x<=other.x+other.width&&cursor.y>=other.y&&cursor.y<=other.y+other.height;
 if(drag.swapped){
  drag.previewPlacement=swapReplayCards(drag.origin,replayCounts(),desktopOptions(),$('#show-replay-time').checked,replayGeometry?.replyLayout);
  drag.guides=[];
 }else{
  let x=cursor.x-drag.dx;const centered=Math.abs(x-19)<=6;
  if(centered)x=19;
  drag.guides=centered?[{axis:'x',at:201,label:'画布水平居中'}]:[];
  drag.previewPlacement=moveReplayCard(drag.origin,drag.id,x,cursor.y-drag.dy,replayCounts(),desktopOptions(),$('#show-replay-time').checked,replayGeometry?.replyLayout);
 }
 render();
}
function receiptHit(pointValue){
 const r=receiptSceneGeometry;if(!r)return false;
 const paperTop=Math.max(r.top,r.slotY-(animationScene?.feed||0)*(r.heightScale||1));
 const paperBottom=Math.min(r.slotY,paperTop+(animationScene?.plan?.paperHeight||0)*(r.heightScale||1));
 const inPaper=pointValue.x>=r.paperX&&pointValue.x<=r.paperX+r.paperWidth&&pointValue.y>=paperTop&&pointValue.y<=paperBottom;
 const inPrinter=pointValue.x>=r.printerX&&pointValue.x<=r.printerX+r.printerWidth&&pointValue.y>=r.printerY&&pointValue.y<=r.printerY+r.printerHeight;
 return inPaper||inPrinter;
}
function beginReceiptDrag(event){
 if(recording||!ready||busy||exportingImage||draftTransition)return;
 const cursor=point(event);if(!receiptHit(cursor))return;
 stopFallPreview();render();
 const bounds=receiptSceneGeometry?.sceneBounds;if(!bounds)return;
 drag={kind:'receipt',start:cursor,origin:{...receiptPlacement},baseBounds:{x:bounds.x-receiptPlacement.x,y:bounds.y-receiptPlacement.y,width:bounds.width,height:bounds.height},moved:false,guides:[]};
 canvas.setPointerCapture(event.pointerId);
}
function moveReceiptDrag(event){
 const cursor=point(event),dx=cursor.x-drag.start.x,dy=cursor.y-drag.start.y,base=drag.baseBounds;
 drag.moved=drag.moved||Math.hypot(dx,dy)>4;if(!drag.moved)return;
 let x=Math.max(-base.x,Math.min(402-base.x-base.width,drag.origin.x+dx));
 let y=Math.max(-base.y,Math.min(874-base.y-base.height,drag.origin.y+dy));
 const guides=[];
 if(Math.abs(base.x+x+base.width/2-201)<=6){x=201-base.x-base.width/2;guides.push({axis:'x',at:201,relative:.5,label:'画布水平居中'});}
 if(Math.abs(base.y+y+base.height/2-437)<=6){y=437-base.y-base.height/2;guides.push({axis:'y',at:437,relative:.5,label:'画布垂直居中'});}
 receiptPlacement={x,y};drag.guides=guides;render();
}
function beginCatchBrandDrag(event){
 if(recording||!ready||busy||exportingImage||draftTransition||!catchGrowthMode()||!$('#catch-growth-brand').checked||!catchBrandGeometry)return;
 const cursor=point(event),box=catchBrandGeometry;
 if(cursor.x<box.x||cursor.x>box.x+box.width||cursor.y<box.y||cursor.y>box.y+box.height)return;
 stopFallPreview();render();
 const current=catchBrandGeometry;if(!current)return;
 drag={kind:'catch-brand',start:cursor,origin:{...catchGrowthBrandPlacement},dx:cursor.x-current.x,dy:cursor.y-current.y,width:current.width,height:current.height,moved:false,guides:[]};
 canvas.setPointerCapture(event.pointerId);
}
function moveCatchBrandDrag(event){
 const cursor=point(event),dx=cursor.x-drag.start.x,dy=cursor.y-drag.start.y;
 drag.moved=drag.moved||Math.hypot(dx,dy)>4;if(!drag.moved)return;
 let x=Math.max(0,Math.min(402-drag.width,cursor.x-drag.dx)),y=Math.max(0,Math.min(874-drag.height,cursor.y-drag.dy));
 const guides=[];
 if(Math.abs(x+drag.width/2-201)<=6){x=201-drag.width/2;guides.push({axis:'x',at:201,relative:.5,label:'画布水平居中'});}
 if(Math.abs(y+drag.height/2-437)<=6){y=437-drag.height/2;guides.push({axis:'y',at:437,relative:.5,label:'画布垂直居中'});}
 catchGrowthBrandPlacement={x,y};drag.guides=guides;render();
}
$('#show-replay-time').addEventListener('input',()=>{if(replayMode())syncReplaySelection();syncClockField();updateSaveState();render();});
function renderReceiptFrame(){
 if(!animationScene)return;
 const heightScale=receiptHeightScale(),centerX=201,centerY=437;
 ctx.save();ctx.translate(receiptPlacement.x+centerX*(1-heightScale),receiptPlacement.y+centerY*(1-heightScale));ctx.scale(heightScale,heightScale);
 const geometry=drawReceipt(ctx,animationScene,people,desktopOptions(),{
  text,fitText,avatar,timeBand:replayTimeBand(),showTime:$('#show-replay-time').checked,date:$('#receipt-date').value,brandColor:wallpaper?'#fff':'#4b626c',
  drawPrinter:(c,x,y,w,h)=>{const img=images.get('assets/小票_白色双屏小厨师打印机_素材01.png');if(img)c.drawImage(img,43,49,2086,638,x,y,w,h);},
  drawPaper:(c,x,y,w,h)=>{const img=images.get('assets/小票_浅米白纸张_素材01.png');if(!img)return;c.save();c.beginPath();c.moveTo(x,y+6);for(let dx=0;dx<w;dx+=10){c.lineTo(x+Math.min(w,dx+5),y);c.lineTo(x+Math.min(w,dx+10),y+6);}c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.closePath();c.clip();c.drawImage(img,45,86,704,1845,x,y,w,h);c.restore();},
  drawFood:(c,food,x,y,w,h)=>{if(food.custom)drawSticker(c,images.get(food.img),x,y,w,h);else if(food.preset)drawDefaultFood(c,food,x,y,w,h);else contain(c,food.img,x,y,w,h);}
 });
 ctx.restore();
 const scaledX=value=>receiptPlacement.x+centerX+(value-centerX)*heightScale;
 const scaledY=value=>receiptPlacement.y+centerY+(value-centerY)*heightScale;
 const paperTop=Math.max(scaledY(geometry.top),scaledY(geometry.slotY-(animationScene?.feed||0)));
 const paperBottom=Math.min(scaledY(geometry.slotY),scaledY(geometry.slotY-(animationScene?.feed||0)+(animationScene?.plan?.paperHeight||0)));
 const printerX=scaledX(geometry.printerX),printerY=scaledY(geometry.printerY),printerWidth=geometry.printerWidth*heightScale,printerHeight=geometry.printerHeight*heightScale;
 const sceneLeft=Math.min(scaledX(geometry.paperX),printerX),sceneRight=Math.max(scaledX(geometry.paperX)+geometry.paperWidth*heightScale,printerX+printerWidth);
 const sceneTop=Math.min(paperTop,printerY),sceneBottom=Math.max(paperBottom,printerY+printerHeight,scaledY(geometry.bottom));
 receiptSceneGeometry={...geometry,
  top:scaledY(geometry.top),bottom:scaledY(geometry.bottom),slotY:scaledY(geometry.slotY),
  paperX:scaledX(geometry.paperX),paperWidth:geometry.paperWidth*heightScale,
  printerX,printerY,printerWidth,printerHeight,
  sceneBounds:{x:sceneLeft,y:sceneTop,width:sceneRight-sceneLeft,height:sceneBottom-sceneTop},
  heightScale,placement:{...receiptPlacement}};
}
let catchImageRevision=0,catchAssetError='',catchLastPlan=null;
const catchSettings=()=>({date:$('#catch-date').value,showDateRow:$('#catch-show-header').checked,showFriends:$('#catch-show-friends').checked,statusBar:$('#show-statusbar').checked,clock:$('#clock').value,roles:[$('#catch-role-0').value,$('#catch-role-1').value],customRoles:catchCustomRoles,chronologicalStyle:catchChronologicalStyle(),redFaceEnabled:$('#catch-growth-red-face').checked,brandEnabled:$('#catch-growth-brand').checked,brandOutline:$('#catch-growth-brand-outline').checked,brandIconSize:Number($('#catch-growth-brand-icon-size').value),brandTextSize:Number($('#catch-growth-brand-text-size').value),brandPosition:{...catchGrowthBrandPlacement},background:catchGrowthBackground,vsColor:$('#catch-pig-vs-color').value,kcalColor:$('#catch-pig-kcal-color').value,boxStyle:$('#catch-growth-box-style').value,leftBoxColor:$('#catch-growth-left-color').value,rightBoxColor:$('#catch-growth-right-color').value,summaryStyle:$('#catch-summary-style').value,summaryStartColor:$('#catch-summary-start-color').value,summaryEndColor:$('#catch-summary-end-color').value,summaryBorderColor:$('#catch-summary-border-color').value,stageLabelVisible:$('#catch-stage-label-visible').checked,stageLabelBackground:$('#catch-stage-label-background').checked,stageLabelTextColor:$('#catch-stage-label-text-color').value,stageLabelBackgroundColor:$('#catch-stage-label-background-color').value,bubbleStyle:$('#catch-bubble-style').value});
function trimCatchImages(sources){
 const keep=new Set(sources);
 for(const [src,img] of images)if(catchRoles.some(role=>src.startsWith(catchAsset(role+'-')))&&!keep.has(src)){images.delete(src);img.removeAttribute('src');}
}
async function ensureCatchImages(){
 const revision=++catchImageRevision,sources=[...catchRoleAssets(catchSettings().roles),...bookkeepingBubbleAssets];busy++;catchAssetError='';updateSaveState();
 try{
  await loadImagesStable(sources);
  if(revision===catchImageRevision){
   trimCatchImages(sources);
   render();
  }
 }catch(error){if(revision===catchImageRevision){catchAssetError='接食角色素材加载失败，请重新选择角色后重试';status(catchAssetError);}}
 finally{busy--;updateSaveState();}
}
const catchReplyBand=()=>Math.max(0,...(videoModes?.events()||[]).map(row=>{const r=replyState['event:'+row.id];return r?.enabled?(r.text.trim()?84:46):0;}));
const catchUI={hasReply:key=>replyVisible(replyState[key],animationTime,0),drawFriends:drawFriendStrip,reply:paintReply,draw,cover,text,fitText,round,avatar,getImage:src=>images.get(src),food:(c,f,x,y,w,h)=>{if(f.custom)return drawSticker(c,images.get(f.img),x,y,w,h);if(f.preset)return drawDefaultFood(c,f,x,y,w,h);return contain(c,f.img,x,y,w,h);}};
function drawCatchGrowthBrand(c,settings){
 if(!settings.brandEnabled)return null;
 const icon=Math.max(20,Math.min(72,Number(settings.brandIconSize)||36)),gap=Math.max(5,Math.round(icon*.19)),label='喵喵记账',fontSize=Math.max(12,Math.min(40,Number(settings.brandTextSize)||19)),img=images.get(catchBrandLogo);
 c.save();c.font='700 '+fontSize+'px '+widgetFontStack();const labelWidth=c.measureText(label).width,width=icon+gap+labelWidth,height=Math.max(icon,Math.ceil(fontSize*1.35)),iconY=(height-icon)/2;
 const px=Number(settings.brandPosition?.x),py=Number(settings.brandPosition?.y),x=Math.max(0,Math.min(402-width,Number.isFinite(px)?px:catchGrowthBrandDefault.x)),y=Math.max(0,Math.min(874-height,Number.isFinite(py)?py:catchGrowthBrandDefault.y));
 if(img)c.drawImage(img,x,y+iconY,icon,icon);
 c.textAlign='left';c.textBaseline='middle';c.lineJoin='round';c.font='700 '+fontSize+'px '+widgetFontStack();if(settings.brandOutline){c.strokeStyle='rgba(255,255,255,.84)';c.lineWidth=3;c.strokeText(label,x+icon+gap,y+height/2);}c.fillStyle='#171717';c.fillText(label,x+icon+gap,y+height/2);c.restore();
 return {x,y,width,height};
}
function paintCatch(surface,plan,long,time=null){
 const settings=catchSettings(),growth=plan.orderMode==='chronological'&&settings.chronologicalStyle==='pig-growth',geometryRoles=settings.roles;
 const height=growth?874:long?catchLongGeometry(plan,geometryRoles,src=>images.get(src),132+catchReplyBand(),catchCustomRoles).height:874*360/402,pixels=growth?2622:Math.ceil(height*1206/360);
 if(pixels>32760)throw Error('长图超出当前浏览器单张画布的尺寸，请减少本次餐次后重试；视频仍可导出');
 if(surface.width!==1206||surface.height!==pixels){surface.width=1206;surface.height=pixels;}
 const c=surface.getContext('2d');c.save();
 const scene=long?{...plan.final,finalTotals:[...plan.final.totals],finalCounts:[...plan.final.counts],pigMoods:[...(plan.final.pigMoods||['none','none'])],pigMoodPops:[1,1],hintTexts:[...(plan.final.hintTexts||['',''])],hintSizes:[...(plan.final.hintSizes||[16,16])],assetStages:[...(plan.final.assetStages||[0,0])],assetStageTransitions:[null,null],stageLabels:[...(plan.final.stageLabels||['',''])],laneMeals:plan.laneMeals,laneClocks:plan.laneSteps.map(rows=>rows.at(-1)?.time||'--:--'),orderMode:plan.orderMode,entry:null}:sampleCatch(plan,time??0);
 let geometry;
 if(growth){
  c.setTransform(3,0,0,3,0,0);c.clearRect(0,0,402,874);
  const growthWallpaper=catchGrowthBackground||wallpaper;
  if(growthWallpaper)cover(c,growthWallpaper,0,0,402,874);else desktopBackground(c);
  desktopChrome(c,scene.clock||$('#clock').value,dockIcons.map(src=>images.get(src)),Boolean(growthWallpaper),{...desktopOptions(),dock:true,search:true});
  const box={x:21,y:145,width:360,height:480};
  c.save();c.beginPath();c.roundRect(box.x,box.y,box.width,box.height,18);c.clip();c.translate(box.x,box.y);
  geometry=drawCatchScene(c,scene,people,{...settings,background:null},{...catchUI,replyBand:catchReplyBand(),drawTime:drawPositionedTime,timeBand:replayTimeBand(),showTime:false,timeSides:['shared'],replayClock:scene.clock||$('#clock').value},{height:480,long});
  c.restore();
  if($('#show-replay-time').checked){
   const label=(scene.clock||'--:--').replace(/^0(?=\d:)/,'');
   drawPositionedTime(c,label,{side:'shared',x:143,y:588,width:116,height:62,size:38,lineX:box.x+geometry.edges[1]},402,874);
  }
	  const brand=drawCatchGrowthBrand(c,settings);
	  if(surface===canvas)catchBrandGeometry=brand;
	  geometry={...geometry,phone:true,box,brand};
 }else{
	  if(surface===canvas)catchBrandGeometry=null;
  c.setTransform(1206/360,0,0,1206/360,0,0);
  geometry=drawCatchScene(c,scene,people,settings,{...catchUI,replyBand:catchReplyBand(),drawTime:drawPositionedTime,timeBand:replayTimeBand(),showTime:$('#show-replay-time').checked,timeSides:catchReplayTimeSides(),replayClock:scene.clock||$('#clock').value},{height,long});
 }
 c.restore();syncFriendPicker();return {scene,geometry};
}
function renderCatchFrame(){
 let plan;try{plan=videoModes.previewPlan();catchLastPlan=plan;}catch{plan=catchLastPlan;}
 if(!plan)return;
 const long=animationTime===null&&!recording&&$('#catch-preview').value==='long';
 try{
  const result=paintCatch(canvas,plan,long,animationTime);
  animationScene=result.scene;syncPeopleSettings();
  $('#selection-box').hidden=true;renderAlignment();
  $('.preview .tag').textContent=canvas.width+' × '+canvas.height;
 }catch(error){status(error.message);}
}
function catchLongCanvas(){const output=document.createElement('canvas');paintCatch(output,videoModes.plan(),true);return output;}
const replayTimeSize=()=>timeSizes[category]||38;
const replayTimeStyleDefaults={textColor:'#171717',borderColor:'#ffffff',borderWidth:4,borderEnabled:true,lockLine:false};
const replayTimeStyle=()=>({...replayTimeStyleDefaults,...timeStyles[category]});
const replayTimeBand=()=>Math.max(44,replayTimeSize()+Math.max(4,replayTimeSize()*.1)*2+12);
function catchReplayTimeSides(){return $('#replay-time-scope')?.value==='single'?['shared']:[0,1];}
function syncCatchGrowthBackgroundStatus(){
 const label=$('#catch-pig-background-status');if(label)label.textContent=catchGrowthBackground?'当前使用自定义大背景；图片会等比铺满整个手机桌面，超出部分居中裁切。':'当前沿用桌面背景；也可以为记账变化单独上传整张手机大背景。';
 const clear=$('#catch-pig-background-clear');if(clear)clear.disabled=!catchGrowthBackground||busy>0||recording||exportingImage||draftTransition;
}
function syncTimeStyleControl(){
 const style=replayTimeStyle();$('#replay-time-size').value=replayTimeSize();$('#replay-time-size-value').textContent=replayTimeSize()+' px';
 $('#replay-time-text-color').value=style.textColor;$('#replay-time-border-color').value=style.borderColor;$('#replay-time-border-width').value=style.borderWidth;$('#replay-time-border-width-value').textContent=style.borderWidth+' px';$('#replay-time-border-enabled').checked=style.borderEnabled;$('#replay-time-lock-line').checked=style.lockLine;
 const show=$('#show-replay-time').checked,catchCategory=catchMode(),catchActive=catchCategory&&show,single=catchCategory&&$('#replay-time-scope').value==='single',growth=single&&catchChronologicalStyle()==='pig-growth';
 const customRoleGrid=document.querySelector('.catch-custom-role-grid');if(customRoleGrid)customRoleGrid.hidden=true;
 const advanced=$('#catch-advanced-settings');if(advanced){const heading=advanced.querySelector('h3');if(heading)heading.textContent='统计板与资产区域样式';}
 const growthOption=$('#catch-chronological-style option[value="pig-growth"]');if(growthOption)growthOption.textContent='记账变化（消费物品真实顺序）';
 const catchHint=$('#catch-settings > p.smallhint');if(catchHint)catchHint.textContent='消费物品按真实时间从底部记账搭子吐出并向上排列；左右完整资产区域会随双方累计金额动态伸缩。每个时间点可手动选择吐出后的搭子状态。';
 $('#replay-time-size-setting').hidden=!show;$('#replay-time-style-settings').hidden=!show;$('#catch-time-color-setting').hidden=!catchActive;
 $('#replay-time-scope-setting').hidden=!catchActive;$('#replay-time-person-setting').hidden=true;
 $('#catch-chronological-style-setting').hidden=!single;
 $('#catch-pig-style-settings').hidden=!growth;$('#catch-advanced-settings').hidden=!catchCategory;$('#catch-gradient-colors').hidden=$('#catch-growth-box-style').value==='plain';
 $('#catch-summary-gradient-colors').hidden=$('#catch-summary-style').value!=='gradient';$('#catch-summary-outline-color').hidden=$('#catch-summary-style').value!=='outline';
 $('#catch-stage-label-controls').hidden=!$('#catch-stage-label-visible').checked;$('#catch-stage-label-background-color-setting').hidden=!$('#catch-stage-label-background').checked;
 for(let side=0;side<2;side++){const custom=catchCustomRoles[side];$(`[data-catch-custom-side="${side}"]`).hidden=true;$('#catch-custom-mode-'+side).value=custom.mode;$('#catch-custom-mouth-x-'+side).value=custom.mouthX;$('#catch-custom-mouth-y-'+side).value=custom.mouthY;$('#catch-custom-mouth-x-value-'+side).textContent=Math.round(custom.mouthX*100)+'%';$('#catch-custom-mouth-y-value-'+side).textContent=Math.round(custom.mouthY*100)+'%';}
 const preview=$('#catch-preview');preview.options[0].textContent=growth?'完整手机静态图':'完整长图';preview.options[1].textContent=growth?'完整手机视频画面':'视频画面';
 syncCatchGrowthBackgroundStatus();
 if(catchActive)$('#catch-drop-order').value=single?'chronological':'paired';
}
$('#replay-time-size').addEventListener('input',event=>{
 timeSizes[category]=Math.max(8,Math.min(72,Number(event.target.value)));stopFallPreview();syncTimeStyleControl();render();
});
for(const [id,key,kind] of [['replay-time-text-color','textColor','value'],['replay-time-border-color','borderColor','value'],['replay-time-border-width','borderWidth','number'],['replay-time-border-enabled','borderEnabled','checked'],['replay-time-lock-line','lockLine','checked']])$('#'+id).addEventListener('input',event=>{const style={...replayTimeStyle()};style[key]=kind==='checked'?event.target.checked:kind==='number'?Number(event.target.value):event.target.value;timeStyles[category]=style;stopFallPreview();syncTimeStyleControl();render();});
function paintReplayTime(c,label,x,y,width,size){
 const style=replayTimeStyle();c.save();const pad=Math.max(4,size*.1),font=widgetFontStack();c.font='900 '+size+'px '+font;
 const scale=Math.min(1,(width-pad*2)/Math.max(1,c.measureText(String(label)).width));
 c.translate(x+width/2,y+pad);c.scale(scale,1);c.textAlign='center';c.textBaseline='top';c.lineJoin='round';c.miterLimit=2;
 if(style.borderEnabled&&style.borderWidth>0){c.strokeStyle=style.borderColor;c.lineWidth=style.borderWidth;c.strokeText(String(label),0,0);}
 c.fillStyle=style.textColor;c.fillText(String(label),0,0);c.restore();
}
function drawPositionedTime(c,label,box,width,height){
 const badge=catchMode()&&box.side!==undefined,key=badge?'catch-'+box.side:category,position=timePlacements[key],size=replayTimeSize(),style=replayTimeStyle(),pad=badge?Math.max(8,size*.35):Math.max(4,size*.1);c.save();c.font=(badge?'500 ':'900 ')+size+'px '+widgetFontStack();const w=Math.min(width,c.measureText(badge?'00:00':String(label)).width+pad*2),h=Math.min(height,badge?size+Math.max(12,size*.6):size+pad*2+4);c.restore();
 const freeX=position?position.x*Math.max(0,width-w):Math.max(0,Math.min(width-w,box.x+box.width/2-w/2)),lineX=Number.isFinite(box.lineX)?box.lineX:width/2;
 const x=style.lockLine?Math.max(0,Math.min(width-w,lineX-w/2)):freeX,y=position?position.y*Math.max(0,height-h):Math.min(height-h,box.y);
 if(badge){round(c,x,y,w,h,Math.min(14,h*.2),$('#catch-time-background').value);c.save();c.font='500 '+size+'px '+widgetFontStack();c.fillStyle=style.textColor;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';if(style.borderEnabled&&style.borderWidth>0){c.strokeStyle=style.borderColor;c.lineWidth=style.borderWidth;c.strokeText(label,x+w/2,y+h/2,w-pad*2);}c.fillText(label,x+w/2,y+h/2,w-pad*2);c.restore();}else paintReplayTime(c,label,x,y,w,size);
 if(c.canvas===canvas){
  const m=c.getTransform(),px=m.a*x+m.c*y+m.e,py=m.b*x+m.d*y+m.f,pw=m.a*w,ph=m.d*h;
  timeGeometry={x:px,y:py,width:pw,height:ph};
  const handle=badge&&box.side===1?timeHandleRight:timeHandle;handle.dataset.timeKey=key;handle.dataset.timeLocked=style.lockLine?'1':'0';handle.dataset.timeLockX=String(px);handle.timeGeometry=timeGeometry;handle.hidden=recording||!$('#show-replay-time').checked;
  Object.assign(handle.style,{left:px/canvas.width*100+'%',top:py/canvas.height*100+'%',width:pw/canvas.width*100+'%',height:ph/canvas.height*100+'%'});renderAlignment();
 }
 return {x,y,width:w,height:h};
}
const timeHandle=$('#time-drag-handle'),timeHandleRight=$('#time-drag-handle-right');
function snapTimePosition(g,x,y){
 const raw={x:Math.max(0,Math.min(g.maxX,x)),y:Math.max(0,Math.min(g.maxY,y))};
 const refs={x:[],y:[]},add=(axis,at,anchor,key,label)=>refs[axis].push({axis,at,anchor,key,label});
 for(const axis of ['x','y']){
  const extent=axis==='x'?g.surfaceWidth:g.surfaceHeight;
  add(axis,0,0,'canvas-'+axis+'-start',axis==='x'?'画布左边对齐':'画布顶边对齐');
  add(axis,extent/2,.5,'canvas-'+axis+'-center',axis==='x'?'画布水平居中':'画布垂直居中');
  add(axis,extent,1,'canvas-'+axis+'-end',axis==='x'?'画布右边对齐':'画布底边对齐');
 }
 let items=[];
 if(!timelineMode())items=currentItems();
 else if(replayMode())items=Object.values(replayGeometry?.items||{});
 else if(catchMode()){
  if(catchGrowthMode())items=[{x:21,y:145,width:360,height:97.33},{x:29,y:245,width:344,height:370}];
  else{
   const offset=0;
   items=[{x:0,y:150+offset,width:360,height:97.33},{x:16,y:232+offset,width:328,height:canvas.height/canvas.width*360-250-offset}];
   if($('#catch-show-header').checked)items.push({x:16,y:40,width:328,height:32});if($('#catch-show-friends').checked)items.push({x:14,y:78,width:332,height:68});if($('#show-statusbar').checked)items.push({x:16,y:5,width:328,height:24});
  }
  const other=g.handle===timeHandle?timeHandleRight:timeHandle;if(!other.hidden&&other.timeGeometry){const r=other.timeGeometry,k=(catchGrowthMode()?402:360)/canvas.width;items.push({x:r.x*k,y:r.y*k,width:r.width*k,height:r.height*k});}
 }else if(receiptMode()&&receiptSceneGeometry){const r=receiptSceneGeometry,scale=r.heightScale||1,top=Math.max(r.top,r.slotY-(animationScene?.feed||0)*scale),bottom=Math.min(r.slotY,r.slotY-(animationScene?.feed||0)*scale+(animationScene?.plan?.paperHeight||0)*scale);items=[{x:r.paperX,y:top,width:r.paperWidth,height:Math.max(0,bottom-top)},{x:r.printerX,y:r.printerY,width:r.printerWidth,height:r.printerHeight}];}
 const unit=g.surfaceWidth/(catchMode()&&!catchGrowthMode()?360:402),tolerance=6*g.surfaceWidth/402,release=10*g.surfaceWidth/402;
 items.forEach((item,index)=>{for(const axis of ['x','y'])for(const anchor of [0,.5,1])add(axis,(item[axis]+anchor*(axis==='x'?item.width:item.height))*unit,anchor,index+'-'+axis+'-'+anchor,axis==='x'?(anchor===0?'左边对齐':anchor===1?'右边对齐':'横向中心对齐'):(anchor===0?'顶边对齐':anchor===1?'底边对齐':'纵向中心对齐'));});
 const pick=axis=>{
  const size=axis==='x'?g.width:g.height,max=axis==='x'?g.maxX:g.maxY;
  const candidates=refs[axis].map(r=>({...r,value:r.at-r.anchor*size,distance:Math.abs(r.at-r.anchor*size-raw[axis])})).filter(r=>r.value>=0&&r.value<=max);
  return candidates.find(r=>r.key===g.locks[axis]?.key&&r.distance<=release)||candidates.filter(r=>r.distance<=tolerance).sort((a,b)=>a.distance-b.distance)[0];
 };
 const sx=pick('x'),sy=pick('y');
 return {x:sx?.value??raw.x,y:sy?.value??raw.y,locks:{x:sx||null,y:sy||null},guides:[sx,sy].filter(Boolean).map(r=>({...r,relative:r.at/(r.axis==='x'?g.surfaceWidth:g.surfaceHeight)}))};
}
function finishTimeGesture(cancel=false){
 if(!timeGesture)return;const gesture=timeGesture;timeGesture=null;gesture.handle.classList.remove('dragging');
 if(cancel){if(gesture.origin)timePlacements[gesture.key]=gesture.origin;else delete timePlacements[gesture.key];}
 else if(gesture.moved){document.dispatchEvent(new Event('material-layout-change'));if(gesture.guides.length){$('#alignment-status').textContent='已对齐：'+[...new Set(gesture.guides.map(g=>g.label))].join(' · ');$('#alignment-status').dataset.state='final';}status(gesture.guides.length?'回放时间已对齐并保存位置。':'回放时间位置已更新。');}
 render();
}
function beginTimeDrag(event){
 if(recording||busy||exportingImage||draftTransition)return;
 event.preventDefault();event.stopPropagation();if(replayMode()){replaySelected='time';syncReplaySelection();}stopFallPreview();render();
 const handle=event.currentTarget?.classList?.contains('replay-time-handle')?event.currentTarget:timeHandle,key=handle.dataset.timeKey||category;
 const surface=canvas.getBoundingClientRect(),box=handle.getBoundingClientRect();
 timeGesture={category,key,handle,startX:event.clientX,startY:event.clientY,x:box.left-surface.left,y:box.top-surface.top,maxX:surface.width-box.width,maxY:surface.height-box.height,origin:timePlacements[key]?{...timePlacements[key]}:null,moved:false,width:box.width,height:box.height,surfaceWidth:surface.width,surfaceHeight:surface.height,locked:handle.dataset.timeLocked==='1',guides:[],locks:{}};
 handle.classList.add('dragging');handle.setPointerCapture(event.pointerId);
}
[timeHandle,timeHandleRight].forEach(h=>h.addEventListener('pointerdown',beginTimeDrag));
function moveTimePointer(event){
 if(!timeGesture)return;event.preventDefault();const g=timeGesture,dx=event.clientX-g.startX,dy=event.clientY-g.startY;
 g.moved=g.moved||Math.hypot(dx,dy)>3;if(!g.moved)return;
 const snap=snapTimePosition(g,g.locked?g.x:g.x+dx,g.y+dy);g.guides=g.locked?snap.guides.filter(guide=>guide.axis==='y'):snap.guides;g.locks=snap.locks;timePlacements[g.key]={x:g.locked?(g.origin?.x??.5):snap.x/Math.max(1,g.maxX),y:snap.y/Math.max(1,g.maxY)};render();
}
[timeHandle,timeHandleRight].forEach(h=>{h.addEventListener('pointermove',moveTimePointer);h.addEventListener('pointerup',()=>finishTimeGesture());
h.addEventListener('pointercancel',()=>finishTimeGesture(true));
h.addEventListener('lostpointercapture',()=>finishTimeGesture(true));
h.addEventListener('keydown',event=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)||!timeGeometry||recording)return;
 event.preventDefault();const g=event.currentTarget.timeGeometry,key=event.currentTarget.dataset.timeKey||category,step=event.shiftKey?10:2;
 const locked=event.currentTarget.dataset.timeLocked==='1',x=g.x+(locked?0:event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0),y=g.y+(event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0),prior=timePlacements[key];
 timePlacements[key]={x:locked?(prior?.x??.5):Math.max(0,Math.min(1,x/Math.max(1,canvas.width-g.width))),y:Math.max(0,Math.min(1,y/Math.max(1,canvas.height-g.height)))};
 document.dispatchEvent(new Event('material-layout-change'));render();
});
});
function drawCommonReplayTime(c,scene,items){
 if(!$('#show-replay-time').checked)return;
 const label=scene?.clock||$('#clock').value,base=desktopOptions().statusBar?48:24;
 if(receiptMode()){drawPositionedTime(c,label,{x:131,y:desktopOptions().statusBar?62:24,width:140,height:48,size:38},402,874);return;}
 const top=desktopOptions().statusBar?48:12,bottom=desktopOptions().search?698:desktopOptions().dock?736:856;
 let chosen={y:base,size:38};
 for(const size of [replayTimeSize()]){
  const actualHeight=size+Math.max(6,size*.1)*2+4;
  let best=null;
  for(let y=top;y+actualHeight<=bottom;y++){
   if(items.some(i=>131<i.x+i.width+2&&271>i.x-2&&y<i.y+i.height+19&&y+actualHeight>i.y-2))continue;
   if(best===null||Math.abs(y-base)<Math.abs(best-base))best=y;
  }
  if(best!==null){chosen={y:best,size};break;}
 }
 drawPositionedTime(c,label,{x:131,y:chosen.y,width:140,height:48,size:chosen.size},402,874);
}
function withReplayTime(surface){
 if(!$('#show-replay-time').checked)return surface;
 const result=document.createElement('canvas');result.width=surface.width;const extra=Math.ceil(replayTimeBand()*3);result.height=surface.height+extra;
 const c=result.getContext('2d');c.drawImage(surface,0,extra);c.save();c.scale(3,3);drawPositionedTime(c,animationScene?.clock||$('#clock').value,{x:8,y:8,width:result.width/3-16,height:48,size:38},result.width/3,result.height/3);c.restore();
 return result;
}
function render(showDetails=true){if(!ready)return;if($('#reply-seek-value')){$('#reply-seek-value').textContent=animationTime===null?(catchMode()?'静态图 · 每人时间最晚的全天评价':'静态图 · 全部已开启评价'):animationTime.toFixed(1)+' 秒';if(animationTime!==null)$('#reply-seek').value=animationTime;}timeGeometry=null;$('#time-drag-handle').hidden=true;$('#time-drag-handle-right').hidden=true;if(catchMode()){renderCatchFrame();return;}const approval=approvalMode(),canvasWidth=approval?APPROVAL_WIDTH*3:1206,canvasHeight=approval?APPROVAL_HEIGHT*3:2622;$('.preview .tag').textContent=canvasWidth+' × '+canvasHeight;if(canvas.width!==canvasWidth||canvas.height!==canvasHeight){canvas.width=canvasWidth;canvas.height=canvasHeight;}if(approval){syncPeopleSettings();ctx.save();ctx.setTransform(3,0,0,3,0,0);ctx.clearRect(0,0,APPROVAL_WIDTH,APPROVAL_HEIGHT);approvalTool?.draw(ctx,{time:animationTime,clock:$('#clock').value,statusBar:$('#show-statusbar').checked});ctx.restore();$('#selection-box').hidden=true;return;}updateAnimationScene();syncPeopleSettings();ctx.save();ctx.setTransform(3,0,0,3,0,0);ctx.clearRect(0,0,402,874);if(wallpaper)cover(ctx,wallpaper,0,0,402,874);else desktopBackground(ctx);desktopChrome(ctx,timelineMode()?$('#clock').value:(animationScene?.clock||$('#clock').value),dockIcons.map(src=>images.get(src)),Boolean(wallpaper),desktopOptions());const replay=replayMode();$('#selection-box').hidden=timelineMode();if(receiptMode()){renderReceiptFrame();drawCommonReplayTime(ctx,animationScene,[]);ctx.restore();return;}if(replay){renderReplayFrame();ctx.restore();return;}const painting=drag?.moved?[...currentItems().filter(i=>i.id!==drag.id),{...selectedItem(),...drag.preview}]:currentItems();for(const item of painting){const pic=widget(item.type,item.side,3);ctx.drawImage(pic,item.x,item.y,item.width,item.height);text(ctx,'恰饭啦',item.x+item.width/2,item.y+item.height+7,11,wallpaper?'white':'#4b4b4f','center');}drawCommonReplayTime(ctx,animationScene,painting);ctx.restore();const item=drag?.moved?{...selectedItem(),...drag.preview}:selectedItem(),box=$('#selection-box');Object.assign(box.style,{left:item.x/402*100+'%',top:item.y/874*100+'%',width:item.width/402*100+'%',height:item.height/874*100+'%'});renderAlignment();if(!drag&&showDetails)renderDetails();}
function renderDetails(){const item=selectedItem(),host=$('#details');host.replaceChildren();const figure=document.createElement('figure'),pic=widget(item.type,item.side,3),caption=document.createElement('figcaption');pic.setAttribute('aria-label',itemLabel(item)+'放大预览');caption.textContent=itemLabel(item);figure.append(pic,caption);host.append(figure);}
function syncSelection(){syncAnimationControls();$('#templates').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.layout===category));if(receiptMode()||catchMode()||approvalMode())return;if(replayMode()){syncReplaySelection();return;}$('.selection-panel .smallhint').textContent='点击组件编辑餐食；拖到另一张上面可上下换位或左右交换。';const item=selectedItem();$('#selection-title').textContent='正在编辑：'+itemLabel(item);$('#position').min=minItemY(hasDesktopElements());$('#position').max=maxItemY(item,hasDesktopElements());$('#position').value=item.y;$('#component-picker').replaceChildren(...currentItems().map(target=>{const button=document.createElement('button');button.type='button';button.dataset.item=target.id;button.textContent=itemLabel(target);button.setAttribute('aria-label','编辑'+itemLabel(target));button.setAttribute('aria-pressed',String(target.id===item.id));return button;}));$('#templates').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.layout===category));$('#exportTarget').querySelector('[value="pair"]').disabled=!currentItems().some(i=>i.type==='meal');if($('#exportTarget').value==='pair'&&!currentItems().some(i=>i.type==='meal'))$('#exportTarget').value='phone';}
function selectItem(id){if(!currentItems().some(i=>i.id===id))return;if(drag&&drag.id!==id)drag=null;selectedId=id;template=selectedItem().type;editFields();syncSelection();updateSaveState();render();}

const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function numeric(label,value,key){return `<label>${label}<input type="number" min="0" step="any" required value="${value}" data-key="${key}"></label>`;}
function editFields(){resetAlignment();
 $('#fields').innerHTML=template==='convert'?'':(template==='meal'?[selectedItem().side]:[0,1]).map(side=>{
 const rows=template==='meal'?mealData[side].foods:tables[side];
 return '<section class="person"><div class="persontop"><strong data-person-label="'+side+'">'+(side?'好友':'本人')+'的餐食</strong></div>'+rows.map((f,i)=>`<div class="food" data-image-job="${template+':'+side+':'+i}"><div class="foodhead"><img src="${imageUrl(f.img)}" alt="餐食贴纸"><label>餐食${rows.length>1?' '+(i+1):''}名称<input value="${escape(f.name)}" data-food="name" data-side="${side}" data-index="${i}"></label></div>${numeric('这餐热量（kcal）',f.kcal,'food:'+side+':'+i)}<div class="uploadline"><label class="upload">上传照片 · 自动抠图<input type="file" accept="image/*" data-upload="cutout" data-side="${side}" data-index="${i}"></label><label class="upload">照片不抠图<input type="file" accept="image/*" data-upload="original" data-side="${side}" data-index="${i}"></label></div></div>`).join('')+'</section>';
 }).join('');syncPeopleSettings();renderImageJobs();
}
$('#fields').addEventListener('input',e=>{const el=e.target;if(el.type==='file')return;const side=Number(el.dataset.side),key=el.dataset.key;
 if(el.type==='number'){const message=numericError(el.value);el.setCustomValidity(message);if(message){updateSaveState();return;}}
 if(el.dataset.food)(template==='meal'?mealData[side].foods:tables[side])[Number(el.dataset.index)].name=el.value;
 else if(key?.startsWith('food:')){const [,sn,index]=key.split(':');(template==='meal'?mealData[sn].foods:tables[sn])[index].kcal=Number(el.value);}
 updateSaveState();render();
});

function imageUrl(src){return images.get(src)?.src||src;}
function currentTotal(side){return animationScene?.totals[side]??people[side].total;}
function intakeColor(total,goal){return total>goal?'#d73535':'#171717';}
function setupPeopleSettings(){
 $('#people-fields').innerHTML=people.map((p,side)=>`<section class="shared-person"><div class="shared-person-top"><img src="${imageUrl(p.avatar)}" alt="${side?'好友':'本人'}头像" data-profile-avatar="${side}"><div><strong>${side?'好友':'本人'}</strong><label class="avatar-upload">更换头像<input type="file" accept="image/*" data-profile-upload="${side}"></label></div></div><label>昵称<input maxlength="6" value="${escape(p.name)}" data-profile="name" data-side="${side}"></label><label>每日预算（元）<input type="number" min="0" step="any" required value="${p.goal}" data-profile="goal" data-side="${side}"></label><label data-manual-total="${side}">今日花销（元）<input type="number" min="0" step="any" required value="${p.total}" data-profile="total" data-side="${side}"></label><label data-auto-total="${side}" hidden><span data-total-label="${side}">当前预览花销（自动计算）</span><output data-total-output="${side}"></output></label></section>`).join('');
 $('#conversion-food').innerHTML=foods.map(f=>'<option value="'+f.id+'" '+(f.id===selectedFood.id?'selected':'')+'>'+f.name+' · 1'+f.unit+'≈'+f.kcal+' kcal</option>').join('');
 $('#quantity-fields').innerHTML=[0,1].map(side=>numeric((side?'好友':'本人')+'换算数量（<span data-quantity-unit></span>）',conversion.quantities[side],'quantity:'+side)).join('');syncPeopleSettings();
}
function syncPeopleSettings(){
 const hasConvert=currentItems().some(item=>item.type==='convert'),mode=videoModes?.mode()||'single',replay=timelineMode(),autoTotal=hasConvert||replay;
 $('#conversion-settings').hidden=!hasConvert||replay;$('#quantity-fields').hidden=mode!=='single';
 $('#component-editor').hidden=replay||template==='convert'||(hasConvert&&mode==='linked');
 $('#conversion-hint').textContent=mode==='single'?'输入数量后，今日累计同步到所有小组件。':'当前模式按下方步骤或餐次自动累计，人物信息在上方统一设置。';
 document.querySelectorAll('[data-quantity-unit]').forEach(el=>el.textContent=selectedFood.unit);
 for(let side=0;side<2;side++){
 const manual=$('[data-manual-total="'+side+'"]'),auto=$('[data-auto-total="'+side+'"]');if(!manual)continue;
 manual.hidden=autoTotal;auto.hidden=!autoTotal;
 $('[data-total-output="'+side+'"]').textContent='¥'+currentTotal(side);
 const over=currentTotal(side)>people[side].goal;
 $('[data-total-output="'+side+'"]').style.color=over?'#d73535':'';
 $('[data-profile="total"][data-side="'+side+'"]').style.color=over?'#d73535':'';
 $('[data-total-label="'+side+'"]').textContent=mode==='single'?'今日花销（按数量计算）':'当前预览花销（自动计算）';
 document.querySelectorAll('[data-person-label="'+side+'"]').forEach(el=>el.textContent=(side?'好友':'本人')+(people[side].name?' · '+people[side].name:'')+'的餐食');
 }
}
function setSharedTotal(side,value){people[side].total=value;const input=$('[data-profile="total"][data-side="'+side+'"]');if(input){input.value=value;input.setCustomValidity('');}}
$('#people-fields').addEventListener('input',e=>{
 const el=e.target,key=el.dataset.profile;if(!key)return;const side=Number(el.dataset.side);
 const message=key==='name'?'':numericError(el.value);el.setCustomValidity(message);if(message){updateSaveState();return;}
 people[side][key]=key==='name'?el.value:Number(el.value);
 if(key==='total'){conversion.quantities[side]=people[side].total/selectedFood.kcal;const q=$('[data-key="quantity:'+side+'"]');q.value=conversion.quantities[side];q.setCustomValidity(numericError(q.value,true));}
 updateSaveState();render();
});
$('#people-fields').addEventListener('change',async e=>{
 const el=e.target,file=el.files?.[0];if(!file||el.dataset.profileUpload===undefined)return;
 const side=Number(el.dataset.profileUpload),key='shared-avatar:'+side,token=(uploadRevisions.get(key)||0)+1;uploadRevisions.set(key,token);busy++;updateSaveState();el.disabled=true;
 try{const src=await readFile(file,{maxSide:512});if(uploadRevisions.get(key)!==token){releaseImage(src);return;}const old=people[side].avatar;people[side].avatar=src;releaseImage(old);$('[data-profile-avatar="'+side+'"]').src=src;render();status((side?'好友':'本人')+'头像已同步到全部小组件。');}
 catch(error){if(uploadRevisions.get(key)===token)status((error.message||'头像更新失败')+'；原头像已保留。');}
 finally{busy--;el.disabled=false;el.value='';updateSaveState();}
});
$('#conversion-settings').addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='conversion-food'){selectedFood=foods.find(f=>f.id===el.value);Object.assign(conversion,selectedFood);conversion.quantities.forEach((n,side)=>setSharedTotal(side,fromQuantity(selectedFood,n)));}
 else if(el.dataset.key?.startsWith('quantity:')){const error=numericError(el.value,true);el.setCustomValidity(error);if(error){updateSaveState();return;}const side=Number(el.dataset.key.split(':')[1]);conversion.quantities[side]=Number(el.value);setSharedTotal(side,fromQuantity(selectedFood,conversion.quantities[side]));}
 else return;updateSaveState();render();
});

function setImageJob(key,message,phase='busy'){imageJobs.set(key,{message,phase});renderImageJobs();status(message);}
function renderImageJobs(){document.querySelectorAll('[data-image-job]').forEach(host=>{const job=imageJobs.get(host.dataset.imageJob);if(!job)return;let note=host.querySelector('.image-job-status');if(!note){note=document.createElement('p');note.className='image-job-status';note.setAttribute('role','status');note.setAttribute('aria-live','polite');host.insertBefore(note,host.querySelector('.uploadline'));}note.textContent=job.message;host.dataset.jobPhase=job.phase;});}

function refreshEditorImage(side,index,kind,src){const query=kind==='avatar'?'input[data-upload="avatar"][data-side="'+side+'"]':'input[data-upload="'+kind+'"][data-side="'+side+'"][data-index="'+index+'"]';const control=$('#fields').querySelector(query);if(!control)return;const host=kind==='avatar'?control.closest('.person').querySelector('.persontop'):control.closest('.food').querySelector('.foodhead');let img=host.querySelector('img');if(!img){img=document.createElement('img');img.alt=kind==='avatar'?'头像':'餐食贴纸';host.prepend(img);}img.src=src;}
async function readFile(file,{maxSide=mobileDevice?1280:1920,quality=mobileDevice ? .82 : .88,outputType=null}={}){
 const imageLike=file?.type?.startsWith('image/')||/\.(?:avif|bmp|gif|heic|heif|jpe?g|png|webp)$/i.test(file?.name||'');
 if(!imageLike)throw Error('请选择照片文件');
 const sourceUrl=URL.createObjectURL(file),canvas=document.createElement('canvas');let outputUrl=null;
 try{
  const image=await loadImage(sourceUrl),longSide=Math.max(image.naturalWidth||image.width,image.naturalHeight||image.height);
  if(!longSide)throw Error('照片尺寸读取失败');
  const ratio=Math.min(1,maxSide/longSide),width=Math.max(1,Math.round((image.naturalWidth||image.width)*ratio)),height=Math.max(1,Math.round((image.naturalHeight||image.height)*ratio));
  canvas.width=width;canvas.height=height;const context=canvas.getContext('2d',{alpha:true});context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
  const preserveAlpha=/image\/(?:png|webp|gif)/i.test(file.type)||/\.(?:png|webp|gif)$/i.test(file.name||''),mime=outputType||(preserveAlpha?'image/png':'image/jpeg');
  if(mime==='image/jpeg'){context.fillStyle='#fff';context.fillRect(0,0,width,height);}
  context.drawImage(image,0,0,width,height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,quality));if(!blob)throw Error('照片压缩失败');
  discardImage(sourceUrl);
  outputUrl=URL.createObjectURL(blob);await loadImage(outputUrl);return outputUrl;
 }catch(error){
  if(outputUrl)discardImage(outputUrl);else discardImage(sourceUrl);
  throw Error(error.message==='图片加载失败'?'当前浏览器无法读取这种照片格式，请换用 JPG、PNG、WebP 或 AVIF':error.message);
 }finally{canvas.width=canvas.height=0;}
}
async function cutout(file,report=status,preparedSource=null){
 report(mobileDevice?'正在压缩手机照片，避免闪退…':'正在准备增强抠图…');
 const ownSource=!preparedSource,sourceUrl=preparedSource||await readFile(file,{maxSide:mobileDevice?1024:1280}),sourceImage=images.get(sourceUrl),ratio=Math.min(1,(mobileDevice?896:1280)/Math.max(sourceImage.width,sourceImage.height)),input=document.createElement('canvas');
 try{
  input.width=Math.max(1,Math.round(sourceImage.width*ratio));input.height=Math.max(1,Math.round(sourceImage.height*ratio));input.getContext('2d').drawImage(sourceImage,0,0,input.width,input.height);
  const normalized=await new Promise(resolve=>input.toBlob(resolve,'image/png'));if(!normalized)throw Error('图片规整失败');
  const result=await removeFoodBackground(normalized,report),url=URL.createObjectURL(result);
  try{await loadImage(url);return url;}catch(error){discardImage(url);throw error;}
 }finally{input.width=input.height=0;if(ownSource)releaseImage(sourceUrl);}
}
$('#fields').addEventListener('change',async e=>{const el=e.target,file=el.files?.[0];if(!file)return;const targetType=template,side=Number(el.dataset.side),index=Number(el.dataset.index),kind=el.dataset.upload,isCutout=kind==='cutout',key=targetType+':'+side+':'+(kind==='avatar'?'avatar':index),token=(uploadRevisions.get(key)||0)+1,current=()=>uploadRevisions.get(key)===token;uploadRevisions.set(key,token);setImageJob(key,isCutout?'正在准备照片，请稍候…':'正在读取原图，不进行抠图…');busy++;updateSaveState();el.disabled=true;try{let src=isCutout?await cutout(file,message=>{if(current()){setImageJob(key,message);status(message);}}):await readFile(file);if(isCutout){const original=src;try{src=await makeSticker(images.get(src));await loadImage(src);}finally{releaseImage(original);}}if(!current()){releaseImage(src);return;}{const f=(targetType==='meal'?mealData[side].foods:tables[side])[index],old=f.img;f.img=src;f.kind='image';f.custom=isCutout;delete f.preset;f.style=f.style==='one'||f.style==='two'?'plate':f.style;releaseImage(old);}const synced=syncUploadedImage({source:category,side,index,src});if(template===targetType&&(targetType!=='meal'||selectedItem().side===side))refreshEditorImage(side,index,kind,src);setImageJob(key,isCutout?'已完成：自动抠图及白色描边已更新到这餐。':'已完成：这餐已使用原图，不做抠图。','success');render();status((targetType==='meal'?(side?'好友最新一餐':'本人最新一餐'):targetType==='table'?'双人餐桌':'热量换算')+'已更新'+(isCutout?'：主体已自动抠图并添加白色描边。':'：使用原图，不做抠图。')+(synced?' 同一餐图已同步到其他素材类别。':''));}catch(error){if(current()){const message=(error.message||'图片处理失败')+'；旧图片已保留，可重新选择同一文件重试。';setImageJob(key,message,'error');status(message);}}finally{busy--;el.disabled=false;el.value='';updateSaveState();}});
$('#wallpaper').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;const token=(uploadRevisions.get('wallpaper')||0)+1;uploadRevisions.set('wallpaper',token);busy++;updateSaveState();status('正在读取桌面背景…');try{const src=await readFile(file,{maxSide:mobileDevice?1920:2560});if(uploadRevisions.get('wallpaper')!==token){releaseImage(src);return;}const old=wallpaper;wallpaper=src;releaseImage(old);render();status('桌面背景已更新。');}catch(error){if(uploadRevisions.get('wallpaper')===token)status((error.message||'背景读取失败')+'；原背景已保留。');}finally{busy--;e.target.value='';updateSaveState();}});
$('#catch-pig-background').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;const token=(uploadRevisions.get('catch-growth-background')||0)+1;uploadRevisions.set('catch-growth-background',token);busy++;updateSaveState();status('正在读取记账场景大背景…');try{const src=await readFile(file,{maxSide:mobileDevice?1920:2560});if(uploadRevisions.get('catch-growth-background')!==token){releaseImage(src);return;}const old=catchGrowthBackground;catchGrowthBackground=src;releaseImage(old);render();status('记账场景大背景已更新，会等比铺满整个手机桌面。');}catch(error){if(uploadRevisions.get('catch-growth-background')===token)status((error.message||'背景读取失败')+'；原记账背景已保留。');}finally{busy--;e.target.value='';updateSaveState();}});
$('#catch-pig-background-clear').addEventListener('click',()=>{if(!catchGrowthBackground||busy||recording||exportingImage||draftTransition)return;const old=catchGrowthBackground;catchGrowthBackground=null;releaseImage(old);updateSaveState();render();status('已移除成长场景自定义背景，恢复显示手机桌面背景。');});


function desktopOptions(){return {statusBar:$('#show-statusbar').checked,dock:$('#show-dock').checked,search:$('#show-search').checked};}
function hasDesktopElements(){return Object.values(desktopOptions()).some(Boolean);}
const desktopControlIds=['show-statusbar','show-dock','show-search'];
let desktopBeforeReplay=null,exportBeforeReplay=null,immersiveCategory=null;
const timelineDesktop={replay:[false,false,false],receipt:[false,false,false],catch:[true,false,false],approval:[true,false,false]};
function updateReplayMode(active){
 if(immersiveCategory)timelineDesktop[immersiveCategory]=desktopControlIds.map(id=>$('#'+id).checked);
 if(active){
  if(!desktopBeforeReplay){desktopBeforeReplay=desktopControlIds.map(id=>$('#'+id).checked);exportBeforeReplay=[$('#exportTarget').value,$('#videoTarget').value];}
  immersiveCategory=category;
  desktopControlIds.forEach((id,index)=>{$('#'+id).checked=timelineDesktop[category][index];});
  $('#exportTarget').value='phone';$('#videoTarget').value='phone';
 }else if(desktopBeforeReplay){
  desktopControlIds.forEach((id,index)=>{$('#'+id).checked=desktopBeforeReplay[index];});desktopBeforeReplay=null;immersiveCategory=null;
  $('#exportTarget').value=exportBeforeReplay[0];$('#videoTarget').value=exportBeforeReplay[1];
 }
 drag=null;canvas.setAttribute('aria-label',approvalMode()?'饮食审批页面预览':receiptMode()?'小票打印预览':active?'双人饮食回放手机预览':'小组件手机预览');
 canvas.classList.toggle('replay-preview',replayMode());canvas.classList.toggle('receipt-preview',receiptMode());canvas.classList.toggle('catch-preview',catchMode());
 canvas.classList.toggle('approval-preview',approvalMode());
 previousDesktopState=hasDesktopElements();syncDesktopControls();
}
function syncClockField(){
 const separate=catchMode()||approvalMode(),host=$('#timeline-clock-setting');host.hidden=!separate;
 if(separate){if(clockField.parentElement!==host)host.prepend(clockField);clockField.hidden=false;$('#clock-label-text').textContent='手机顶部时间';$('#clock').disabled=!$('#show-statusbar').checked;}
 else{if(clockField.previousSibling!==clockHome)clockHome.after(clockField);$('#clock-label-text').textContent='桌面时间';$('#clock').disabled=!timelineMode()&&!$('#show-statusbar').checked&&!$('#show-replay-time').checked;}
 $('#timeline-clock-note').hidden=catchMode()||approvalMode()||$('#show-statusbar').checked;
}
function syncDesktopControls(){
 const desktop=hasDesktopElements();
 $('#desktop-settings').hidden=catchMode()||approvalMode();$('.desktop-export-options').hidden=false;for(const id of ['show-dock','show-search'])$('#'+id).closest('label').hidden=catchMode()||approvalMode();
 $('#exportTarget option[value="phone"]').textContent=approvalMode()?'当前饮食审批页面':receiptMode()?'小票打印画面':replayMode()?'双人饮食回放画面':desktop?'完整手机效果图':'纯组件页面';
 $('#videoTarget option[value="phone"]').textContent=approvalMode()?'饮食审批操作流程':receiptMode()?'小票打印画面':replayMode()?'双人饮食回放画面':desktop?'完整手机桌面（含组合）':'纯组件页面（含组合）';
 syncClockField();
 $('#phone-hint').textContent=phoneHint();
}
let previousDesktopState=true;
for(const id of desktopControlIds)$('#'+id).addEventListener('input',()=>{
 drag=null;resetAlignment();
 const desktop=hasDesktopElements();
 const adjusted=!timelineMode()&&desktop&&!previousDesktopState&&fitDesktopLayouts(layoutStates);
 previousDesktopState=desktop;syncDesktopControls();syncSelection();updateSaveState();render();
 if(adjusted)status('已恢复正常桌面范围，并调整组件以避开系统元素。');
});
$('#clock').addEventListener('input',e=>{e.target.setCustomValidity(e.target.value?'':'请填写有效的桌面时间');if(e.target.value&&$('#status').textContent.endsWith('修正后才能导出。'))status('内容已修正，可以导出。');updateSaveState();render();});
$('#image-sync-enabled').addEventListener('input',e=>{imageSync.enabled=e.target.checked;syncImageSyncControls();updateSaveState();status(imageSync.enabled?'已开启跨类别餐图同步；只会由所选来源类别触发。':'已关闭跨类别餐图同步。');});
$('#image-sync-source').addEventListener('change',e=>{imageSync.source=imageSyncSourceIds.has(e.target.value)?e.target.value:'meal';syncImageSyncControls();updateSaveState();status('已将“'+e.target.selectedOptions[0].textContent+'”设为餐图同步来源。');});
$('#image-sync-now').addEventListener('click',async()=>{
 if(!ready||busy>0||recording||exportingImage||draftTransition)return;
 const source=$('#image-sync-source'),sourceState=fullSyncSourceState(imageSync.source),bundle=fullSyncBundle(imageSync.source,sourceState);
 if(!bundle?.records.length){status('“'+source.selectedOptions[0].textContent+'”中还没有可同步的餐食，请先添加餐食或改选正确的来源类别。');return;}
 const previous=captureDraftState(),target=structuredClone(previous);
 applyFullSyncBundle(target,bundle);
 if(target.workspaces?.ordinary)applyFullSyncBundle(target.workspaces.ordinary,bundle);
 if(target.workspaces?.catch)applyFullSyncBundle(target.workspaces.catch,bundle);
 draftTransition=true;$('main').inert=true;updateSaveState();status('正在完整同步餐食内容…');
 try{
  await applyDraftState(target);document.dispatchEvent(new Event('material-layout-change'));
  status('已将“'+source.selectedOptions[0].textContent+'”中的 '+bundle.records.length+' 餐完整同步到全部类别：图片、名称、热量、时间、进餐人和评价均已更新。');
 }catch(error){
  try{await applyDraftState(previous);}catch{}
  status((error.message||'完整同步失败')+'；原内容已保留，请重试。');
 }finally{draftTransition=false;$('main').inert=false;updateSaveState();render();}
});
$('#multi-video-enabled').addEventListener('input',()=>{syncVideoBatchControls();status($('#multi-video-enabled').checked?'已开启多个视频设置；请选择数量并生成版本。':'已关闭多个视频面板，已经生成的版本仍会保留。');});
$('#multi-video-create').addEventListener('click',createVideoBatch);
$('#multi-video-clear').addEventListener('click',clearVideoBatch);
$('#multi-video-list').addEventListener('click',e=>{const button=e.target.closest('[data-video-variant]');if(button)switchVideoVariant(Number(button.dataset.videoVariant));});
$('#position').addEventListener('input',e=>{resetAlignment();if(replayMode()){const desired=Number(e.target.value);render();const card=replayCard(replaySelected);if(replaySelected==='time'){timePlacements.replay={x:card.x/Math.max(1,402-card.width),y:Math.max(0,Math.min(1,desired/Math.max(1,874-card.height)))};document.dispatchEvent(new Event('material-layout-change'));render();return;}replayPlacement=moveReplayCard(replayPlacement,replaySelected,card.x,desired,replayCounts(),desktopOptions(),$('#show-replay-time').checked,replayGeometry?.replyLayout);render();return;}const item=selectedItem();if(!moveItem(currentItems(),item.id,item.x,Number(e.target.value),hasDesktopElements())){e.target.value=item.y;status('该位置会与其他组件重叠，请调整到空白区域。');}render();});
$('#templates').addEventListener('click',async e=>{
 const id=e.target.closest('button')?.dataset.layout;
 if(!['replay','receipt','catch','approval'].includes(id)&&!layoutStates[id])return;
 if(recording||exportingImage||draftTransition)return;
 if(id===category){render();return;}
 const crossesCatch=catchMode()!==(id==='catch');if(crossesCatch&&busy){status('当前素材正在处理中，请稍后再切换。');return;}
 saveActiveVideoVariant();const leavingBatch=videoBatch(),leavingBatchActive=leavingBatch?.active??-1;if(leavingBatch)leavingBatch.active=-1;
 stopFallPreview();const previous=captureDraftState();let target=null;
 if(crossesCatch){
  const current=captureDraftState(false);if(catchMode())catchWorkspace=current;else ordinaryWorkspace=current;
   target=structuredClone(id==='catch'?(catchWorkspace||ordinaryWorkspace):(ordinaryWorkspace||current));target.imageSync=structuredClone(imageSync);if(id==='catch')normalizeCatchWorkspace(target);
  target.friends={active:activeFriend,slots:structuredClone(friendSlots)};target.workspaces=structuredClone({ordinary:ordinaryWorkspace,catch:catchWorkspace});
 }
 draftTransition=true;$('main').inert=true;updateSaveState();status('正在准备所选素材…');
 try{
  await ensureCategoryResources(id,target);
  if(target)await applyDraftState(target);
  category=id;drag=null;
  if(!['replay','receipt','catch','approval'].includes(id)){layout=id;selectedId=currentItems()[0].id;template=selectedItem().type;}
  updateReplayMode(timelineMode());videoModes.refreshCategory();editFields();syncSelection();updateSaveState();render();
  if(catchMode())await ensureCatchImages();if(crossesCatch)document.dispatchEvent(new Event('material-layout-change'));
  status(id==='approval'?'已选择饮食审批：先选成图状态，再编辑页面内容、对比条和视频流程。':id==='catch'?'已选择双人记账，可选择两边记账搭子、编辑消费记录并导出视频或完整长图。':id==='receipt'?'已选择小票打印，与回放共用餐次记录；可编辑日期、人物和背景。':id==='replay'?'已选择双人饮食回放，按时间编辑下方餐次即可。':'已切换素材类别。');
 }catch(error){
  try{await applyDraftState(previous);}catch{}
  if(leavingBatch)leavingBatch.active=leavingBatchActive;
  status('素材准备失败，已保留原内容；请重新选择后重试。');
 }finally{draftTransition=false;$('main').inert=false;updateSaveState();render();}
});
$('#component-picker').addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button)return;
 if(button.dataset.replaySwap){swapReplayPosition();return;}
 if(button.dataset.replayCard){replaySelected=button.dataset.replayCard;syncReplaySelection();render();return;}
 if(button.dataset.item)selectItem(button.dataset.item);
});
function resetAlignment(){const label=$('#alignment-status');label.textContent='拖动靠近参考线，可自动吸附对齐';label.dataset.state='idle';$('#alignment-guides').replaceChildren();}
function renderAlignment(){const host=$('#alignment-guides'),label=$('#alignment-status');host.replaceChildren();const action=timeGesture?.moved?timeGesture:drag;if(!action?.moved){if(label.dataset.state==='drag')resetAlignment();return;}const guides=action.guides||[];for(const guide of guides){const line=document.createElement('div');line.className='alignment-line alignment-'+guide.axis;line.dataset.axis=guide.axis;line.dataset.at=guide.at;if(guide.axis==='x')line.style.left=(guide.relative??guide.at/402)*100+'%';else line.style.top=(guide.relative??guide.at/874)*100+'%';host.append(line);}label.textContent=guides.length?'已吸附：'+[...new Set(guides.map(g=>g.label))].join(' · '):'自由移动 · 靠近参考线即可吸附';label.dataset.state='drag';}
function point(e){const r=canvas.getBoundingClientRect(),width=approvalMode()?APPROVAL_WIDTH:402,height=approvalMode()?APPROVAL_HEIGHT:874;return{x:(e.clientX-r.left)/r.width*width,y:(e.clientY-r.top)/r.height*height};}
canvas.addEventListener('pointerdown',e=>{if(approvalMode()){approvalTool?.pointerDown(point(e));canvas.setPointerCapture(e.pointerId);return;}if(receiptMode()){beginReceiptDrag(e);return;}if(catchMode()){beginCatchBrandDrag(e);return;}if(replayMode()){beginReplayDrag(e);return;}const p=point(e),items=currentItems();for(let i=items.length-1;i>=0;i--){const item=items[i];if(p.x>=item.x&&p.x<=item.x+item.width&&p.y>=item.y&&p.y<=item.y+item.height){drag={id:item.id,dx:p.x-item.x,dy:p.y-item.y,start:p,last:p,moved:false,preview:{x:item.x,y:item.y},origin:items.map(i=>({...i}))};selectItem(item.id);canvas.setPointerCapture(e.pointerId);break;}}});
canvas.addEventListener('pointermove',e=>{if(approvalMode()){approvalTool?.pointerMove(point(e));return;}if(!drag)return;if(drag.kind==='receipt'){moveReceiptDrag(e);return;}if(drag.kind==='catch-brand'){moveCatchBrandDrag(e);return;}if(drag.kind==='replay'){moveReplayDrag(e);return;}const p=point(e);drag.last=p;drag.moved=drag.moved||Math.hypot(p.x-drag.start.x,p.y-drag.start.y)>4;if(drag.moved){const aligned=alignPosition(currentItems(),drag.id,p.x-drag.dx,p.y-drag.dy,{desktop:hasDesktopElements(),previous:drag.locks});drag.preview={x:aligned.x,y:aligned.y};drag.guides=aligned.guides;drag.locks=aligned.locks;render();}});
function completeDrag(){if(!drag)return;const action=drag;drag=null;
 if(action.kind==='receipt'){
  if(action.moved){document.dispatchEvent(new Event('material-layout-change'));status(action.guides?.length?'小票机已对齐并保存位置。':'小票机整体位置已更新。');}
  render();resetAlignment();return;
 }
	 if(action.kind==='catch-brand'){
	  if(action.moved){document.dispatchEvent(new Event('material-layout-change'));status(action.guides?.length?'底部“喵喵记账”Logo已对齐并保存位置。':'底部“喵喵记账”Logo位置已更新。');}
	  render();resetAlignment();return;
	 }
 if(action.kind==='replay'){
  if(action.moved){replayPlacement=action.previewPlacement;status(action.swapped?'两张卡片已上下换位。':'卡片位置已更新。');}
  render();resetAlignment();return;
 }
if(action.moved){const result=finishDrop(currentItems(),action.id,action.last.x,action.last.y,action.dx,action.dy,action.origin,hasDesktopElements(),action.preview);if(result==='move'&&action.guides?.length){$('#alignment-status').textContent='已对齐：'+[...new Set(action.guides.map(g=>g.label))].join(' · ');$('#alignment-status').dataset.state='final';}status(result==='rows'?'上下位置已交换。':result==='swap'?'两张小卡位置已交换。':result==='move'?(action.guides?.length?$('#alignment-status').textContent:'组件位置已更新。'):'该位置放不下组件，已保留原位。');}syncSelection();render();}
function cancelCanvasDrag(){if(drag?.kind==='receipt')receiptPlacement={...drag.origin};if(drag?.kind==='catch-brand')catchGrowthBrandPlacement={...drag.origin};drag=null;render();}
canvas.addEventListener('pointerup',()=>{if(approvalMode())approvalTool?.pointerUp();else completeDrag();});canvas.addEventListener('pointercancel',()=>{if(approvalMode())approvalTool?.pointerUp();cancelCanvasDrag();});canvas.addEventListener('lostpointercapture',()=>{if(approvalMode())approvalTool?.pointerUp();if(drag)cancelCanvasDrag();});window.addEventListener('blur',()=>{if(approvalMode())approvalTool?.pointerUp();if(drag)cancelCanvasDrag();});canvas.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag)cancelCanvasDrag();});


function syncAnimationControls(){
 syncTimeStyleControl();
 syncClockField();
 const approval=approvalMode(),replay=timelineMode(),hasConvert=!approval&&currentItems().some(i=>i.type==='convert'),staticVideo=!approval&&!replay&&!hasConvert,available=true;
 $('#animation-controls').hidden=!available;
 $('#templates').closest('.setup-section').hidden=false;
 $('#animation-panel').hidden=!available;
 $('#animation-title').textContent=approval?'饮食审批操作视频':catchMode()?'双人记账':receiptMode()?'小票打印':replay?'双人饮食回放':'视频动画';
 $('#replay-time-setting').hidden=approval;
 $('#approval-settings').hidden=!approval;$('#common-settings').hidden=approval;
 $('#receipt-settings').hidden=!receiptMode();$('#catch-settings').hidden=!catchMode();
 $('#animation-mode').closest('label').hidden=replay||staticVideo;
 $('#videoTarget').closest('label').hidden=replay||staticVideo;if(staticVideo)$('#videoTarget').value='phone';
 $('#exportTarget').hidden=replay;
 $('.selection-panel').hidden=receiptMode()||catchMode()||approval;
 $('#position').closest('label').hidden=receiptMode()||catchMode()||approval;
 $('#alignment-status').hidden=approval;
 $('#details').hidden=replay&&!recording;
 $('#details').previousElementSibling.hidden=replay&&!recording;
 const sequenceError=approval?(approvalTool?.error()||''):(videoModes?.sync()||''),invalid=invalidEditorInput()||currentReplyError()||(catchMode()&&catchAssetError),blocked=!ready||busy>0||Boolean(invalid)||Boolean(sequenceError)||recording||exportingImage||draftTransition;
 $('#play-fall').disabled=!available||blocked;$('#save-video').disabled=!available||blocked||!canExportMp4();
 $('#cancel-video').hidden=!recording;$('#exportTarget').disabled=recording||exportingImage||draftTransition||replay;for(const id of desktopControlIds)$('#'+id).disabled=recording||exportingImage||draftTransition;
 syncVideoBatchControls(blocked);
  $('#animation-note').textContent=!canExportMp4()?'当前浏览器不支持 MP4 导出，请使用新版 Chrome、Edge 或 Safari 打开此 HTML。'
    :approval?'按每页设置自动停留、模拟点击同意或不同意，再向左／向右滑动到下一页。可先播放预览，再导出完整 MP4。':catchMode()?(catchDropOrder()==='chronological'?(catchChronologicalStyle()==='pig-growth'?'一个时间 · 双人记账：消费物品按真实时间从底部搭子吐出并向上排列；每个时间点可手动设置吐出后的资产状态。':'一个时间 · 原版摊位：按时间点整组播放，同一时间点本人和好友同步下落；选择无消费的一侧保留空位。'):'两个时间：保持原版左右双时间与双列方式。'):receiptMode()?'小票按时间逐步出纸，热量屏同步累计，片尾展示总量与差值。可导出片尾 PNG 或完整 MP4。':replay?'按时间依次加入餐图，之前的餐图保留到片尾。生成 MP4 时请保持页面可见。'
  :staticVideo?'当前类别会把完整手机画面保持3秒生成MP4；多个视频版本可整组打乱餐食图片、名称和热量。'
  :'换算动画沿用静态图的图案数量。导出 MP4 视频，带背景、无声音；生成时请保持页面可见。';
}
function stopFallPreview(){cancelAnimationFrame(previewFrame);previewFrame=0;if(!recording){animationTime=null;fallPlan=null;} }
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.type=blob.type;a.style.display='none';document.body.append(a);a.click();setTimeout(()=>a.remove(),1000);setTimeout(()=>URL.revokeObjectURL(url),300000);}
$('#play-fall').addEventListener('click',()=>{
 updateSaveState();if($('#play-fall').disabled)return;stopFallPreview();if(drag)completeDrag();try{fallPlan=currentVideoPlan();}catch(error){status(error.message);return;}const clock=createAnimationClock();
 if(timelineMode())canvas.scrollIntoView({block:'nearest'});
 const step=now=>{animationTime=Math.min(fallPlan.duration,clock(now));render();if(animationTime<fallPlan.duration)previewFrame=requestAnimationFrame(step);else{stopFallPreview();render();status('动画播放完成，可重播或下载视频。');}};
 animationTime=0;render();previewFrame=requestAnimationFrame(step);status('正在预览动画…');
});
$('main').addEventListener('input',e=>{if(e.target.id==='show-increment')return;if(e.target.id==='position'){stopFallPreview();return;}if(!recording){stopFallPreview();render();}},true);
$('#templates').addEventListener('click',()=>{stopFallPreview();},true);
$('#component-picker').addEventListener('click',()=>{stopFallPreview();},true);
canvas.addEventListener('pointerdown',()=>{if(!replayMode())stopFallPreview();},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!recording){stopFallPreview();render();}});
$('#cancel-video').addEventListener('click',()=>recordAbort?.abort());
function videoTypeLabel(){
 return approvalMode()?'饮食审批流程':catchMode()?'双人记账':receiptMode()?'小票打印':replayMode()?'双人饮食回放':staticVideoMode()?draftCategoryLabel(category):$('#animation-mode').selectedOptions[0].textContent;
}
function videoFileName(result,mode,draftTicket,batchIndex=null,batchTotal=null){
 const batchPart=batchIndex===null?'':`_批量${String(batchIndex+1).padStart(2,'0')}-${String(batchTotal).padStart(2,'0')}`;
 return '喵喵记账_'+(drafts?.fileLabel(draftTicket)||'')+videoTypeLabel()+'_'+(approvalMode()?'完整页面':mode==='phone'?(catchGrowthMode()?'记账变化完整手机':hasDesktopElements()?'完整手机':'纯组件页面'):'组件')+batchPart+'_MP4_H264_CFR30_KF15_'+Date.now()+'.'+result.extension;
}
async function recordCurrentVideo({batchIndex=null,batchTotal=null}={}){
 fallPlan=currentVideoPlan();
 const mode=staticVideoMode()?'phone':$('#videoTarget').value,output=document.createElement('canvas');
 output.width=approvalMode()?APPROVAL_WIDTH*3:mode==='phone'?1206:1092;
 output.height=approvalMode()?APPROVAL_HEIGHT*3:mode==='phone'?2622:1146+($('#show-replay-time').checked?Math.ceil(replayTimeBand()*3):0);
 const g=output.getContext('2d'),videoFigure=document.createElement('figure'),videoCaption=document.createElement('figcaption');
 output.setAttribute('aria-label','视频生成预览');videoCaption.textContent=batchIndex===null?'正在生成视频':`正在生成视频 ${batchIndex+1}/${batchTotal}`;videoFigure.append(output,videoCaption);$('#details').replaceChildren(videoFigure);$('.preview').scrollTop=0;
 const progressPrefix=batchIndex===null?'':`批量 ${batchIndex+1}/${batchTotal} · `;
 const result=await recordAnimation(output,time=>{
  animationTime=time;
  if(approvalMode()){g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,output.width,output.height);g.setTransform(3,0,0,3,0,0);approvalTool.draw(g,{time,clock:$('#clock').value,statusBar:$('#show-statusbar').checked});g.restore();return;}
  if(mode==='phone')render(false);else updateAnimationScene();
  g.fillStyle='#9fb3c8';g.fillRect(0,0,output.width,output.height);g.drawImage(mode==='phone'?canvas:withReplayTime(widget('convert')),0,0);
 },fallPlan.duration,{signal:recordAbort.signal,onFallback:()=>status(progressPrefix+'正在切换兼容的 MP4 编码方式，请稍候…'),onFinalize:()=>status(progressPrefix+'正在整理 MP4 时长与索引，即将完成…'),onProgress:value=>status(progressPrefix+'正在生成 MP4 视频 '+Math.floor(value*100)+'% · 请保持页面可见')});
 return {result,output,mode};
}
$('#save-video').addEventListener('click',async()=>{
 updateSaveState();if($('#save-video').disabled)return;stopFallPreview();if(drag)completeDrag();saveActiveVideoVariant();
 try{currentVideoPlan();}catch(error){status(error.message);return;}
 recording=true;recordAbort=new AbortController();$('main').inert=true;updateSaveState();const previewScroll=$('.preview').scrollTop;
 try{
  const draftTicket=await drafts?.beginExport('video');status('正在准备 MP4 视频，请保持页面可见…');
  const {result,output,mode}=await recordCurrentVideo();
  downloadBlob(result.blob,videoFileName(result,mode,draftTicket));
  const archived=await drafts?.afterExport(draftTicket,output);
  status('已导出 '+result.extension.toUpperCase()+' 视频 · '+result.width+' × '+result.height+' · 30帧 · '+result.duration.toFixed(2)+'秒'+(archived?' · 已保存到草稿箱':' · 草稿保存失败，可在草稿箱导出当前内容备份'));
 }catch(error){status(error.message||'视频生成失败，请重试');}
 finally{recording=false;recordAbort=null;animationTime=null;fallPlan=null;$('main').inert=false;updateSaveState();render();$('.preview').scrollTop=previewScroll;}
});
$('#save-video-batch').addEventListener('click',async()=>{
 updateSaveState();const batch=videoBatch();if($('#save-video-batch').disabled||!batch?.variants.length)return;
 stopFallPreview();if(drag)completeDrag();saveActiveVideoVariant();
 const original=captureDraftState(),previewScroll=$('.preview').scrollTop,total=batch.variants.length;let restored=false,completed=0,draftTicket=null,lastOutput=null;
 recording=true;recordAbort=new AbortController();$('main').inert=true;updateSaveState();
 try{
  draftTicket=await drafts?.beginExport('video');status(`正在准备批量生成 ${total} 个视频，请保持页面可见并允许浏览器下载多个文件…`);
  for(let index=0;index<total;index++){
   await applyDraftState(structuredClone(batch.variants[index].state));render();
   const {result,output,mode}=await recordCurrentVideo({batchIndex:index,batchTotal:total});lastOutput=output;
   downloadBlob(result.blob,videoFileName(result,mode,draftTicket,index,total));completed++;
   if(index<total-1)await new Promise(resolve=>setTimeout(resolve,250));
  }
  await applyDraftState(original);restored=true;render();
  const archived=await drafts?.afterExport(draftTicket,lastOutput||canvas);
  status(`已批量生成并下载 ${completed} 个视频`+(archived?' · 当前编辑版本已保存到草稿箱':' · 请在浏览器提示时允许下载多个文件'));
 }catch(error){status((error.message||'批量视频生成失败')+`；已完成 ${completed}/${total} 个，当前编辑内容会自动恢复。`);}
 finally{
  if(!restored)try{await applyDraftState(original);}catch{}
  recording=false;recordAbort=null;animationTime=null;fallPlan=null;$('main').inert=false;updateSaveState();render();$('.preview').scrollTop=previewScroll;
 }
});
$('#save').addEventListener('click',async()=>{
 stopFallPreview();updateSaveState();if($('#save').disabled)return;if(drag)completeDrag();
 exportingImage=true;$('main').inert=true;updateSaveState();
 try{
  const draftTicket=await drafts?.beginExport('image');render();let output=catchMode()?catchLongCanvas():canvas;const target=$('#exportTarget').value,item=selectedItem();
  if(!catchMode()&&target==='widget')output=widget(item.type,item.side);
  else if(!catchMode()&&target==='pair'){output=document.createElement('canvas');output.width=1080;output.height=510;const cards=currentItems().filter(i=>i.type==='meal').sort((a,b)=>a.x-b.x);cards.forEach((card,index)=>output.getContext('2d').drawImage(widget('meal',card.side),index*570,0));}
  if(target!=='phone'&&!timelineMode())output=withReplayTime(output);
  const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));if(!blob)throw Error('图片生成失败，请重试');
  downloadBlob(blob,'喵喵记账_'+(drafts?.fileLabel(draftTicket)||'')+(target==='phone'?(approvalMode()?'饮食审批_当前页面':catchMode()?(catchGrowthMode()?'双人记账_记账变化完整手机':'双人记账_完整长图'):receiptMode()?'小票打印':replayMode()?'双人饮食回放':layoutPresets.find(p=>p.id===layout).label+(hasDesktopElements()?'':'_纯组件页面')):target==='pair'?'双小卡':itemLabel(item))+'_'+Date.now()+'.png');
  const archived=await drafts?.afterExport(draftTicket,output);
  status('已导出 PNG · '+output.width+' × '+output.height+(archived?' · 已保存到草稿箱':' · 草稿保存失败，可在草稿箱导出当前内容备份'));
 }catch(error){status(error.message||'导出失败，请等图片加载完成后重试。');}
 finally{exportingImage=false;$('main').inert=false;updateSaveState();render();}
});

const catchControlDefaults={'catch-time-background':'#666666','catch-show-header':true,'catch-show-friends':true,'catch-date':'','catch-role-0':'钱袋','catch-role-1':'房子','catch-drop-order':'paired','catch-chronological-style':'pig-growth','catch-growth-red-face':false,'catch-growth-brand':true,'catch-growth-brand-outline':true,'catch-growth-brand-icon-size':'36','catch-growth-brand-text-size':'19','catch-pig-vs-color':'#f26b16','catch-pig-kcal-color':'#f26b16','catch-growth-box-style':'plain','catch-growth-left-color':'#55bde8','catch-growth-right-color':'#f2bd32','catch-summary-style':'plain','catch-summary-start-color':'#eef9ff','catch-summary-end-color':'#fff6df','catch-summary-border-color':'#63c7ef','catch-stage-label-visible':true,'catch-stage-label-background':true,'catch-stage-label-text-color':'#ffffff','catch-stage-label-background-color':'#5f5d60','catch-bubble-style':'1','catch-preview':'long','replay-time-scope':standaloneCatchMode?'single':'both','replay-time-person':'0'};
const receiptControlDefaults={'receipt-height-scale':'1'};
const globalControlDefaults={'material-font':'xiaolai'};
const draftControlDefaults={...catchControlDefaults,...receiptControlDefaults,...globalControlDefaults};
function normalizeCatchWorkspace(state){
 state.category='catch';state.controls={...state.controls};
 for(const id of ['catch-date','catch-role-0','catch-role-1','catch-preview'])if(state.controls[id]===undefined)state.controls[id]=$('#'+id).value||catchControlDefaults[id];
 state.controls.exportTarget='phone';state.controls.videoTarget='phone';return state;
}
const draftControlIds=[...Object.keys(catchControlDefaults),...Object.keys(receiptControlDefaults),...Object.keys(globalControlDefaults),'clock','receipt-date','animation-mode','show-replay-time','show-increment','show-statusbar','show-dock','show-search','videoTarget','exportTarget'];
function captureDraftState(includeWorkspaces=true){
 const controls=Object.fromEntries(draftControlIds.map(id=>{const el=$('#'+id);return [id,el.type==='checkbox'?el.checked:el.value];}));
 const rawInputs=[];
 for(const el of document.querySelectorAll('#people-fields input:not([type=file]),#fields input:not([type=file]),#conversion-settings input')){
  let selector=null;
  if(el.dataset.profile)selector='#people-fields [data-profile="'+el.dataset.profile+'"][data-side="'+el.dataset.side+'"]';
  else if(el.dataset.food)selector='#fields [data-food="'+el.dataset.food+'"][data-side="'+el.dataset.side+'"][data-index="'+el.dataset.index+'"]';
  else if(el.dataset.key)selector=(el.closest('#fields')?'#fields':'#conversion-settings')+' [data-key="'+el.dataset.key+'"]';
  if(selector)rawInputs.push({selector,value:el.value,validation:el.validity.customError?el.validationMessage:''});
 }
 const snapshot=structuredClone({replies:replyState,friends:{active:activeFriend,slots:friendSlots.map((slot,index)=>index===activeFriend?null:slot)},schema:1,category,layout,selectedId,template,wallpaper,catchGrowthBackground,catchGrowthBrandPlacement,catchCustomRoles,people,mealData,tables,layoutStates,imageSync,
  foodId:selectedFood.id,quantities:conversion.quantities,replayPlacement,replaySelected,timePlacements,timeSizes,timeStyles,receiptPlacement,
  desktopBeforeReplay,exportBeforeReplay,immersiveCategory,timelineDesktop,controls,rawInputs,video:videoModes.captureDraft()});
 snapshot.approval=approvalTool?.captureDraft();
 if(includeWorkspaces)snapshot.workspaces=structuredClone({ordinary:catchMode()?ordinaryWorkspace:null,catch:catchMode()?null:catchWorkspace});else delete snapshot.friends;
 return snapshot;
}
function migrateRemovedCustomCatchRoles(value){
 if(!value||typeof value!=='object')return;
 if(value.controls){
  if(value.controls['catch-role-0']===catchCustomRole)value.controls['catch-role-0']='奶牛猫';
  if(value.controls['catch-role-1']===catchCustomRole)value.controls['catch-role-1']='手提袋';
 }
 if(value.workspaces){migrateRemovedCustomCatchRoles(value.workspaces.ordinary);migrateRemovedCustomCatchRoles(value.workspaces.catch);}
 for(const slot of value.friends?.slots||[])migrateRemovedCustomCatchRoles(slot);
}
function validateDraftState(value){
 const fail=()=>{throw Error('草稿内容不完整或版本不匹配，未替换当前素材');};
 if(!validateReplyState(value?.replies))fail();
 if(value?.workspaces!==undefined){
  const work=value.workspaces;if(!work||typeof work!=='object'||Array.isArray(work)||!Object.hasOwn(work,'ordinary')||!Object.hasOwn(work,'catch'))fail();
  for(const name of ['ordinary','catch']){const state=work[name];if(state===null)continue;if(!state||state.friends!==undefined||state.workspaces!==undefined||(name==='catch')!==(state.category==='catch'))fail();validateDraftState(state);}
 }
 if(value?.friends!==undefined){const f=value.friends;if(!f||!Number.isInteger(f.active)||f.active<0||f.active>4||!Array.isArray(f.slots)||f.slots.length!==5)fail();for(const slot of f.slots)if(slot){if(slot.friends!==undefined||slot.workspaces!==undefined)fail();validateDraftState(slot);}}
 if(!value||value.schema!==1||!['meal','convert','table','convert-meal','table-meal','replay','receipt','catch','approval'].includes(value.category)||!Object.hasOwn(layoutStates,value.layout)||!['meal','convert','table'].includes(value.template)||!foods.some(f=>f.id===value.foodId))fail();
 if(value.imageSync!==undefined&&(!value.imageSync||typeof value.imageSync.enabled!=='boolean'||!imageSyncSourceIds.has(value.imageSync.source)))fail();
 const number=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
 const image=src=>typeof src==='string'&&(src.startsWith('blob:')||knownMaterialAssets.has(src));
 try{if(value.approval!==undefined){validateApprovalDraft(value.approval);for(const src of value.approval.pages.flatMap(page=>[page.img,page.avatar]).filter(Boolean))if(!image(src))fail();}}catch{fail();}
 if(value.wallpaper!==null&&!image(value.wallpaper))fail();
 if(value.catchGrowthBackground!==undefined&&value.catchGrowthBackground!==null&&!image(value.catchGrowthBackground))fail();
	 if(value.catchGrowthBrandPlacement!==undefined&&(!value.catchGrowthBrandPlacement||!Number.isFinite(value.catchGrowthBrandPlacement.x)||!Number.isFinite(value.catchGrowthBrandPlacement.y)||value.catchGrowthBrandPlacement.x<0||value.catchGrowthBrandPlacement.x>402||value.catchGrowthBrandPlacement.y<0||value.catchGrowthBrandPlacement.y>874))fail();
 if(value.catchCustomRoles!==undefined){if(!Array.isArray(value.catchCustomRoles)||value.catchCustomRoles.length!==2)fail();for(const role of value.catchCustomRoles){if(!role||!['cutout','original'].includes(role.mode)||!Number.isFinite(role.mouthX)||role.mouthX<.1||role.mouthX>.9||!Number.isFinite(role.mouthY)||role.mouthY<.15||role.mouthY>.9)fail();for(const src of [role.original,role.cutout])if(src!==null&&!image(src))fail();}}
 if(!Array.isArray(value.people)||value.people.length!==2)fail();
 for(const p of value.people)if(typeof p.name!=='string'||p.name.length>256||!number(p.total)||!number(p.goal)||!image(p.avatar))fail();
 const food=f=>f&&typeof f.name==='string'&&f.name.length<=2000&&number(f.kcal)&&image(f.img);
 if(!Array.isArray(value.mealData)||value.mealData.length!==2||!Array.isArray(value.tables)||value.tables.length!==2)fail();
 for(const rows of [...value.mealData.map(p=>p.foods),...value.tables])if(!Array.isArray(rows)||!rows.length||rows.length>100||!rows.every(food))fail();
 if(!Array.isArray(value.quantities)||value.quantities.length!==2||!value.quantities.every(number))fail();
 const expected=createLayouts();
 for(const key of Object.keys(expected)){
  const rows=value.layoutStates?.[key];if(!Array.isArray(rows)||rows.length!==expected[key].length)fail();
  for(const [i,row] of rows.entries()){const base=expected[key][i];for(const field of ['id','type','side','width','height'])if(row[field]!==base[field])fail();if(!Number.isFinite(row.x)||!Number.isFinite(row.y))fail();}
 }
 if(value.timePlacements!==undefined){if(!value.timePlacements||typeof value.timePlacements!=='object'||Array.isArray(value.timePlacements))fail();for(const [key,p] of Object.entries(value.timePlacements))if(!['meal','convert','table','convert-meal','table-meal','catch','receipt','replay','catch-0','catch-1','catch-shared'].includes(key)||!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1)fail();}
 if(value.timeSizes!==undefined){if(!value.timeSizes||typeof value.timeSizes!=='object'||Array.isArray(value.timeSizes))fail();for(const [key,size] of Object.entries(value.timeSizes))if(!['meal','convert','table','convert-meal','table-meal','catch','receipt','replay'].includes(key)||!Number.isInteger(size)||size<8||size>72)fail();}
 if(value.timeStyles!==undefined){if(!value.timeStyles||typeof value.timeStyles!=='object'||Array.isArray(value.timeStyles))fail();for(const [key,style] of Object.entries(value.timeStyles)){if(!['meal','convert','table','convert-meal','table-meal','catch','receipt','replay'].includes(key)||!style||!/^#[0-9a-fA-F]{6}$/.test(style.textColor)||!/^#[0-9a-fA-F]{6}$/.test(style.borderColor)||!Number.isFinite(style.borderWidth)||style.borderWidth<0||style.borderWidth>12||typeof style.borderEnabled!=='boolean'||typeof style.lockLine!=='boolean')fail();}}
 if(value.receiptPlacement!==undefined&&(!value.receiptPlacement||!Number.isFinite(value.receiptPlacement.x)||!Number.isFinite(value.receiptPlacement.y)||Math.abs(value.receiptPlacement.x)>402||Math.abs(value.receiptPlacement.y)>874))fail();
 const selected=value.layoutStates[value.layout].find(item=>item.id===value.selectedId);if(!selected||selected.type!==value.template)fail();
 if(!['receipt','replay','catch','approval'].includes(value.category)&&value.category!==value.layout)fail();
 if(!['info','food','time'].includes(value.replaySelected)||!value.replayPlacement||!['info-first','food-first'].includes(value.replayPlacement.order))fail();
 for(const [part,keys] of [['info',['x','dy']],['food',['x','dy']],['time',['dx','dy']]]){if(!value.replayPlacement[part])fail();for(const key of keys)if(!Number.isFinite(value.replayPlacement[part][key]))fail();}
 if(!value.controls||!['single','staged','linked'].includes(value.controls['animation-mode'])||!['phone','widget'].includes(value.controls.videoTarget)||!['phone','widget','pair'].includes(value.controls.exportTarget))fail();
 for(const id of draftControlIds){
	 const missing=value.controls[id]===undefined,optional=id in receiptControlDefaults||id in globalControlDefaults||(id in catchControlDefaults&&(value.category!=='catch'||['catch-show-header','catch-show-friends','catch-time-background','catch-drop-order','catch-chronological-style','catch-growth-red-face','catch-growth-brand','catch-growth-brand-outline','catch-growth-brand-icon-size','catch-growth-brand-text-size','catch-pig-vs-color','catch-pig-kcal-color','catch-growth-box-style','catch-growth-left-color','catch-growth-right-color','catch-summary-style','catch-summary-start-color','catch-summary-end-color','catch-summary-border-color','catch-stage-label-visible','catch-stage-label-background','catch-stage-label-text-color','catch-stage-label-background-color','catch-bubble-style','replay-time-scope','replay-time-person'].includes(id)));
  if(!(missing&&optional)&&typeof value.controls[id]!==($('#'+id).type==='checkbox'?'boolean':'string'))fail();
 }
 for(const x of [value.desktopBeforeReplay,...Object.values(value.timelineDesktop||{})])if(x!==null&&(!Array.isArray(x)||x.length!==3||x.some(v=>typeof v!=='boolean')))fail();
 if(value.immersiveCategory!==null&&!['receipt','replay','catch','approval'].includes(value.immersiveCategory))fail();
 if(value.controls['catch-time-background']!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(value.controls['catch-time-background']))fail();
if(value.controls['catch-pig-vs-color']!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(value.controls['catch-pig-vs-color']))fail();
if(value.controls['catch-pig-kcal-color']!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(value.controls['catch-pig-kcal-color']))fail();
if(value.controls['catch-growth-box-style']!==undefined&&!['plain','outline','gradient'].includes(value.controls['catch-growth-box-style']))fail();
if(value.controls['catch-growth-left-color']!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(value.controls['catch-growth-left-color']))fail();
if(value.controls['catch-growth-right-color']!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(value.controls['catch-growth-right-color']))fail();
 if(value.controls['catch-summary-style']!==undefined&&!['plain','outline','gradient'].includes(value.controls['catch-summary-style']))fail();
 for(const id of ['catch-summary-start-color','catch-summary-end-color','catch-summary-border-color'])if(value.controls[id]!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(value.controls[id]))fail();
 for(const id of ['catch-stage-label-text-color','catch-stage-label-background-color'])if(value.controls[id]!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(value.controls[id]))fail();
 if(value.controls['catch-bubble-style']!==undefined&&!['1','2','3'].includes(value.controls['catch-bubble-style']))fail();
 for(const [id,min,max] of [['catch-growth-brand-icon-size',20,72],['catch-growth-brand-text-size',12,40]])if(value.controls[id]!==undefined){const size=Number(value.controls[id]);if(!Number.isFinite(size)||size<min||size>max)fail();}
if(value.controls['material-font']!==undefined&&!widgetFontIds.includes(value.controls['material-font']))fail();
if(value.controls['catch-drop-order']!==undefined&&!['paired','chronological'].includes(value.controls['catch-drop-order']))fail();
if(value.controls['catch-chronological-style']!==undefined&&!['stall','pig-growth'].includes(value.controls['catch-chronological-style']))fail();
if(value.controls['replay-time-scope']!==undefined&&!['both','single'].includes(value.controls['replay-time-scope']))fail();
if(value.controls['replay-time-person']!==undefined&&!['0','1'].includes(value.controls['replay-time-person']))fail();
 if(value.controls['receipt-height-scale']!==undefined){const scale=Number(value.controls['receipt-height-scale']);if(!Number.isFinite(scale)||scale<.65||scale>1)fail();}
 if(value.category==='catch'&&(!catchRoles.includes(value.controls['catch-role-0'])||!catchRoles.includes(value.controls['catch-role-1'])||!['long','video'].includes(value.controls['catch-preview'])||!/^\d{4}-\d{2}-\d{2}$/.test(value.controls['catch-date'])))fail();
 if(!value.timelineDesktop?.receipt||!value.timelineDesktop?.replay)fail();
 if(value.exportBeforeReplay!==null&&(!Array.isArray(value.exportBeforeReplay)||!['phone','widget','pair'].includes(value.exportBeforeReplay[0])||!['phone','widget'].includes(value.exportBeforeReplay[1])))fail();
 const v=value.video;if(!v||!v.config||!Array.isArray(v.config.initial)||v.config.initial.length!==2||!v.config.initial.every(x=>typeof x==='string')||!Array.isArray(v.config.events)||!Array.isArray(v.config.stages)||!Number.isSafeInteger(v.nextId)||v.nextId<0||typeof v.initializedEvents!=='boolean'||typeof v.initializedStages!=='boolean')fail();
 const ids=new Set();
 for(const row of [...v.config.events,...v.config.stages]){if(!Number.isSafeInteger(row.id)||row.id<1||row.id>v.nextId||ids.has(row.id))fail();ids.add(row.id);}
 for(const row of v.config.events)if(!['0','1'].includes(row.side)||typeof row.time!=='string'||typeof row.name!=='string'||typeof row.kcal!=='string'||!image(row.img))fail();
 for(const row of v.config.stages)if(!Array.isArray(row.increments)||row.increments.length!==2||!row.increments.every(x=>typeof x==='string'))fail();
 if(v.config.catchSlots!==undefined){
  if(!Array.isArray(v.config.catchSlots)||v.config.catchSlots.length>1000)fail();
  const slotIds=new Set();
  for(const slot of v.config.catchSlots){
   if(!slot||!Number.isSafeInteger(slot.id)||slot.id<1||slotIds.has(slot.id)||typeof slot.time!=='string'||!Array.isArray(slot.sides)||slot.sides.length!==2)fail();slotIds.add(slot.id);
   for(const [side,row] of slot.sides.entries()){
     if(!row||!Number.isSafeInteger(row.id)||row.id<1||row.id>v.nextId||ids.has(row.id)||row.side!==String(side)||typeof row.time!=='string'||typeof row.name!=='string'||typeof row.kcal!=='string'||typeof row.eat!=='boolean'||(row.pigMood!==undefined&&!['none','question','sweat','both','bubble','swear','dizzy'].includes(row.pigMood))||(row.hintText!==undefined&&(typeof row.hintText!=='string'||row.hintText.length>40))||(row.hintSize!==undefined&&(!Number.isInteger(row.hintSize)||row.hintSize<10||row.hintSize>28))||(row.assetStage!==undefined&&(!Number.isSafeInteger(row.assetStage)||row.assetStage<0||row.assetStage>5))||(row.stageLabel!==undefined&&(typeof row.stageLabel!=='string'||row.stageLabel.length>20))||(row.redFace!==undefined&&typeof row.redFace!=='boolean')||!image(row.img))fail();ids.add(row.id);
   }
  }
  if(v.nextSlotId!==undefined&&(!Number.isSafeInteger(v.nextSlotId)||v.nextSlotId<0||[...slotIds].some(id=>id>v.nextSlotId)))fail();
  if(v.initializedCatchSlots!==undefined&&typeof v.initializedCatchSlots!=='boolean')fail();
 }
 if(!Array.isArray(value.rawInputs)||value.rawInputs.some(r=>typeof r.selector!=='string'||!/^#(?:people-fields|fields|conversion-settings) \[data-/.test(r.selector)||typeof r.value!=='string'||typeof r.validation!=='string'))fail();
}
async function preloadDraftState(value){
 migrateRemovedCustomCatchRoles(value);
 validateDraftState(value);
 const sources=new Set();
 function collect(node){if(!node||typeof node!=='object')return;for(const [key,v] of Object.entries(node)){if(['img','avatar','wallpaper','catchGrowthBackground','original','cutout'].includes(key)&&typeof v==='string')sources.add(v);else if(v&&typeof v==='object')collect(v);}}
 await ensureCategoryResources(value.category,value);
 collect(value);await Promise.all([...sources].map(async src=>{const image=await loadImage(src);if(image.width*image.height>60000000)throw Error('草稿图片过大');}));
}
async function applyDraftState(value){
 if(standaloneCatchMode&&value.category!=='catch')throw Error('这个独立版只支持导入“双人记账”草稿。');
 await preloadDraftState(value);
 const priorOrdinary=catchMode()?ordinaryWorkspace:captureDraftState(false),priorCatch=catchMode()?captureDraftState(false):catchWorkspace;
 if(value.workspaces!==undefined){ordinaryWorkspace=structuredClone(value.workspaces.ordinary??(value.category==='catch'?priorOrdinary:null));catchWorkspace=structuredClone(value.workspaces.catch);}
 else if(value.category==='catch'){ordinaryWorkspace=structuredClone(priorOrdinary);catchWorkspace=null;}
 else{ordinaryWorkspace=null;catchWorkspace=structuredClone(priorCatch);if(value.friends!==undefined){catchWorkspace=structuredClone(value);delete catchWorkspace.friends;delete catchWorkspace.workspaces;normalizeCatchWorkspace(catchWorkspace);catchWorkspace.immersiveCategory='catch';}}

 const oldBlobImages=[...images.keys()].filter(src=>src.startsWith('blob:'));
 stopFallPreview();drag=null;animationScene=null;fallPlan=null;animationTime=null;
 replyState=structuredClone(value.replies||{});replyUIKey='';if(value.friends!==undefined||value.category==='catch'){activeFriend=value.friends?.active??0;friendSlots=structuredClone(value.friends?.slots||Array(5).fill(null));}
	 category=value.category;layout=value.layout;selectedId=value.selectedId;template=value.template;wallpaper=value.wallpaper;catchGrowthBackground=value.catchGrowthBackground??null;catchGrowthBrandPlacement=structuredClone(value.catchGrowthBrandPlacement||catchGrowthBrandDefault);catchCustomRoles=structuredClone(value.catchCustomRoles||[{original:null,cutout:null,mode:'cutout',mouthX:.5,mouthY:.65},{original:null,cutout:null,mode:'cutout',mouthX:.5,mouthY:.65}]);imageSync=structuredClone(value.imageSync||{enabled:false,source:'meal'});syncImageSyncControls();
 people.splice(0,people.length,...structuredClone(value.people));mealData.splice(0,mealData.length,...structuredClone(value.mealData));tables.splice(0,tables.length,...structuredClone(value.tables));
 for(const key of Object.keys(layoutStates))layoutStates[key]=structuredClone(value.layoutStates[key]);
 selectedFood=foods.find(f=>f.id===value.foodId);Object.assign(conversion,selectedFood,{quantities:[...value.quantities]});
 replayPlacement=structuredClone(value.replayPlacement);replaySelected=value.replaySelected;timePlacements=structuredClone(value.timePlacements||{});timeSizes=structuredClone(value.timeSizes||{});timeStyles=structuredClone(value.timeStyles||{});receiptPlacement=structuredClone(value.receiptPlacement||{x:0,y:0});
 approvalTool?.restoreDraft(value.approval);
 desktopBeforeReplay=structuredClone(value.desktopBeforeReplay);exportBeforeReplay=structuredClone(value.exportBeforeReplay);immersiveCategory=value.immersiveCategory;
 for(const key of ['receipt','replay','catch','approval'])timelineDesktop[key]=[...(value.timelineDesktop[key]||[key==='approval'||key==='catch',false,false])];
 for(const id of draftControlIds){const el=$('#'+id);if(el.type==='checkbox')el.checked=value.controls[id]??draftControlDefaults[id];else el.value=value.controls[id]??(id==='catch-date'?$('#receipt-date').value:draftControlDefaults[id]);el.setCustomValidity?.('');}
 if(standaloneCatchMode)$('#replay-time-scope').value='single';
 const restoredFont=setWidgetFont($('#material-font').value||'xiaolai');
 void ensureWidgetFont(restoredFont).then(loaded=>{if(loaded&&widgetFontId()===restoredFont)render();});
  syncReceiptHeightScale();syncCatchBrandSizeControls();syncTimeStyleControl();
 // 旧版只有日期与好友合并开关，系统栏实际始终绘制；按旧可见效果迁移。
 if(value.controls['catch-show-friends']===undefined){$('#catch-show-friends').checked=value.controls['catch-show-header']??true;timelineDesktop.catch[0]=true;if(category==='catch')$('#show-statusbar').checked=true;}
 uploadRevisions.clear();imageJobs.clear();setupPeopleSettings();videoModes.restoreDraft(value.video);editFields();
 canvas.classList.toggle('replay-preview',replayMode());canvas.classList.toggle('receipt-preview',receiptMode());canvas.classList.toggle('catch-preview',catchMode());
 canvas.classList.toggle('approval-preview',approvalMode());
 canvas.setAttribute('aria-label',approvalMode()?'饮食审批页面预览':receiptMode()?'小票打印预览':replayMode()?'双人饮食回放手机预览':'小组件手机预览');
 catchAssetError='';previousDesktopState=hasDesktopElements();syncDesktopControls();syncSelection();
 for(const raw of value.rawInputs){let el;try{el=document.querySelector(raw.selector);}catch{continue;}if(el&&el.tagName==='INPUT'&&el.type!=='file'){el.value=raw.value;el.setCustomValidity(raw.validation);}}
 trimCatchImages(catchMode()?catchRoleAssets(catchSettings().roles):[]);
 updateSaveState();render();oldBlobImages.forEach(releaseImage);
}
function draftThumbnail(surface=null){if(surface){const image=document.createElement('canvas');image.width=120;image.height=Math.max(1,Math.round(120*surface.height/surface.width));image.getContext('2d').drawImage(surface,0,0,image.width,image.height);return image.toDataURL('image/jpeg',.65);}const previous=animationTime;try{animationTime=null;render(false);const small=document.createElement('canvas');small.width=120;small.height=261;small.getContext('2d').drawImage(canvas,0,0,120,261);return small.toDataURL('image/jpeg',.65);}finally{animationTime=previous;if(previous!==null)render(false);}}
function draftCategoryLabel(id){return id==='approval'?'饮食审批':id==='catch'?'双人记账':id==='receipt'?'小票打印':id==='replay'?'双人饮食回放':layoutPresets.find(p=>p.id===id)?.label||'素材';}
const receiptToday=new Date();
$('#receipt-date').value=receiptToday.getFullYear()+'-'+String(receiptToday.getMonth()+1).padStart(2,'0')+'-'+String(receiptToday.getDate()).padStart(2,'0');
$('#catch-date').value=$('#receipt-date').value;
for(let side=0;side<2;side++){const select=$('#catch-role-'+side);select.replaceChildren(...catchRoles.map(role=>new Option(role,role)));select.value=side?'房子':'钱袋';select.addEventListener('change',()=>{stopFallPreview();syncTimeStyleControl();videoModes?.refreshCategory();updateSaveState();ensureCatchImages();});}
$('#material-font').replaceChildren(...widgetFontIds.map(id=>new Option(widgetFontLabel(id),id)));$('#material-font').value=widgetFontId();$('#material-font').addEventListener('change',async event=>{const fontId=setWidgetFont(event.target.value);stopFallPreview();updateSaveState();render();status('正在加载'+widgetFontLabel(fontId)+'…');const loaded=await ensureWidgetFont(fontId);if(widgetFontId()!==fontId)return;render();status(loaded?'素材字体已切换为'+widgetFontLabel(fontId)+'。':widgetFontLabel(fontId)+'暂时加载失败，当前已自动使用系统字体，可稍后重新切换再试。');});
$('#catch-growth-box-style').addEventListener('change',()=>{stopFallPreview();syncTimeStyleControl();updateSaveState();render();});
for(const id of ['catch-growth-left-color','catch-growth-right-color'])$('#'+id).addEventListener('input',()=>{stopFallPreview();updateSaveState();render();});
$('#catch-summary-style').addEventListener('change',()=>{stopFallPreview();syncTimeStyleControl();updateSaveState();render();});
$('#catch-bubble-style').addEventListener('change',()=>{stopFallPreview();updateSaveState();render();});
for(const id of ['catch-summary-start-color','catch-summary-end-color','catch-summary-border-color'])$('#'+id).addEventListener('input',()=>{stopFallPreview();updateSaveState();render();});
for(const id of ['catch-stage-label-visible','catch-stage-label-background'])$('#'+id).addEventListener('input',()=>{stopFallPreview();syncTimeStyleControl();updateSaveState();render();});
for(const id of ['catch-stage-label-text-color','catch-stage-label-background-color'])$('#'+id).addEventListener('input',()=>{stopFallPreview();updateSaveState();render();});
for(let side=0;side<2;side++){
 $('#catch-custom-mode-'+side).addEventListener('change',event=>{const custom=catchCustomRoles[side];custom.mode=event.target.value==='original'?'original':'cutout';if(custom.mode==='cutout'&&!custom.cutout){custom.mode='original';event.target.value='original';status('当前还没有可用的抠图结果，已显示原图。');}stopFallPreview();updateSaveState();render();});
 for(const axis of ['x','y'])$('#catch-custom-mouth-'+axis+'-'+side).addEventListener('input',event=>{catchCustomRoles[side]['mouth'+axis.toUpperCase()]=Number(event.target.value);stopFallPreview();syncTimeStyleControl();updateSaveState();render();});
 document.querySelector(`[data-catch-custom-upload="${side}"]`).addEventListener('change',async event=>{const file=event.target.files?.[0];if(!file)return;const key='catch-custom-role-'+side,token=(uploadRevisions.get(key)||0)+1;uploadRevisions.set(key,token);busy++;event.target.disabled=true;updateSaveState();status('正在读取并自动抠出'+(side?'好友':'本人')+'接食搭子…');let original=null,cutoutSrc=null;try{original=await readFile(file);cutoutSrc=await cutout(file,message=>{if(uploadRevisions.get(key)===token)status(message);},original);if(uploadRevisions.get(key)!==token){releaseImage(original);releaseImage(cutoutSrc);return;}const old=catchCustomRoles[side];catchCustomRoles[side]={...old,original,cutout:cutoutSrc,mode:'cutout'};original=cutoutSrc=null;for(const src of [old.original,old.cutout])releaseImage(src);$('#catch-role-'+side).value=catchCustomRole;syncTimeStyleControl();render();status((side?'好友':'本人')+'自定义接食搭子已完成自动抠图；可切换显示原图，并可调整嘴巴位置。');}catch(error){if(original&&uploadRevisions.get(key)===token){const old=catchCustomRoles[side];catchCustomRoles[side]={...old,original,cutout:null,mode:'original'};original=null;for(const src of [old.original,old.cutout])releaseImage(src);$('#catch-role-'+side).value=catchCustomRole;syncTimeStyleControl();render();status((error.message||'自动抠图失败')+'；已保留原图，可继续使用不抠图模式。');}else status((error.message||'自定义接食搭子上传失败')+'；原图片已保留。');}finally{releaseImage(original);releaseImage(cutoutSrc);busy--;event.target.disabled=false;event.target.value='';updateSaveState();}});
}
$('#catch-time-background').addEventListener('input',()=>{stopFallPreview();render();});
for(const id of ['catch-pig-vs-color','catch-pig-kcal-color'])$('#'+id).addEventListener('input',()=>{stopFallPreview();updateSaveState();render();});
$('#catch-growth-red-face').addEventListener('input',()=>{stopFallPreview();updateSaveState();render();status($('#catch-growth-red-face').checked?'红脸特效已开启：本人和好友会按各自吃下的餐数逐餐加深。':'红脸特效已关闭。');});
$('#catch-growth-brand').addEventListener('input',()=>{stopFallPreview();drag=null;updateSaveState();render();status($('#catch-growth-brand').checked?'底部“喵喵记账”Logo已显示，可直接在预览中拖动位置。':'底部“喵喵记账”Logo已隐藏。');});
$('#catch-growth-brand-outline').addEventListener('input',()=>{stopFallPreview();updateSaveState();render();status($('#catch-growth-brand-outline').checked?'“喵喵记账”文字白边已显示。':'“喵喵记账”文字白边已去掉。');});
 function syncCatchBrandSizeControls(){for(const id of ['icon','text'])$('#catch-growth-brand-'+id+'-size-value').textContent=$('#catch-growth-brand-'+id+'-size').value+' px';}
 for(const id of ['catch-growth-brand-icon-size','catch-growth-brand-text-size'])$('#'+id).addEventListener('input',()=>{syncCatchBrandSizeControls();stopFallPreview();updateSaveState();render();});
 syncCatchBrandSizeControls();
$('#replay-time-scope').addEventListener('change',()=>{stopFallPreview();syncTimeStyleControl();videoModes?.refreshCategory();updateSaveState();render();status(catchDropOrder()==='chronological'?'已切换为时间点模块：每个时间点同时设置双方是否吃东西。':'已恢复两个时间和原版双列接食方式。');});
$('#replay-time-person').addEventListener('change',()=>{stopFallPreview();syncTimeStyleControl();updateSaveState();render();});
$('#catch-drop-order').addEventListener('change',()=>{stopFallPreview();videoModes?.invalidate();updateSaveState();render();status(catchDropOrder()==='chronological'?'已改为按两个人的真实进餐时间逐餐接食。':'已恢复原版两边按餐次数同时接食。');});
$('#catch-chronological-style').addEventListener('change',()=>{stopFallPreview();syncTimeStyleControl();syncDesktopControls();videoModes?.refreshCategory();updateSaveState();render();status('已切换为记账变化样式：物品按真实时间从底部搭子吐出，左右资产区域随累计金额变化。');});
for(const id of ['catch-show-header','catch-show-friends'])$('#'+id).addEventListener('input',()=>{stopFallPreview();updateSaveState();render();});
$('#catch-date').addEventListener('input',()=>{updateSaveState();render();});
$('#catch-preview').addEventListener('change',()=>{stopFallPreview();render();});
$('#receipt-date').addEventListener('input',()=>{updateSaveState();render();});
function syncReceiptHeightScale(){$('#receipt-height-scale-value').textContent=Math.round(receiptHeightScale()*100)+'%';}
$('#receipt-height-scale').addEventListener('input',syncReceiptHeightScale);
syncReceiptHeightScale();

// 单餐评价与全天评价共用视频秒数；源图和视频调用同一绘制入口。
function replySupported(){return !approvalMode()&&(catchMode()||replayMode()||currentItems().some(item=>item.type==='meal'||item.type==='table'));}
function usesReplyEvents(){return catchMode()||replayMode()||(videoModes?.mode()==='linked'&&currentItems().some(item=>item.type==='convert'));}
function replyTargets(events=videoModes?.events()||[]){
 if(receiptMode()||!replySupported())return [];
 const out=[];
 for(let side=0;side<2;side++){const name=people[side].name||(side?'好友':'本人');if(catchMode())catchDailyReplyKeys(replyState,side).forEach((key,index)=>out.push({key,label:name+' · 第'+(index+1)+'条全天评价',side,ordinal:index+1}));else out.push({key:'day:'+side,label:name+' · 全天评价',side});}
 if(usesReplyEvents())for(const [index,event] of events.entries())out.push({key:'event:'+event.id,label:'第'+(index+1)+'餐 · '+event.name,side:Number(event.side)});
 else for(const item of currentItems()){
  const side=item.side;
  if(item.type==='meal')out.push({key:'meal:'+side+':0',label:(side?'好友':'本人')+'最新一餐 · '+mealData[side].foods[0].name,side});
  if(item.type==='table')for(let s=0;s<2;s++)tables[s].forEach((food,index)=>out.push({key:'table:'+s+':'+index,label:(s?'好友':'本人')+'餐食'+(index+1)+' · '+food.name,side:s}));
 }
 return [...new Map(out.map(row=>[row.key,row])).values()];
}
function replyAppears(key,plan){
 if(!key.startsWith('event:')||!plan)return 0;
 const id=Number(key.split(':')[1]),index=videoModes?.events().findIndex(row=>row.id===id)??-1,step=plan.steps[index];
 if(!step)return 0;
 // 队列中餐食开场已出现；回放/联动需等待这餐进入画面。
 return catchMode()?0:step.start+(step.motion||0);
}
function replyEntries(plan,events){if(catchMode())return catchDailyPlanEntries(replyState);return replyTargets(events).map(row=>({reply:replyState[row.key],appears:replyAppears(row.key,plan)}));}
function currentReplyError(){
 for(const row of replyTargets()){const error=replyError(replyState[row.key]);if(error)return row.label+'：'+error;}
 return '';
}
function paintReply(c,key,anchor){
 if(receiptMode()||!replySupported())return;
 if(catchMode()&&/^day:[01]$/.test(key)){const entry=selectedCatchDailyReply(replyState,Number(key.split(':')[1]),animationTime);if(!entry)return;return drawReplyBubble(c,entry.reply,{...anchor,getImage:src=>images.get(src),time:animationTime,appears:0});}
 if(catchMode()&&key.startsWith('event:')){const food=anchor.imageBounds,allow=anchor.allowOverflow!==false;const left=Math.max(6,anchor.x-(allow?22:0)),right=Math.min(354,anchor.x+anchor.width+(allow?22:0),food?food.x+food.width+6:Infinity);anchor={...anchor,x:left,width:Math.max(34,right-left)};}
 const plan=fallPlan;return drawReplyBubble(c,replyState[key],{...anchor,getImage:src=>images.get(src),time:animationTime,appears:replyAppears(key,plan)});
}
function replyCardHTML(row){
 const r=replyState[row.key]||replyDefaults(),day=row.key.startsWith('day:'),multiple=catchMode()&&day;
 return `<section class="reply-card" data-reply-card="${row.key}">${multiple?`<div class="reply-card-heading"><h4>第${row.ordinal}条全天评价</h4><button type="button" class="mini" data-remove-catch-daily="${row.key}" aria-label="删除第${row.ordinal}条全天评价">删除</button></div>`:`<h4>${day?'全天评价':'本餐评价'}</h4>`}<label class="checkbox-setting"><input type="checkbox" data-reply-key="${row.key}" data-reply-field="enabled" ${r.enabled?'checked':''}><span>${day?'显示头像下的全天评价':'显示这餐旁的评价'}</span></label><button type="button" class="reply-reaction-entry" data-open-reactions="${row.key}" aria-expanded="${r.enabled}"><span class="reply-entry-icons">${replyReactions.filter(item=>['heart','like','top'].includes(item.id)).map(item=>`<img src="${escape(imageUrl(item.file))}" alt="">`).join('')}</span><span>选择表情回复（19个）</span></button><div data-reply-settings ${r.enabled?'':'hidden'}><div class="reaction-label">表情回复<span>选一个，再点取消；可与文字一起显示</span></div><div class="reply-reactions" role="group" aria-label="选择表情回复">${replyReactions.map(item=>`<button type="button" data-reply-reaction="${item.id}" data-reply-key="${row.key}" aria-label="${item.label}" title="${item.label}" aria-pressed="${r.reaction===item.id}" disabled><img data-reaction-src="${item.file}" alt="${item.label}" draggable="false"></button>`).join('')}</div><label>文字回复（选填）<textarea maxlength="80" data-reply-key="${row.key}" data-reply-field="text" placeholder="可只选表情，也可填写文字回复">${escape(r.text)}</textarea></label><label class="reply-bubble-color">气泡底色<input type="color" value="${escape(r.background||'#ffffff')}" data-reply-key="${row.key}" data-reply-field="background"></label><div class="two"><label>第几秒弹出<input type="number" min="0" max="600" step="0.1" value="${escape(r.start)}" data-reply-key="${row.key}" data-reply-field="start"></label><label>显示多久（秒）<input type="number" min="0.1" max="600" step="0.1" value="${escape(r.duration)}" data-reply-key="${row.key}" data-reply-field="duration" ${r.hold?'disabled':''}></label></div><label class="checkbox-setting"><input type="checkbox" data-reply-key="${row.key}" data-reply-field="hold" ${r.hold?'checked':''}><span>${catchMode()&&!day?'随餐食保留至吞入':'出现后保留到片尾'}</span></label><p class="smallhint">按视频秒数安排，默认显示3秒；${multiple?'同一人后出现的评价替换前一条，静态图显示出现时间最晚的一条。':'导出图片展示所有开启的评价。'}${catchMode()&&!day?'接食视频中本餐气泡随餐食吞入结束，出现时间需在吞入前。':''}</p></div></section>`;
}
function replyMount(row){
 const [type,side,index]=row.key.split(':');
 if(type==='day'){const person=document.querySelector('#people-fields [data-profile="name"][data-side="'+side+'"]')?.closest('.shared-person');return catchMode()?person?.querySelector('.catch-daily-list'):person;}
 if(type==='event')return document.querySelector('#sequence-fields [data-sequence-id="'+side+'"]');
 return [...document.querySelectorAll('#fields .food')].find(host=>host.querySelector('[data-food="name"][data-side="'+side+'"][data-index="'+index+'"]'));
}
async function ensureReplyGrid(card){
 const group=card.querySelector('.reply-reactions');if(!group||group.dataset.ready==='true')return;
 if(card.palettePromise)return card.palettePromise;
 group.setAttribute('aria-busy','true');
 card.palettePromise=Promise.all(replyReactions.map(item=>loadImage(item.file))).then(()=>{
  if(!card.isConnected)return;
  for(const img of group.querySelectorAll('[data-reaction-src]'))img.src=imageUrl(img.dataset.reactionSrc);
  for(const button of group.querySelectorAll('button'))button.disabled=false;
  group.dataset.ready='true';
 }).catch(error=>{status('表情素材未准备完成，请再次点击选择表情重试。');throw error;}).finally(()=>{group.setAttribute('aria-busy','false');card.palettePromise=null;});
 return card.palettePromise;
}
function syncCatchDailyGroups(){
 if(!catchMode()){document.querySelectorAll('.catch-daily-group').forEach(group=>group.remove());return;}
 for(let side=0;side<2;side++){
  const person=document.querySelector('#people-fields [data-profile="name"][data-side="'+side+'"]')?.closest('.shared-person');if(!person)continue;
  let group=person.querySelector('.catch-daily-group');
  if(!group){group=document.createElement('section');group.className='catch-daily-group';group.dataset.catchDailySide=side;group.innerHTML='<div class="catch-daily-heading"><h4>全天评价</h4><span data-daily-count></span></div><p class="smallhint">每条独立设置出现秒数和显示多久；后出现的替换前一条，同秒按列表后一条。</p><div class="catch-daily-list"></div><p class="smallhint" data-daily-empty>暂无全天评价，可按需要添加。</p><button type="button" class="add-catch-daily" data-add-catch-daily="'+side+'">＋ 添加一条全天评价</button>';person.append(group);}
  const count=catchDailyReplyKeys(replyState,side).length;group.querySelector('[data-daily-count]').textContent=count+' 条';group.querySelector('[data-daily-empty]').hidden=count>0;
 }
}
function syncReplyEditor(){
 const panel=$('#reply-panel');if(!panel||!ready)return;syncCatchDailyGroups();
 panel.querySelector('.smallhint').textContent=category==='convert-meal'?'回复显示在热量换算中组件的对应一侧，双小卡保留餐食；全天评价在人物下编辑，单餐评价在对应餐食内编辑。':catchMode()?'全天评价按出现时间切换；时间重叠时新条替换旧条，到期后收起，不回到旧条。静态图显示每人出现时间最晚的一条已开启评价。':'单餐评价在对应餐食内编辑，全天评价在对应人物下编辑。拖动时间可查看气泡出现效果；静态图显示所有已开启评价。';
 const targets=replyTargets(),keys=new Set(targets.map(row=>row.key));panel.hidden=!targets.length;
 const force=replyUIKey==='';replyUIKey='inline';
 for(const card of document.querySelectorAll('.reply-card'))if(force||!keys.has(card.dataset.replyCard))card.remove();
 for(const row of targets){
  const mount=replyMount(row);if(!mount)continue;
  if(!mount.querySelector('[data-reply-card="'+row.key+'"]')){
   const slot=document.createElement('div');slot.innerHTML=replyCardHTML(row);const card=slot.firstElementChild;
   const insert=mount.querySelector('.insert-event');if(insert)insert.before(card);else mount.append(card);
  }
  const card=mount.querySelector('[data-reply-card="'+row.key+'"]');if(replyState[row.key]?.enabled)ensureReplyGrid(card).catch(()=>{});
 }
 $('#reply-error').textContent=currentReplyError();
 let plan;try{plan=videoModes?.previewPlan();}catch{}
 $('#reply-seek').disabled=!plan?.duration;$('#reply-seek').max=plan?.duration||10;
 $('#reply-seek-value').textContent=animationTime===null?(catchMode()?'静态图 · 每人时间最晚的全天评价':'静态图 · 全部已开启评价'):animationTime.toFixed(1)+' 秒';
}
$('main').addEventListener('input',event=>{
 const el=event.target,key=el.dataset.replyKey,field=el.dataset.replyField;if(!key||!field)return;
 const r=replyState[key]||=replyDefaults();r[field]=el.type==='checkbox'?el.checked:el.value;
 const card=el.closest('.reply-card');card.querySelector('[data-open-reactions]').setAttribute('aria-expanded',String(r.enabled));card.querySelector('[data-reply-settings]').hidden=!r.enabled;card.querySelector('[data-reply-field="duration"]').disabled=r.hold;
 stopFallPreview();videoModes?.invalidate();updateSaveState();render();
 document.dispatchEvent(new Event('material-layout-change'));
});
$('main').addEventListener('click',async event=>{
 const add=event.target.closest('[data-add-catch-daily]');
 if(add&&catchMode()){
  const side=Number(add.dataset.addCatchDaily);if(![0,1].includes(side))return;
  if(Object.keys(replyState).length>=1000){status('评价条目过多，请删除不用的条目后再添加。');return;}
  const prefix='day:'+side,keys=catchDailyReplyKeys(replyState,side);let key=prefix;
  if(keys.length){let id=1;while(Object.hasOwn(replyState,prefix+':'+id))id++;key=prefix+':'+id;}
  replyState[key]={...replyDefaults(),enabled:true};replyUIKey='';stopFallPreview();videoModes?.invalidate();updateSaveState();render();document.dispatchEvent(new Event('material-layout-change'));
  const card=document.querySelector('[data-reply-card="'+key+'"]');card?.scrollIntoView({block:'nearest'});card?.querySelector('textarea')?.focus({preventScroll:true});return;
 }
 const remove=event.target.closest('[data-remove-catch-daily]');
 if(remove&&catchMode()){
  const key=remove.dataset.removeCatchDaily;if(!/^day:[01](?::[1-9]\d*)?$/.test(key))return;
  delete replyState[key];replyUIKey='';stopFallPreview();videoModes?.invalidate();updateSaveState();render();document.dispatchEvent(new Event('material-layout-change'));return;
 }
 const entry=event.target.closest('[data-open-reactions]');
 if(entry){
  const key=entry.dataset.openReactions,r=replyState[key]||=replyDefaults();r.enabled=true;
  const card=entry.closest('.reply-card');card.querySelector('[data-reply-field="enabled"]').checked=true;card.querySelector('[data-reply-settings]').hidden=false;entry.setAttribute('aria-expanded','true');
  stopFallPreview();videoModes?.invalidate();updateSaveState();render();document.dispatchEvent(new Event('material-layout-change'));
  try{await ensureReplyGrid(card);}catch{return;}const group=card.querySelector('.reply-reactions');group.scrollIntoView({block:'nearest',behavior:'smooth'});group.querySelector('button')?.focus({preventScroll:true});return;
 }
 const button=event.target.closest('[data-reply-reaction]');if(!button)return;
 const key=button.dataset.replyKey,r=replyState[key]||=replyDefaults();
 r.reaction=r.reaction===button.dataset.replyReaction?'':button.dataset.replyReaction;
 button.closest('.reply-reactions').querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.replyReaction===r.reaction)));
 stopFallPreview();videoModes?.invalidate();updateSaveState();render();document.dispatchEvent(new Event('material-layout-change'));
});
$('#reply-seek').addEventListener('input',event=>{
 stopFallPreview();try{fallPlan=videoModes.plan();animationTime=Math.min(fallPlan.duration,Number(event.target.value));if(catchMode())$('#catch-preview').value='video';render();syncReplyEditor();}catch(error){status(error.message);}
});
function materialFriends(){return friendSlots.flatMap((slot,index)=>index===activeFriend?[{index,person:people[1]}]:slot?[{index,person:slot.people[1]}]:[]);}
function friendStripItems(){
 const items=materialFriends().map((row,position)=>({...row,x:14+position*66,y:78,width:56,height:68}));
 const next=friendSlots.findIndex((slot,index)=>index!==activeFriend&&!slot);
 if(next>=0)items.push({index:next,add:true,x:14+items.length*66,y:78,width:56,height:68});return items;
}
function drawFriendStrip(c){
 for(const item of friendStripItems()){
  const cx=item.x+28,cy=104;
  if(item.add){round(c,cx-21,cy-21,42,42,21,'#e1f0fc');text(c,'＋',cx,cy-19,31,'#539fd4','center');fitText(c,'添加好友',cx,131,60,10.5,'#171717','center');}
  else{
   if(item.index===activeFriend){c.save();c.strokeStyle='#09b7f3';c.lineWidth=2;c.beginPath();c.arc(cx,cy,24,0,Math.PI*2);c.stroke();c.restore();}
   avatar(c,item.person.avatar,cx-20,cy-20,40);fitText(c,item.person.name||'好友'+(item.index+1),cx,131,60,11,item.index===activeFriend?'#09a5dc':'#838383','center');
  }
 }
}
function syncFriendPicker(){
 const host=$('#friend-tabs'),overlay=$('#friend-switch-overlay');if(!host||!overlay)return;
 if(!catchMode()){host.hidden=true;overlay.hidden=true;host.replaceChildren();overlay.replaceChildren();delete host.dataset.signature;return;}
 const items=friendStripItems(),signature=JSON.stringify([activeFriend,items.map(item=>[item.index,item.add,item.person?.name,item.person?.avatar])]);
 if(host.dataset.signature!==signature){host.dataset.signature=signature;
  host.innerHTML=items.map(item=>`<button type="button" data-material-friend="${item.index}" aria-pressed="${!item.add&&item.index===activeFriend}" aria-label="${item.add?'添加好友':'切换好友：'+escape(item.person.name||'好友'+(item.index+1))}">${item.add?'<span class="friend-add">＋</span>':'<img src="'+escape(imageUrl(item.person.avatar))+'" alt="">'}<span>${item.add?'添加好友':escape(item.person.name||'好友'+(item.index+1))}</span></button>`).join('');
  overlay.innerHTML=items.map(item=>`<button type="button" data-material-friend="${item.index}" aria-pressed="${!item.add&&item.index===activeFriend}" aria-label="${item.add?'添加好友':'切换好友：'+escape(item.person.name||'好友'+(item.index+1))}"></button>`).join('');
 }
 const inCanvas=catchMode()&&$('#catch-show-friends').checked;
 host.hidden=inCanvas;overlay.hidden=!inCanvas;
 const logicalHeight=canvas.height/canvas.width*360;
 for(const [index,button] of [...overlay.children].entries()){
  const box=items[index];Object.assign(button.style,{left:box.x/360*100+'%',top:box.y/logicalHeight*100+'%',width:box.width/360*100+'%',height:box.height/logicalHeight*100+'%'});
 }
}
for(const host of [$('#friend-tabs'),$('#friend-switch-overlay')])host.addEventListener('click',event=>{
 const button=event.target.closest('[data-material-friend]');if(button)switchMaterialFriend(Number(button.dataset.materialFriend));
});
async function switchMaterialFriend(next){
 if(!catchMode()||!Number.isInteger(next)||next<0||next>4)return;
 if(next===activeFriend)return;
 if(busy||recording||exportingImage||draftTransition){syncFriendPicker();return;}
 if(invalidEditorInput()||currentReplyError()){syncFriendPicker();status('请先修正当前输入，再切换好友；当前内容已保留。');return;}
 stopFallPreview();const current=captureDraftState(false);
 const savedSlots=structuredClone(friendSlots);savedSlots[activeFriend]=current;
 let target=savedSlots[next]?structuredClone(savedSlots[next]):structuredClone(current);
 if(!savedSlots[next]){
  target.people[1].name='好友'+(next+1);target.replies={};
  target.video.config.events=[];target.video.initializedEvents=false;target.video.activeEvent=null;
 }
 // 本人身份共享，餐次及排版作为每位好友的作品分别保留。
  target.people[0]=structuredClone(people[0]);delete target.workspaces;normalizeCatchWorkspace(target);target.imageSync=structuredClone(imageSync);target.immersiveCategory='catch';target.workspaces=structuredClone({ordinary:ordinaryWorkspace,catch:null});target.rawInputs=target.rawInputs.filter(row=>!row.selector.startsWith('#people-fields '));target.friends={active:next,slots:savedSlots.map((slot,index)=>index===next?null:slot)};
 draftTransition=true;$('main').inert=true;updateSaveState();
 try{await applyDraftState(target);document.dispatchEvent(new Event('material-layout-change'));status('已切换至'+people[1].name+'，上一位好友的餐次和评价已保留在当前作品中。');}
 catch(error){status(error.message||'好友切换失败，原内容已保留');}
 finally{draftTransition=false;$('main').inert=false;updateSaveState();render();}
}

approvalTool=setupApprovalTool({$,escape,foodImage:'assets/饮食审批/原版审批示例餐图.png',avatar:people[0].avatar,imageOf:src=>images.get(src),readImage:readFile,processImage:async(file,kind,report=status)=>{let src=kind==='cutout'?await cutout(file,report):await readFile(file);const original=src;try{src=await makeSticker(images.get(src));await loadImage(src);return src;}finally{releaseImage(original);}},imageUploaded:syncUploadedImage,uploadSource:()=>category,release:releaseImage,status,busy:delta=>{busy+=delta;updateSaveState();},changed:()=>{stopFallPreview();updateSaveState();render();}});
videoModes=setupVideoModes({decoratePlan:(plan,events)=>extendReplyPlan(plan,replyEntries(plan,events)),$: $,escape,meals:mealData,food:()=>selectedFood,quantities:()=>conversion.quantities,hasConvert:()=>currentItems().some(i=>i.type==='convert'),isLinkedLayout:()=>layout==='convert-meal',catchOrder:catchDropOrder,catchStyle:catchChronologicalStyle,catchRole:side=>$('#catch-role-'+side).value,imageSrc:src=>images.get(src)?.src||src,release:releaseImage,stop:stopFallPreview,status,exampleSalmon:{name:'午餐',kcal:56,img:asset('1:1227','img6'),preset:'salmon'},exampleMilkTea:{name:'奶茶',kcal:26,img:asset('1:1227','img5'),preset:'latte'},
 setJob:setImageJob,renderJobs:renderImageJobs,previewMeal:(side,index)=>{selectItem('meal-'+side);videoModes.previewStep(index);},displayChanged:()=>render(),previewStep:index=>{stopFallPreview();try{fallPlan=videoModes.plan();const step=fallPlan.steps.find((item,planIndex)=>(item.sourceIndex??planIndex)===index);if(!step)return;animationTime=catchMode()?step.start:step.end-.001;render();status('正在预览第'+(index+1)+'餐：'+step.after.clock+'；播放与视频下载仍从第一餐开始。');}catch(error){fallPlan=null;status(error.message);}},
 changed:()=>{stopFallPreview();updateSaveState();render();},busy:delta=>{busy+=delta;updateSaveState();},
 isReplay:replayMode,isReceipt:receiptMode,isCatch:catchMode,
 useLinkedLayout:()=>{category=layout='convert-meal';drag=null;selectedId='convert';template='convert';editFields();syncSelection();},
  processImage:async(file,kind,report=status)=>{let src=kind==='cutout'?await cutout(file,report):await readFile(file);if(kind!=='cutout')return src;const original=src;try{src=await makeSticker(images.get(src));await loadImage(src);return src;}finally{releaseImage(original);}},imageUploaded:syncUploadedImage,uploadSource:()=>category
});
updateSaveState();
try{
 materialManifest=await fetch(staticAssetURL('素材清单.json')).then(r=>r.json());knownMaterialAssets=new Set([...materialManifest.map(item=>'assets/'+item.file),...dockIcons]);
 await Promise.all([loadWidgetFonts(),ensureCategoryResources(standaloneCatchMode?'catch':'meal')]);
 if(standaloneCatchMode){
  category='catch';$('#replay-time-scope').value='single';
  const categorySection=$('#templates').closest('.setup-section'),title=categorySection?.querySelector('h3');
  if(title)title.textContent='1 · 双人记账（一个时间 · 真实顺序）';
  if(categorySection&&!categorySection.querySelector('.standalone-intro')){
   const intro=document.createElement('p');intro.className='standalone-intro';intro.innerHTML='<strong>独立源文件版：</strong>每个时间点可同时设置本人和好友是否消费，消费物品会按真实时间顺序从钱袋、房子或出行资产中出现。原版手机预览、草稿箱、图片与 MP4 导出链路均保留。';categorySection.append(intro);
  }
  updateReplayMode(timelineMode());videoModes.refreshCategory();
 }
 ready=true;syncImageSyncControls();setupPeopleSettings();editFields();syncSelection();updateSaveState();render();status(standaloneCatchMode?'双人记账独立版已就绪 · 当前固定为一个时间（真实顺序）。':'图片在当前设备处理 · 修改后点击导出即可。');
 if(standaloneCatchMode){await ensureCatchImages();catchWorkspace=captureDraftState(false);}else ordinaryWorkspace=captureDraftState(false);
 drafts=setupDraftBox({$,capture:captureDraftState,apply:applyDraftState,preload:preloadDraftState,release:releaseImage,validate:validateDraftState,category:()=>category,categoryLabel:draftCategoryLabel,thumbnail:draftThumbnail,blocked:()=>busy>0||recording||exportingImage||draftTransition,lock:locked=>{draftTransition=locked;$('main').inert=locked;$('main').setAttribute('aria-busy',String(locked));for(const el of document.querySelectorAll('#draft-open-box,#draft-exit-edit,#draft-box button,#draft-import'))el.disabled=locked;updateSaveState();},status,download:downloadBlob});
 busy++;updateSaveState();try{await drafts.init();}finally{busy--;updateSaveState();}
}catch(e){$('#save').disabled=true;$('#save').textContent='素材加载失败';$('#save').classList.remove('is-busy');status('设计素材尚未加载完整，请检查素材文件后刷新。');console.error(e);}
