import { DAY_SECONDS, HEIGHT, WIDTH, PLANS } from './config.js';
import { createSettlement, advance } from './sim.js';
import { layFoundation } from './buildings.js';
import { decide, choiceAvailable } from './events.js';
import { assignJob, welcomeSettler } from './colonists.js';

export const modes=['cover','build','work','dusk'];

// Orders use the same placement, jobs and recruitment rules as a live settlement.
const orders=[
  [1,8,'Farm',18,20], [1,8,'Sawmill',10,14], [1,8,'Well',24,14],
  [2,8,'Windmill',22,12], [2,12,'Farm',30,20], [3,9,'Bakery',24,11],
  [3,12,'House',20,4], [4,9,'Quarry',33,10], [5,9,'Torch',15,12],
  [6,9,'House',16,10], [7,9,'Village Hall',19,8], [8,9,'Torch',23,16],
  [8,12,'Torch',28,10]
];
function orderNear(s,type,x,y) {
  const {w,h}=PLANS[type];
  for(let radius=0;radius<=6;radius++) {
    for(let j=Math.max(0,y-radius);j<=Math.min(HEIGHT-h,y+radius);j++) {
      for(let i=Math.max(0,x-radius);i<=Math.min(WIDTH-w,x+radius);i++) {
        if(Math.max(Math.abs(i-x),Math.abs(j-y))===radius && !layFoundation(s,type,i,j))return true;
      }
    }
  }
  return false;
}
export function manageValley(populationGoal=10) {
  let next=0,assigned=false,lastHour=-1;
  return s=>{
    const choice=s.events.decision;
    if(choice){
      const hasRoom=choice.name!=='Wayfarers at the Bridge' || s.people.length<populationGoal;
      decide(s,hasRoom && choiceAvailable(s,0)?0:1);
    }
    const hour=(s.day-1)*24+Math.floor(s.hour);
    if(hour===lastHour)return;
    lastHour=hour;
    while(next<orders.length) {
      const [day,when,type,x,y]=orders[next];
      if(hour<(day-1)*24+when || !orderNear(s,type,x,y))break;
      next++;
    }
    if(!assigned && s.buildings.some(b=>b.type==='Village Hall')){
      assignJob(s,s.people.find(p=>p.name==='Odo'),'Farmer');assigned=true;
    }
    if(s.people.length<populationGoal && s.stock.Food>=14)welcomeSettler(s);
  };
}
export function stageShot(mode,ui) {
  const s=createSettlement(),manage=manageValley(mode==='work'?8:mode==='dusk'?11:10);
  let cookReassigned=false;
  const [day,hour]={cover:[14,9],build:[3,10],work:[9,7],dusk:[18,20+5/60]}[mode];
  const end=((day-1)+(hour-8)/24)*DAY_SECONDS;
  while(s.elapsed<end && !s.over && !s.victory){
    manage(s);
    if(mode==='dusk' && s.day>=13 && !cookReassigned){
      assignJob(s,s.people.find(p=>p.job==='Cook'),'Woodcutter');
      cookReassigned=true;
    }
    advance(s,Math.min(.25,end-s.elapsed));
  }
  ui.welcome=false;ui.buildOpen=true;ui.category=mode==='build'?'Food':mode==='work'?'Industry':mode==='cover'?'All':'Civic';
  if(mode==='build'){ui.plan='Well';ui.hover={x:22,y:17};}
  if(mode==='cover' || mode==='work'){
    const cook=s.people.find(p=>p.name==='Anselm');
    const active=()=>mode==='work'?cook.action==='bake' && cook.phase==='work' && cook.timer<3:
      s.effects.some(f=>f.label==='+6 Bread' || f.kind==='Flour');
    while(!active() && s.hour<17.5){manage(s);advance(s,.25);}
    if(mode==='cover'){ui.zoom=1.1;ui.focus={x:21,y:13};}
    if(mode==='work'){ui.zoom=1.45;ui.focus={x:23,y:14};ui.personId=cook.id;}
  }
  s.paused=false;
  return s;
}
