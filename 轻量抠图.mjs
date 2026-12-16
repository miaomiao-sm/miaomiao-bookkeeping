export function createLightCutoutEngine(){
 let ready,attempt=0;
 async function bounded(promise,ms,message,onLate){
  let timer,expired=false;
  try{return await Promise.race([Promise.resolve(promise).then(value=>{if(expired&&onLate)Promise.resolve(onLate(value)).catch(()=>{});return value;}),new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error(message));},ms);})]);}
  finally{clearTimeout(timer);}
 }
 async function load(report){
  if(!ready)ready=(async()=>{
   report('正在准备内置抠图…');const response=await fetch('assets/手机抠图_U2Netp.onnx');if(!response.ok)throw Error('内置模型读取失败');const model=await response.arrayBuffer();
   const cutoutAsset=path=>new URL(path,document.baseURI).href;
   const runtimeURL=cutoutAsset('assets/抠图运行_ORT.mjs');
   const moduleURL=runtimeURL+((runtimeURL.startsWith('data:')||runtimeURL.startsWith('blob:'))?'#':'?')+'instance='+(++attempt);
   report('正在加载内置抠图运行组件…');
   const module=await bounded(import(moduleURL),15000,'内置抠图运行组件加载超时');
   const ort=module.default?.InferenceSession?module.default:module;
   ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
   ort.env.wasm.wasmPaths={mjs:cutoutAsset('assets/抠图运行_WASM.mjs'),wasm:cutoutAsset('assets/抠图运行_WASM.wasm')};
   report('正在初始化内置抠图引擎…');
   const session=await bounded(ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'}),25000,'抠图引擎初始化超时',late=>late.release?.());
   return {ort,session};
  })().catch(error=>{ready=null;throw error;});return ready;
 }
 const remove=async function(blob,report=()=>{}){
  const {ort,session}=await load(report);report('正在识别食物轮廓…');await new Promise(resolve=>setTimeout(resolve,20));
  const url=URL.createObjectURL(blob);let image,output;
  try{
   image=await new Promise((resolve,reject)=>{const value=new Image();value.onload=()=>resolve(value);value.onerror=()=>reject(Error('照片读取失败，请使用JPG或PNG重试'));value.src=url;});
   const input=document.createElement('canvas');input.width=input.height=320;const g=input.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(image,0,0,320,320);
   const rgba=g.getImageData(0,0,320,320).data,count=320*320,values=new Float32Array(count*3),mean=[.485,.456,.406],std=[.229,.224,.225];let maximum=1;
   for(let i=0;i<rgba.length;i+=4)maximum=Math.max(maximum,rgba[i],rgba[i+1],rgba[i+2]);
   for(let p=0;p<count;p++)for(let channel=0;channel<3;channel++)values[channel*count+p]=(rgba[p*4+channel]/maximum-mean[channel])/std[channel];
   const tensor=new ort.Tensor('float32',values,[1,3,320,320]);let predictions;
   try{predictions=await session.run({[session.inputNames[0]]:tensor});const mask=predictions[session.outputNames[0]].data;let low=Infinity,high=-Infinity;for(const value of mask){low=Math.min(low,value);high=Math.max(high,value);}
    if(!(high-low>1e-6))throw Error('未识别到清晰主体，请更换照片或使用“照片不抠图”');
    const maskPixels=g.createImageData(320,320);for(let p=0;p<count;p++){const value=Math.round((mask[p]-low)/(high-low)*255);maskPixels.data[p*4]=maskPixels.data[p*4+1]=maskPixels.data[p*4+2]=value;maskPixels.data[p*4+3]=255;}g.putImageData(maskPixels,0,0);
    output=document.createElement('canvas');output.width=image.width;output.height=image.height;const c=output.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0);const pixels=c.getImageData(0,0,output.width,output.height);c.clearRect(0,0,output.width,output.height);c.imageSmoothingQuality='high';c.drawImage(input,0,0,output.width,output.height);const alpha=c.getImageData(0,0,output.width,output.height).data;
    for(let p=0;p<output.width*output.height;p++)pixels.data[p*4+3]=alpha[p*4];c.putImageData(pixels,0,0);
   }finally{tensor.dispose?.();if(predictions)for(const value of Object.values(predictions))value.dispose?.();input.width=input.height=0;}
   report('正在生成透明贴纸…');const result=await new Promise(resolve=>output.toBlob(resolve,'image/png'));if(!result)throw Error('透明图片生成失败，请重试');return result;
  }finally{if(image){image.onload=image.onerror=null;image.removeAttribute('src');image.src='data:,';}if(output)output.width=output.height=0;URL.revokeObjectURL(url);}
 };
 remove.dispose=async()=>{const pending=ready;ready=null;if(!pending)return;try{const loaded=await pending;await loaded.session.release?.();}catch{}};
 return remove;
}
