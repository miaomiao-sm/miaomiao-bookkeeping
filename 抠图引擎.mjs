// 历史BiRefNet高精度引擎，保留用于版本追溯；当前默认单文件入口使用内置轻量模型。
export function createCutoutEngine({modelRoot=null}={}){
function ensureCanvasCompatibility(){
 if(typeof document==='undefined')return;
 let hasCanvas2D=false;try{hasCanvas2D=typeof globalThis.OffscreenCanvas==='function'&&Boolean(new globalThis.OffscreenCanvas(1,1).getContext('2d'));}catch{}
 if(!hasCanvas2D){
  // 仅为主线程图像库提供2D DOM画布，不伪装后台画布能力。
  globalThis.OffscreenCanvas=class DomImageCanvas{constructor(width,height){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.convertToBlob=({type='image/png',quality}={})=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('无法生成透明图片')),type,quality));return canvas;}};
 }
}
const MODEL_ID='studioludens/birefnet-lite-512';let engine,forceCpu=false,sourceHint='';
function errorText(error){const parts=[];for(let current=error,count=0;current&&count<3;current=current.cause,count++){const message=current.message||String(current);if(!parts.includes(message))parts.push(message);}return parts.join('；').replace(/(https?:[^\s'"<>?]+)\?[^\s'"<>]+/g,'$1?[参数省略]').slice(0,600);}
function errorKind(error){const text=errorText(error);if(/fetch|network|cors|ERR_|HTTP[ :]*[45][0-9][0-9]|status.?code|403|404/i.test(text))return '资源连接或下载失败';if(/out of memory|allocation|allocat|bad_alloc|ArrayBuffer|memory access|memory size|memory limit/i.test(text))return '运行内存分配或访问异常';if(/wasm|WebAssembly|SIMD|backend|not support|unsupported|operator|compile/i.test(text))return '浏览器推理引擎兼容失败';return '初始化未完成';}
function modelFailure(stage,error,info={}){const detail=errorText(error),where=[sourceHint,info.backend,info.file,Number.isFinite(info.percent)?'已下载'+info.percent+'%':''].filter(Boolean).join('，');const result=Error(stage+'：'+errorKind(error)+(where?'（'+where+'）':'')+'。具体原因：'+detail);result.code=errorKind(error)==='资源连接或下载失败'?'CUTOUT_RESOURCE_FAILED':'CUTOUT_MODEL_FAILED';result.cause=error;return result;}
async function configureModelSource(lib,report){
 lib.env.allowLocalModels=false;lib.env.allowRemoteModels=true;lib.env.remoteHost='https://huggingface.co/';lib.env.remotePathTemplate='{model}/resolve/{revision}/';
 if(!modelRoot)return;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{report('正在检查配套抠图模型资源…');const probe=await fetch(new URL(MODEL_ID+'/preprocessor_config.json',modelRoot),{cache:'no-cache',signal:controller.signal});if(!probe.ok)throw Error('HTTP '+probe.status);if((probe.headers.get('content-type')||'').includes('text/html')||Number(probe.headers.get('content-length')||0)>262144){await probe.body?.cancel();throw Error('资源路径返回了网页而不是模型配置');}const config=await probe.json();if(!config.image_processor_type&&!config.feature_extractor_type)throw Error('模型配置内容不正确');lib.env.remoteHost=modelRoot;lib.env.remotePathTemplate='{model}/';sourceHint='同域配套模型';report('已找到配套模型，正在加载…');}
 catch{sourceHint='未找到同域配套资源；若外部模型连接失败，请将配套“抠图模型”文件夹与HTML放在同一目录';report('未发现配套模型，正在尝试在线模型源…');}
 finally{clearTimeout(timer);}
}

async function load(report){if(!engine)engine=(async()=>{
 ensureCanvasCompatibility();report('正在加载抠图组件…');let lib,lastImportError,runtimeHost;
 for(const host of ['cdn.jsdelivr.net','fastly.jsdelivr.net']){try{lib=await import('https://'+host+'/npm/@huggingface/transformers@4.3.2/+esm');runtimeHost=host;break;}catch(error){lastImportError=error;}}
 if(!lib)throw modelFailure('抠图组件下载失败',lastImportError);
 if(!globalThis.crossOriginIsolated)lib.env.backends.onnx.wasm.numThreads=1;
 if(runtimeHost!=='cdn.jsdelivr.net'){const wasm=lib.env.backends.onnx.wasm,replace=value=>typeof value==='string'?value.replace('https://cdn.jsdelivr.net/','https://'+runtimeHost+'/'):value;if(typeof wasm.wasmPaths==='string')wasm.wasmPaths=replace(wasm.wasmPaths);else if(wasm.wasmPaths)for(const key of Object.keys(wasm.wasmPaths))wasm.wasmPaths[key]=replace(wasm.wasmPaths[key]);}
 await configureModelSource(lib,report);
 const mobile=/Android|iPhone|iPad/i.test(navigator.userAgent||'')||(/Macintosh/.test(navigator.userAgent||'')&&navigator.maxTouchPoints>1);
 let adapter=null;try{if(!forceCpu&&navigator.gpu)adapter=await navigator.gpu.requestAdapter();}catch{}
 const state={backend:'',file:'图像配置',percent:null};
 const progress_callback=p=>{if(p.file){const file=String(p.file).split('/').pop();if(file!==state.file)state.percent=null;state.file=file;}if(p.status==='progress'&&Number.isFinite(p.progress)){state.percent=Math.round(p.progress);report((/\.onnx$/i.test(state.file)?'正在下载抠图模型 ':'正在下载抠图配置 ')+state.percent+'%（首次需要联网）');}else if(p.status==='done'&&/\.onnx$/i.test(state.file)){state.percent=100;report('模型文件已下载，正在初始化抠图引擎…');}};
 report('正在读取抠图配置…');let processor;
 try{processor=await lib.AutoProcessor.from_pretrained(MODEL_ID,{progress_callback});}catch(error){throw modelFailure('抠图图像配置加载失败',error,state);}
 const candidates=[];
 if(adapter&&(!mobile||adapter.features.has('shader-f16')))candidates.push({device:'webgpu',dtype:adapter.features.has('shader-f16')?'fp16':'fp32',label:'显卡加速'});
 if(mobile)candidates.push({device:'wasm',dtype:'fp16',label:'手机低内存兼容模式'});
 candidates.push({device:'wasm',dtype:'fp32',label:'标准兼容模式'});
 let lastError;
 for(let index=0;index<candidates.length;index++){
  const option=candidates[index];Object.assign(state,{backend:option.label+' '+option.dtype,file:'模型参数／权重',percent:null});report('正在加载抠图模型（'+option.label+'）…');
  try{const model=await lib.AutoModel.from_pretrained(MODEL_ID,{device:option.device,dtype:option.dtype,progress_callback});return {lib,model,processor,gpu:option.device==='webgpu'};}
  catch(error){lastError=modelFailure('抠图模型加载失败',error,state);const kind=errorKind(error);if(kind==='资源连接或下载失败'||(option.device==='wasm'&&kind==='运行内存分配或访问异常')||index===candidates.length-1)throw lastError;report('当前加载方式未能完成，正在尝试'+candidates[index+1].label+'…');}
 }
 throw lastError;
})().catch(error=>{engine=null;throw error;});return engine;}
async function infer(blob,report){const e=await load(report),url=URL.createObjectURL(blob);try{report('正在识别食物与餐盘轮廓…');let image;if(typeof document!=='undefined'){const img=await new Promise((resolve,reject)=>{const value=new Image();value.onload=()=>resolve(value);value.onerror=()=>reject(Error('照片读取失败，请使用JPG或PNG重试'));value.src=url;});const decoded=document.createElement('canvas');decoded.width=img.width;decoded.height=img.height;decoded.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0);image=e.lib.RawImage.fromCanvas(decoded);decoded.width=decoded.height=0;img.removeAttribute('src');}else image=await e.lib.RawImage.read(url);const {pixel_values}=await e.processor(image);let outputs;try{outputs=await e.model({input_image:pixel_values});}catch(error){if(e.gpu){try{await e.model.dispose();}catch{}forceCpu=true;engine=null;report('正在使用兼容模式重新处理…');return infer(blob,report);}throw modelFailure('抠图处理未完成',error,{backend:e.gpu?'显卡加速':'兼容计算'});}const logits=outputs.logits||outputs.output_image||Object.values(outputs)[0],mask=await e.lib.RawImage.fromTensor(logits[0].sigmoid().mul(255).to('uint8')).resize(image.width,image.height);const original=image.toCanvas(),out=typeof document!=='undefined'?Object.assign(document.createElement('canvas'),{width:image.width,height:image.height}):new OffscreenCanvas(image.width,image.height),c=out.getContext('2d',{willReadFrequently:true});c.drawImage(original,0,0);original.width=original.height=0;const pixels=c.getImageData(0,0,out.width,out.height),channels=mask.channels||1;for(let p=0;p<out.width*out.height;p++)pixels.data[p*4+3]=mask.data[p*channels];c.putImageData(pixels,0,0);const result=typeof out.convertToBlob==='function'?await out.convertToBlob({type:'image/png'}):await new Promise(resolve=>out.toBlob(resolve,'image/png'));out.width=out.height=0;if(!result)throw Error('无法生成透明图片，请重试');return result;}finally{URL.revokeObjectURL(url);}}
return infer;
}
