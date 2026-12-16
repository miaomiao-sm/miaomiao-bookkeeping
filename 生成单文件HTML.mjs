import fs from 'node:fs/promises';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const read=name=>fs.readFile(new URL(name,import.meta.url),'utf8');
const manifest=JSON.parse(await read('素材清单.json')).map(({file,preload})=>({file,...(preload===false?{preload:false}:{})}));
const files=[...manifest.map(a=>'assets/'+a.file),...['phone','safari','messages','wechat'].map(n=>'assets/原生图标_'+n+'.png'),'assets/小赖字体_常规.woff2','assets/有爱圆体 CN Extended Bold.ttf','assets/手机抠图_U2Netp.onnx','assets/抠图运行_ORT.mjs','assets/抠图运行_WASM.mjs','assets/抠图运行_WASM.wasm'];
const index={},blocks=[],unique=new Map(),checks=[];let rawBytes=0,uniqueBytes=0;
function mimeFor(file,bytes){
 if(file.endsWith('.mjs'))return 'text/javascript';if(file.endsWith('.wasm'))return 'application/wasm';
 if(file.endsWith('.svg'))return 'image/svg+xml';if(file.endsWith('.woff2'))return 'font/woff2';if(file.endsWith('.ttf'))return 'font/ttf';if(file.endsWith('.onnx'))return 'application/octet-stream';
 return bytes[0]===255&&bytes[1]===216?'image/jpeg':'image/png';
}
for(const file of files){
 const bytes=await fs.readFile(new URL(file,import.meta.url)),mime=mimeFor(file,bytes),sha=createHash('sha256').update(bytes).digest('hex'),key=mime+':'+sha;rawBytes+=bytes.length;
 let id=unique.get(key);if(!id){id='embedded-material-'+unique.size;unique.set(key,id);uniqueBytes+=bytes.length;blocks.push('<script type="application/octet-stream" data-embedded-asset id="'+id+'">'+bytes.toString('base64')+'</script>');}
 index[file]={id,mime};checks.push({file,bytes:bytes.length,sha256:sha,id});
}
const unpack=code=>code.replace(/^import\s+.*?;\s*$/gm,'').replace(/^export\s+/gm,'');
let main=unpack(await read('工具.js'));
main=main.replace('i.src=requestSrc;','i.src=embeddedAssets[src]||requestSrc;');
main=main.replace('let imageSrc=requestSrc,temporaryURL=null;','let imageSrc=embeddedAssets[src]||requestSrc,temporaryURL=null;');
main=main.replace('return images.get(src)?.src||src;','return images.get(src)?.src||embeddedAssets[src]||src;');
main=main.replace('imageSrc:src=>images.get(src)?.src||src','imageSrc:src=>images.get(src)?.src||embeddedAssets[src]||src');
main=main.replace('src="${d.avatar}"','src="${embeddedAssets[d.avatar]||d.avatar}"').replace('src="${f.img}"','src="${embeddedAssets[f.img]||f.img}"');
main=main.replace("'url(assets/小赖字体_常规.woff2)'","'url('+embeddedAssets['assets/小赖字体_常规.woff2']+')'");
main=main.replace("await fetch('素材清单.json').then(r=>r.json())",JSON.stringify(manifest));
main=main.replace("await fetch(staticAssetURL('素材清单.json')).then(r=>r.json())",JSON.stringify(manifest));
const sections=await Promise.all(['字体设置.mjs','离线资源.mjs','表情回复素材.mjs','评价气泡.mjs','全天评价.mjs','输入与堆叠.mjs','MP4导出.mjs','标准MP4封装.mjs','掉落动画.mjs','分段动画.mjs','双人回放.mjs','双人接食.mjs','小票打印.mjs','饮食审批.mjs','视频模式.js','本地草稿箱.mjs','抠图队列.mjs','组合布局.mjs','贴纸处理.mjs','苹果桌面.js','换算规则.mjs','轻量抠图.mjs','增强抠图.mjs'].map(async name=>unpack(await read(name)).replace("fetch('assets/手机抠图_U2Netp.onnx')","fetch(embeddedAssets['assets/手机抠图_U2Netp.onnx'])").replace("const cutoutAsset=path=>new URL(path,document.baseURI).href;","const cutoutAsset=path=>embeddedAssets[path]||'./'+path;")));
let script=sections.join('\n')+'\nconst embeddedAssets=createEmbeddedAssetStore('+JSON.stringify(index)+');\nsetupEmbeddedVideo([{id:"embedded-video-encoder",ready:()=>typeof globalThis.HME?.createH264MP4Encoder==="function"},{id:"embedded-video-muxer",ready:()=>Boolean(globalThis.Mediabunny)}]);\n'+main;
script='(async()=>{"use strict";\n'+script+'\n})();';new vm.Script(script);
if(/from\s+['"]\.\//.test(script)||/fetch\(['"]素材清单/.test(script))throw Error('仍包含本地依赖');
let html=await read('index.html');html=html.replace('<link rel="stylesheet" href="样式.css">','<style>'+await read('样式.css')+'</style>');
const logo=await fs.readFile(new URL('assets/喵喵记账_品牌Logo.png',import.meta.url));html=html.replace('src="assets/喵喵记账_品牌Logo.png"','src="data:image/png;base64,'+logo.toString('base64')+'"');
const safeScript=code=>code.replace(/<\/script/gi,'<\\/script');
const videoBlocks=[];
for(const [file,id]of [['视频编码_H264MP4.js','embedded-video-encoder'],['视频封装_Mediabunny.js','embedded-video-muxer']]){
 const code=await read('assets/'+file);new vm.Script(code);videoBlocks.push('<script type="application/octet-stream" data-embedded-video id="'+id+'">'+safeScript(code)+'</script>');html=html.replace('<script src="assets/'+file+'"></script>','');
}
html=html.replace('<script type="module" src="工具.js"></script>',()=>videoBlocks.join('\n')+'\n'+blocks.join('\n')+'\n<script>'+safeScript(script)+'</script>');
for(const [name,prefix]of [
 ['视频编码_开源许可.txt',''],
 ['视频封装_MPL许可.txt','Bundled Mediabunny 1.66.2, MPL-2.0. Corresponding source: https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.2.tgz ; https://github.com/Vanilagy/mediabunny . Compiled package body unchanged, browser CommonJS wrapper in this HTML. '],
 ['手机抠图模型_APACHE许可.txt','Built-in U2-Netp: Apache-2.0, https://github.com/xuebinqin/U-2-Net ; ONNX export: https://github.com/danielgatis/rembg (MIT). Weights MD5 8e83ca70e441ab06c318d82300c84806. '],
 ['抠图运行_MIT许可.txt','Bundled ONNX Runtime Web 1.22.0, Microsoft, MIT. ']
])html=html.replace('</body>','<!-- '+prefix+(await read('assets/'+name)).replace(/--/g,'—')+' -->\n</body>');
html=html.replace('</body>','<!-- Bundled font: Xiaolai Regular, complete-glyph lossless WOFF2 converted from user-supplied Xiaolai-Regular.ttf; original TTF retained in project. -->\n</body>');
html=html.replace('</body>','<!-- Bundled optional font: Youai Rounded CN Extended Bold, user-supplied TTF. -->\n</body>');
const target=process.argv[2]?pathToFileURL(resolve(process.argv[2])):new URL('../双人记账_一个时间真实顺序_单独使用.html',import.meta.url);await fs.writeFile(target,html,'utf8');
const report={file:target.pathname,bytes:Buffer.byteLength(html),embeddedAssets:files.length,uniqueAssets:unique.size,rawBytes,uniqueBytes,deduplicatedBytes:rawBytes-uniqueBytes,storage:'inert data blocks; decode on first use; shared Blob URLs',external:'全部素材、字体、编码器和抠图模型内置，无需联网',checks};
await fs.writeFile(new URL('./离线打包校验.json',target),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,checks:undefined}));
