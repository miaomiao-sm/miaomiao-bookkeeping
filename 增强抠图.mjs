import {CutoutQueue} from './抠图队列.mjs';
import {createLightCutoutEngine} from './轻量抠图.mjs';
let tail=Promise.resolve();
const queue=new CutoutQueue(()=>{const infer=createLightCutoutEngine();let stopped=false;return {postMessage({id,blob}){tail=tail.catch(()=>{}).then(async()=>{if(stopped)return;try{const result=await infer(blob,message=>{if(!stopped)this.onmessage?.({data:{id,type:'progress',message}});});if(!stopped)this.onmessage?.({data:{id,type:'done',blob:result}});}catch(error){if(!stopped)this.onmessage?.({data:{id,type:'error',message:error.message||'抠图未完成，请重试'}});}});},terminate(){stopped=true;infer.dispose?.();}};});
export function removeFoodBackground(blob,report=()=>{}){return queue.run(blob,report);}
