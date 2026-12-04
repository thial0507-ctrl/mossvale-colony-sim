import { DAY_SECONDS, RESOURCES, START_STOCK, RECIPES } from './config.js';

export const makeStock = () => ({...START_STOCK});
export const canPay = (stock,cost) => Object.entries(cost).every(([key,n])=>stock[key]>=n);
export const provisions = s => s.stock.Food+s.stock.Grain;
export const hungerRate = season => season==='Winter'?54:46;
export const dailyRations = (s,season=s.season,days=1) => Math.ceil(days*s.people.length*hungerRate(season)/20);

export function changeStock(s,kind,delta,reason) {
  if (!delta) return;
  s.stock[kind]+=delta;
  s.ledger.push({at:s.elapsed,kind,delta,reason});
}
export function spend(s,cost,reason) {
  if (!canPay(s.stock,cost)) return false;
  for (const [kind,n] of Object.entries(cost)) changeStock(s,kind,-n,reason);
  return true;
}
export function dailyFlow(s) {
  const result=Object.fromEntries(RESOURCES.map(k=>[k,{net:0,items:{}}]));
  for (const e of s.ledger) {
    if (e.at<=s.elapsed-DAY_SECONDS) continue;
    const line=result[e.kind];line.net+=e.delta;
    line.items[e.reason]=(line.items[e.reason]||0)+e.delta;
  }
  return result;
}
export function releaseMaterials(s,p) {
  if (!p.reserved) return;
  for (const [kind,n] of Object.entries(p.reserved)) changeStock(s,kind,n,'Returned materials');
  p.reserved=null;
}
export function reserveBatch(s,p,type) {
  if (p.reserved) return false;
  const recipe=RECIPES[type];
  if (!spend(s,recipe.cost,type)) return false;
  p.reserved=recipe.cost;
  return true;
}
export function floatText(s,b,label,kind) {
  s.effects.push({x:b.x+(b.w||0)/2,y:b.y+(b.h||0)*.28,life:3,label,kind});
}
export function produce(s,kind,amount,reason) {
  changeStock(s,kind,amount,reason);
  s.delivered[kind]+=amount;
}
export function deliver(s,person) {
  const load=person.cargo;
  if (!load) return;
  produce(s,load.kind,load.amount,load.source||'Deliveries');
  person.cargo=null;
}
export function serveMeal(s) {
  const due=s.people.length*hungerRate(s.season)+s.rationRemainder,need=Math.floor(due/40);
  s.rationRemainder=due%40;
  const food=Math.min(need,s.stock.Food),grain=Math.min(need-food,s.stock.Grain);
  const share=need?(food+grain)/need:1;
  const meal=s.hour<12?'Breakfast':'Supper';
  changeStock(s,'Food',-food,meal);changeStock(s,'Grain',-grain,'Emergency meals');
  const depot=s.buildings.find(b=>b.type==='Storage' && b.built);
  if(depot && (food||grain))floatText(s,depot,[food && '−'+food+' Food',grain && '−'+grain+' Grain'].filter(Boolean).join(' / ')+' · '+meal,'meal');
  for (const p of s.people) {
    p.hunger=Math.max(0,p.hunger-share*(s.cooked?26:22));
    if (share===1) p.famished=0;
  }
  s.cooked=false;
  if (share<1) s.log(food+grain?'The settlers shared a short ration.':'The settlers missed a meal.','alert');
}
export function heatCost(s,frost=s.frostNight===s.day) {
  const houses=s.buildings.filter(b=>b.type==='House' && b.built);
  const occupied=Math.min(houses.length,Math.ceil(s.people.length/3));
  const hall=s.buildings.some(b=>b.type==='Village Hall' && b.built);
  return Math.max(0,occupied*((s.hearth?1:2)+(frost?1:0))-(hall?1:0));
}
export function heatHomes(s,frost) {
  const house=s.buildings.find(b=>b.type==='House' && b.built);
  const cost=heatCost(s,frost),burned=Math.min(s.stock.Wood,cost);
  changeStock(s,'Wood',-burned,'Heating');
  s.heating=!house || burned<cost?'cold':s.hearth?'warm':'heated';
  if (house)floatText(s,house,s.heating==='cold'?'Cold · short of wood':'−'+burned+' Wood · Warm','heat');
  s.log(s.heating==='cold'?'Firewood ran short. The cottages are cold.':
    'Warm cottages · '+burned+' wood burned.',s.heating==='cold'?'alert':'home');
}
export function supplyWarning(s) {
  if(s.over || s.victory || !s.people.length)return null;
  const r=dailyRations(s),food=provisions(s),left=16-(s.day-1)%20-1;
  const winter=s.season==='Winter';
  if((winter || s.frostNight===s.day) && s.stock.Wood<heatCost(s))
    return {text:'Short of firewood · '+heatCost(s)+' needed at 20:00',action:'Assign woodcutter',role:'Woodcutter'};
  if(s.season==='Autumn' && left<=2 && food<dailyRations(s,'Winter',5))
    return {text:'Winter in '+left+'d · '+food+' of '+dailyRations(s,'Winter',5)+' rations stored',action:'Plan bakery',plan:'Bakery'};
  if(food<=(s.day===1?2.5:3)*r) {
    const days=Math.floor(10*food/r)/10;
    if(winter && s.stock.Flour>=2 && s.stock.Wood>=1 && s.buildings.some(b=>b.built && b.type==='Bakery') && !s.people.some(p=>p.job==='Cook'))
      return {text:'Frozen fields · '+s.stock.Flour+' flour awaiting a cook',action:'Assign cook',role:'Cook'};
    if(winter)return {text:'Frozen fields · '+days+' days of rations',action:'Assign forager',role:'Forager'};
    return {text:'Pantry · '+days+' days of rations',action:'Plan farm',plan:'Farm'};
  }
  return null;
}
