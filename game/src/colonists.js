import { PEOPLE, RECIPES, MORALE_PACE, DAY_SECONDS } from './config.js';
import { buildingAt, passable, route } from './world.js';
import { beds, buildStep, entrance, entrances, finished, reap } from './buildings.js';
import { deliver, spend, releaseMaterials, reserveBatch, canPay, floatText } from './resources.js';

const STARTS=[[12.9,9.8],[27.2,20.5],[32.4,14.9],[16,14.3],[21.3,13.6],[16.3,18.4]];
export function createPeople() {
  return PEOPLE.map(([name,job,coat,skin,hair],i)=>({
    id:i,name,job,coat,skin,hair,x:STARTS[i][0],y:STARTS[i][1],facing:i%2?1:-1,
    hunger:16+i*2,famished:0,householdFirst:true,cargo:null,phase:'idle',task:'Settling in',action:'',
    target:null,path:[],reserved:0,timer:0,beat:i*.72,revision:0
  }));
}
const newcomers=['Sorrel','Hale','Nell','Ivo','Miri','Ash','Reeve','Ada','Roan'];
export function welcomeSettler(s,arrival) {
  const i=s.arrivals;
  if (s.over || i>=newcomers.length || s.people.length>=beds(s)) return false;
  const home=finished(s,'House').at(-1),door=entrance(s,home);
  if (!(arrival||door) || !spend(s,{Food:6},'Welcome supper')) return false;
  const roles=[1,0,5,3,2,4];
  const p=createPeople()[roles[i%roles.length]];
  Object.assign(p,{...(arrival||door),id:6+i,name:newcomers[i],task:'Unpacking'});
  s.people.push(p); s.arrivals++;
  s.log(p.name+' joined as a '+p.job.toLowerCase()+'.','home');
  return true;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function nearest(p,list) { return [...list].sort((a,b)=>distance(p,a)-distance(p,b)); }
function travel(s,p,dest,action,task,target,duration) {
  if (!dest) return false;
  const path=route(s,p,dest);
  if (!path) return false;
  releaseMaterials(s,p);
  Object.assign(p,{phase:'walk',path,action,task,target,timer:duration,revision:s.revision});
  return true;
}
function toBuilding(s,p,b,action,task,duration) {
  return b && entrances(s,b,p).some(door=>travel(s,p,door,action,task,b,duration));
}
function gather(s,p,kinds,action,task,duration) {
  const available=s.world.objects.filter(o=>kinds.includes(o.kind) && o.ready<=s.elapsed &&
    !s.people.some(other=>other!==p && other.target===o));
  for (const o of nearest(p,available)) {
    const dest={x:Math.floor(o.x)+.5,y:Math.floor(o.y)+.81};
    if (passable(s,Math.floor(dest.x),Math.floor(dest.y)) && travel(s,p,dest,action,task,o,duration)) return true;
  }
  return false;
}
function idle(p,text,seconds=2) {
  Object.assign(p,{phase:'idle',task:text,timer:seconds,target:null,action:'',path:[]});
}
export function assignJob(s,p,job) {
  const role=PEOPLE.find(a=>a[1]===job);
  if (!role) return;
  if(job==='Farmer' && p.job!==job)s.tutorial.farmer=true;
  releaseMaterials(s,p); p.job=job; p.coat=role[2]; p.order=null;
  idle(p,'Assigned as '+job,.2);
}
const free = (s,p,target) => !s.people.some(q=>q!==p && q.target===target);
function chooseTask(s,p) {
  const depot=nearest(p,finished(s,'Storage'))[0];
  if (p.cargo) {
    for (const b of nearest(p,finished(s,'Storage'))) {
      if (toBuilding(s,p,b,'deposit','Hauling '+p.cargo.kind.toLowerCase(),.5)) return;
    }
    idle(p,'Waiting for a storage route'); return;
  }
  if (p.order) {
    const {x,y}=p.order; p.order=null;
    if (orderSettler(s,p,x,y)) return;
  }
  if (s.hour>=19 || s.hour<6) {
    const homes=finished(s,'House'),home=homes[Math.floor(s.people.indexOf(p)/3)];
    if (toBuilding(s,p,home,'sleep','Heading home',4)) return;
  }
  if (p.job==='Cook' && p.householdFirst) {
    if (!s.cooked && toBuilding(s,p,depot,'cook','Preparing supper',4)) return;
    const coldNight=s.season==='Winter' || s.frostNight===s.day;
    if (coldNight && !s.hearth && toBuilding(s,p,nearest(p,finished(s,'House'))[0],'hearth','Tending the hearth',5)) return;
  }
  const builder=p.job==='Builder' || !s.people.some(q=>q.job==='Builder');
  if (builder) for (const site of nearest(p,s.buildings.filter(b=>!b.built))) {
    if (toBuilding(s,p,site,'build','Building '+site.type.toLowerCase(),.5)) return;
  }
  switch (p.job) {
    case 'Woodcutter':
      if (gather(s,p,['driftwood'],'salvage','Gathering driftwood',1)) return;
      if (gather(s,p,['pine','oak'],'chop','Felling timber',5.4)) return;
      break;
    case 'Farmer': {
      const farms=nearest(p,finished(s,'Farm').filter(b=>free(s,p,b) && (s.season!=='Winter' || b.growth>=.985))).sort((a,b)=>b.growth-a.growth);
      for (const farm of farms) if (toBuilding(s,p,farm,'farm',farm.growth>=.95?'Reaping crops':'Tending crops',3.5)) return;
      break;
    }
    case 'Miner':
      if (toBuilding(s,p,nearest(p,finished(s,'Quarry'))[0],'mine','Cutting slate',5)) return;
      if (gather(s,p,['rock'],'stone','Gathering stone',7)) return;
      break;
    case 'Builder':
      if (s.stock.Wood>=3 && s.stock.Planks<32) {
        for (const mill of nearest(p,finished(s,'Sawmill').filter(b=>free(s,p,b)))) {
          if (toBuilding(s,p,mill,'saw','Sawing planks',4)) {
            reserveBatch(s,p,'Sawmill'); return;
          }
        }
      }
      if (toBuilding(s,p,depot,'sort','Stacking supplies',5)) return;
      break;
    case 'Cook':
      if(canPay(s.stock,RECIPES.Bakery.cost)){
        for(const oven of nearest(p,finished(s,'Bakery').filter(b=>free(s,p,b)))){
          if(toBuilding(s,p,oven,'bake','Baking bread',RECIPES.Bakery.time)){
            reserveBatch(s,p,'Bakery');return;
          }
        }
      }
      if (!s.cooked && toBuilding(s,p,depot,'cook','Preparing supper',4)) return;
      if (toBuilding(s,p,nearest(p,finished(s,'House'))[0],'hearth','Tending the hearth',5)) return;
      break;
    case 'Forager':
      if (gather(s,p,['berry'],'forage','Picking berries',5)) return;
      break;
  }
  idle(p,'Taking a breather',3);
}
export function orderSettler(s,p,x,y) {
  const site=buildingAt(s.buildings,x,y);
  if (site?.built || (!site && !passable(s,Math.floor(x),Math.floor(y)))) return false;
  const kinds={pine:['Woodcutter','chop','Felling timber',5.4],oak:['Woodcutter','chop','Felling timber',5.4],
    rock:['Miner','stone','Gathering stone',7],berry:[null,'forage','Foraging on order',3.5],
    driftwood:[null,'salvage','Gathering driftwood',1]};
  const object=nearest({x,y},s.world.objects.filter(o=>kinds[o.kind] && o.ready<=s.elapsed && distance(o,{x,y})<1.15))[0];
  if (!site && object && !free(s,p,object)) return false;
  const [job,action,task,duration]=site?['Builder','build','Building '+site.type.toLowerCase(),.5]:
    object?kinds[object.kind]:[null,'order','Following orders',3];
  let moved;
  if (site) moved=toBuilding(s,p,site,action,task,duration);
  else moved=travel(s,p,object?{x:Math.floor(object.x)+.5,y:Math.floor(object.y)+.81}:{x,y},action,task,object,duration);
  if (!moved) return false;
  p.order=null;
  if (job) {p.job=job; p.coat=PEOPLE.find(a=>a[1]===job)[2];}
  if (p.cargo && action!=='order') {p.order={x,y}; idle(p,'Delivering before work',0);}
  return true;
}
function finishTask(s,p) {
  const t=p.target;
  let load=null;
  switch (p.action) {
    case 'deposit':
      if(p.cargo?.source==='Bakery'){s.firstBread=true;s.breadUntil=s.elapsed+DAY_SECONDS/2;}
      deliver(s,p); break;
    case 'chop': case 'stone': case 'forage':
      if (t && t.ready<=s.elapsed) {
        const pick=p.action==='forage',wood=p.action==='chop';
        const berries=s.season==='Winter'?1:2;
        load={kind:pick?'Food':wood?'Wood':'Stone',source:pick?'Berries':wood?'Timber':'Outcrop',amount:pick?berries:wood?4:2};
        t.ready=s.elapsed+(pick?196:wood?230:52); s.revision++;
      }
      break;
    case 'salvage':
      if (s.world.objects.includes(t)) {
        s.world.objects.splice(s.world.objects.indexOf(t),1);
        load={kind:'Wood',amount:4,source:'Driftwood'};
      }
      break;
    case 'mine': load={kind:'Stone',amount:5,source:'Quarry'}; break;
    case 'farm':
      if (t.growth>=.985) load={kind:'Grain',amount:reap(s,t),source:'Harvest'};
      else if (s.season!=='Winter') t.growth=Math.min(1,t.growth+.008);
      break;
    case 'saw':
    case 'bake':
      if (p.reserved) {
        const recipe=RECIPES[t.type];p.reserved=null;load={kind:recipe.kind,amount:recipe.amount,source:t.type};
      }
      break;
    case 'hearth': s.hearth=true; break;
    case 'cook': s.cooked=true; break;
  }
  if (load && load.amount>0) {
    p.cargo=load;floatText(s,t||p,'+'+load.amount+' '+(p.action==='bake'?'Bread':load.kind),load.kind);
  }
  idle(p,'Planning next task',.25);
}
export function workVerb(p) {
  if(p.cargo && !p.action)return 'Carry';
  if(p.action==='farm')return p.task.startsWith('Reaping')?'Reap':'Tend';
  const verbs={deposit:'Haul',bake:'Bake',chop:'Chop',stone:'Mine',mine:'Quarry',forage:'Pick',salvage:'Gather',
    build:'Build',saw:'Saw',sort:'Sort',cook:'Cook',hearth:'Stoke',sleep:p.phase==='work'?'Rest':'Home',order:'Move'};
  return verbs[p.action] || (p.timer>1?'Idle':'Plan');
}
export function personalNeed(s,p) {
  if(p.hunger>50)return ['Hungry','Assign a forager or bake grain into bread.','#f3aa72'];
  if(s.heating==='cold')return ['Cold','Gather firewood before the next cold night.','#9bdcec'];
  if(!p.action && p.timer>1)return ['Idle','Choose a job with an available workplace.','#eac67c'];
  if(s.morale==='Happy' && p.hunger<30)return ['Happy','Fed and sheltered. Work pace benefits from high morale.','#bad588'];
  return ['Settled','Meals are served at 08:00 and 18:00.','#bad1a8'];
}
export function stepPeople(s,dt) {
  for (const p of s.people) {
    if (p.target?.type && !s.buildings.includes(p.target)) idle(p,'Finding new work',.1);
    const pace=(p.hunger>75?.56:p.hunger>50?.8:1)*MORALE_PACE[s.morale]*(s.slowDay===s.day?.85:1);
    p.beat+=dt*pace;
    if (p.phase==='idle') {
      p.timer-=dt;
      if (p.timer<=0) chooseTask(s,p);
    } else if (p.phase==='walk') {
      if (p.revision!==s.revision && p.path.some(q=>!passable(s,Math.floor(q.x),Math.floor(q.y)))) {
        releaseMaterials(s,p); idle(p,'Finding a new path',.1); continue;
      }
      p.revision=s.revision;
      const loadPace = p.cargo && p.cargo.amount >= 3 ? .84 : 1;
      let left=dt*1.45*pace*loadPace;
      while (left>0 && p.path.length) {
        const dest=p.path[0], d=distance(p,dest);
        if (Math.abs(dest.x-p.x)>.02) p.facing=Math.sign(dest.x-p.x);
        if (d<=left) { p.x=dest.x; p.y=dest.y; left-=d; p.path.shift(); }
        else {p.x+=(dest.x-p.x)*left/d; p.y+=(dest.y-p.y)*left/d; left=0;}
      }
      if (!p.path.length) {
        p.phase='work';
        if (p.action==='sleep') p.task='Resting at home';
        if (p.action==='order') p.task='At your marker';
        if (p.target && Math.abs(p.target.x-p.x)>.1) p.facing=Math.sign(p.target.x-p.x);
      }
    } else {
      if (p.action==='build') {
        if (buildStep(s,p.target,dt*pace)) idle(p,'Finishing up',.4);
        continue;
      }
      const beat=Math.floor(p.timer);
      p.timer-=dt*pace;
      if (p.timer>0 && beat!==Math.floor(p.timer) && beat%2===0 && ['chop','mine','stone','saw'].includes(p.action)) s.sound('chop');
      if (p.timer<=0) finishTask(s,p);
    }
  }
}
