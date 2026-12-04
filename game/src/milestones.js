import { finished } from './buildings.js';
import { changeStock } from './resources.js';

export const ranks=['Camp','Outpost','Hamlet','Township'];
export function nextMilestone(s) {
  const has=type=>finished(s,type).length;
  switch(s.rank){
    case 0:return [['Two working farms',has('Farm')>=2],['A sawmill',has('Sawmill')>0]];
    case 1:return [['A working windmill',has('Windmill')>0],['Bread delivered',s.firstBread],['Seven settlers',s.people.length>=7]];
    case 2:return [['A village hall',has('Village Hall')>0],['Ten settlers',s.people.length>=10]];
    default:return [];
  }
}
export function checkMilestones(s) {
  const next=nextMilestone(s);
  if(next.length && next.every(([,done])=>done)){
    s.rank++;s.rankAt={day:s.day,hour:s.hour};
    s.log('Fern Hollow became '+['','an outpost','a hamlet','a township'][s.rank]+'.','milestone');
  }
}
export function checkTutorial(s) {
  if(!s.tutorial.reward && s.tutorial.farm && s.tutorial.farmer && s.tutorial.house){
    s.tutorial.reward=true;changeStock(s,'Food',10,'Founders’ parcel');s.log('Founders’ parcel · 10 food stored.','milestone');
  }
}
