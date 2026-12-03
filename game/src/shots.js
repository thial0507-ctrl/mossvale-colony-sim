import { DAY_SECONDS } from './config.js';
import { createSettlement, advance } from './sim.js';
import { finished, layFoundation } from './buildings.js';
import { assignJob, welcomeSettler } from './colonists.js';

export const modes=['cover','build','work','dusk'];
export function stageShot(mode,ui) {
  const s=createSettlement(),wren=s.people.find(p=>p.name==='Wren');
  function until(day,hour,ready){
    const end=((day-1)+(hour-8)/24)*DAY_SECONDS;
    while(s.elapsed<end && !s.over && !s.victory && !(ready && ready()))advance(s,Math.min(.25,end-s.elapsed));
  }
  function build(type,x,y){
    const error=layFoundation(s,type,x,y);
    if(error)throw new Error(type+' at '+x+', '+y+' · '+error);
  }
  ui.welcome=false;ui.buildOpen=true;
  build('Farm',18,20);
  if(mode==='build'){
    until(4,10);
    ui.plan='Well';ui.hover={x:22,y:17};
    return s;
  }
  build('Well',24,14);
  build('Sawmill',mode==='work'?27:10,mode==='work'?12:14);
  build('Quarry',33,10);
  until(2,11);
  build('Farm',30,20);
  until(3,12);
  build('House',20,4);
  // Once the cottage timber is milled, send the builder to help with the harvest.
  until(6,9,()=>s.stock.Planks>=6 && finished(s,'House').length>=3);
  assignJob(s,wren,'Farmer');
  until(6,10);
  welcomeSettler(s);
  build('Torch',15,12);build('Torch',23,15);build('Torch',28,10);
  if(mode==='work'){
    until(8,7);
    assignJob(s,wren,'Builder');
    const miner=s.people.find(p=>p.job==='Miner');
    until(8,18,()=>miner.cargo?.kind==='Stone' && miner.action==='deposit' && wren.action==='saw' && wren.phase==='work');
    ui.zoom=1.45;ui.focus={x:26.5,y:13};ui.personId=miner.id;
    return s;
  }
  build('Farm',18,16);
  until(8,9);
  welcomeSettler(s);welcomeSettler(s);
  until(11,11);
  build('House',16,10);
  until(13,7);
  assignJob(s,wren,'Builder');
  if(mode==='dusk'){
    until(18,19.5);
    return s;
  }
  until(13,18,()=>wren.action==='saw' && wren.phase==='work' && finished(s,'Farm').filter(f=>f.growth>.68).length>=3);
  return s;
}
