import { START_STOCK } from './config.js';

export const makeStock = () => ({...START_STOCK});
export const canPay = (stock,cost) => Object.entries(cost).every(([key,n])=>stock[key]>=n);
export function spend(stock,cost) {
  if (!canPay(stock,cost)) return false;
  for (const [key,n] of Object.entries(cost)) stock[key]-=n;
  return true;
}
export function deliver(s,person) {
  const load=person.cargo;
  if (!load) return;
  s.stock[load.kind]+=load.amount;
  s.delivered[load.kind]+=load.amount;
  s.effects.push({x:person.x,y:person.y,life:1.8,label:'+'+load.amount+' '+load.kind});
  person.cargo=null;
}
export const dailyRations = s => s.people.length * 2;
export function serveMeal(s) {
  let missed=0;
  for (const p of [...s.people].sort((a,b)=>b.hunger-a.hunger)) {
    if (spend(s.stock,{Food:1})) {
      p.hunger=Math.max(0,p.hunger-(s.cooked ? 26 : 22)); p.famished=0;
    } else missed++;
  }
  s.cooked=false;
  if (missed) s.log(missed+' '+(missed===1?'settler missed a meal.':'settlers missed a meal.'),'alert');
}
