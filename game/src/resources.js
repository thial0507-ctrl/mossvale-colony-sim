import { START_STOCK } from './config.js';

export const makeStock = () => ({...START_STOCK});
export const canPay = (stock,cost) => Object.entries(cost).every(([key,n])=>stock[key]>=n);
export function spend(stock,cost) {
  if (!canPay(stock,cost)) return false;
  for (const [key,n] of Object.entries(cost)) stock[key]-=n;
  return true;
}
export function releaseWood(s,p) {
  if (p.reserved) { s.stock.Wood+=p.reserved; p.reserved=0; }
}
export function deliver(s,person) {
  const load=person.cargo;
  if (!load) return;
  s.stock[load.kind]+=load.amount;
  s.delivered[load.kind]+=load.amount;
  s.effects.push({x:person.x,y:person.y,life:1.8,label:'+'+load.amount+' '+load.kind});
  person.cargo=null;
}
export const hungerRate = season => season==='Winter'?54:46;
export const dailyRations = (s,season=s.season,days=1) => Math.ceil(days*s.people.length*hungerRate(season)/20);
export function serveMeal(s) {
  // Each food feeds 20 points of daily appetite. Carry fractional portions into the next meal.
  const due=s.people.length*hungerRate(s.season)+s.rationRemainder, need=Math.floor(due/40);
  s.rationRemainder=due%40;
  const served=Math.min(need,s.stock.Food), share=need?served/need:1;
  s.stock.Food-=served;
  for (const p of s.people) {
    p.hunger=Math.max(0,p.hunger-share*(s.cooked?26:22));
    if (share===1) p.famished=0;
  }
  s.cooked=false;
  if (share<1) s.log(served?'The settlers shared a short ration.':'The settlers missed a meal.','alert');
}
export function heatHomes(s,houses,frost) {
  const occupied=Math.min(houses,Math.ceil(s.people.length/3));
  if (!occupied) { s.heating='cold'; return; }
  const cost=occupied*((s.hearth?1:2)+(frost?1:0));
  const burned=Math.min(s.stock.Wood,cost);
  s.stock.Wood-=burned;
  s.heating=burned<cost?'cold':s.hearth?'warm':'heated';
  s.log(burned<cost?'Firewood ran short. The cottages are cold.':
    'The cottages burned '+cost+' wood'+(s.hearth?' at tended hearths.':' for warmth.'),burned<cost?'alert':'home');
}
