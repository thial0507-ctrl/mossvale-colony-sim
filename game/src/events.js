import { WIDTH } from './config.js';
import { BRIDGE_Y, streamX, passable } from './world.js';
import { mulberry32 } from './random.js';
import { finished } from './buildings.js';
import { welcomeSettler } from './colonists.js';

export function eventCalendar(seed) {
  const random=mulberry32(seed+91);
  return {random,next:3+Math.floor(random()*2),seen:{},guests:[],banner:null};
}
export function acceptWayfarer(s) {
  const guests=s.events.guests;
  if (!guests.length || !welcomeSettler(s,guests[0])) return false;
  guests.shift();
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
  e.seen[name]=s.day; e.guests=[];
  let message,icon;
  switch (name) {
    case 'Autumn Rain':
      for (const b of finished(s,'Farm')) b.growth=Math.min(1,b.growth+.35);
      message='All fields gained 35% growth.'; icon='wheat'; break;
    case 'Wayfarers at the Bridge': {
      const n=1+Math.floor(e.random()*2),x=streamX(BRIDGE_Y,s.world.seed);
      for (let i=0;i<n;i++) e.guests.push({x:x+i*.65,y:BRIDGE_Y});
      message=n===1?'One traveler asks for a bed.':'Two travelers ask for beds.'; icon='home'; break;
    }
    case 'Early Frost':
      s.frostNight=s.day;
      message='Allow extra firewood tonight. Light a torch to keep tomorrow’s pace.'; icon='snow'; break;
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
  e.banner={name,message,until:s.elapsed+18};
  s.log(name+' · '+message,icon);
}
