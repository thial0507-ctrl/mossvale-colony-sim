export function makeAudio() {
  let context=null,master=null,muted=false,lastChop=-10;
  try{muted=localStorage.getItem('mossvale-muted')==='true';}catch{}
  function unlock(first) {
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      if(!context){
        context=new Audio();master=context.createGain();
        master.gain.value=muted?0:1;master.connect(context.destination);
      }
      if(context.state!=='running')context.resume().then(()=>{if(first)play(first);}).catch(()=>{});
      else if(first)play(first);
    }catch{context=null;}
  }
  function note(frequency,end,start,length,level,wave='sine') {
    const osc=context.createOscillator(),amp=context.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(frequency,start);osc.frequency.exponentialRampToValueAtTime(end,start+length);
    amp.gain.setValueAtTime(.0001,start);amp.gain.exponentialRampToValueAtTime(level,start+.009);amp.gain.exponentialRampToValueAtTime(.0001,start+length);
    osc.connect(amp);amp.connect(master);osc.start(start);osc.stop(start+length+.02);
    osc.onended=()=>{osc.disconnect();amp.disconnect();};
  }
  function play(kind) {
    if(!context || muted || context.state!=='running')return;
    const t=context.currentTime;
    if(kind==='click')note(470,340,t,.06,.032,'triangle');
    if(kind==='error'){note(190,150,t,.09,.036,'triangle');note(140,110,t+.09,.12,.032,'triangle');}
    if(kind==='chop' && t-lastChop>.3){lastChop=t;note(160,62,t,.065,.047,'triangle');note(620,190,t,.03,.015,'square');}
    if(kind==='complete')for(const [i,n] of [392,494,587,784].entries())note(n,n*1.004,t+i*.09,.24,.037,'sine');
    if(kind==='birds')for(const [i,n] of [2100,2900,2500,1800,2400].entries())note(n,n*1.28,t+i*.15+(i>2?.4:0),.105,.017);
  }
  return {unlock,play,get muted(){return muted;},setMuted(value){
    muted=value;
    if(master)master.gain.setValueAtTime(value?0:1,context.currentTime);
    try{localStorage.setItem('mossvale-muted',String(value));}catch{}
  }};
}
