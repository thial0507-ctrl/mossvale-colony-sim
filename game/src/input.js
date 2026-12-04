import { PLANS, LEDGER, WIDTH, HEIGHT, TILE } from './config.js';
import { viewTransform } from './render.js';
import { assignJob, orderSettler, welcomeSettler } from './colonists.js';
import { buildingAt } from './world.js';
import { acceptWayfarer, decide } from './events.js';
import { demolish, layFoundation } from './buildings.js';
import { supplyWarning } from './resources.js';
import { clamp } from './random.js';

export function bindInput(app,ui,audio) {
  const $=id=>document.getElementById(id),map=$('map'),plans=Object.keys(PLANS);
  let noticeTimeout=0;
  function notice(message) {
    clearTimeout(noticeTimeout);$('notice').textContent=message;$('notice').hidden=false;
    noticeTimeout=setTimeout(()=>{$('notice').hidden=true;},2600);
  }
  function begin() {
    if(!ui.welcome)return false;
    audio.unlock('birds');
    ui.welcome=false;app.state.paused=false;app.refresh();return true;
  }
  function cancel(){ui.plan=null;ui.personId=null;ui.buildingId=null;ui.marker=null;}
  function pickPlan(plan){
    if(app.state.over || app.state.victory)return;
    cancel();ui.buildOpen=true;if(ui.category!=='All')ui.category=LEDGER[plan][0];ui.plan=plan;audio.play('click');app.refresh();
  }
  function mute(){
    ui.muted=!ui.muted;audio.setMuted(ui.muted);if(!ui.welcome && !ui.muted)audio.unlock('click');app.refresh();
  }
  function toggleMenu(){ui.buildOpen=!ui.buildOpen;ui.plan=null;audio.play('click');app.refresh();}
  function setSpeed(n){begin();if(app.state.over || app.state.victory)return;app.state.speed=n;app.state.paused=false;audio.play('click');app.refresh();}
  function pause(){
    if(begin()||app.state.over||app.state.victory)return;
    app.state.paused=!app.state.paused;audio.play('click');app.refresh();
  }
  function pointer(event) {
    const r=map.getBoundingClientRect(),view=viewTransform(ui),px=event.clientX-r.left,py=event.clientY-r.top;
    const x=clamp((px/r.width*WIDTH*TILE-view.dx)/(view.z*TILE),.01,WIDTH-.01);
    const y=clamp((py/r.height*HEIGHT*TILE-view.dy)/(view.z*TILE),.01,HEIGHT-.01);
    return {px,py,x,y};
  }
  function selectPerson(id){cancel();ui.personId=id;audio.play('click');app.refresh();}
  function mapClick(e){
    if(begin()||app.state.over||app.state.victory)return;
    const s=app.state,{px,py,x,y}=pointer(e);
    if(ui.plan){
      const i=Math.floor(x),j=Math.floor(y),error=layFoundation(s,ui.plan,i,j);
      if(error){audio.play('error');notice(error);}
      else{audio.play('click');notice(ui.plan+' ordered · Builder assigned');ui.plan=null;}
    }else{
      const box=ui.hitLabels.find(a=>px>=a.x && px<a.x+a.w && py>=a.y && py<a.y+a.h);
      const person=box?s.people.find(p=>p.id===box.id):s.people.filter(p=>Math.abs(x-p.x)<.5 && y>p.y-1.05 && y<p.y+.24).sort((a,b)=>b.y-a.y)[0];
      const building=buildingAt(s.buildings,x,y);
      const selected=s.people.find(p=>p.id===ui.personId);
      if(s.events.guests.some(v=>Math.hypot(v.x-x,v.y-.4-y)<.85)){
        cancel();notice('Welcome a wayfarer with a free bed and 6 food');app.refresh();return;
      }
      if(person){selectPerson(person.id);return;}
      if(building && (!selected || building.built)){cancel();ui.buildingId=building.id;audio.play('click');}
      else if(selected){
        if(orderSettler(s,selected,x,y)){ui.marker={x,y,until:app.animationTime+4};audio.play('click');}
        else{audio.play('error');notice('No walking route to that tile');}
      }else{cancel();}
    }
    app.refresh();
  }
  $('begin').addEventListener('click',begin);$('welcome').addEventListener('click',begin);
  $('restart').addEventListener('click',()=>{cancel();ui.zoom=1;ui.focus={x:20,y:14};ui.hover=null;ui.buildOpen=true;ui.welcome=false;ui.category='Food';app.restart();audio.play('birds');});
  $('continue').addEventListener('click',()=>{app.state.victory=false;app.state.paused=false;audio.play('click');app.refresh();});
  $('eventBanner').addEventListener('click',e=>{
    const button=e.target.closest('[data-choice]');
    if(button && decide(app.state,Number(button.dataset.choice))){audio.play('complete');app.refresh();}
  });
  $('categories').addEventListener('click',e=>{
    const tab=e.target.closest('[data-category]');if(!tab)return;
    ui.category=tab.dataset.category;ui.plan=null;app.refresh();
  });
  $('onboarding').addEventListener('click',e=>{
    const goal=e.target.closest('[data-goal]')?.dataset.goal;
    if(goal==='farm' || goal==='house')pickPlan(goal==='farm'?'Farm':'House');
    if(goal==='farmer'){
      const p=app.state.people.find(p=>p.job==='Miner') || app.state.people.find(p=>p.job!=='Farmer');
      if(p){selectPerson(p.id);notice('Choose Farmer under Assign job');}
    }
  });
  $('openChains').addEventListener('click',()=>$('chains').showModal());
  $('closeChains').addEventListener('click',()=>$('chains').close());
  $('atlas').addEventListener('click',e=>{
    if(ui.welcome || app.state.over || app.state.victory)return;
    const box=$('mini').getBoundingClientRect(),key=e.detail===0;
    ui.zoom=Math.max(1.45,ui.zoom);
    pan(key?WIDTH/2:(e.clientX-box.left)/box.width*WIDTH,key?HEIGHT/2:(e.clientY-box.top)/box.height*HEIGHT);app.refresh();
  });
  $('warning').addEventListener('click',()=>{
    const warning=supplyWarning(app.state);if(!warning)return;
    if(warning.plan){pickPlan(warning.plan);return;}
    const p=app.state.people.find(p=>p.job==='Miner') || app.state.people.find(p=>p.job!==warning.role);
    if(p){selectPerson(p.id);notice('Choose '+warning.role+' in Assign job');}
  });
  $('plans').addEventListener('click',e=>{const b=e.target.closest('[data-plan]');if(b){begin();pickPlan(b.dataset.plan);}});
  $('inspection').addEventListener('click',e=>{
    if(app.state.over || app.state.victory)return;
    const job=e.target.closest('[data-job]'),p=app.state.people.find(a=>a.id===ui.personId);
    if(p?.job==='Cook' && e.target.closest('[data-priority]')){p.householdFirst=!p.householdFirst;app.refresh();}
    if(job && p){assignJob(app.state,p,job.dataset.job);audio.play('click');app.refresh();}
    const site=app.state.buildings.find(b=>b.id===ui.buildingId);
    if(e.target.closest('[data-demolish]') && site && demolish(app.state,site)){cancel();audio.play('click');app.refresh();}
    const b=e.target.closest('[data-person]');if(b){begin();selectPerson(Number(b.dataset.person));}
    if(e.target.closest('[data-invite]') && (app.state.events.guests.length?acceptWayfarer(app.state):welcomeSettler(app.state))){audio.play('complete');app.refresh();}
    if(e.target.closest('[data-back]')){cancel();app.refresh();}
  });
  $('toggleBuild').addEventListener('click',()=>{begin();toggleMenu();});
  $('pause').addEventListener('click',pause);$('mute').addEventListener('click',mute);
  for(const b of document.querySelectorAll('[data-speed]'))b.addEventListener('click',()=>setSpeed(+b.dataset.speed));
  function pan(x,y) {
    const w=WIDTH/(2*ui.zoom),h=HEIGHT/(2*ui.zoom);
    ui.focus={x:clamp(x,w,WIDTH-w),y:clamp(y,h,HEIGHT-h)};
  }
  let drag=null;
  map.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button>2)return;
    const v=viewTransform(ui);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,fx:(WIDTH/2-v.dx/TILE)/v.z,fy:(HEIGHT/2-v.dy/TILE)/v.z,moved:false};
    map.setPointerCapture(e.pointerId);
  });
  map.addEventListener('pointermove',e=>{
    if(drag && drag.id===e.pointerId && ui.zoom>1) {
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y,r=map.getBoundingClientRect();
      if(drag.moved || Math.hypot(dx,dy)>5) {
        drag.moved=true;pan(drag.fx-dx*WIDTH/(r.width*ui.zoom),drag.fy-dy*HEIGHT/(r.height*ui.zoom));ui.hover=null;return;
      }
    }
    const {x,y}=pointer(e);ui.hover={x:Math.floor(x),y:Math.floor(y)};
  });
  map.addEventListener('pointerup',e=>{
    if(!drag || drag.id!==e.pointerId)return;
    const moved=drag.moved;drag=null;
    if(!moved && e.button===0)mapClick(e);
    if(!moved && e.button===2){cancel();app.refresh();}
  });
  map.addEventListener('pointercancel',()=>{drag=null;});
  map.addEventListener('pointerleave',()=>{ui.hover=null;});
  map.addEventListener('contextmenu',e=>e.preventDefault());
  map.addEventListener('wheel',e=>{
    e.preventDefault();if(ui.welcome||app.state.over||app.state.victory)return;
    const {x,y}=pointer(e);ui.zoom=clamp(ui.zoom+(e.deltaY<0?.2:-.2),1,2);
    pan(x,y);app.refresh();
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||$('chains').open)return;
    const k=e.key.toLowerCase(),digit=/^Digit([0-9])$/.exec(e.code);
    const move={a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0],w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1]}[k];
    if(move && ui.zoom>1 && !ui.welcome){e.preventDefault();pan(ui.focus.x+move[0],ui.focus.y+move[1]);app.refresh();return;}
    if(e.repeat)return;
    if(k==='m'){mute();return;}
    if(ui.welcome){if(k==='enter'||e.code==='Space'){e.preventDefault();begin();}return;}
    if(app.state.over || app.state.victory)return;
    if(e.code==='Space'){e.preventDefault();pause();}
    else if(k==='escape'){cancel();app.refresh();}
    else if(k==='b')toggleMenu();
    else if(digit && e.shiftKey && +digit[1]>=1 && +digit[1]<=3)setSpeed(+digit[1]);
    else if(digit && !e.shiftKey)pickPlan(plans[(+digit[1]+9)%10]);
    else if(k==='+'||k==='=')setSpeed(Math.min(3,app.state.speed+1));
    else if(k==='-')setSpeed(Math.max(1,app.state.speed-1));
  });
}
