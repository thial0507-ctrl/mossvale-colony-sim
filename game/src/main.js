import { SEED } from './config.js';
import { createSettlement, tick } from './sim.js';
import { makeAudio } from './audio.js';
import { makeRenderer } from './render.js';
import { bindInput } from './input.js';
import { stageShot, modes } from './shots.js';

function bootstrap() {
  const ui={welcome:true,buildOpen:true,plan:null,personId:null,buildingId:null,hover:null,
    muted:false,zoom:1,focus:{x:20,y:14},hitLabels:[],marker:null};
  const mode=new URLSearchParams(location.search).get('shot');
  const state=modes.includes(mode)?stageShot(mode,ui):createSettlement(SEED);
  const audio=makeAudio();ui.muted=audio.muted;state.sound=audio.play;
  const render=makeRenderer(state,ui);
  const app={
    state,animationTime:3,
    refresh(){render.hud(this.state,ui);render.draw(this.state,ui,this.animationTime);},
    restart(){this.state=createSettlement(SEED);this.state.sound=audio.play;this.state.paused=false;this.animationTime=3;this.refresh();}
  };
  bindInput(app,ui,audio);app.refresh();
  let previous=0,accum=0,hudTime=0,lastDraw=0;
  function frame(now) {
    const delta=previous?Math.min(.2,(now-previous)/1000):0;previous=now;accum+=delta;
    while(accum>=1/30){tick(app.state,1/30);if(!app.state.paused && !app.state.events.decision)app.animationTime+=app.state.speed/30;accum-=1/30;}
    if(now-lastDraw>=32){render.draw(app.state,ui,app.animationTime);lastDraw=now;}
    if(now-hudTime>=220){render.hud(app.state,ui);hudTime=now;}
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize',()=>app.refresh());
  document.addEventListener('visibilitychange',()=>{previous=0;accum=0;});
  requestAnimationFrame(frame);
}
if(typeof document!=='undefined')bootstrap();
