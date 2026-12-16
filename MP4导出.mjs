// 编码组件随 HTML 内置，兼容路径逐帧生成 H.264，不依赖录屏或联网转码。
export function hasSoftwareMp4(){
 return typeof globalThis.WebAssembly==='object'&&(typeof globalThis.HME?.createH264MP4Encoder==='function'||typeof globalThis.ensureBundledVideo==='function');
}
export function compatibleVideoSize(width,height){
 const scale=Math.min(1,1080/width,1920/height);
 return {width:Math.max(2,Math.round(width*scale/2)*2),height:Math.max(2,Math.round(height*scale/2)*2)};
}
function checkVideoTask(signal,hidden=false){
 if(signal?.aborted)throw Object.assign(Error('已取消视频生成，可重新制作'),{code:'VIDEO_CANCELLED'});
 if(hidden||globalThis.document?.hidden)throw Object.assign(Error('页面切到后台，已停止生成；请保持页面可见后重试'),{code:'VIDEO_BACKGROUND'});
}
export async function validateMp4(blob){
 // MP4 容器和 H.264 视频轨必须同时存在，不能把 WebM 换个后缀交付。
 const header=new Uint8Array(await blob.slice(0,32).arrayBuffer());
 if(String.fromCharCode(...header.slice(4,8))!=='ftyp')throw Object.assign(Error('视频未生成有效的 MP4 文件，请重试'),{code:'ENCODER_FAILURE'});
 const head=new Uint8Array(await blob.slice(0,1048576).arrayBuffer());
 const tail=blob.size>1048576?new Uint8Array(await blob.slice(-1048576).arrayBuffer()):head;
 const hasAvc=bytes=>bytes.some((n,i)=>n===97&&bytes[i+1]===118&&bytes[i+2]===99&&bytes[i+3]===49);
 if(!hasAvc(head)&&!hasAvc(tail))throw Object.assign(Error('当前编码不支持兼容的 H.264 视频，正在改用内置 MP4 编码'),{code:'ENCODER_FAILURE'});
 return blob;
}
export async function recordSoftwareMp4(surface,drawFrame,duration,{signal,onProgress=()=>{}}={}){
 checkVideoTask(signal);if(typeof globalThis.ensureBundledVideo==='function')await globalThis.ensureBundledVideo();checkVideoTask(signal);
 if(!hasSoftwareMp4())throw Error('此浏览器无法生成 MP4，请使用新版 Chrome、Edge 或 Safari 打开 HTML');
 let encoder,initialized=false,finalized=false,hidden=false;
 const size=compatibleVideoSize(surface.width,surface.height);
 const encodingSurface=size.width===surface.width&&size.height===surface.height?surface:document.createElement('canvas');
 if(encodingSurface!==surface){encodingSurface.width=size.width;encodingSurface.height=size.height;}
 const visibility=()=>{if(document.hidden)hidden=true;};
 document.addEventListener('visibilitychange',visibility);
 try{
  encoder=await globalThis.HME.createH264MP4Encoder();checkVideoTask(signal,hidden);
  encoder.width=size.width;encoder.height=size.height;encoder.frameRate=30;
  encoder.speed=10;encoder.quantizationParameter=22;encoder.groupOfPictures=15;
  encoder.initialize();initialized=true;checkVideoTask(signal,hidden);
  const g=encodingSurface.getContext('2d',{willReadFrequently:true}),frames=Math.max(1,Math.ceil(duration*encoder.frameRate));
  for(let i=0;i<frames;i++){
   checkVideoTask(signal,hidden);
   drawFrame(i/encoder.frameRate);
   if(encodingSurface!==surface){
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    g.drawImage(surface,0,0,size.width,size.height);
   }
   encoder.addFrameRgba(g.getImageData(0,0,size.width,size.height).data);
   onProgress((i+1)/frames*.99);
   // 每帧让界面处理进度、取消和后台事件；处理慢时延长制作时间，不丢动画帧。
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  checkVideoTask(signal,hidden);encoder.finalize();finalized=true;
  const blob=new Blob([encoder.FS.readFile(encoder.outputFilename)],{type:'video/mp4'});
  await validateMp4(blob);checkVideoTask(signal,hidden);onProgress(1);
  return {blob,extension:'mp4',...size,frameRate:30,duration:frames/30,frames};
 }finally{
  document.removeEventListener('visibilitychange',visibility);
  if(encoder){
   // 此组件 initialize 后必须 finalize 才能 delete；取消时也要关闭未完成的封装。
   if(initialized&&!finalized){try{encoder.finalize();finalized=true;}catch{}}
   try{encoder.FS.unlink(encoder.outputFilename);}catch{}
   if(!initialized||finalized){try{encoder.delete();}catch{}}
  }
  if(encodingSurface!==surface)encodingSurface.width=encodingSurface.height=0;
 }
}
