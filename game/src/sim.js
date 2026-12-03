import { DAY_SECONDS, SEASONS, START_BUILDINGS, SEED } from './config.js';
import { makeWorld } from './world.js';
import { createPeople, stepPeople } from './colonists.js';
import { erect, finished, beds, growCrops } from './buildings.js';
import { makeStock, dailyRations, serveMeal } from './resources.js';

export function createSettlement(seed=SEED) {
  const s={
    world:makeWorld(seed),stock:makeStock(),delivered:{Wood:0,Stone:0,Food:0,Planks:0},
    people:createPeople(),buildings:[],nextId:1,revision:0,cooked:false,elapsed:0,
    day:1,hour:8,season:'Spring',speed:1,paused:true,over:false,morale:'Content',
    history:[],effects:[],sound:()=>{}, lastShortage:false,arrivals:0
  };
  s.log=(message,kind='leaf')=>{
    s.history.unshift({message,kind,day:s.day,hour:s.hour});
    s.history.length=Math.min(16,s.history.length);
  };
  for (const [type,x,y] of START_BUILDINGS) erect(s,type,x,y);
  s.log('Six settlers founded Fern Hollow.','home');
  return s;
}
export function timeText(hour) {
  const mins=Math.floor(hour*12)*5;
  return String(Math.floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
}
export const daylight = h => h<5.5 || h>=21?'Night':h<7?'Dawn':h<12?'Morning':h<17.5?'Afternoon':'Dusk';
function updateNeeds(s,dt) {
  for (const p of s.people) {
    p.hunger=Math.min(100,p.hunger+dt*40/DAY_SECONDS);
    if (p.hunger>=99) p.famished+=dt;
  }
  const lost=s.people.filter(p=>p.famished>DAY_SECONDS*.65);
  for (const p of lost) s.log(p.name+' died of hunger.','alert');
  if (lost.length) s.people=s.people.filter(p=>!lost.includes(p));
  if (!s.people.length) {s.over=true; s.paused=true; s.morale='Hungry'; return;}
  const avg=s.people.reduce((n,p)=>n+p.hunger,0)/s.people.length;
  const shortage=s.stock.Food<dailyRations(s);
  s.morale=avg>70?'Hungry':shortage || avg>50?'Worried':avg<30 && beds(s)>=s.people.length &&
    (s.hour<18 || finished(s,'Torch').length>0)?'Happy':'Content';
  if (shortage && !s.lastShortage) s.log('Food is below one day of rations.','alert');
  s.lastShortage=shortage;
}
export function advance(s,dt) {
  if (s.over || dt<=0) return;
  const before=s.hour;
  s.elapsed+=dt; s.hour+=dt*24/DAY_SECONDS;
  if (s.hour>=24) {
    s.day++; s.hour-=24;
    const season=SEASONS[Math.floor((s.day-1)/5)%4];
    if (s.season!==season) {s.season=season; s.log(season+' has arrived.','sun'); s.revision++;}
    if (s.day===21) s.log('Fern Hollow survived its first winter.','home');
  }
  if (before<6 && s.hour>=6) s.sound('birds');
  if ((before<8 && s.hour>=8) || (before<18 && s.hour>=18)) serveMeal(s);
  growCrops(s,dt); stepPeople(s,dt); updateNeeds(s,dt);
  for (const fx of s.effects) fx.life-=dt;
  s.effects=s.effects.filter(fx=>fx.life>0);
}
export function tick(s,dt) {
  if (!s.paused) advance(s,dt*s.speed);
}
