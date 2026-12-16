import fs from 'node:fs/promises';
const entries=JSON.parse(await fs.readFile(new URL('./素材清单.json',import.meta.url),'utf8'));
await fs.mkdir(new URL('./assets/',import.meta.url),{recursive:true});
const pending=[...entries];
async function worker(){for(;;){const a=pending.shift();if(!a)return;const p=new URL('./assets/'+a.file,import.meta.url);try{if((await fs.stat(p)).size>0)continue;}catch{}if(!a.url)throw new Error(a.file+': 用户提供的本地素材缺失，请从项目恢复点恢复');let last;for(let attempt=0;attempt<6;attempt++){try{const r=await fetch(a.url,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(String(r.status));await fs.writeFile(p,new Uint8Array(await r.arrayBuffer()));console.log(a.file);last=null;break;}catch(e){last=e;}}if(last)throw new Error(a.file+': '+last.message);}}
await Promise.all(Array.from({length:4},()=>worker()));
