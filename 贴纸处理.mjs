export function cleanAlphaNoise(data,width,height,threshold=8){
 const labels=new Uint32Array(width*height),queue=new Uint32Array(width*height),sizes=[0];let label=0,largest=0;
 for(let start=0;start<labels.length;start++){if(labels[start]||data[start*4+3]<threshold)continue;label++;let head=0,tail=1;queue[0]=start;labels[start]=label;
  while(head<tail){const p=queue[head++],x=p%width,y=Math.floor(p/width);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=width||yy>=height)continue;const n=yy*width+xx;if(!labels[n]&&data[n*4+3]>=threshold){labels[n]=label;queue[tail++]=n;}}}
  sizes[label]=tail;largest=Math.max(largest,tail);
 }
 const minimum=Math.max(24,largest*.002);
 for(let p=0;p<labels.length;p++)if(labels[p]&&sizes[labels[p]]<minimum&&sizes[labels[p]]<largest)data[p*4+3]=0;
 return data;
}
export function alphaBounds(data,width,height,threshold=8){let left=width,top=height,right=-1,bottom=-1;for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>=threshold){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}return right<left?null:{x:left,y:top,width:right-left+1,height:bottom-top+1};}
export async function makeSticker(image){
 const sample=document.createElement('canvas'),subject=document.createElement('canvas'),mask=document.createElement('canvas'),output=document.createElement('canvas');
 try{
  const limit=Math.min(1,1536/Math.max(image.width,image.height));sample.width=Math.max(1,Math.round(image.width*limit));sample.height=Math.max(1,Math.round(image.height*limit));const g=sample.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,sample.width,sample.height);
  const pixels=g.getImageData(0,0,sample.width,sample.height);cleanAlphaNoise(pixels.data,sample.width,sample.height);g.putImageData(pixels,0,0);const bounds=alphaBounds(pixels.data,sample.width,sample.height);if(!bounds)throw Error('图片没有可见主体，请重新选择图片');
  const ratio=Math.min(1,768/Math.max(bounds.width,bounds.height)),w=Math.max(1,Math.round(bounds.width*ratio)),h=Math.max(1,Math.round(bounds.height*ratio)),stroke=Math.max(2,Math.round(Math.max(w,h)*.023)),pad=stroke+2;
  subject.width=w;subject.height=h;subject.getContext('2d').drawImage(sample,bounds.x,bounds.y,bounds.width,bounds.height,0,0,w,h);
  mask.width=w;mask.height=h;const m=mask.getContext('2d');m.drawImage(subject,0,0);const silhouette=m.getImageData(0,0,w,h);for(let i=0;i<silhouette.data.length;i+=4){const visible=silhouette.data[i+3]>=8;silhouette.data[i]=silhouette.data[i+1]=silhouette.data[i+2]=255;silhouette.data[i+3]=visible?255:0;}m.putImageData(silhouette,0,0);
  output.width=w+pad*2;output.height=h+pad*2;const c=output.getContext('2d');for(let i=0;i<48;i++){const angle=i/48*Math.PI*2;c.drawImage(mask,pad+Math.cos(angle)*stroke,pad+Math.sin(angle)*stroke);}c.globalCompositeOperation='destination-out';c.drawImage(mask,pad,pad);c.globalCompositeOperation='source-over';c.drawImage(subject,pad,pad);
  const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));if(!blob)throw Error('无法生成贴纸');return URL.createObjectURL(blob);
 }finally{sample.width=sample.height=subject.width=subject.height=mask.width=mask.height=output.width=output.height=0;}
}
export function drawSticker(c,image,x,y,w,h){const scale=Math.min(w/image.width,h/image.height),dw=image.width*scale,dh=image.height*scale;c.save();c.shadowColor='rgba(55,45,35,.2)';c.shadowBlur=2;c.shadowOffsetY=1;c.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);c.restore();return {x:x+(w-dw)/2,y:y+(h-dh)/2,width:dw,height:dh};}
