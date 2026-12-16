// 大资源留在惰性数据块中，只有真正使用时才解码为共享的短 Blob URL。
export function createEmbeddedAssetStore(index){
 if(!index||typeof index!=='object'||Array.isArray(index))throw new TypeError('离线素材索引无效');
 const urls=new Map();
 const owns=key=>typeof key==='string'&&Object.prototype.hasOwnProperty.call(index,key);
 const resolve=key=>{
  if(!owns(key))return undefined;
  const entry=index[key];
  if(!entry||typeof entry.id!=='string'||!entry.id)throw Error('离线素材索引无效');
  if(urls.has(entry.id))return urls.get(entry.id);
  const block=document.getElementById(entry.id);
  if(!block)throw Object.assign(Error('内置素材读取失败，请重新打开文件后重试'),{asset:key});
  let url;
  try{
   const binary=globalThis.atob(block.textContent||''),bytes=new Uint8Array(binary.length);
   for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
   url=URL.createObjectURL(new Blob([bytes],{type:entry.mime||'application/octet-stream'}));
  }catch(cause){throw Object.assign(Error('内置素材读取失败，请重新打开文件后重试'),{asset:key,cause});}
  // 先缓存，再释放原数据块；同一 id 的其他路径继续复用这个 URL。
  urls.set(entry.id,url);
  block.textContent='';block.remove();
  return url;
 };
 return new Proxy(Object.create(null),{
  get(_target,key){return resolve(key);},
  has(_target,key){return owns(key);},
  ownKeys(){return Reflect.ownKeys(index);},
  getOwnPropertyDescriptor(_target,key){
   if(!owns(key))return undefined;
   return {configurable:true,enumerable:true,get:()=>resolve(key)};
  }
 });
}

function yieldEmbeddedVideoPaint(){
 return new Promise(resolve=>{
  let complete=false;
  const done=()=>{if(complete)return;complete=true;clearTimeout(fallback);resolve();};
  // 后台页面的 requestAnimationFrame 可能暂停，定时器保证加载器不会挂住。
  const fallback=setTimeout(done,50);
  if(typeof globalThis.requestAnimationFrame==='function'&&!document.hidden)requestAnimationFrame(()=>setTimeout(done,0));
  else setTimeout(done,0);
 });
}

async function embeddedVideoBlock(id){
 let block=document.getElementById(id);
 if(!block&&document.readyState==='loading'){
  await new Promise(resolve=>{
   if(document.readyState!=='loading'){resolve();return;}
   document.addEventListener('DOMContentLoaded',resolve,{once:true});
  });
  block=document.getElementById(id);
 }
 if(!block)throw Error('内置视频组件读取失败，请重新打开文件后重试');
 return block;
}

export function setupEmbeddedVideo(descriptors){
 if(!Array.isArray(descriptors)||descriptors.some(entry=>!entry||typeof entry.id!=='string'||!entry.id||typeof entry.ready!=='function'))throw new TypeError('离线视频组件索引无效');
 const entries=[...descriptors];let pending=null;
 const load=()=>{
  if(pending)return pending;
  pending=(async()=>{
   await yieldEmbeddedVideoPaint();
   for(const entry of entries){
    if(entry.ready()){const unused=document.getElementById(entry.id);if(unused){unused.textContent='';unused.remove();}continue;}
    const block=await embeddedVideoBlock(entry.id),script=document.createElement('script');
    script.type='text/javascript';script.async=false;script.textContent=block.textContent||'';
    let executionError=null,executing=false;
    const observe=event=>{if(executing&&!executionError)executionError=event.error||Error(event.message||'视频组件执行失败');};
    globalThis.addEventListener('error',observe);
    try{
     const host=document.head||document.body||document.documentElement;
     if(!host)throw Error('页面尚未准备完成');
     executing=true;host.appendChild(script);executing=false;
     if(executionError)throw executionError;
     if(!entry.ready())throw Error('视频组件未就绪');
     block.textContent='';block.remove();
    }catch(cause){throw Object.assign(Error('内置视频组件加载失败，请重试'),{cause});}
    finally{
     executing=false;globalThis.removeEventListener('error',observe);
     script.textContent='';script.remove();
    }
   }
  })().catch(error=>{pending=null;throw error;});
  return pending;
 };
 globalThis.ensureBundledVideo=load;
 return load;
}

function externalVideoScript(entry,attempt){
 return new Promise((resolve,reject)=>{
  if(entry.ready()){resolve();return;}
  const bases=globalThis.staticAssetBases?.length?globalThis.staticAssetBases:[globalThis.staticAssetBase||document.baseURI],script=document.createElement('script'),url=new URL(entry.src,bases[attempt%bases.length]);
  if(attempt)url.searchParams.set('retry',String(attempt));
  script.type='text/javascript';script.async=false;script.src=url.href;
  let settled=false;
  const finish=error=>{
   if(settled)return;
   settled=true;clearTimeout(timeout);script.onload=script.onerror=null;script.remove();
   if(error)reject(error);else resolve();
  };
  const timeout=setTimeout(()=>finish(Error('视频组件加载超时')),60000);
  script.onload=()=>finish(entry.ready()?null:Error('视频组件未就绪'));
  script.onerror=()=>finish(Error('视频组件下载失败'));
  (document.head||document.body||document.documentElement).appendChild(script);
 });
}

export function setupExternalVideo(descriptors){
 if(typeof globalThis.ensureBundledVideo==='function')return globalThis.ensureBundledVideo;
 if(!Array.isArray(descriptors)||descriptors.some(entry=>!entry||typeof entry.src!=='string'||!entry.src||typeof entry.ready!=='function'))throw new TypeError('在线视频组件索引无效');
 const entries=[...descriptors];let pending=null;
 const load=()=>{
  if(pending)return pending;
  pending=(async()=>{
   for(const entry of entries){
    if(entry.ready())continue;
    let failure=null;
    for(let attempt=0;attempt<3&&!entry.ready();attempt++){
     try{await externalVideoScript(entry,attempt);}
     catch(error){failure=error;if(attempt<2)await new Promise(resolve=>setTimeout(resolve,300*2**attempt));}
    }
    if(!entry.ready())throw Object.assign(Error('视频组件加载失败，请检查网络后重试'),{cause:failure});
   }
  })().catch(error=>{pending=null;throw error;});
  return pending;
 };
 globalThis.ensureBundledVideo=load;
 return load;
}
