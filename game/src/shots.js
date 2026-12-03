import { DAY_SECONDS, EXPANDED_BUILDINGS, SEED } from './config.js';
import { createSettlement, advance } from './sim.js';
import { erect, entrance, finished } from './buildings.js';
import { route } from './world.js';

export const modes=['cover','build','work','dusk'];
function working(p,x,y,action,task,target,facing=1) {
  Object.assign(p,{x,y,facing,action,task,target,phase:'work',timer:8+p.id*.4,path:[],cargo:null});
}
function stageWorkers(s,mode) {
  const [brin,tamsin,odo,wren,anselm,poppy]=s.people;
  const at=(type,i=0)=>finished(s,type)[i];
  const tree=s.world.objects.find(o=>o.kind==='oak' && o.x===13.4);
  const berry=s.world.objects.find(o=>o.kind==='berry' && o.x===28.9);
  tree.ready=0;berry.ready=0;
  working(brin,13.74,9.44,'chop','Felling timber',tree,-1);
  working(tamsin,26.3,20.35,'farm','Reaping crops',at('Farm'),-1);
  working(odo,31.65,13.32,'mine','Cutting slate',at('Quarry'));
  working(wren,12.8,17.24,'saw','Sawing planks',at('Sawmill'),-1);
  working(anselm,21.28,13.35,'cook','Preparing supper',at('Storage'),-1);
  working(poppy,28.77,19.52,'forage','Picking berries',berry,1);
  for(const farm of finished(s,'Farm'))farm.growth=farm.x===24?1:.56;
  if(mode==='work'){
    wren.x=11.45;wren.y=19.65;wren.cargo={kind:'Wood',amount:4};
    wren.phase='walk';wren.action='deposit';wren.task='Hauling wood';wren.target=at('Storage');wren.timer=.5;
    wren.path=route(s,wren,entrance(s,wren.target,wren));
  }
  if(mode==='dusk'){
    for(const p of s.people){
      const home=at('House',p.id%3);p.phase='walk';p.action='sleep';p.task='Heading home';p.target=home;p.timer=5;
      p.path=route(s,p,entrance(s,home,p));p.cargo=null;
    }
  }
}
export function stageShot(mode,ui) {
  const s=createSettlement(SEED);
  // Run the same settlement calendar for each view before setting the work poses.
  for(const [type,x,y] of EXPANDED_BUILDINGS)erect(s,type,x,y);
  const hour=mode==='dusk'?19.55:mode==='work'?10.4:8.6;
  const duration=(11+(hour-8)/24)*DAY_SECONDS;
  for(let i=0;i<Math.floor(duration*4);i++)advance(s,.25);
  advance(s,duration-Math.floor(duration*4)/4);
  s.effects=[];s.paused=false;
  s.log('Late grain is ripening in the lower fields.','wheat');
  if(mode==='dusk')s.log('Lanterns are lit along the lane.','sun');
  stageWorkers(s,mode);
  ui.welcome=false;ui.buildOpen=true;ui.plan=mode==='build'?'House':null;
  if(ui.plan)ui.hover={x:16,y:10};
  if(mode==='work'){ui.zoom=1.48;ui.focus={x:22.75,y:14.15};}
  return s;
}
