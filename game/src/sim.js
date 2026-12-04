import { DAY_SECONDS, SEASONS, START_BUILDINGS, SEED, RESOURCES } from './config.js';
import { makeWorld } from './world.js';
import { createPeople, stepPeople } from './colonists.js';
import { erect, finished, beds, growCrops, millGrain } from './buildings.js';
import { makeStock, dailyRations, hungerRate, serveMeal, heatHomes, releaseMaterials, provisions } from './resources.js';
import { eventCalendar, newDayEvent, decide } from './events.js';
import { checkMilestones, checkTutorial } from './milestones.js';

const seasonNews={Spring:'Thaw water runs under the bridge.',Summer:'The long light settles over the fields.',
  Autumn:'The grain is turning gold. Fill the winter stores.',Winter:'Snow has sealed the fields until spring.'};

export function createSettlement(seed=SEED) {
  const s={
    world:makeWorld(seed),stock:makeStock(),delivered:Object.fromEntries(RESOURCES.map(k=>[k,0])),ledger:[],
    rank:0,firstBread:false,breadUntil:0,tutorial:{farm:false,farmer:false,house:false,reward:false},
    people:createPeople(),buildings:[],nextId:1,revision:0,rationRemainder:0,cooked:false,elapsed:0,
    day:1,hour:8,season:'Spring',speed:1,paused:true,over:false,morale:'Content',
    events:eventCalendar(seed),hearth:false,heating:null,frostNight:0,slowDay:0,victory:false,
    history:[],effects:[],sound:()=>{}, lastShortage:false,arrivals:0
  };
  s.log=(message,kind='leaf')=>{
    s.history.unshift({message,kind,day:s.day,hour:s.hour});
    s.history.length=Math.min(64,s.history.length);
  };
  for (const [type,x,y] of START_BUILDINGS) erect(s,type,x,y);
  s.log('Six settlers founded Fern Hollow.','home');
  return s;
}
export function timeText(hour) {
  const mins=Math.floor(hour*12+1e-8)*5;
  return String(Math.floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
}
export const daylight = h => h<5.5 || h>=21?'Night':h<7?'Dawn':h<12?'Morning':h<17.5?'Afternoon':'Dusk';
function updateNeeds(s,dt) {
  for (const p of s.people) {
    p.hunger=Math.min(100,p.hunger+dt*hungerRate(s.season)/DAY_SECONDS);
    if (p.hunger>=99) p.famished+=dt;
  }
  const lost=s.people.filter(p=>p.famished>DAY_SECONDS*.65);
  for (const p of lost) {releaseMaterials(s,p); s.log(p.name+' died of hunger.','alert');}
  if (lost.length) s.people=s.people.filter(p=>!lost.includes(p));
  if (!s.people.length) {s.over=true; s.paused=true; s.morale='Hungry'; return;}
  const avg=s.people.reduce((n,p)=>n+p.hunger,0)/s.people.length;
  const shortage=provisions(s)<dailyRations(s);
  s.morale=avg>70?'Hungry':shortage || avg>50?'Worried':avg<30 && beds(s)>=s.people.length &&
    (s.hour<18 || finished(s,'Torch').length>0)?'Happy':'Content';
  const housedAndFed=!shortage && beds(s)>=s.people.length && avg<50;
  if (housedAndFed && s.breadUntil>s.elapsed) s.morale='Happy';
  if (s.heating==='cold') s.morale='Worried';
  if (housedAndFed && s.morale==='Worried' && finished(s,'Village Hall').length) s.morale='Content';
  if (s.heating==='warm') s.morale=({Hungry:'Worried',Worried:'Content',Content:'Happy',Happy:'Happy'})[s.morale];
  if (shortage && !s.lastShortage) s.log('Food is below one day of rations.','alert');
  s.lastShortage=shortage;
}
export function advance(s,dt,speed=1) {
  if (s.over || s.victory || dt<=0) return;
  if (dt>1) {
    while (dt>0 && !s.over && !s.victory) {const step=Math.min(dt,.25); advance(s,step,speed); dt-=step;}
    return;
  }
  const decision=s.events.decision;
  if(decision){
    decision.remaining-=dt/speed;
    if(decision.remaining<=1e-8)decide(s,decision.defaultIndex);
    return;
  }
  const before=s.hour,previousDay=s.day;
  s.elapsed+=dt;
  const clock=8+s.elapsed*24/DAY_SECONDS, day=1+Math.floor(clock/24);
  s.hour=clock%24;
  if (day!==s.day) {
    s.day=day; s.hearth=false;
    const season=SEASONS[Math.floor((day-1)/5)%4];
    if (s.season!==season) {
      s.season=season; s.log(season+' · '+seasonNews[season],season==='Winter'?'snow':'sun'); s.revision++;
    }
    if(day===21 && s.events.next===day)s.events.next++;
    else newDayEvent(s);
  }
  if (before<6 && s.hour>=6) s.sound('birds');
  if (before<16 && s.hour>=16) s.heating=null;
  if (before<17.5 && s.hour>=17.5 && finished(s,'Torch').length) s.log('The path torches flicker to life at dusk.','sun');
  if ((before<8 && s.hour>=8) || (before<18 && s.hour>=18)) serveMeal(s);
  if (before<20 && s.hour>=20 && (s.season==='Winter' || s.frostNight===day)) {
    heatHomes(s,s.frostNight===day);
    if (s.frostNight===day && !finished(s,'Torch').length) s.slowDay=day+1;
  }
  growCrops(s,dt); millGrain(s,dt); stepPeople(s,dt); updateNeeds(s,dt); checkMilestones(s); checkTutorial(s);
  while (s.ledger.length && s.ledger[0].at<=s.elapsed-DAY_SECONDS) s.ledger.shift();
  if (previousDay===20 && day===21 && !s.over) {
    s.victory=true; s.paused=true; s.log('Fern Hollow survived its first winter.','home'); s.sound('complete');
  }
  for (const fx of s.effects) fx.life-=dt;
  s.effects=s.effects.filter(fx=>fx.life>0);
}
export function tick(s,dt) {
  if (!s.paused) advance(s,dt*s.speed,s.speed);
}
