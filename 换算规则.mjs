// 正式来源：v1.2.0最终版PRD §10.12.1；v1.3.0 §7.6 沿用。
export const foods=[
{id:'rice',name:'米饭',unit:'碗',kcal:230,img:'assets/预设食物_米饭.png'},
{id:'noodles',name:'面条',unit:'碗',kcal:220,img:'assets/预设食物_面条.png'},
{id:'bread',name:'面包',unit:'个',kcal:250,img:'assets/预设食物_面包.png'},
{id:'burger',name:'汉堡',unit:'个',kcal:300,img:'assets/预设食物_汉堡.png'},
{id:'corn',name:'玉米',unit:'个',kcal:250,img:'assets/预设食物_玉米.png'}];
export function fromQuantity(food,quantity){if(!foods.includes(food)||!Number.isFinite(quantity)||quantity<0)throw Error('数量须为非负数字');return Number((quantity*food.kcal).toFixed(8));}
export function quantityDisplay(quantity,unit){return (quantity>0&&quantity<0.1?'＜0.1':'≈'+String(Math.round((quantity+Number.EPSILON)*10)/10))+unit;}
export function iconCount(quantity){return quantity<0.5?0:Math.ceil(quantity);}
