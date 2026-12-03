import { PLANS, WIDTH, HEIGHT, TILE } from './config.js';
import { viewTransform } from './render.js';
import { orderSettler, welcomeSettler } from './colonists.js';
import { buildingAt } from './world.js';
import { layFoundation } from './buildings.js';
import { clamp } from './random.js';

export function bindInput(app,ui,audio) {
  const $=id=>document.getElementById(id),map=$('map'),plans=Object.keys(PLANS);
  let noticeTimeout=0;
  function notice(message) {
    clearTimeout(noticeTimeout);$('notice').textContent=message;$('notice').hidden=false;
    noticeTimeout=setTimeout(()=>{$('notice').hidden=true;},2600);
  }
  function begin() {
    audio.unlock();
    if(!ui.welcome)return false;
    ui.welcome=false;app.state.paused=false;audio.play('birds');app.refresh();return true;
  }
  function cancel(){ui.plan=null;ui.personId=null;ui.buildingId=null;ui.marker=null;}
  function pickPlan(plan){
    if(app.state.over)return;
    cancel();ui.buildOpen=true;ui.plan=plan;audio.play('click');app.refresh();
  }
  function mute(){
    audio.unlock();ui.muted=!ui.muted;audio.setMuted(ui.muted);audio.play('click');app.refresh();
  }
  function toggleMenu(){ui.buildOpen=!ui.buildOpen;ui.plan=null;audio.play('click');app.refresh();}
  function setSpeed(n){begin();if(app.state.over)return;app.state.speed=n;app.state.paused=false;audio.play('click');app.refresh();}
  function pause(){
    if(begin()||app.state.over)return;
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
    audio.unlock();if(begin()||app.state.over)return;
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
      if(person){selectPerson(person.id);return;}
      if(building){cancel();ui.buildingId=building.id;audio.play('click');}
      else if(selected){
        if(orderSettler(s,selected,x,y)){ui.marker={x,y,until:app.animationTime+4};audio.play('click');}
        else{audio.play('error');notice('No walking route to that tile');}
      }else{cancel();}
    }
    app.refresh();
  }
  document.addEventListener('pointerdown',()=>audio.unlock(),{once:true});
  $('begin').addEventListener('click',begin);$('welcome').addEventListener('click',begin);
  $('restart').addEventListener('click',()=>{cancel();ui.zoom=1;ui.focus={x:20,y:14};ui.hover=null;ui.buildOpen=true;ui.welcome=false;app.restart();audio.play('birds');});
  $('plans').addEventListener('click',e=>{const b=e.target.closest('[data-plan]');if(b){begin();pickPlan(b.dataset.plan);}});
  $('inspection').addEventListener('click',e=>{
    const b=e.target.closest('[data-person]');if(b){begin();selectPerson(Number(b.dataset.person));}
    if(e.target.closest('[data-invite]') && welcomeSettler(app.state)){audio.play('complete');app.refresh();}
    if(e.target.closest('[data-back]')){cancel();app.refresh();}
  });
  $('toggleBuild').addEventListener('click',()=>{begin();toggleMenu();});
  $('pause').addEventListener('click',pause);$('mute').addEventListener('click',mute);
  for(const b of document.querySelectorAll('[data-speed]'))b.addEventListener('click',()=>setSpeed(+b.dataset.speed));
  map.addEventListener('pointermove',e=>{const {x,y}=pointer(e);ui.hover={x:Math.floor(x),y:Math.floor(y)};});
  map.addEventListener('pointerleave',()=>{ui.hover=null;});
  map.addEventListener('click',mapClick);
  map.addEventListener('contextmenu',e=>{e.preventDefault();cancel();app.refresh();});
  map.addEventListener('wheel',e=>{
    e.preventDefault();if(ui.welcome||app.state.over)return;
    const {x,y}=pointer(e);ui.zoom=clamp(ui.zoom+(e.deltaY<0?.2:-.2),1,2);
    ui.focus={x,y};app.refresh();
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    const k=e.key.toLowerCase(),digit=/^Digit([1-7])$/.exec(e.code);
    if(k==='m'){mute();return;}
    if(ui.welcome){if(k==='enter'||e.code==='Space'){e.preventDefault();begin();}return;}
    if(app.state.over)return;
    if(e.code==='Space'){e.preventDefault();pause();}
    else if(k==='escape'){cancel();app.refresh();}
    else if(k==='b')toggleMenu();
    else if(digit && e.shiftKey && +digit[1]<=3)setSpeed(+digit[1]);
    else if(digit && !e.shiftKey)pickPlan(plans[+digit[1]-1]);
    else if(k==='+'||k==='=')setSpeed(Math.min(3,app.state.speed+1));
    else if(k==='-')setSpeed(Math.max(1,app.state.speed-1));
  });
}
