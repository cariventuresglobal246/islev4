import {randomBytes,randomUUID} from 'node:crypto';
import {accessError} from './operatorAccess.js';
export function creatorSlug(value) {
  const slug=String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,'').slice(0,10);
  if(slug.length<3) throw accessError(400,'Enter a content creator name with at least three letters or numbers.');
  return slug;
}
export function makePromoCode(name) { return `${creatorSlug(name)}-${randomBytes(4).toString('hex').toUpperCase()}`; }
export function purchaseAmountMinor(value) {
  const match=String(value||'').trim().match(/^([1-9]\d{0,5}|0)(?:\.(\d{1,2}))?$/);
  if(!match) throw accessError(400,'Purchase amount must be between 0.01 and 999999.99, with at most two decimals.');
  const cents=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'));
  if(cents<1) throw accessError(400,'Purchase amount must be greater than zero.');
  return cents;
}
export function pointsFromPurchase(amountMinor,pointsPerUnit) {
  const points=Math.floor(amountMinor*pointsPerUnit/100);
  if(points<1) throw accessError(400,'This purchase earns no whole points under the programme rate.');
  if(points>1000000) throw accessError(400,'A single purchase cannot award more than 1,000,000 points.');
  return points;
}
export function normalizeDiscountTiers(value) {
  if(value===undefined||value===null)return null;
  if(!Array.isArray(value)||value.length>20)throw accessError(400,'Add up to 20 points-to-discount tiers.');
  const tiers=value.map(item=>{
    const points=Number(item?.points), discount=Number(item?.discount_percent);
    if(!Number.isSafeInteger(points)||points<1||points>10000000)throw accessError(400,'Tier points must be a positive whole number.');
    if(!Number.isFinite(discount)||discount<=0||discount>100||Math.abs(Math.round(discount*100)-discount*100)>1e-8)throw accessError(400,'Discount rate must be 0.01–100%, with up to 2 decimal places.');
    return {id:typeof item.id==='string'&&item.id.length<=80?item.id:randomUUID(),points,discount_percent:discount};
  });
  if(new Set(tiers.map(tier=>tier.points)).size!==tiers.length)throw accessError(400,'Each task must use different points thresholds.');
  return tiers.sort((a,b)=>a.points-b.points);
}
export function normalizePurchaseTasks(value) {
  if(!Array.isArray(value)||value.length>20)throw accessError(400,'Add up to 20 purchase tasks.');
  const ids=new Set();
  return value.map(task=>{
    if(!task||typeof task!=='object'||Array.isArray(task))throw accessError(400,'Each purchase task must be a valid earning rule.');
    const id=task?.id||randomUUID();
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||ids.has(id.toLowerCase()))throw accessError(400,'Purchase tasks need unique valid IDs.');
    ids.add(id.toLowerCase());
    const title=typeof task.title==='string'?task.title.trim():'';
    const details=typeof task.details==='string'?task.details.trim():'';
    if(!title||title.length>120||details.length>500)throw accessError(400,'Each purchase task needs a name (up to 120 characters) and details up to 500 characters.');
    const itemValue=task.item_value==null||task.item_value===''?null:Number(task.item_value);
    if(itemValue!==null&&(!Number.isFinite(itemValue)||itemValue<0.01||itemValue>999999.99||Math.round(itemValue*100)!==itemValue*100))throw accessError(400,'Activity/item values must be 0.01–999999.99, with up to two decimal places.');
    const tiers=normalizeDiscountTiers(task.discount_tiers)||[];
    return {id,title,details,item_value:itemValue,points_per_unit:1,discount_tiers:tiers.slice(0,1)};
  });
}
export function purchaseEarningRule(programme,taskId) {
  const tasks=Array.isArray(programme.purchase_tasks)?programme.purchase_tasks:[];
  if(!tasks.length){
    if(taskId)throw accessError(400,'This programme has no matching purchase task.');
    return {id:null,title:null,points_per_unit:programme.points_per_unit};
  }
  const task=tasks.find(item=>item.id===taskId);
  if(!task)throw accessError(400,'Choose a purchase task from this loyalty programme.');
  return {...task,points_per_unit:programme.points_per_unit};
}
