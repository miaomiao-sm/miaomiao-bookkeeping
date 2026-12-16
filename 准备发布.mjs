import fs from 'node:fs/promises';
await fs.mkdir(new URL('./dist/',import.meta.url),{recursive:true});
for(const name of ['字体设置.mjs','离线资源.mjs','表情回复素材.mjs','评价气泡.mjs','全天评价.mjs','index.html','工具.js','输入与堆叠.mjs','MP4导出.mjs','标准MP4封装.mjs','掉落动画.mjs','分段动画.mjs','双人回放.mjs','双人接食.mjs','小票打印.mjs','视频模式.js','本地草稿箱.mjs','抠图队列.mjs','组合布局.mjs','贴纸处理.mjs','轻量抠图.mjs','增强抠图.mjs','样式.css','预览修订.css','换算规则.mjs','苹果桌面.js','素材清单.json'])await fs.copyFile(new URL(name,import.meta.url),new URL('dist/'+name,import.meta.url));
await fs.cp(new URL('assets/',import.meta.url),new URL('dist/assets/',import.meta.url),{recursive:true});
await fs.writeFile(new URL('dist/_headers',import.meta.url),'/*\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Embedder-Policy: credentialless\n');
console.log('发布内容已准备。');
