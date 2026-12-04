import { PLANS, RECIPES, WIDTH, HEIGHT } from './config.js';
import { buildingAt, tileAt, passable, reachable, fertileAt } from './world.js';
import { canPay, spend, releaseMaterials, changeStock, reserveBatch, produce, floatText } from './resources.js';

export function erect(s,type,x,y,built=true) {
  const {w,h,work}=PLANS[type];
  const b={id:s.nextId++,type,x,y,w,h,work:built?work:0,built,growth:built?.84:0,harvestRemainder:0};
  s.buildings.push(b);
  s.world.objects=s.world.objects.filter(o=>!(o.x>=x && o.x<x+w && o.y>=y && o.y<y+h));
  s.revision++;
  return b;
}
export const finished = (s,type) => s.buildings.filter(b=>b.built && b.type===type);
export const beds = s => finished(s,'House').length*3;
export function entrances(s,b,from) {
  const spots=[];
  for (let x=b.x; x<b.x+b.w; x++) {
    spots.push({x:x+.5,y:b.y+b.h+.5},{x:x+.5,y:b.y-.5});
  }
  for (let y=b.y; y<b.y+b.h; y++) spots.push({x:b.x-.5,y:y+.5},{x:b.x+b.w+.5,y:y+.5});
  const valid=spots.filter(p=>passable(s,Math.floor(p.x),Math.floor(p.y)));
  if (from) valid.sort((a,c)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(c.x-from.x,c.y-from.y));
  return valid;
}
export const entrance = (s,b,from) => entrances(s,b,from)[0];
export const irrigates = (well,farm) => Math.hypot(well.x+well.w/2-farm.x-farm.w/2,
  well.y+well.h/2-farm.y-farm.h/2)<10;
export function placement(s,type,x,y) {
  const {w,h,cost}=PLANS[type];
  if (x<0 || y<0 || x+w>WIDTH || y+h>HEIGHT) return 'Outside the valley';
  let rock=false;
  for (let j=y;j<y+h;j++) for (let i=x;i<x+w;i++) {
    const t=tileAt(s.world,i,j);
    if (t.type==='rock') rock=true;
    if (t.type==='water' || t.bridge) return 'Keep the waterway clear';
    if (buildingAt(s.buildings,i+.5,j+.5)) return 'Already occupied';
  }
  if (s.people.some(p=>p.x>=x && p.x<x+w && p.y>=y && p.y<y+h)) return 'A settler is standing here';
  const onSite=s.world.objects.filter(o=>o.x>=x && o.y>=y && o.x<x+w && o.y<y+h);
  if (type==='Quarry' && !rock && !onSite.some(o=>o.kind==='rock')) return 'Build on a rock outcrop';
  if (onSite.some(o=>o.kind==='oak' || o.kind==='pine' || (o.kind==='rock' && type!=='Quarry'))) return 'Needs open ground';
  if (!canPay(s.stock,cost)) return 'More supplies needed';
  const plan={x,y,w,h}, worker=s.people.find(p=>p.job==='Builder')||s.people[0];
  if (!worker) return 'No route to this site';
  s.buildings.push(plan);
  try {
    const region=reachable(s,worker);
    const accessible=b=>entrances(s,b).some(p=>region[Math.floor(p.y)*WIDTH+Math.floor(p.x)]>=0);
    if (!accessible(plan)) return 'No route to this site';
    for (const b of s.buildings) {
      if ((b.type==='House' || b.type==='Storage') && !accessible(b)) return 'Keep a route to the '+b.type.toLowerCase();
    }
  } finally { s.buildings.pop(); }
  return '';
}
export function layFoundation(s,type,x,y) {
  const error=placement(s,type,x,y);
  if (error) return error;
  spend(s,PLANS[type].cost,'Construction');
  erect(s,type,x,y,false);
  if(type==='Farm')s.tutorial.farm=true;
  s.log(type+' construction ordered.','build');
  return '';
}
export function refundFor(b) {
  return Object.entries(PLANS[b.type].cost).map(([kind,cost])=>[kind,b.built?Math.floor(cost/2):cost]);
}
export function demolish(s,b) {
  if (!s.buildings.includes(b) || (b.built && b.type==='Storage' && finished(s,'Storage').length===1)) return false;
  for (const p of s.people) if (p.target===b) releaseMaterials(s,p);
  releaseMaterials(s,b);
  for (const [kind,amount] of refundFor(b)) changeStock(s,kind,amount,'Salvage');
  s.buildings.splice(s.buildings.indexOf(b),1); s.revision++;
  s.log(b.type+(b.built?' dismantled.':' foundation cancelled.'),'build');
  return true;
}
export function buildStep(s,b,dt) {
  if (b.built) return true;
  b.work+=dt;
  if (b.work<PLANS[b.type].work) return false;
  b.built=true; b.work=PLANS[b.type].work;
  if(b.type==='House')s.tutorial.house=true;
  s.revision++; s.log(b.type+' completed.','build'); s.sound('complete');
  return true;
}
export function growCrops(s,dt) {
  if (s.season==='Winter') return;
  const wells=finished(s,'Well');
  for (const farm of finished(s,'Farm')) {
    const watered=wells.some(w=>irrigates(w,farm));
    farm.growth=Math.min(1,farm.growth+dt/(watered?60:100));
  }
}
export function reap(s,farm) {
  const rich=fertileAt(farm.x+farm.w/2,farm.y+farm.h/2);
  const crop=(rich?6:4)*(s.season==='Winter'?.25:1)+farm.harvestRemainder;
  farm.harvestRemainder=crop%1; farm.growth=.04;
  return Math.floor(crop);
}

export function millGrain(s,dt) {
  const recipe=RECIPES.Windmill;
  for(const mill of finished(s,'Windmill')){
    if(!mill.reserved){
      // Without an oven, keep at most one batch of flour.
      if(!finished(s,'Bakery').length && s.stock.Flour>=recipe.amount)continue;
      if(!reserveBatch(s,mill,'Windmill'))continue;
      mill.remaining=recipe.time;
    }
    mill.remaining-=dt;
    if(mill.remaining>0)continue;
    mill.reserved=null;
    produce(s,recipe.kind,recipe.amount,'Windmill');
    floatText(s,mill,'+'+recipe.amount+' Flour','Flour');
  }
}
