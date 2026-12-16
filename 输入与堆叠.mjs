// 1000份为本素材预览的绘制保护，不改变App的产品规则或统计口径。
export const MAX_PREVIEW_PORTIONS=1000;
export function numericError(value,quantity=false){if(String(value).trim()==='')return '请填写数字';const n=Number(value);if(!Number.isFinite(n)||n<0)return '请输入非负数字';if(n>Number.MAX_SAFE_INTEGER)return '数值过大，无法准确显示';if(quantity&&n>MAX_PREVIEW_PORTIONS)return '当前预览最多绘制1000份，请输入较小数量';return '';}
export const BASE_FOOD_SIZE=82.653;
export function stackPoints(quantity,width=162,height=225){
 const count=quantity<.5?0:Math.ceil(quantity);if(!Number.isFinite(count)||count>MAX_PREVIEW_PORTIONS||count<0)throw Error('数量超出预览可绘制范围');if(!count)return [];
 const regular=[[39.67,100.23,BASE_FOOD_SIZE],[0,100.23,BASE_FOOD_SIZE],[79.35,100.23,BASE_FOOD_SIZE],[8.82,67.17,BASE_FOOD_SIZE],[73.84,67.17,BASE_FOOD_SIZE],[39.67,34.11,BASE_FOOD_SIZE]];
 if(count<=6){const ratio=Math.min(1,width/162,height/225);return regular.slice(0,count).map(([x,y,size])=>[x*ratio,y*ratio,size*ratio]);}
 const level=Math.ceil((Math.sqrt(8*count+1)-1)/2),rows=Array.from({length:level-1},(_,i)=>level-1-i),extra=count-level*(level-1)/2;
 for(let i=0;i<extra;i++)rows[i]=(rows[i]||0)+1;
 const bottom=Math.min(height-20,182.883),columns=rows[0],size=Math.min(BASE_FOOD_SIZE,width/(1+(columns-1)*.48),bottom/(1+(rows.length-1)*.4)),points=[];
 rows.forEach((cols,row)=>{const span=size*(1+(cols-1)*.48),left=(width-span)/2,y=bottom-size-row*size*.4;for(let i=0;i<cols;i++)points.push([left+i*size*.48,y,size]);});return points;
}
