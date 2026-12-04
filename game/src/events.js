import { WIDTH } from './config.js';
import { BRIDGE_Y, streamX, passable } from './world.js';
import { mulberry32 } from './random.js';
import { finished, beds } from './buildings.js';
import { spend, changeStock } from './resources.js';
import { welcomeSettler } from './colonists.js';

export function eventCalendar(seed) {
  const random=mulberry32(seed+91);
  return {random,next:3+Math.floor(random()*2),seen:{},guests:[],banner:null,decision:null};
}
export function acceptWayfarer(s) {
  const guests=s.events.guests;
  if (!guests.length || !welcomeSettler(s,guests[0])) return false;
  guests.shift();
  return true;
}
const options={
  'Wayfarers at the Bridge':['Accept · 1 settler, 6 food & a bed','Trade farewells · +4 wood'],
  'Early Frost':['Bank the hearth · 3 stone, avert frost','Weather the frost · +1 wood per home tonight'],
  'Autumn Rain':['Fill the cisterns · +35% field growth','Recover fallen timber · +8 wood']
};
export function choiceAvailable(s,index){
  const d=s.events.decision;
  if(!d || (index!==0 && index!==1))return false;
  if(index===1)return true;
  if(d.name==='Wayfarers at the Bridge')return s.events.guests.length>0 && s.arrivals<9 && s.people.length<beds(s) && s.stock.Food>=6;
  return d.name!=='Early Frost' || s.stock.Stone>=3;
}
export function decide(s,index){
  if(!choiceAvailable(s,index))return false;
  const e=s.events,name=e.decision.name;
  switch(name){
    case 'Wayfarers at the Bridge':
      if(index===0){if(!acceptWayfarer(s))return false;}
      else {changeStock(s,'Wood',4,'Travelers’ gift');e.guests=[];}
      break;
    case 'Early Frost':
      if(index===0)spend(s,{Stone:3},'Banked hearth');
      else s.frostNight=s.day;
      break;
    case 'Autumn Rain':
      if(index===0)for(const b of finished(s,'Farm'))b.growth=Math.min(1,b.growth+.35);
      else changeStock(s,'Wood',8,'Storm timber');
      break;
  }
  const waiting=name==='Wayfarers at the Bridge' && e.guests.length;
  const message=options[name][index]+(waiting?' · A traveler waits at the bridge.':'');e.decision=null;
  e.banner={name,message,until:s.elapsed+8};
  s.log(name+' · '+message,'decision');
  return true;
}
export function newDayEvent(s) {
  const e=s.events;
  if (s.day!==e.next) return;
  e.next+=3+Math.floor(e.random()*2);
  const pool=['Wayfarers at the Bridge','Driftwood on the Bank'];
  if (s.season!=='Summer') pool.push('Early Frost');
  if (s.season==='Autumn') pool.push('Autumn Rain');
  const oldest=Math.min(...pool.map(key=>e.seen[key]||0));
  const choices=pool.filter(key=>(e.seen[key]||0)===oldest);
  const name=choices.includes('Autumn Rain')?'Autumn Rain':choices[Math.floor(e.random()*choices.length)];
  if(e.guests.length)s.log('The remaining traveler left the bridge.','home');
  e.seen[name]=s.day; e.guests=[];
  let message,icon;
  switch (name) {
    case 'Autumn Rain':
      message='Choose how to use the storm.'; icon='wheat'; break;
    case 'Wayfarers at the Bridge': {
      const n=1+Math.floor(e.random()*2),x=streamX(BRIDGE_Y,s.world.seed);
      for (let i=0;i<n;i++) e.guests.push({x:x+i*.65,y:BRIDGE_Y});
      message=n===1?'One traveler asks for a bed.':'Two travelers ask for beds.'; icon='home'; break;
    }
    case 'Early Frost':
      message='A cold front is coming. Without a torch, tomorrow’s work slows after an unprotected frost.'; icon='snow'; break;
    case 'Driftwood on the Bank': {
      const bank=s.world.tiles.flatMap((tile,i)=>{
        const x=i%WIDTH+.5,y=Math.floor(i/WIDTH)+.5;
        const d=x-streamX(y,s.world.seed);
        return d>1.7 && d<2.8 && !tile.bridge && passable(s,Math.floor(x),Math.floor(y))?[{x,y}]:[];
      });
      for (let i=0;i<3 && bank.length;i++) {
        const [spot]=bank.splice(Math.floor(e.random()*bank.length),1);
        s.world.objects.push({...spot,kind:'driftwood',variant:i,ready:0});
      }
      message='Loose logs washed ashore. Send a settler to collect them.'; icon='Wood'; break;
    }
  }
  if(options[name])e.decision={name,options:options[name],remaining:8,defaultIndex:name==='Autumn Rain'?0:1};
  e.banner={name,message,until:s.elapsed+18};
  s.log(name+' · '+message,icon);
}
