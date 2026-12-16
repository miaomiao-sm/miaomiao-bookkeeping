// 每份作品只保留最新状态；草稿与缩略图在同一事务更新。
function draftErrorMessage(error){
 if(error?.name==='QuotaExceededError')return '本机存储空间不足';
 if(['SecurityError','NotAllowedError'].includes(error?.name))return '当前浏览器不允许本地保存';
 if(error?.name==='SyntaxError')return '草稿文件格式无效，请选择工具导出的草稿文件';
 const message=String(error?.message||'');return /[\u3400-\u9fff]/.test(message)?message:'浏览器未能完成此操作，请重试或导出草稿备份';
}
export function openDraftDatabase(){
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(Error('当前浏览器不支持本地草稿保存'));return;}
  const request=indexedDB.open('chafanla-widget-drafts-replies-v1',1);
  request.onupgradeneeded=()=>{const db=request.result;for(const name of ['drafts','cards','meta'])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:name==='meta'?'key':'id'});};
  request.onerror=()=>reject(request.error||Error('无法打开本地草稿箱'));
  request.onblocked=()=>reject(Error('请关闭其他工具页面后重试草稿保存'));
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};
 });
}
function draftRead(db,store,key){return new Promise((resolve,reject)=>{const tx=db.transaction(store),q=key===undefined?tx.objectStore(store).getAll():tx.objectStore(store).get(key);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});}
function draftPut(db,record,expectedVersion){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['drafts','cards','meta'],'readwrite');let problem=null,result=null;
  const store=tx.objectStore('drafts'),q=store.get(record.id);
  q.onsuccess=()=>{
   try{
   if((q.result?.version||0)!==expectedVersion){problem=Error('另一页面已修改此草稿，请先导出当前草稿备份，再重新打开');tx.abort();return;}
   result={...record,version:expectedVersion+1};store.put(result);
   const {id,name,category,updatedAt,createdAt,thumbnail}=result;tx.objectStore('cards').put({id,name,category,updatedAt,createdAt,thumbnail});
   tx.objectStore('meta').put({key:'active',id});
   }catch(error){problem=error;try{tx.abort();}catch{}}
  };
  tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=()=>reject(problem||tx.error||Error('本地保存失败'));
 });
}
function draftDelete(db,id){return new Promise((resolve,reject)=>{const tx=db.transaction(['drafts','cards','meta'],'readwrite');tx.objectStore('drafts').delete(id);tx.objectStore('cards').delete(id);const q=tx.objectStore('meta').get('active');q.onsuccess=()=>{if(q.result?.id===id)tx.objectStore('meta').put({key:'active',id:null});};tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error('删除失败'));});}
const draftId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const draftClone=value=>structuredClone(value);
async function draftPack(state,cache){
 const assets={},tokens=new Map();
 async function walk(value,key=''){
  if(['img','avatar','wallpaper','catchGrowthBackground','original','cutout'].includes(key)&&typeof value==='string'&&(value.startsWith('blob:')||value.startsWith('data:'))){
   if(tokens.has(value))return tokens.get(value);
   const token='draft-image:'+tokens.size;tokens.set(value,token);
   let blob=cache.get(value);if(!blob){const response=await fetch(value);if(!response.ok)throw Error('图片读取失败，草稿尚未保存');blob=await response.blob();cache.set(value,blob);}
   if(!blob.type.startsWith('image/'))throw Error('草稿图片格式无效');assets[token]=blob;return token;
  }
  if(Array.isArray(value))return await Promise.all(value.map(item=>walk(item)));
  if(value&&typeof value==='object'){const result={};for(const k of Object.keys(value)){if(['__proto__','prototype','constructor'].includes(k))throw Error('草稿含无效字段');result[k]=await walk(value[k],k);}return result;}
  return value;
 }
 return {state:await walk(state),assets};
}
async function draftHydrate(record,api){
 const urls=[];
 try{
  const mapped=new Map();
  async function walk(value,key=''){
   if(['img','avatar','wallpaper','catchGrowthBackground','original','cutout'].includes(key)&&typeof value==='string'&&value.startsWith('draft-image:')){
    if(mapped.has(value))return mapped.get(value);
    const blob=record.assets?.[value];if(!(blob instanceof Blob)||!blob.type.startsWith('image/'))throw Error('草稿缺少图片，未替换当前内容');
    const url=URL.createObjectURL(blob);mapped.set(value,url);urls.push(url);return url;
   }
   if(Array.isArray(value))return await Promise.all(value.map(item=>walk(item)));
   if(value&&typeof value==='object'){const result={};for(const k of Object.keys(value)){if(['__proto__','prototype','constructor'].includes(k))throw Error('草稿含无效字段');result[k]=await walk(value[k],k);}return result;}
   return value;
  }
  const state=await walk(record.state);api.validate(state);return {state,urls};
 }catch(error){urls.forEach(url=>api.release?api.release(url):URL.revokeObjectURL(url));throw error;}
}
export function setupDraftBox(api){
 const $=api.$,dialog=$('#draft-box'),note=$('#draft-save-state'),list=$('#draft-list');
 let db=null,editing=null,lastFresh=null,prepared=null,lastFailed=null,revision=0,exportedRevision=0,transition=false,suspended=true,initial=null;
 const blobCache=new Map();
 const label=(text,phase='')=>{note.textContent=text;note.dataset.phase=phase;$('#draft-retry').hidden=phase!=='error'||!lastFailed;};
 const canAct=()=>{if(transition||api.blocked()){api.status('图片或视频正在处理中，请稍后再操作草稿');return false;}return true;};
 const hasChanges=()=>revision!==exportedRevision;
 function syncEditingUI(){const button=$('#draft-exit-edit');button.hidden=!editing;button.title=editing?'正在编辑：'+editing.name:'';}
 const allowReplace=()=>!hasChanges()||confirm('当前内容尚未留档，切换会丢弃未保存的修改。是否继续？');
 const safeName=value=>String(value).trim().replace(/[<>:"/\\|?*]/g,'_').slice(0,60)||'素材';
 const defaultName=()=>api.categoryLabel(api.category())+' '+new Date().toLocaleString('zh-CN',{hour12:false});
 function markDirty(){if(!suspended&&!transition)revision++;}
 function contentKey(state,kind){
  const key=draftClone(state);delete key.rawInputs;delete key.selectedId;delete key.template;delete key.replaySelected;
  delete key.controls["catch-preview"];delete key.video.activeEvent;delete key.controls.exportTarget;delete key.controls.videoTarget;
  const scope=kind==='video'?state.controls.videoTarget:state.controls.exportTarget;
  const component=scope==='widget'?(kind==='video'?'convert':state.selectedId):null;
  return JSON.stringify({scope,component,state:key});
 }
 async function locked(action){if(!canAct())return;transition=true;api.lock(true);try{await action();}catch(error){label(draftErrorMessage(error),'error');api.status(draftErrorMessage(error));}finally{transition=false;api.lock(false);}}
 async function apply(record,loaded=null){
  const value=loaded||await draftHydrate(record,api);
  try{suspended=true;await api.apply(value.state);editing=record;lastFresh=null;prepared=null;lastFailed=null;revision=0;exportedRevision=0;blobCache.clear();syncEditingUI();label('修改后导出会更新原草稿。');}
  catch(error){value.urls.forEach(url=>api.release?api.release(url):URL.revokeObjectURL(url));throw error;}finally{suspended=false;}
 }
 async function resetToInitial(message){
  suspended=true;
  try{await api.apply(draftClone(initial));editing=null;lastFresh=null;prepared=null;lastFailed=null;revision=0;exportedRevision=0;blobCache.clear();syncEditingUI();label(message);}
  finally{suspended=false;}
 }
 async function beginExport(kind='image'){
  const state=api.capture(),key=contentKey(state,kind);
  const identity=editing||(lastFresh?.key===key?lastFresh.record:prepared?.key===key?prepared.identity:{id:draftId(),name:defaultName(),createdAt:Date.now(),version:0});
  const ticket={identity,key,state,revision,category:api.category(),thumbnail:null};prepared={key,identity};
  try{Object.assign(ticket,await draftPack(state,blobCache));}catch(error){ticket.problem=error;}
  return ticket;
 }
 async function afterExport(ticket,preview=null){
  if(!ticket)return false;
  try{
   if(ticket.problem){Object.assign(ticket,await draftPack(ticket.state,blobCache));delete ticket.problem;}
   ticket.thumbnail=ticket.thumbnail||api.thumbnail(preview);
   if(!db)db=await openDraftDatabase();
   const record=await draftPut(db,{...ticket.identity,state:ticket.state,assets:ticket.assets,category:ticket.category,thumbnail:ticket.thumbnail||api.thumbnail(),updatedAt:Date.now()},ticket.identity.version||0);
   if(editing?.id===record.id)editing=record;else lastFresh={key:ticket.key,record};
   prepared={key:ticket.key,identity:record};exportedRevision=ticket.revision;lastFailed=null;blobCache.clear();
   label('导出后已保存到草稿箱。','saved');return true;
  }catch(error){lastFailed=ticket;label('素材已导出，草稿保存失败：'+draftErrorMessage(error)+'。可重试或导出当前内容备份。','error');return false;}
 }
 async function refreshList(){
  list.replaceChildren();if(!db){const p=document.createElement('p');p.textContent='当前浏览器无法保存本地草稿，可导出当前内容备份。';list.append(p);return;}
  const cards=(await draftRead(db,'cards')).sort((a,b)=>b.updatedAt-a.updatedAt);
  if(!cards.length){const p=document.createElement('p');p.textContent='还没有草稿，成功导出素材后会自动保存在这里。';list.append(p);}
  for(const card of cards){
   const row=document.createElement('article');row.className='draft-card';row.dataset.draftId=card.id;
   const image=document.createElement('img');if(card.thumbnail)image.src=card.thumbnail;image.alt=card.thumbnail?'草稿预览':'暂无预览图';
   const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('p');title.textContent=card.name;
   meta.textContent=api.categoryLabel(card.category)+' · '+new Date(card.updatedAt).toLocaleString('zh-CN',{hour12:false})+' · 编号 '+card.id.slice(-6);info.append(title,meta);
   const actions=document.createElement('div');actions.className='draft-card-actions';
   for(const [action,text] of [['open','继续编辑'],['delete','删除']]){const button=document.createElement('button');button.type='button';button.dataset.draftAction=action;button.textContent=text;actions.append(button);}
   info.append(actions);row.append(image,info);list.append(row);
  }
 }
 async function exportBackup(){
  try{
   const packed=await draftPack(api.capture(),blobCache),assets={};
   for(const [key,blob] of Object.entries(packed.assets))assets[key]=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('图片备份失败'));reader.readAsDataURL(blob);});
   const data={format:'chafanla-draft',version:1,name:editing?.name||lastFresh?.record.name||defaultName(),state:packed.state,assets};
   const file=new Blob([JSON.stringify(data)],{type:'application/json'});if(file.size>250*1024*1024)throw Error('草稿图片较多，超过备份大小上限；当前页面内容不会被替换');
   api.download(file,safeName(data.name)+'.草稿.json');api.status('已导出可编辑备份，可在另一设备的草稿箱中导入。');
  }catch(error){api.status(draftErrorMessage(error));}
 }
 $('#draft-open-box').addEventListener('click',async()=>{if(!canAct())return;try{await refreshList();}catch(error){list.textContent='草稿读取失败，请重试或导出当前内容备份。';label(draftErrorMessage(error),'error');}dialog.showModal();});
 $('#draft-close').addEventListener('click',()=>dialog.close());$('#draft-export').addEventListener('click',()=>locked(exportBackup));
 $('#draft-exit-edit').addEventListener('click',()=>locked(async()=>{
  if(!editing)return;
  if(hasChanges()&&!confirm('当前修改尚未导出保存，退出后不会保留这些修改。是否退出草稿编辑？'))return;
  await resetToInitial('已退出草稿编辑，当前为新制作。');
  if(dialog.open)dialog.close();api.status('已退出草稿编辑，可以制作新素材；原草稿保留在草稿箱。');
 }));
 $('#draft-retry').addEventListener('click',()=>locked(async()=>{if(!lastFailed)return;if(await afterExport(lastFailed)){await refreshList();api.status('已补存到草稿箱。');}}));
 list.addEventListener('click',event=>{
  const button=event.target.closest('[data-draft-action]'),row=button?.closest('[data-draft-id]');if(!row)return;
  locked(async()=>{
   const record=await draftRead(db,'drafts',row.dataset.draftId);if(!record)throw Error('草稿已被删除，请重新打开草稿箱');
   if(button.dataset.draftAction==='delete'){
    if(!confirm('删除这份草稿？已导出的图片、视频不会删除。'))return;
    await draftDelete(db,record.id);
    if(lastFresh?.record.id===record.id){lastFresh=null;prepared=null;}
    if(editing?.id===record.id)await resetToInitial('草稿已删除。');
    await refreshList();return;
   }
   if(!allowReplace())return;await apply(record);dialog.close();api.status('已打开「'+record.name+'」，修改后导出会更新这一条草稿。');
  });
 });
 $('#draft-import').addEventListener('change',async event=>{
  const input=event.target,file=input.files?.[0];if(!file)return;
  await locked(async()=>{
   if(file.size>250*1024*1024)throw Error('草稿文件过大，请检查文件');
   const data=JSON.parse(await file.text());if(data.format!=='chafanla-draft'||data.version!==1)throw Error('不是支持的草稿文件');
   const assets={};for(const [key,url] of Object.entries(data.assets||{})){
    if(!/^draft-image:\d+$/.test(key)||typeof url!=='string'||!/^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(url))throw Error('草稿图片格式无效');assets[key]=await (await fetch(url)).blob();
   }
   const record={id:draftId(),name:String(data.name||'导入的草稿').slice(0,60),createdAt:Date.now(),updatedAt:Date.now(),version:0,state:data.state,assets};
   const check=await draftHydrate(record,api);let applied=false;
   try{
    await api.preload(check.state);if(!allowReplace())return;
    if(!db)db=await openDraftDatabase();
    const stored=await draftPut(db,{...record,category:record.state.category,thumbnail:''},0);
    await apply(stored,check);applied=true;
    try{editing=await draftPut(db,{...stored,thumbnail:api.thumbnail()},stored.version);}catch{label('草稿内容已导入，预览图稍后导出时更新。');}
    dialog.close();api.status('已导入草稿，继续修改后导出会更新这一条。');
   }finally{if(!applied)check.urls.forEach(url=>api.release?api.release(url):URL.revokeObjectURL(url));}
  });input.value='';
 });
 document.addEventListener('input',event=>{if(event.target.id!=='catch-preview'&&(event.target.closest('main')||event.target.closest('.desktop-export-options')||event.target.id==='exportTarget'))markDirty();});
 document.addEventListener('change',event=>{if(event.target.id!=='catch-preview'&&(event.target.closest('main')||event.target.closest('.desktop-export-options')||event.target.id==='exportTarget'))markDirty();});
 document.addEventListener('click',event=>{if(event.target.closest('[data-insert-event],[data-remove-event],[data-remove-stage],#add-event,#add-stage'))markDirty();});
 let phoneGesture=null;
 const phoneEditKey=()=>{const state=api.capture();state.controls.exportTarget='phone';state.controls.videoTarget='phone';return contentKey(state,'image');};
 document.addEventListener('pointerdown',event=>{if(event.target.closest('#phone')&&!suspended&&!transition&&!api.blocked())phoneGesture=phoneEditKey();},true);
 document.addEventListener('pointerup',event=>{if(phoneGesture!==null&&event.target.closest('#phone')){const before=phoneGesture;phoneGesture=null;if(before!==phoneEditKey())markDirty();}});
 document.addEventListener('pointercancel',()=>{phoneGesture=null;});
 document.addEventListener('material-layout-change',markDirty);
 window.addEventListener('beforeunload',event=>{if(hasChanges()){event.preventDefault();event.returnValue='';}});
 return {
  beginExport,afterExport,
  fileLabel:ticket=>ticket?safeName(ticket.identity.name)+'_'+ticket.identity.id.slice(-6)+'_':'',
  async init(){initial=draftClone(api.capture());api.lock(true);try{db=await openDraftDatabase();label('成功导出素材后会自动保存在这里。');}catch(error){label('本地草稿不可用：'+draftErrorMessage(error)+'，可导出当前内容备份。','error');}finally{suspended=false;api.lock(false);}}
 };
}
