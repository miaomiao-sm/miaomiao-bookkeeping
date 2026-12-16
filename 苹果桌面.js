// 以用户提供的 iPhone 参考图提取同规格原图标，统一 Dock 几何。
export const phoneSystemFont='system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",Arial,sans-serif';
export const reference='assets/iPhone桌面框架_用户参考01.jpg';
export const dockLayout=Object.freeze({x:17,y:754,width:368,height:104,iconSize:64,iconY:774,centers:[69,157,245,333]});
export function desktopBackground(c){c.fillStyle='#9fb3c8';c.fillRect(0,0,402,874);}
function rounded(c,x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
export const dockIcons=['phone','safari','messages','wechat'].map(name=>'assets/原生图标_'+name+'.png');
function glass(c,x,y,w,h,r,light){
 const scale=c.getTransform().a,margin=14;
 const sample=document.createElement('canvas');sample.width=Math.ceil((w+margin*2)*scale);sample.height=Math.ceil((h+margin*2)*scale);
 const g=sample.getContext('2d');g.drawImage(c.canvas,(x-margin)*scale,(y-margin)*scale,sample.width,sample.height,0,0,sample.width,sample.height);
 c.save();c.shadowColor=light?'rgba(0,0,0,.13)':'rgba(30,40,55,.12)';c.shadowBlur=12;c.shadowOffsetY=3;
 rounded(c,x,y,w,h,r,'rgba(255,255,255,.14)');c.restore();
 c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();
 c.filter='blur('+8*scale+'px)';c.drawImage(sample,x-margin,y-margin,w+margin*2,h+margin*2);c.filter='none';
 c.globalAlpha=.32;c.drawImage(sample,margin*scale,margin*scale,w*scale,h*scale,x-1.5,y-1.5,w+3,h+3);c.globalAlpha=1;
 const tint=c.createLinearGradient(x,y,x+w*.35,y+h);tint.addColorStop(0,'rgba(255,255,255,.36)');tint.addColorStop(.4,'rgba(255,255,255,.08)');tint.addColorStop(1,'rgba(200,210,225,.06)');c.fillStyle=tint;c.fillRect(x,y,w,h);
 c.restore();
 const rim=c.createLinearGradient(x,y,x+w,y+h);rim.addColorStop(0,'rgba(255,255,255,1)');rim.addColorStop(.35,'rgba(255,255,255,.25)');rim.addColorStop(.7,'rgba(132,149,165,.22)');rim.addColorStop(1,'rgba(255,255,255,.95)');
 c.save();c.lineWidth=1.25;c.strokeStyle=rim;c.beginPath();c.roundRect(x+.65,y+.65,w-1.3,h-1.3,r-.65);c.stroke();
 c.lineWidth=.45;c.strokeStyle='rgba(92,108,130,.16)';c.beginPath();c.roundRect(x-.25,y-.25,w+.5,h+.5,r+.25);c.stroke();c.restore();
}
function statusBar(c,time,light){
 const ink=light?'#fff':'#151515';
 c.fillStyle=ink;c.font='600 18px '+phoneSystemFont;c.textBaseline='alphabetic';c.textAlign='left';c.fillText(time||'13:25',48,39);
 c.save();c.translate(100,24);c.scale(.88,.88);c.fillStyle=ink;
 // 闭合铃铛轮廓和完整斜杠，避免先前零散折线。
 c.fill(new Path2D('M9 1.5C7.8 1.5 7 2.4 7 3.6V4C3.8 5 3 7.7 3 11.4C3 14 2.4 15.4 1 17H17C15.6 15.4 15 14 15 11.4C15 7.7 14.2 5 11 4V3.6C11 2.4 10.2 1.5 9 1.5ZM6.5 19A2.5 2.5 0 0 0 11.5 19Z'));
 c.strokeStyle=light?'#fff':'#151515';c.lineWidth=2.6;c.lineCap='round';c.beginPath();c.moveTo(0,0);c.lineTo(19,21);c.stroke();c.restore();
 // 全部图标共享视觉中心 y=33，不用文字字符代替系统图形。
 for(let i=0;i<4;i++)rounded(c,277+i*5.2,38-(5+i*2.5),3.5,5+i*2.5,1.6,ink);
 c.save();c.translate(306,26);c.strokeStyle=ink;c.lineWidth=2.3;c.lineCap='round';
 c.beginPath();c.moveTo(0,4);c.bezierCurveTo(5,-1,15,-1,20,4);c.stroke();
 c.beginPath();c.moveTo(4,8);c.bezierCurveTo(7,5,13,5,16,8);c.stroke();
 c.fillStyle=ink;c.beginPath();c.arc(10,12,1.65,0,Math.PI*2);c.fill();c.restore();
 c.save();c.strokeStyle=ink;c.lineWidth=.9;c.globalAlpha=.4;c.beginPath();c.roundRect(334,26,26,12,3.3);c.stroke();c.restore();
 rounded(c,335.3,27.3,18,9.4,2,ink);c.save();c.globalAlpha=.4;rounded(c,361.2,29.7,1.7,4.6,.8,ink);c.restore();
}
export function desktopChrome(c,clock,icons,light=false,options={}){
 c.save();if(options.statusBar!==false)statusBar(c,clock,light);
 const ink=light?'#fff':'#6f7075';
 if(options.search!==false){glass(c,170,705,62,29,16,light);
 c.strokeStyle=ink;c.lineWidth=1.4;c.lineCap='round';c.beginPath();c.arc(186.5,718,3.2,0,7);c.moveTo(189,720.5);c.lineTo(192,723.5);c.stroke();
 c.font='12px '+phoneSystemFont;c.textBaseline='alphabetic';c.fillStyle=ink;c.fillText('搜索',196,724);}
 if(options.dock!==false){const d=dockLayout;glass(c,d.x,d.y,d.width,d.height,34,light);
 icons.forEach((sprite,i)=>{if(!sprite)return;const x=d.centers[i]-d.iconSize/2;c.save();c.beginPath();c.roundRect(x,d.iconY,d.iconSize,d.iconSize,14.5);c.clip();c.drawImage(sprite,x,d.iconY,d.iconSize,d.iconSize);c.restore();});}
 c.restore();
}
