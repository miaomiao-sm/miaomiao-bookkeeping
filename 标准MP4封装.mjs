// 浏览器原生录制可能产出 mvhd 时长为0的分段MP4；下载前统一为普通MP4。
function mp4Error(message){return Object.assign(Error(message),{code:'ENCODER_FAILURE'});}
export async function inspectMobileMp4(blob,{expectedFrameRate,expectedSamples,expectedKeyframes}={}){
 const bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer);
 const type=p=>String.fromCharCode(...bytes.subarray(p,p+4));
 function boxes(start,end){
  const result=[];let p=start;
  while(p<end){
   if(p+8>end)throw mp4Error('MP4文件不完整，请重新生成');
   let size=view.getUint32(p),header=8;
   if(size===1){if(p+16>end)throw mp4Error('MP4索引不完整');size=view.getUint32(p+8)*4294967296+view.getUint32(p+12);header=16;}
   if(size===0)size=end-p;
   if(size<header||p+size>end)throw mp4Error('MP4文件不完整，请重新生成');
   result.push({type:type(p+4),start:p,data:p+header,end:p+size});p+=size;
  }
  return result;
 }
 const top=boxes(0,bytes.length),moov=top.find(b=>b.type==='moov'),mdat=top.find(b=>b.type==='mdat');
 if(top[0]?.type!=='ftyp'||!moov||!mdat||mdat.end<=mdat.data||top.some(b=>b.type==='moof')||moov.start>mdat.start)throw mp4Error('视频尚未完成标准MP4封装，请重新生成');
 const movie=boxes(moov.data,moov.end),mvhd=movie.find(b=>b.type==='mvhd');
 if(!mvhd||movie.some(b=>b.type==='mvex'))throw mp4Error('MP4总时长信息缺失');
 const p=mvhd.data+(bytes[mvhd.data]===1?20:12),timeScale=view.getUint32(p);
 const ticks=bytes[mvhd.data]===1?view.getUint32(p+4)*4294967296+view.getUint32(p+8):view.getUint32(p+4);
 if(!timeScale||!ticks)throw mp4Error('MP4总时长无效，请重新生成');
 const tracks=[];
 function scan(children,track){for(const b of children){
  if(b.type==='trak'){
   const next={samples:0,avc:false,scale:0,timing:[],syncSamples:null};tracks.push(next);scan(boxes(b.data,b.end),next);
  }else if(['mdia','minf','stbl'].includes(b.type))scan(boxes(b.data,b.end),track);
  if(!track)continue;
  if(b.type==='stsz')track.samples=view.getUint32(b.data+8);
  if(b.type==='stsd')track.avc=boxes(b.data+8,b.end).some(entry=>entry.type==='avc1');
  if(b.type==='mdhd')track.scale=view.getUint32(b.data+(bytes[b.data]===1?20:12));
  if(b.type==='stss'){
   const count=view.getUint32(b.data+4);
   if(b.data+8+count*4>b.end)throw mp4Error('MP4关键帧索引不完整');
   track.syncSamples=Array.from({length:count},(_,index)=>view.getUint32(b.data+8+index*4));
  }
  if(b.type==='stts'){
   const entries=view.getUint32(b.data+4);
   if(b.data+8+entries*8>b.end)throw mp4Error('MP4帧时间表不完整');
   for(let index=0;index<entries;index++)track.timing.push({count:view.getUint32(b.data+8+index*8),delta:view.getUint32(b.data+12+index*8)});
  }
 }}
 scan(movie,null);
 const video=tracks.find(track=>track.avc);
 if(!video?.samples||!video.scale||!video.timing.length)throw mp4Error('MP4没有完整的H.264视频索引，请重新生成');
 const delta=video.timing[0].delta;
 const constantFrameRate=delta>0&&video.timing.every(entry=>entry.delta===delta&&entry.count>0);
 const frameRate=constantFrameRate?video.scale/delta:null;
 const duration=ticks/timeScale;
 if(expectedFrameRate!==undefined){
  const indexedSamples=video.timing.reduce((sum,entry)=>sum+entry.count,0);
  if(frameRate!==expectedFrameRate||indexedSamples!==video.samples||Math.abs(duration-video.samples/expectedFrameRate)>1/timeScale+.00001){
   throw mp4Error('MP4帧时间表校验失败，请重新生成');
  }
 }
 if(expectedSamples!==undefined&&video.samples!==expectedSamples)throw mp4Error('MP4帧数不完整，请重新生成');
 const keyframes=video.syncSamples??Array.from({length:video.samples},(_,index)=>index+1);
 if(expectedKeyframes&&(keyframes.length!==expectedKeyframes.length||keyframes.some((value,index)=>value!==expectedKeyframes[index]))){
  throw mp4Error('MP4关键帧索引校验失败，请重新生成');
 }
 return {duration,samples:video.samples,frameRate,constantFrameRate,keyframes,fastStart:true,fragmented:false};
}
export async function standardizeMp4(blob,{signal,onFinalize=()=>{},expectedFrameRate,expectedSamples}={}){
 if(signal?.aborted)throw Error('已取消视频生成，可重新制作');
 const lib=globalThis.Mediabunny;if(!lib)throw mp4Error('视频封装组件未加载，请重新打开HTML');
 const {Input,BlobSource,MP4,Output,Mp4OutputFormat,BufferTarget,EncodedVideoPacketSource,EncodedPacketSink}=lib;
 const input=new Input({source:new BlobSource(blob),formats:[MP4]});let output,done=false;
 try{
  onFinalize();
  const track=await input.getPrimaryVideoTrack(),config=await track?.getDecoderConfig();
  if(!track||!config?.codec?.startsWith('avc1'))throw mp4Error('视频不是兼容的H.264编码，正在尝试其他方式');
  output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()});
  const source=new EncodedVideoPacketSource('avc');output.addVideoTrack(source,expectedFrameRate?{frameRate:expectedFrameRate}:{});await output.start();
  let count=0;const keyframes=[];
  for await(const packet of new EncodedPacketSink(track).packets()){
   if(signal?.aborted)throw Error('已取消视频生成，可重新制作');
   if(globalThis.document?.hidden)throw Error('页面切到后台，已停止生成；请保持页面可见后重试');
   const actualType=await track.determinePacketType(packet);
   if(!actualType)throw mp4Error('无法校验视频关键帧，请重新生成');
   if(count===0&&actualType!=='key')throw mp4Error('视频缺少起始关键帧，请重新生成');
   if(actualType==='key')keyframes.push(count+1);
   const verifiedPacket=packet.type===actualType?packet:packet.clone({type:actualType});
   await source.add(verifiedPacket,count++===0?{decoderConfig:config}:undefined);
   if(count%30===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  source.close();await output.finalize();done=true;
  if(signal?.aborted)throw Error('已取消视频生成，可重新制作');
  if(globalThis.document?.hidden)throw Error('页面切到后台，已停止生成；请保持页面可见后重试');
  const result=new Blob([output.target.buffer],{type:'video/mp4'});await inspectMobileMp4(result,{expectedFrameRate,expectedSamples,expectedKeyframes:keyframes});return result;
 }finally{try{if(output&&!done)await output.cancel();}finally{input.dispose();}}
}
