import { PEOPLE } from './config.js';
import { passable, route } from './world.js';
import { beds, buildStep, entrance, finished, reap } from './buildings.js';
import { deliver, spend } from './resources.js';

const STARTS=[[12.9,9.8],[27.2,20.5],[32.4,14.9],[16,14.3],[21.3,13.6],[16.3,18.4]];
export function createPeople() {
  return PEOPLE.map(([name,job,coat,skin,hair],i)=>({
    id:i,name,job,coat,skin,hair,x:STARTS[i][0],y:STARTS[i][1],facing:i%2?1:-1,
    hunger:16+i*2,famished:0,cargo:null,phase:'idle',task:'Settling in',action:'',
    target:null,path:[],timer:0,beat:i*.72,revision:0
  }));
}
const newcomers=['Sorrel','Hale','Nell','Ivo','Miri','Ash','Reeve','Ada','Roan'];
export function welcomeSettler(s) {
  const i=s.arrivals;
  if (s.over || i>=newcomers.length || s.people.length>=beds(s)) return false;
  const home=finished(s,'House').at(-1),door=entrance(s,home);
  if (!door || !spend(s.stock,{Food:6})) return false;
  const roles=[1,0,5,3,2,4];
  const p=createPeople()[roles[i%roles.length]];
  Object.assign(p,{...door,id:6+i,name:newcomers[i],task:'Unpacking'});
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
  Object.assign(p,{phase:'walk',path,action,task,target,timer:duration,revision:s.revision});
  return true;
}
function toBuilding(s,p,b,action,task,duration) {
  return b && travel(s,p,entrance(s,b,p),action,task,b,duration);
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
function chooseTask(s,p) {
  const depot=nearest(p,finished(s,'Storage'))[0];
  if (p.cargo && toBuilding(s,p,depot,'deposit','Hauling '+p.cargo.kind.toLowerCase(),.5)) return;
  if (s.hour>=19 || s.hour<6) {
    const homes=finished(s,'House'),home=homes[p.id%homes.length];
    if (toBuilding(s,p,home,'sleep','Heading home',4)) return;
  }
  const site=s.buildings.find(b=>!b.built);
  const builder=p.job==='Builder' || !s.people.some(q=>q.job==='Builder');
  if (site && builder && toBuilding(s,p,site,'build','Building '+site.type.toLowerCase(),.5)) return;
  switch (p.job) {
    case 'Woodcutter':
      if (gather(s,p,['pine','oak'],'chop','Felling timber',5.4)) return;
      break;
    case 'Farmer': {
      const farms=nearest(p,finished(s,'Farm')).sort((a,b)=>b.growth-a.growth);
      if (farms[0] && toBuilding(s,p,farms[0],'farm',farms[0].growth>=.95?'Reaping crops':'Tending crops',3.5)) return;
      break;
    }
    case 'Miner':
      if (toBuilding(s,p,nearest(p,finished(s,'Quarry'))[0],'mine','Cutting slate',5)) return;
      if (gather(s,p,['rock'],'stone','Gathering stone',7)) return;
      break;
    case 'Builder':
      if (s.stock.Wood>=3 && s.stock.Planks<32 && toBuilding(s,p,finished(s,'Sawmill')[0],'saw','Sawing planks',4)) return;
      if (toBuilding(s,p,depot,'sort','Stacking supplies',5)) return;
      break;
    case 'Cook':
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
  const berry=s.world.objects.find(o=>o.kind==='berry' && o.ready<=s.elapsed && Math.hypot(o.x-x,o.y-y)<1.35);
  if (!passable(s,Math.floor(x),Math.floor(y))) return false;
  if (p.cargo) return travel(s,p,{x,y},'order','Following orders',3);
  return travel(s,p,{x,y},berry?'forage':'order',berry?'Foraging on order':'Following orders',berry,berry?3.5:3);
}
function finishTask(s,p) {
  const t=p.target;
  let load=null;
  switch (p.action) {
    case 'deposit': deliver(s,p); break;
    case 'chop': case 'stone': case 'forage':
      if (t && t.ready<=s.elapsed) {
        const pick=p.action==='forage',wood=p.action==='chop';
        const berries=s.season==='Winter'?1:2;
        load={kind:pick?'Food':wood?'Wood':'Stone',amount:pick?berries:wood?4:2};
        t.ready=s.elapsed+(pick?196:wood?230:52); s.revision++;
      }
      break;
    case 'mine': load={kind:'Stone',amount:5}; break;
    case 'farm':
      if (t.growth>=.985) load={kind:'Food',amount:reap(s,t)};
      else t.growth=Math.min(1,t.growth+.008);
      break;
    case 'saw':
      if (spend(s.stock,{Wood:3})) load={kind:'Planks',amount:2};
      break;
    case 'cook': s.cooked=true; break;
  }
  if (load && load.amount>0) p.cargo=load;
  idle(p,'Planning next task',.25);
}
export function stepPeople(s,dt) {
  for (const p of s.people) {
    const pace=p.hunger>75?.56:p.hunger>50?.8:1;
    p.beat+=dt*pace;
    if (p.phase==='idle') {
      p.timer-=dt;
      if (p.timer<=0) chooseTask(s,p);
    } else if (p.phase==='walk') {
      if (p.revision!==s.revision && p.path.some(q=>!passable(s,Math.floor(q.x),Math.floor(q.y)))) {
        idle(p,'Finding a new path',.1); continue;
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
