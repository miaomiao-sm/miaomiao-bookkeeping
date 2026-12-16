export class CutoutQueue{
 constructor(factory,timeoutMs=360000){this.factory=factory;this.timeoutMs=timeoutMs;this.queue=[];this.active=null;this.worker=null;this.nextId=0;}
 run(blob,report=()=>{}){return new Promise((resolve,reject)=>{this.queue.push({blob,report,resolve,reject,id:++this.nextId});if(this.active)report('正在等待上一张图片处理完成…');this.pump();});}
 pump(){if(this.active||!this.queue.length)return;const job=this.queue.shift();this.active=job;let timer;const complete=(error,result,reset=false)=>{if(this.active!==job)return;clearTimeout(timer);if(reset){this.worker?.terminate();this.worker=null;}this.active=null;error?job.reject(error):job.resolve(result);this.pump();};
  try{this.worker??=this.factory();const worker=this.worker;worker.onmessage=({data})=>{if(this.active!==job||data.id!==job.id)return;if(data.type==='progress')job.report(data.message);else complete(data.type==='error'?Object.assign(Error(data.message),{code:data.code}):null,data.blob,data.type==='error');};worker.onerror=event=>{event.preventDefault?.();complete(Object.assign(Error('抠图运行失败，请重试或使用“照片不抠图”'),{code:'CUTOUT_WORKER_FAILED'}),null,true);};timer=setTimeout(()=>complete(Error('抠图等待过久，已停止本次处理；请重试或使用“照片不抠图”'),null,true),this.timeoutMs);worker.postMessage({id:job.id,blob:job.blob});}catch(error){complete(error,null,true);}
 }
}
