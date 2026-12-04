import { WIDTH, HEIGHT, TILE, RESOURCES, PLANS, PEOPLE, LEDGER, RECIPES, MORALE_PACE, SEASONS } from './config.js';
import { mulberry32, hash, noise, clamp } from './random.js';
import { BRIDGE_Y, streamX, streamDistance, trailLines, fertileAt, groundNoise, tileAt, buildingAt } from './world.js';
import { beds, finished, placement } from './buildings.js';
import { dailyRations, dailyFlow, provisions, heatCost, supplyWarning } from './resources.js';
import { timeText, daylight } from './sim.js';

import { workVerb, personalNeed } from './colonists.js';
import { choiceAvailable } from './events.js';
import { ranks, nextMilestone } from './milestones.js';

const W=WIDTH*TILE, H=HEIGHT*TILE;
const timber='#694b33';
const $=id=>document.getElementById(id);
const box=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
function poly(g,points,c) {
  g.fillStyle=c; g.beginPath();g.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
  g.closePath();g.fill();
}
function line(g,x,y,X,Y,c,width=1) {
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(X-x),Math.abs(Y-y))));
  for(let i=0;i<=n;i++)box(g,x+(X-x)*i/n,y+(Y-y)*i/n,width,width,c);
}
function oval(g,x,y,rx,ry,c) {
  for(let j=-Math.ceil(ry);j<=ry;j++){
    const span=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry))));
    box(g,x-span,y+j,span*2+1,1,c);
  }
}
function local(g,x,y,scale,fn) {
  g.save();g.translate(Math.round(x),Math.round(y));g.scale(scale,scale);fn();g.restore();
}
function spriteCanvas(w,h=w) {
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function ground(s) {
  const c=spriteCanvas(W,H),g=c.getContext('2d'),seed=s.world.seed,r=mulberry32(seed+93);
  const grass=s.season==='Winter'?['#bacbd0','#c8d5d7','#d1dedf','#dde7e5','#e7efeb','#edf2eb']:
    s.season==='Autumn'?['#81965a','#8b9e60','#96a565','#9fa869','#a9af70','#b1b675']:
    ['#769558','#819e5e','#89a563','#91aa68','#9caf70','#a6b77a'];
  for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3){
    const u=x/TILE,v=y/TILE,n=groundNoise(u,v,seed);
    box(g,x,y,3,3,grass[clamp(Math.floor(n*8)-1,0,5)]);
  }
  // Broken edges of bare earth and fertile loam follow the valley contours.
  for(let i=0;i<16000;i++){
    const x=r()*W,y=r()*H,u=x/TILE,v=y/TILE,n=noise(u*.41,v*.41,seed+5);
    if(fertileAt(u,v) && n+r()*.38>.68)box(g,x,y,2+r()*5,1+r()*2,s.season==='Winter'?'#b7bea6':'#958e59');
    else if(n>.58)box(g,x,y,2+r()*4,1,s.season==='Winter'?'#eaf0eb':r()>.5?'#afba77':'#82985d');
  }
  for(const [cx,cy,rx,ry] of [[34.1,9.6,66,34],[10.9,23.5,46,24]]){
    const ox=cx*TILE,oy=cy*TILE,edge=[];
    for(let i=0;i<22;i++){
      const a=i*Math.PI/11,v=.85+r()*.2;
      edge.push(Math.round(ox+Math.cos(a)*rx*v),Math.round(oy+Math.sin(a)*ry*v));
    }
    poly(g,edge,'#969b79');
    for(let i=0;i<75;i++){
      const a=r()*Math.PI*2,d=Math.sqrt(r()),x=ox+Math.cos(a)*rx*d*.93,y=oy+Math.sin(a)*ry*d*.9;
      const len=3+r()*14;
      box(g,x,y+2,len,2,'#858e73');box(g,x-1,y,len,2,r()<.4?'#aeb29a':'#a0a790');
    }
  }
  for(const pts of trailLines){
    g.lineCap='round';g.lineJoin='round';
    for(const [width,color] of [[25,'#94a164'],[20,'#b2ab78'],[15,'#c3b384'],[10,'#cbb98c']]){
      g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x*TILE,y*TILE):g.moveTo(x*TILE,y*TILE));g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    for(let k=1;k<pts.length;k++){
      const [a,b]=pts[k-1],[d,e]=pts[k],length=Math.hypot(d-a,e-b);
      for(let j=0;j<length*18;j++){
        const t=r(),x=(a+(d-a)*t)*TILE+(r()-.5)*22,y=(b+(e-b)*t)*TILE+(r()-.5)*22;
        box(g,x,y,r()*3+1,1,r()<.53?'#b3a576':'#dbca99');
      }
    }
  }
  for(let y=0;y<H;y+=2){
    const v=y/TILE,mid=streamX(v,seed)*TILE,rad=(1.22+.24*Math.sin(v*.62))*TILE;
    const wob=noise(1,v*2,seed)*4-2;
    for(const [pad,color] of [[10,'#7f945b'],[7,'#acaa79'],[4,'#c8bc8b'],[1,'#678f79'],[-1,'#80b3a0'],[-4,'#66a49b'],[-9,'#549898'],[-15,'#4b8d92']]){
      box(g,mid-rad-pad+wob,y,(rad+pad)*2,2,color);
    }
  }
  for(let i=0;i<6200;i++){
    const x=r()*W,y=r()*H,d=streamDistance(x/TILE,y/TILE,seed);
    if(d<-.1){box(g,x,y,2+r()*9,1,r()<.58?'#6ba8a1':'#85b9aa');continue;}
    if(d<.3){if(r()<.65)box(g,x,y,r()*4+1,2,'#aeb18a');continue;}
    if(r()>.46)continue;
    const col=s.season==='Winter'?'#a4b6af':r()<.5?'#728b51':'#b7bd7a';
    box(g,x,y,3,1,col);box(g,x-1,y-2,1,2,col);box(g,x+2,y-3,1,3,col);
  }
  for(let i=0;i<155;i++){
    const x=r()*W,y=r()*H;
    if(streamDistance(x/TILE,y/TILE,seed)<.45)continue;
    const n=noise(x/65,y/65,seed+3);if(n<.4)continue;
    for(let j=0;j<3+r()*7;j++){
      const px=x+(r()-.5)*21,py=y+(r()-.5)*14;
      box(g,px,py,1,3,'#74884f');box(g,px-1,py,3,1,n>.62?'#e7d88b':'#e7dfb2');box(g,px,py-1,1,2,'#efe7ba');
    }
  }
  for(let i=0;i<125;i++){
    const y=r()*H,v=y/TILE,side=r()<.5?-1:1;
    const x=(streamX(v,seed)+side*(1.17+.24*Math.sin(v*.62)+r()*.28))*TILE;
    if(Math.abs(v-BRIDGE_Y)<1)continue;
    for(let j=0;j<3;j++){
      const px=x+j*2,py=y+r()*3,ht=3+r()*8;
      line(g,px,py,px+(r()<.5?-2:1),py-ht,'#637b49');box(g,px,py-ht,1,3,'#abac65');
      if(r()<.15)box(g,px-1,py-ht-2,2,3,'#805e40');
    }
  }
  drawBridge(g,Math.round(streamX(BRIDGE_Y,seed)*TILE),BRIDGE_Y*TILE);
  return c;
}
function drawBridge(g,x,y) {
  const len=111;
  local(g,x-len/2,y-10,1,()=>{
    box(g,2,6,len,20,'#577b65');box(g,0,0,len,20,'#66543c');
    for(let i=0;i<len;i+=5){
      box(g,i,0,4+(i%3===0),20,['#be9860','#b58d57','#cba56d'][i%3]);
      box(g,i+1,3,1,12,'#aa8251');box(g,i,1,4,1,'#d5b579');
    }
    for(const v of [-4,18]){
      box(g,-2,v,len+4,3,'#584b37');box(g,-2,v,len+4,1,'#ac915c');
      for(let i=0;i<len;i+=22){box(g,i,v-4,4,10,'#67553d');box(g,i,v-5,4,2,'#d1b37c');}
    }
  });
}
function fence(g,x,y,count,step=12) {
  box(g,x,y-6,count*step,2,'#766748');box(g,x,y-7,count*step,1,'#bdac75');
  box(g,x,y-3,count*step,2,'#8c7751');
  for(let i=0;i<=count;i++){box(g,x+i*step,y-9,3,11,'#7d6746');box(g,x+i*step,y-10,3,2,'#d4c18e');}
}
function pine(g,v,winter=false) {
  const r=mulberry32(v),wide=18+Math.floor(r()*5),height=40+Math.floor(r()*14);
  box(g,-3,-13,6,15,'#594f35');box(g,-1,-12,2,13,'#a58e57');
  const pals=v%3===0?['#314d3b','#416044','#52764d','#648756','#809862']:
    ['#385741','#486a48','#5a7b4d','#719254','#8ba35f'];
  for(let tier=0;tier<4;tier++){
    const bottom=-6-tier*(height-11)/5,half=wide*(1-tier*.215);
    const top=bottom-(height*.46-tier*.8);
    const pts=[-1,top,-half*.43,top+(bottom-top)*.53,-half*.39,top+(bottom-top)*.55,
      -half*.83,bottom-6,-half*.7,bottom-6,-half,bottom-2,-half*.75,bottom-1,-half*.72,bottom+1,
      -half*.43,bottom,-half*.36,bottom+2,0,bottom+1,half*.23,bottom+3,half*.31,bottom+1,
      half*.66,bottom+1,half*.62,bottom-1,half,bottom-2,half*.76,bottom-5,half*.78,bottom-6,
      half*.37,top+(bottom-top)*.53,half*.45,top+(bottom-top)*.52];
    poly(g,pts,pals[0]);g.save();g.translate(-1,-2);poly(g,pts,pals[1]);g.restore();
    poly(g,[-1,top,-half*.8,bottom-3,-half*.53,bottom-4,-half*.31,bottom-3,half*.13,bottom-6,2,top+7],pals[2]);
    for(let k=0;k<10-tier;k++){
      const dy=.3+r()*.65,xx=(r()-.6)*half*1.45*dy,yy=top+dy*(bottom-top);
      line(g,xx,yy,xx+(xx>0?2:-3),yy+2,winter&&r()<.7?'#d2dbba':pals[k%3===0?4:3],1);
    }
    line(g,-2,top+3,-half*.45,top+(bottom-top)*.62,winter?'#dce3c8':pals[3],2);
  }
}
function leafClump(g,x,y,rx,ry,pal,r) {
  const coords=[];
  for(let i=0;i<16;i++){const a=i*Math.PI/8,rr=.9+r()*.16;coords.push(Math.round(x+Math.cos(a)*rx*rr),Math.round(y+Math.sin(a)*ry*rr));}
  poly(g,coords,pal[1]);
  oval(g,x-2,y-2,Math.max(2,rx-3),Math.max(2,ry-3),pal[2]);
  for(let i=0;i<rx*1.15;i++){
    const a=r()*6.28,rr=Math.sqrt(r()),u=x+Math.cos(a)*rx*.82*rr,v=y+Math.sin(a)*ry*.75*rr;
    const col=(v<y+1 && u<x+rx*.5)?pal[r()>.3?3:4]:pal[r()>.3?2:1];
    box(g,u,v,2+r()*3,2,col);if(r()>.45)box(g,u+1,v-1,2,2,col);
  }
}
function oak(g,v,season) {
  const r=mulberry32(v),isAutumn=season==='Autumn',p=isAutumn?
    (v%2?['#675235','#8b633e','#ac7745','#c9904e','#e1aa63']:['#6d5c35','#8e763c','#ae8f45','#ccaa53','#e1bc68']):
    v%4===0?['#43583a','#596e43','#758a4c','#93a553','#b0b766']:
    ['#405b39','#526f42','#6d8649','#839b50','#9eb15e'];
  if(season==='Winter')p.splice(2,3,'#8b9b75','#b2c19d','#d7dec1');
  box(g,-4,-24,8,25,'#655439');box(g,-2,-23,3,23,'#9a8152');
  line(g,-1,-10,-10,-23,'#705b3d',3);line(g,2,-16,12,-27,'#655238',3);
  line(g,-2,-2,-7,1,'#71613e',2);line(g,1,-1,6,1,'#6a5b3b',2);
  oval(g,1,-29,22,14,p[0]);
  for(const [x,y,a,b] of [[9,-25,13,11],[-11,-26,13,11],[0,-35,15,13],[12,-34,10,9],[-9,-38,12,10],[0,-29,11,9]])
    leafClump(g,x,y,a,b,p,r);
}
function rock(g,x,y,size,v=0) {
  local(g,x,y,size,()=>{
    poly(g,[-11,-2,-9,-8,-3,-13,5,-12,11,-7,12,-1,7,2,-5,2],'#626d61');
    poly(g,[-10,-3,-8,-8,-3,-12,4,-11,5,-6,-2,-1],'#9da6a0');
    poly(g,[-3,-12,4,-11,10,-7,4,-5,-5,-8],'#bdc2af');
    poly(g,[4,-5,10,-7,11,-1,5,1,0,-1],'#7e8a85');box(g,-7,-7,4,2,'#cbd0b9');
    if(v%2===0){box(g,-9,-1,5,2,'#83975c');box(g,-8,-2,3,2,'#9fa96a');}
  });
}
function shrub(g,v,berry,spent) {
  const r=mulberry32(v);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*4,y=-2-r()*4;
    leafClump(g,x,y,5+r()*2,4+r()*2,['#465e3b','#526e43','#71884a','#8ca153','#a7ae66'],r);
    if(berry && !spent){box(g,x,y,3,3,'#864d47');box(g,x,y,2,1,'#d48a6f');}
  }
}
function logPiece(g,x,y,len=13) {
  box(g,x,y,len,5,'#624834');box(g,x+1,y-1,len-2,4,'#936943');box(g,x+2,y,len-3,1,'#c18d55');
  box(g,x+len-2,y,4,4,'#654a33');box(g,x+len-2,y,3,3,'#ddaf70');box(g,x+len-1,y+1,1,1,'#8f653f');
}
function barrel(g,x,y) {
  box(g,x+1,y-9,7,10,'#69523a');box(g,x,y-7,9,6,'#a57d4c');box(g,x+2,y-8,2,8,'#bc9157');
  box(g,x,y-6,8,1,'#5d6150');box(g,x,y-2,8,1,'#575d50');box(g,x+2,y-9,5,1,'#c3a575');
}
function windowPane(g,x,y,w=9,h=10) {
  box(g,x-2,y-2,w+4,h+4,'#916d45');box(g,x-1,y-1,w+2,h+2,'#4d4735');
  box(g,x,y,w,h,'#b99859');box(g,x+1,y+1,w-2,h-3,'#edc979');
  box(g,x+Math.floor(w/2),y,1,h,'#796448');box(g,x,y+Math.floor(h/2),w,1,'#776347');
  box(g,x-2,y+h+1,w+4,2,'#ba985e');
}
function roof(g,x,y,w,h,style,seed) {
  const r=mulberry32(seed),p=style==='slate'?['#45524f','#586b67','#718380','#899891','#a0aa99']:
    style==='moss'?['#525c40','#687347','#818950','#99a15e','#b0ac6b']:
    ['#785237','#986943','#af804d','#ca9a5b','#dbb16f'];
  const skew=14,ridge=y-h,outline=[x-4,y,x+skew,ridge,x+w-9,ridge,x+w+4,y-2,x+w+3,y+1,x-3,y+3];
  poly(g,outline,p[0]);poly(g,[x-3,y-1,x+skew,ridge+1,x+w-10,ridge+1,x+w+3,y-3],p[2]);
  for(let row=0;row<h/4;row++){
    const yy=ridge+row*4+2,t=(yy-ridge)/h,L=x+skew-(skew+3)*t,R=x+w-9+13*t;
    for(let xx=L-6+(row%2)*4;xx<R;xx+=7){
      const left=Math.max(L,xx),right=Math.min(R,xx+6); if(right<=left)continue;
      box(g,left,yy,right-left,3,p[r()>.42?2:3]);box(g,left,yy+3,right-left,1,p[1]);
      if(r()<.45)box(g,left,yy,Math.min(4,right-left),1,p[4]);
    }
  }
  line(g,x+skew,ridge,x+w-9,ridge,p[0],2);line(g,x+skew,ridge-1,x+w-10,ridge-1,p[4],2);
  line(g,x-4,y,x+skew,ridge,p[1],2);line(g,x-4,y-1,x+skew,ridge-1,p[4]);
  box(g,x-4,y+1,w+8,3,p[0]);box(g,x-3,y,w+6,1,p[3]);
}
function chimney(g,x,y) {
  box(g,x,y,8,19,'#5e665b');box(g,x+1,y+1,5,17,'#939484');
  for(let j=3;j<17;j+=4){box(g,x,y+j,7,1,'#777e70');box(g,x+(j%3)+2,y+j+1,1,3,'#727969');}
  box(g,x-2,y-1,11,3,'#525d54');box(g,x-1,y-2,9,2,'#aeb0a1');
}
function cottage(g,w,h,v) {
  const x=6,base=h-10,y=base-26,ww=w-16;
  oval(g,w/2+3,base+1,w*.48,7,'#82905b');
  box(g,x,base-4,ww,7,'#687166');
  for(let i=0;i<ww;i+=7)box(g,x+i,base-3,5,3,i%2?'#a6a58b':'#939b83');
  box(g,x+1,y,ww-1,25,'#b69a65');box(g,x+3,y+1,ww-13,22,'#ddc493');
  box(g,x+ww-11,y,10,25,'#ae915c');
  for(const a of [2,ww*.47,ww-12,ww-3]){box(g,x+a,y,3,25,timber);box(g,x+a+1,y,1,23,'#a27d4e');}
  line(g,x+3,y+21,x+13,y+10,'#997949',2);box(g,x,y+22,ww,3,'#785c3c');
  const door=x+ww*.53;
  box(g,door-1,base-18,12,19,'#604e36');box(g,door+1,base-16,8,16,'#9c7749');
  box(g,door+2,base-15,1,14,'#bf9962');box(g,door+7,base-8,2,2,'#e5c888');
  windowPane(g,x+7,y+6,10,9);windowPane(g,x+ww-10,y+6,5,8);
  chimney(g,x+ww-11,y-29);
  roof(g,x-2,y+2,ww+3,23,v%3===0?'slate':v%3===1?'thatch':'moss',v+785);
  const dx=x+ww*.38,dy=y+2;
  poly(g,[dx-10,dy-4,dx,dy-17,dx+11,dy-4],'#5c5039');
  poly(g,[dx-8,dy-3,dx,dy-13,dx+8,dy-3],'#d5b77e');
  windowPane(g,dx-3,dy-10,5,6);line(g,dx-10,dy-4,dx,dy-17,'#c9ae74',2);
  box(g,door-4,base+2,19,3,'#919382');box(g,door-2,base+2,15,1,'#c2c0a2');
  for(let j=0;j<3;j++){box(g,x+j*4,base+1,3,3,'#6b8246');box(g,x+j*4,base,2,2,'#cf9d6e');}
  logPiece(g,x+ww-11,base+1,10);
}
function farmPlot(g,w,h,growth,winter) {
  const r=mulberry32(86),left=4,top=5;
  box(g,left-2,top-2,w-4,h-5,'#898153');box(g,left,top,w-9,h-10,'#73583a');
  for(let j=0;j<4;j++) {
    const yy=top+7+j*14;
    box(g,left+1,yy-3,w-11,8,'#8b6742');box(g,left+2,yy+4,w-13,2,'#5d5037');
    if(winter){
      box(g,left+1,yy-4,w-12,6,'#b9c9c8');box(g,left+2,yy-4,w-14,3,'#e6eeea');
      for(let k=0;k<10;k++){const xx=left+5+k*8;box(g,xx,yy-4,2,4,'#9a926e');box(g,xx-1,yy-5,3,2,'#f0f3e5');}
      continue;
    }
    for(let k=0;k<10;k++){
      const xx=left+5+k*8+(j%2)*2,ht=4+growth*8+r()*2;
      const gold=growth>.63 && !winter;
      line(g,xx,yy+3,xx,yy+2-ht,gold?'#8d8246':'#556c3c',2);
      for(let leaf=0;leaf<3;leaf++){
        const ty=yy+1-leaf*2.2;
        line(g,xx,ty,xx-3,ty-3,gold?'#c6ad59':'#7f984e',2);
        line(g,xx+1,ty,xx+4,ty-4,gold?'#d8b965':'#95a95e');
      }
      if(gold){box(g,xx-1,yy-ht,3,4,'#ddc266');box(g,xx,yy-ht-2,2,4,'#efcf7b');}
    }
  }
  fence(g,2,h-4,3,10);fence(g,w-24,h-4,2,10);
  for(const x of [1,w-6]){box(g,x,top-5,3,12,'#846d44');box(g,x,top-6,3,2,'#d8c28a');}
  const sx=w-10;
  box(g,sx,6,2,18,'#7d623d');line(g,sx-6,9,sx+7,11,'#795d40',2);
  poly(g,[sx-3,7,sx+3,7,sx+5,16,sx,14,sx-4,16],'#758b79');box(g,sx-2,3,5,5,'#c29e64');
  box(g,sx-5,2,10,2,'#9b7a49');box(g,sx-2,-1,5,4,'#c3a265');
}
function storehouse(g,w,h) {
  const x=4,y=h-32;
  oval(g,w/2,h-6,w*.48,6,'#838c57');
  box(g,x,y,w-10,25,'#705537');box(g,x+2,y,w-15,19,'#b08a55');
  for(let j=3;j<22;j+=4)box(g,x+2,y+j,w-14,1,'#876740');
  for(const a of [3,w-23,w-13])box(g,x+a,y-1,3,25,'#644b33');
  box(g,x+13,y+1,22,22,'#51462f');box(g,x+17,y+4,16,17,'#625039');
  roof(g,x-1,y,w-10,23,'slate',334);
  const crate=(a,b)=>{
    box(g,a,b,13,12,'#735638');box(g,a+1,b+1,11,9,'#b28b55');
    box(g,a+3,b+1,1,9,'#947046');line(g,a+1,b+9,a+10,b+1,'#d1a46b',2);
    box(g,a,b+10,13,2,'#845f3d');box(g,a,b,13,2,'#c69d63');
  };
  crate(5,h-18);crate(20,h-16);crate(10,h-29);barrel(g,w-17,h-6);barrel(g,w-9,h-4);
  box(g,w-26,y+2,12,8,'#c3aa77');box(g,w-24,y+4,7,1,'#836b48');box(g,w-23,y+6,5,1,'#836b48');
}
function sawmill(g,w,h,t) {
  const y=h-36;
  box(g,5,y+1,w-18,29,'#83754d');box(g,8,y+4,w-23,20,'#68563a');
  for(const x of [7,28,w-17]){box(g,x,y-3,4,32,'#735738');box(g,x+1,y-2,2,31,'#bf985c');}
  roof(g,4,y,w-16,21,'moss',912);
  for(let i=0;i<4;i++)logPiece(g,5+(i%2)*6,h-8-Math.floor(i/2)*5,20);
  box(g,30,h-17,29,5,'#664c35');line(g,34,h-14,31,h-5,'#896f44',3);line(g,54,h-14,58,h-4,'#896f44',3);
  const cx=51,cy=h-20;
  const pts=[];for(let i=0;i<28;i++){const a=i*Math.PI/14+t*.3,rr=i%2?8:11;pts.push(cx+rr*Math.cos(a),cy+rr*Math.sin(a));}
  poly(g,pts,'#647570');oval(g,cx,cy,7,7,'#a6b3a3');oval(g,cx,cy,2,2,'#69766a');
  if(t){
    logPiece(g,37,h-20,15);
    for(let i=0;i<4;i++){
      const f=(t*.17+i*.25)%1;box(g,cx+6+f*12,cy-2-Math.sin(f*3)*9,3,1,'#edcf83');
    }
  }
  logPiece(g,w-30,h-13,18);logPiece(g,w-32,h-7,20);logPiece(g,w-28,h-18,14);
}
function quarry(g,w,h) {
  poly(g,[1,19,14,6,w-19,5,w-4,20,w-2,h-10,w-13,h-2,12,h-4,3,h-15],'#959580');
  poly(g,[6,22,18,10,w-23,10,w-8,23,w-7,40,13,44],'#697873');
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    const x=9+i*12+j%2*5,y=16+j*9;
    box(g,x,y,11,7,['#95a198','#83928b','#aab1a3'][(i+j)%3]);box(g,x,y,11,2,'#bbc1ae');
    box(g,x+1,y+6,10,2,'#697872');
  }
  for(let i=0;i<5;i++)rock(g,14+i*13,h-10-(i%2)*5,.49,i);
  box(g,w-29,12,5,h-17,'#725a3c');box(g,w-28,12,2,h-18,'#c4a06b');
  line(g,w-46,14,w-12,8,'#745a3c',4);line(g,w-46,13,w-12,7,'#cfac72',2);
  line(g,w-27,24,w-14,11,'#8a6d44',3);line(g,w-43,15,w-43,33,'#5b5e48');
  box(g,w-48,34,13,7,'#98a49b');box(g,w-48,33,13,2,'#c9cfba');
  barrel(g,w-12,h-5);
}
function well(g,w,h) {
  const cx=w/2,yy=h-10;
  oval(g,cx+2,yy+2,19,5,'#85905e');box(g,cx-13,yy-9,26,11,'#7b877b');
  oval(g,cx,yy+1,13,4,'#828d7f');oval(g,cx,yy-8,14,6,'#b2b5a1');oval(g,cx,yy-9,10,3,'#506d68');
  for(let i=0;i<4;i++){box(g,cx-12+i*7,yy-4,5,3,'#a5aa95');box(g,cx-10+i*6,yy+1,4,2,'#b8bba3');}
  for(const x of [cx-12,cx+10]){box(g,x,yy-24,3,17,'#7b603c');box(g,x,yy-23,1,16,'#c5a172');}
  roof(g,cx-14,yy-23,28,11,'thatch',445);line(g,cx+1,yy-19,cx+1,yy-10,'#7a7450');
  barrel(g,cx+12,yy+3);
}
function torch(g,w,h,t,lit) {
  const cx=w/2,y=h-4;
  oval(g,cx+2,y+1,6,2,'#7f8657');box(g,cx-2,y-16,4,17,'#655337');box(g,cx-1,y-15,1,15,'#bc995f');
  box(g,cx-4,y-19,8,5,'#525a48');box(g,cx-3,y-19,6,2,'#ae9261');
  if(lit){const a=Math.sin(t*8+cx)*2;poly(g,[cx-3,y-19,cx-3,y-24,cx-1,y-23,cx+a,y-30,cx+4,y-22,cx+2,y-19],'#ec9944');box(g,cx-1,y-24,3,6,'#ffe4a1');}
}
function windmill(g,w,h,t) {
  const x=w/2,y=23;
  oval(g,x,h-7,28,6,'#778353');
  poly(g,[x-16,h-8,x-11,20,x+12,19,x+20,h-8],'#8a795e');
  poly(g,[x-13,h-10,x-9,21,x+4,20,x+7,h-10],'#e0c89e');
  for(let j=28;j<61;j+=8){box(g,x-10,j,19,2,'#bbab89');box(g,x-4+j%5,j,1,6,'#ad9b7b');}
  poly(g,[x-17,22,x-5,9,x+6,8,x+18,22],'#554d41');
  line(g,x-15,20,x-4,9,'#a78462',2);
  box(g,x-3,h-23,9,15,'#604c39');windowPane(g,x+6,31,5,7);
  barrel(g,x+18,h-7);
  for(let k=0;k<4;k++){
    const a=t*.7+k*Math.PI/2+.45,dx=Math.cos(a),dy=Math.sin(a);
    const point=(r,b)=>[x+r*dx-b*dy,y+r*dy+b*dx];
    poly(g,[...point(7,1),...point(25,1),...point(24,8),...point(10,6)],'#765f47');
    poly(g,[...point(9,2),...point(24,2),...point(23,7),...point(11,5)],'#f0deb0');
    line(g,...point(0,0),...point(27,0),'#654f36',2);
    for(const r of [13,19])line(g,...point(r,1),...point(r,6),'#b9a780');
  }
  oval(g,x,y,3,3,'#d9ac69');
}
function bakery(g,w,h,t) {
  const y=h-33;
  box(g,5,y,w-11,24,'#a5664f');box(g,7,y+1,w-16,21,'#cd946f');
  chimney(g,w-15,y-29);roof(g,5,y-1,w-13,18,'thatch',409);
  for(let j=4;j<19;j+=5)for(let i=8+(j%2)*3;i<w-9;i+=9)box(g,i,y+j,6,2,'#ab745b');
  windowPane(g,11,y+5,11,11);
  oval(g,w-26,h-13,17,14,'#8e6d54');box(g,w-43,h-16,35,10,'#a88567');
  oval(g,w-26,h-13,12,10,'#553e33');box(g,w-38,h-13,25,7,'#503b30');
  for(let i=0;i<5;i++){const x=w-36+i*4,f=4+Math.sin(t*3+i)*2;box(g,x,h-11-f,4,f+4,'#e78947');box(g,x+1,h-9-f/2,2,3+f/2,'#ffce77');}
  box(g,w-43,h-6,35,3,'#766c5b');box(g,4,h-12,23,3,'#795a3e');
  for(const x of [9,18]){oval(g,x,h-15,5,3,'#d8a05b');line(g,x-2,h-16,x,h-18,'#f0ca83');}
}
function villageHall(g,w,h) {
  box(g,3,h-9,w-6,6,'#8a8b77');box(g,7,40,w-14,h-47,'#d1bd91');
  for(const x of [8,30,62,w-11])box(g,x,38,3,25,timber);
  roof(g,5,40,w-12,18,'slate',902);
  windowPane(g,15,47,8,9);windowPane(g,w-27,47,9,9);
  box(g,36,19,21,45,'#b19972');box(g,39,20,14,42,'#e0caa0');
  box(g,40,16,11,16,'#4c5143');oval(g,45,25,4,3,'#d5ab60');box(g,44,20,3,6,'#c7a467');
  poly(g,[32,19,46,2,60,19],'#4a5e58');line(g,33,18,46,2,'#a3afa0',2);
  box(g,46,-6,2,10,'#694e3b');poly(g,[48,-6,61,-5,56,-2,48,0],'#be7650');
  box(g,40,47,12,17,'#6c533b');box(g,38,64,17,2,'#b1a78a');
  for(const x of [7,w-10]){box(g,x,h-19,2,13,'#625841');box(g,x-2,h-22,6,5,'#f2ce80');box(g,x-3,h-23,8,2,'#625e49');}
}
function structure(g,type,w,h,variant=1,t=0,growth=.94,season='Spring',lit=false) {
  switch(type){
    case 'Windmill':windmill(g,w,h,t);break;
    case 'Bakery':bakery(g,w,h,t);break;
    case 'Village Hall':villageHall(g,w,h);break;
    case 'House':cottage(g,w,h,variant);break;
    case 'Farm':farmPlot(g,w,h,growth,season==='Winter');break;
    case 'Storage':storehouse(g,w,h);break;
    case 'Sawmill':sawmill(g,w,h,t);break;
    case 'Quarry':quarry(g,w,h);break;
    case 'Well':well(g,w,h);break;
    case 'Torch':torch(g,w,h,t,lit);break;
  }
}
function worksite(g,b) {
  const w=b.w*TILE,h=b.h*TILE,p=b.work/PLANS[b.type].work;
  box(g,3,6,w-6,h-10,'#ab966a');box(g,6,9,w-12,h-17,'#b5a178');
  for(const x of [6,w-10])for(const y of [12,h-7]){
    box(g,x,y-5-p*19,4,7+p*19,'#765b3d');box(g,x,y-6-p*19,4,2,'#d8ba83');
  }
  for(let i=0;i<2+Math.floor(p*5);i++)box(g,7,h-10-i*3,w-16,2,i%2?'#b3935b':'#907247');
  logPiece(g,8,h-6,16);box(g,w*.2,h+1,w*.6,4,'#4b5541');box(g,w*.2+1,h+2,(w*.6-2)*p,2,'#e6c674');
}
function hat(g,job,hair) {
  switch(job){
    case 'Farmer':box(g,-6,-16,13,3,'#82643a');box(g,-5,-17,11,2,'#e2c17a');box(g,-3,-20,7,4,'#c6a35e');box(g,-3,-17,7,1,'#957644');break;
    case 'Miner':box(g,-4,-19,9,5,'#60746e');box(g,-5,-16,11,2,'#9aa698');box(g,1,-18,3,3,'#d8b56c');box(g,2,-18,1,2,'#ffe29a');break;
    case 'Cook':box(g,-4,-19,9,5,'#bdc3ac');box(g,-5,-21,5,4,'#ece5ce');box(g,0,-22,5,4,'#f3edd9');box(g,4,-20,2,3,'#dedfca');break;
    case 'Woodcutter':box(g,-4,-19,8,6,'#975739');box(g,-5,-17,9,3,'#b66b42');box(g,-4,-19,4,1,'#c6894f');break;
    case 'Forager':box(g,-5,-18,9,3,'#708954');box(g,-6,-16,4,5,hair);box(g,-6,-12,3,3,'#aa6640');box(g,1,-19,3,2,'#d4bd74');break;
    default:box(g,-4,-18,9,3,'#a55e43');box(g,-5,-17,3,4,'#b77750');box(g,-4,-19,6,2,hair);
  }
}
function settler(g,p,t,portrait=false) {
  const moving=p.phase==='walk',working=p.phase==='work',job=p.job;
  const wave=Math.sin(t*(moving?8:working?5:2)+p.id);
  const bounce=portrait?0:moving?Math.round(Math.abs(wave)*1.4):working?Math.round(Math.max(0,wave)*1.5):0;
  if(!portrait)oval(g,1,0,7,2,'#5f715055');
  g.save();g.translate(0,bounce);if(!portrait)g.scale(p.facing,1);
  const foot=moving && !portrait?Math.round(wave*2):0;
  box(g,-4,-6,3,5+foot,'#4f5140');box(g,1,-6,3,5-foot,'#565543');box(g,-5,-2+foot,4,2,'#554635');box(g,1,-2-foot,4,2,'#554635');
  box(g,-5,-13,9,9,'#4d5140');box(g,-4,-13,8,8,p.coat);box(g,-3,-12,2,6,'#ffffff29');
  box(g,-4,-7,8,2,'#735c3c');box(g,0,-7,2,2,'#c6a66c');
  if(job==='Cook'||job==='Farmer'){box(g,-2,-11,5,6,job==='Cook'?'#d6d2b8':'#90825a');box(g,-1,-13,1,4,'#c0b38b');}
  box(g,-4,-18,8,7,p.hair);box(g,-2,-17,7,6,p.skin);box(g,-1,-12,4,2,p.skin);box(g,3,-15,1,1,'#493e30');
  box(g,4,-14,2,2,p.skin);box(g,-4,-16,3,4,p.hair);box(g,-4,-12,2,2,p.skin);
  hat(g,job,p.hair);
  box(g,-5,-11,3,5,p.coat);box(g,-5,-7,3,2,p.skin);
  const arm=working && wave>.25?-3:0;
  box(g,3,-11+arm,3,4,p.coat);box(g,4,-8+arm,3,3,p.skin);
  if(!portrait && p.cargo){
    if(p.cargo.kind==='Wood') {logPiece(g,1,-10,10);logPiece(g,3,-14,8);}
    else if(p.cargo.kind==='Stone')rock(g,6,-7,.48,1);
    else if(p.cargo.kind==='Planks'){box(g,-1,-11,13,3,'#c9a06a');box(g,1,-14,12,2,'#e1b67a');}
    else{box(g,2,-10,9,6,'#a4804d');box(g,2,-11,9,2,'#ceb070');box(g,4,-13,3,3,'#a66b4d');}
  }else if(!portrait && working && ['chop','stone','mine','build','saw','farm'].includes(p.action)){
    const yy=wave>.1?-20:-9,xx=wave>.1?7:13;
    line(g,5,-7+arm,xx,yy,'#705739',2);
    if(p.action==='farm')line(g,xx,yy,xx+4,yy-4,'#bac3ae',2);
    else {box(g,xx-2,yy-2,7,3,'#819088');box(g,xx+2,yy-2,3,4,'#d1d4bd');}
    const flight=(t*.82+p.id*.21)%1;
    if(flight<.62){
      const chip=p.action==='mine'||p.action==='stone'?'#dbe1c8':'#e6c780';
      for(let i=0;i<3;i++)box(g,11+flight*(5+i*5),-8-Math.sin(flight*4)*(4+i*2),i===1?3:2,1,chip);
    }
  }
  g.restore();
}
const glyphs={'Woodcutter':'axe','Farmer':'wheat','Miner':'pick','Builder':'build','Cook':'pot','Forager':'leaf'};
function pictogram(g,key) {
  if(key==='Wood'){
    local(g,2,10,.87,()=>logPiece(g,0,0,18));local(g,4,16,.79,()=>logPiece(g,0,0,17));local(g,6,6,.73,()=>logPiece(g,0,0,18));
  }else if(key==='Stone'){
    rock(g,9,17,.65,1);rock(g,15,18,.48,1);
  }else if(key==='Grain'||key==='wheat'){
    for(let j=0;j<3;j++){
      const x=4+j*5,y=5-(j%2)*2;line(g,x+1,20,x+6,y,'#b29455');
      for(let k=0;k<3;k++){box(g,x+2+k,y+4+k*2,2,3,'#dab565');box(g,x+5-k,y+3+k*3,3,2,'#edcf85');}
      box(g,x+5,y,2,4,'#f0d592');
    }
  }else if(key==='Food'){
    oval(g,11,15,9,5,'#875e3d');oval(g,11,13,9,5,'#d69b59');
    for(const x of [6,11,16])line(g,x-1,13,x+1,10,'#f8d69a',2);
  }else if(key==='Flour'){
    poly(g,[7,5,16,5,14,9,19,15,18,20,6,20,4,16,9,9],'#e6d9b2');
    box(g,8,8,8,2,'#a18965');box(g,7,16,9,2,'#c1b394');
  }else if(key==='Planks'){
    for(let j=2;j>=0;j--){const y=5+j*4;poly(g,[2,y+5,15,y,22,y+2,9,y+8],'#aa8052');poly(g,[2,y+4,15,y-1,22,y+1,9,y+6],'#d5b07b');line(g,5,y+4,16,y,'#b99261');}
  }else if(key==='crest'){
    poly(g,[3,2,20,2,21,14,17,19,12,23,6,19,2,14],'#aa9c69');poly(g,[4,3,19,3,20,13,16,18,12,21,7,18,4,14],'#304d39');
    for(const [x,y,z] of [[8,6,.75],[15,4,.9]]){
      local(g,x,y,z,()=>{for(let k=0;k<3;k++)poly(g,[0,k*3-2,-3-k,4+k*3,3+k,4+k*3],k===1?'#bac490':'#d4cc99');box(g,-1,9,2,4,'#bba878');});
    }
    line(g,5,16,11,19,'#b5bb8e');line(g,11,19,18,15,'#d0c098');
  }else if(key==='sprig'||key==='leaf'||key==='season'){
    line(g,5,20,17,4,'#a7a660',2);
    for(let k=0;k<3;k++){poly(g,[7+k*3,16-k*4,3+k*3,15-k*4,2+k*3,10-k*4,6+k*3,11-k*4],'#8fa365');
      poly(g,[8+k*3,17-k*4,13+k*3,16-k*4,17+k*3,12-k*4,12+k*3,12-k*4],'#b2bc73');}
    box(g,16,3,3,3,'#dbbb75');
  }else if(key==='morale'){
    oval(g,12,12,9,9,'#cab275');oval(g,12,11,7,7,'#ddc185');box(g,8,9,2,2,'#566044');box(g,14,9,2,2,'#566044');
    box(g,8,14,2,2,'#6a6948');box(g,10,16,5,1,'#6a6948');box(g,15,14,2,2,'#6a6948');
  }else if(key==='sun'){
    for(let i=0;i<8;i++){const a=i*Math.PI/4;line(g,12+Math.cos(a)*8,12+Math.sin(a)*8,12+Math.cos(a)*10,12+Math.sin(a)*10,'#ddbc72',2);}
    oval(g,12,12,5,5,'#e7c87b');
  }else if(key==='sound'||key==='muted'){
    poly(g,[3,9,7,9,12,4,12,20,7,15,3,15],'#dbdcc1');
    if(key==='sound'){line(g,15,8,17,10,'#c8d2af');box(g,17,10,1,5,'#c8d2af');line(g,16,16,18,14,'#c8d2af');line(g,18,5,21,9,'#c8d2af');box(g,21,9,1,7,'#c8d2af');line(g,18,19,21,15,'#c8d2af');}
    else{line(g,15,9,21,15,'#dabf95',2);line(g,21,9,15,15,'#dabf95',2);}
  }else if(['axe','pick','build'].includes(key)){
    line(g,5,20,16,6,'#755b3f',3);line(g,5,19,15,6,'#b48c55',2);
    if(key==='axe')poly(g,[11,5,16,5,20,8,18,14,12,10],'#a6b5a6');
    if(key==='pick'){line(g,8,4,17,7,'#949f95',3);line(g,16,7,22,13,'#c1c9b8',2);}
    if(key==='build'){poly(g,[11,3,20,8,17,12,9,7],'#727d6d');line(g,12,3,19,7,'#adba9e',2);}
  }else if(key==='pot'){
    box(g,3,9,18,2,'#a4aa96');box(g,5,11,14,6,'#747c6b');box(g,7,17,10,2,'#576354');box(g,7,7,10,2,'#c3c6aa');box(g,10,5,4,2,'#727965');
  }else if(key==='home'){
    poly(g,[2,11,12,2,22,11],'#9b7a4f');box(g,5,11,14,9,'#b3a879');box(g,11,14,4,6,'#687555');
  }else if(key==='alert'){
    poly(g,[12,2,23,21,1,21],'#a86143');box(g,11,8,2,7,'#f2d8a3');box(g,11,17,2,2,'#f2d8a3');
  }else if(key==='journal'){
    box(g,4,3,15,18,'#687659');box(g,6,4,11,15,'#c8b88e');for(let j=7;j<16;j+=3)box(g,8,j,7,1,'#8a8363');
  }else if(key==='compass'){
    g.fillStyle='#f2dfae';g.font='bold 8px Georgia';g.textAlign='center';g.fillText('N',12,6);
    poly(g,[12,8,7,22,12,18],'#efe2b7');poly(g,[12,8,17,22,12,18],'#667456');box(g,11,18,2,5,'#d9cba4');
  }else if(key==='moon'){
    oval(g,12,12,8,8,'#e8d9ad');oval(g,16,8,7,7,'#2d4438');
  }else if(key==='snow'){
    for(let i=0;i<6;i++){const a=i*Math.PI/3;line(g,12,12,12+8*Math.cos(a),12+8*Math.sin(a),'#d4dfce',2);}
  }
}
function paintIcon(c,key,person) {
  const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.save();g.imageSmoothingEnabled=false;
  if(PLANS[key]){
    const def=PLANS[key],w=def.w*TILE,h=def.h*TILE,z=Math.min((c.width-2)/w,(c.height-1)/h);
    g.translate((c.width-w*z)/2,(c.height-h*z)/2);g.scale(z,z);structure(g,key,w,h,1,0,.95,'Spring',true);
  }else if(person){
    const z=Math.min(c.width/20,c.height/22);g.translate(c.width/2,c.height+z*2);g.scale(z,z);settler(g,person,0,true);
  }else{g.scale(c.width/24,c.height/24);pictogram(g,key);}
  g.restore();
}
function icon(key,w=16,h=w,cls='') {
  return '<canvas class="sprite '+cls+'" data-icon="'+key+'" width="'+w+'" height="'+h+'" aria-hidden="true"></canvas>';
}
function paintIcons(parent,s) {
  for(const c of parent.querySelectorAll('canvas[data-icon]')){
    const key=c.dataset.icon;
    paintIcon(c,key,key.startsWith('person-')?s.people.find(p=>p.id===Number(key.slice(7))):null);
  }
}
function panorama(season) {
  const c=$('panorama'),g=c.getContext('2d'),r=mulberry32(816),w=c.width,h=c.height;
  const hills={Spring:['#a1ad91','#82957b','#607d66'],Summer:['#acb382','#819766','#577854'],
    Autumn:['#c0ac83','#b18b61','#956e49'],Winter:['#d9e3df','#b2c9c6','#8fa9a8']}[season];
  box(g,0,0,w,h,'#d9cba3');box(g,0,0,w,15,'#c1c6aa');box(g,0,15,w,11,'#ccd0b0');
  oval(g,190,23,10,10,'#f2dfaa');
  for(let j=0;j<3;j++){
    const pts=[-1,h,-1,50];
    for(let x=-5;x<=w+5;x+=4){
      const y=35+j*14+(noise(x*.018,j,155)*25-14)+Math.sin(x*.05+j*2)*7;
      pts.push(x,y);
    }
    pts.push(w+2,h);poly(g,pts,hills[j]);
  }
  poly(g,[126,60,148,59,111,71,151,88,157,96,122,96,101,83,97,73],'#a9b8a0');
  for(let layer=0;layer<2;layer++)for(let i=0;i<100;i++){
    const x=r()*w,y=62+layer*26+r()*13,ht=(6+r()*12)*(layer?1.5:1),gap=Math.abs(x-131);
    if(gap<(layer?22:7) && r()<.95)continue;
    const col=layer?(season==='Winter'?'#657e7a':season==='Autumn'?'#695938':'#345744'):hills[2];poly(g,[x,y-ht,x-ht*.17,y-ht*.5,x-ht*.12,y-ht*.51,x-ht*.32,y,x+ht*.33,y,x+ht*.13,y-ht*.53,x+ht*.18,y-ht*.5],col);
  }
  for(let i=0;i<3;i++){const x=165+i*12,y=70+i%2*3;box(g,x-4,y-4,8,5,'#baa179');poly(g,[x-6,y-4,x-1,y-9,x+4,y-9,x+6,y-4],'#786d50');}
  for(let i=0;i<4;i++){const x=120+i*8,y=16+i%2*4;line(g,x,y,x+2,y+1,'#84947a');line(g,x+2,y+1,x+4,y-1,'#84947a');}
  const grad=g.createLinearGradient(0,25,140,85);grad.addColorStop(0,'#1d372b8c');grad.addColorStop(1,'#243b2900');g.fillStyle=grad;g.fillRect(0,0,w,h);
}
function drawObjects(g,s,cache,t) {
  const items=[];
  for(const o of s.world.objects) {
    const x=Math.round(o.x*TILE),y=Math.round(o.y*TILE),spent=o.ready>s.elapsed;
    const key=[o.kind,o.variant,s.season,spent].join('-');
    let c=cache.get(key);
    if(!c){
      c=spriteCanvas(70,70);const a=c.getContext('2d');a.translate(35,64);
      if(o.kind==='pine'||o.kind==='oak'){
        if(spent){oval(a,1,0,9,3,'#576f4a55');box(a,-4,-5,8,6,'#76613f');oval(a,0,-5,4,2,'#bd9e64');}
        else{
          oval(a,5,1,o.kind==='pine'?19:23,6,'#405b4145');oval(a,3,-1,13,4,'#495e3b44');
          if(o.kind==='pine')pine(a,o.variant,s.season==='Winter');
          else oak(a,o.variant,s.season);
        }
      }else if(o.kind==='rock'){oval(a,2,0,12,3,'#63765155');rock(a,0,0,spent?.56:.7+(o.variant%9)/15,o.variant);}
      else if(o.kind==='driftwood'){logPiece(a,-9,-3,15);logPiece(a,-5,-7,12);}
      else shrub(a,o.variant,o.kind==='berry',spent);
      cache.set(key,c);
    }
    items.push({y,paint:()=>g.drawImage(c,x-35,y-64)});
  }
  const fenceSites=[[13.4,10.1,3],[24.2,10.7,3],[23.3,16.5,4],[29.5,15.9,3],[17.2,23.4,2]];
  for(const [x,y,n] of fenceSites)if(!buildingAt(s.buildings,x,y))
    items.push({y:y*TILE,paint:()=>fence(g,x*TILE,y*TILE,n)});
  for(const b of s.buildings) {
    const x=b.x*TILE,y=b.y*TILE,w=b.w*TILE,h=b.h*TILE;
    items.push({y:y+h-6,paint:()=>{
      g.save();g.translate(x,y);
      if(!b.built)worksite(g,b);
      else{
        const isTorch=b.type==='Torch', lit=s.hour>=17.5||s.hour<6.5;
        const variant=(b.id+1)%4,key=['houseArt',b.type,variant,Math.floor(b.growth*7),s.season].join('-');
        if(isTorch || b.type==='Windmill' || b.type==='Bakery' || (b.type==='Sawmill' && s.people.some(p=>p.action==='saw' && p.phase==='work' && p.target===b)))
          structure(g,b.type,w,h,variant,b.type==='Sawmill'?t*7:t,b.growth,s.season,lit);
        else {
          let c=cache.get(key);
          if(!c){c=spriteCanvas(w+8,h+16);const a=c.getContext('2d');a.translate(4,12);structure(a,b.type,w,h,variant,0,b.growth,s.season);cache.set(key,c);}
          g.drawImage(c,-4,-12);
        }
      }g.restore();
    }});
  }
  for(const [i,v] of s.events.guests.entries()){
    const guest={...v,id:-i-1,job:'Forager',coat:'#987850',skin:'#dcac80',hair:'#594b38',facing:1};
    items.push({y:v.y*TILE,paint:()=>local(g,v.x*TILE,v.y*TILE,1.12,()=>settler(g,guest,t))});
  }
  // The trail marker and washing line give the village a lived-in centre.
  if(!buildingAt(s.buildings,17.45,9.05))items.push({y:9.05*TILE,paint:()=>{
    const x=17.45*TILE,y=9.05*TILE;box(g,x,y-16,3,18,'#795e3e');box(g,x-8,y-15,14,4,'#be9967');box(g,x-3,y-10,14,4,'#98784e');box(g,x-7,y-14,5,1,'#d3b381');
  }});
  if(!buildingAt(s.buildings,23.25,7.6))items.push({y:7.6*TILE,paint:()=>{
    const x=22.75*TILE,y=7.6*TILE;box(g,x,y-14,2,15,timber);box(g,x+25,y-14,2,15,timber);
    line(g,x,y-13,x+13,y-11,'#847b56');line(g,x+13,y-11,x+25,y-13,'#847b56');
    for(let i=0;i<3;i++){box(g,x+3+i*7,y-12,5,6+i%2,['#cdc6a2','#ae7a5d','#9cae95'][i]);box(g,x+3+i*7,y-13,1,2,'#967d4c');}
  }});
  for(const p of s.people){
    items.push({y:p.y*TILE+.5,paint:()=>local(g,p.x*TILE,p.y*TILE,1.12,()=>settler(g,p,t))});
  }
  items.sort((a,b)=>a.y-b.y);for(const item of items)item.paint();
}
function waterLife(g,s,t) {
  for(let i=0;i<100;i++){
    const y=(hash(i,0,87)*H+t*(1+i%3)*.28)%H,m=streamX(y/TILE,s.world.seed)*TILE;
    const x=m+(hash(i,1,87)-.5)*42,phase=Math.sin(t*1.1+i);
    if(Math.abs(y/TILE-BRIDGE_Y)<.65)continue;
    if(phase>.2)box(g,x,y,2+phase*6,1,phase>.83?'#b2d3ba':'#80b9ac');
  }
  for(let i=0;i<3;i++){
    const y=(i*3+16)*TILE+Math.sin(t*.22+i)*4,x=(streamX(y/TILE,s.world.seed)+.25*Math.sin(t*.25+i))*TILE;
    box(g,x-7,y+2,9,1,'#8cbcaf');oval(g,x,y,4,2,'#dedcc2');box(g,x+2,y-4,3,3,'#e8e4c9');box(g,x+5,y-2,2,1,'#c4a265');
  }
}
function atmosphere(g,s,t) {
  const h=s.hour,night=h<6?clamp((6.5-h)/2,0,1):clamp(s.season==='Winter'?(h-16.5)/3.6:(h-17.5)/4,0,1);
  const dusk=Math.max(0,1-Math.abs(h-19)/2.4);
  if(h>=6 && h<12){
    const glow=g.createLinearGradient(0,0,W,H);
    glow.addColorStop(0,'#fff1be1f');glow.addColorStop(.55,'#f7dfa50a');glow.addColorStop(1,'#304d3607');
    g.fillStyle=glow;g.fillRect(0,0,W,H);
  }
  if(dusk){g.fillStyle=s.season==='Winter'?'rgba(111,116,163,'+dusk*.19+')':'rgba(171,95,46,'+dusk*.24+')';g.fillRect(0,0,W,H);}
  if(night){g.fillStyle='rgba(37,43,74,'+night*.56+')';g.fillRect(0,0,W,H);}
  const lit=h>=17.5||h<6.5;
  for(const b of finished(s,'House')){
    const sx=(b.x+b.w)*TILE-18,sy=(b.y+b.h)*TILE-65;
    for(let i=0;i<7;i++){
      const age=(t*.16+i/7+b.id*.3)%1,x=sx+age*20+Math.sin(age*7)*3,y=sy-age*35;
      g.globalAlpha=(s.season==='Winter'?.87:.32)*(1-age);
      oval(g,x+1,y+2,2+age*5,2+age*3,'#9a9f9f');oval(g,x,y,2+age*5,2+age*3,'#f7f1de');
    }
    g.globalAlpha=1;
  }
  if(lit)for(const b of s.buildings.filter(b=>b.built && ['Torch','House','Village Hall','Bakery'].includes(b.type))){
    const torchlit=b.type==='Torch',x=(b.x+(torchlit?.5:1))*TILE,y=(b.y+b.h)*TILE-(torchlit?25:27);
    const radius=torchlit?42+Math.sin(t*4+b.id)*3:30;
    const grad=g.createRadialGradient(x,y,1,x,y,radius);
    grad.addColorStop(0,torchlit?'#ffcf75ce':'#ffd47ca8');grad.addColorStop(.44,'#fab75447');grad.addColorStop(1,'#e9964900');
    g.fillStyle=grad;g.fillRect(x-radius,y-radius,radius*2,radius*2);
    if(torchlit){box(g,x-1,y-1,3,4,'#ffdf8a');box(g,x,y-2,1,3,'#fff4c4');}
  }
  const snow=s.season==='Winter',leaves=s.season==='Autumn';
  if(snow || leaves){
    for(let i=0;i<(snow?175:34);i++){
      const y=(hash(i,1,78)*H+t*(snow?15:7)*(1+i%3*.3))%H;
      const x=(hash(i,2,78)*W+t*(snow?7:3)+Math.sin(y/38+i)*8)%W;
      if(snow){
        box(g,x,y,2+i%2,2,i%4?'#ffffffb8':'#fffdf6');
        if(i%7===0)box(g,x+1,y-1,1,4,'#fffdf6');
      }else{
        box(g,x,y,3,2,i%2?'#d9904d':'#e7bd62');box(g,x+2,y-1,2,1,'#f2d480');
      }
    }
  }else if(s.season==='Summer' && lit){
    for(let i=0;i<30;i++){
      const y=hash(i,3,98)*H+Math.sin(t+i)*3,x=(streamX(y/TILE,s.world.seed)+(i%2?1:-1)*1.6)*TILE+Math.sin(i+t*.7)*12;
      if(Math.sin(t*1.7+i)>.15){oval(g,x,y,4,3,'#ece48439');box(g,x,y,2,2,'#fff0a4');}
    }
  }
  const grad=g.createRadialGradient(W*.5,H*.47,H*.37,W*.5,H*.47,W*.66);
  grad.addColorStop(0,'#263c2a00');grad.addColorStop(1,'#32482d27');g.fillStyle=grad;g.fillRect(0,0,W,H);
}
export function viewTransform(ui) {
  const z=ui.zoom;
  return {z,dx:clamp(W/2-ui.focus.x*TILE*z,W*(1-z),0),dy:clamp(H/2-ui.focus.y*TILE*z,H*(1-z),0)};
}
function groundMarker(g,s,ui,t) {
  const selected=s.people.find(p=>p.id===ui.personId);
  if(selected){g.strokeStyle='#f2dfa4';g.lineWidth=2;g.beginPath();g.ellipse(selected.x*TILE,selected.y*TILE,10,4,0,0,Math.PI*2);g.stroke();}
  if(ui.buildingId){
    const b=s.buildings.find(a=>a.id===ui.buildingId);
    if(b){g.strokeStyle='#f4dea4';g.lineWidth=2;g.setLineDash([5,3]);g.strokeRect(b.x*TILE,b.y*TILE,b.w*TILE,b.h*TILE);g.setLineDash([]);}
  }
  if(ui.marker && t<ui.marker.until){
    const {x,y}=ui.marker,px=x*TILE,py=y*TILE;g.strokeStyle='#f7e3ab';g.lineWidth=2;
    g.beginPath();g.ellipse(px,py,7+Math.sin(t*5)*2,3,0,0,7);g.stroke();
    box(g,px,py-18,2,17,'#6a654d');poly(g,[px+2,py-18,px+12,py-15,px+2,py-11],'#e3bd76');
  }
}
function drawGhost(g,s,ui,error) {
  if(!ui.plan || !ui.hover)return;
  const {x,y}=ui.hover,def=PLANS[ui.plan],px=x*TILE,py=y*TILE,w=def.w*TILE,h=def.h*TILE;
  const col=error?'#d78067':'#d7f0a4';
  g.save();
  if(ui.plan==='Farm' || ui.plan==='Well'){
    g.strokeStyle='#f1e6ad';g.setLineDash([4,3]);g.lineWidth=2;g.beginPath();
    for(let j=0;j<HEIGHT;j++)for(let i=0;i<WIDTH;i++){
      if(!fertileAt(i+.5,j+.5))continue;
      box(g,i*TILE,j*TILE,TILE,TILE,'#e9c96f26');
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
        if(fertileAt(i+.5+dx,j+.5+dy))continue;
        const a=(i+(dx===1))*TILE,b=(j+(dy===1))*TILE;
        g.moveTo(a,b);g.lineTo(a+(dy?TILE:0),b+(dx?TILE:0));
      }
    }
    g.stroke();g.setLineDash([]);
  }
  if(ui.plan==='Well' || ui.plan==='Torch'){
    const well=ui.plan==='Well';
    g.beginPath();g.arc(px+w/2,py+h/2,well?10*TILE:42,0,Math.PI*2);
    g.fillStyle=well?'#5eac782e':'#efbd662e';g.fill();g.strokeStyle=well?'#c6f2aa':'#f4ce82';g.lineWidth=2;g.stroke();
  }
  g.restore();
  g.save();g.translate(px,py);box(g,0,0,w,h,error?'#ae4b4666':'#88ba5566');
  g.strokeStyle=error?'#ad625c':'#8ebc70';g.lineWidth=1;
  for(let i=0;i<=w;i+=TILE){g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.stroke();}
  for(let j=0;j<=h;j+=TILE){g.beginPath();g.moveTo(0,j);g.lineTo(w,j);g.stroke();}
  g.globalAlpha=.67;structure(g,ui.plan,w,h);g.globalAlpha=1;
  g.strokeStyle=col;g.lineWidth=2;g.strokeRect(0,0,w,h);
  for(const [a,b,dx,dy] of [[0,0,1,1],[w,0,-1,1],[0,h,1,-1],[w,h,-1,-1]]){
    line(g,a,b,a+dx*8,b,col,3);line(g,a,b,a,b+dy*8,col,3);
  }
  g.restore();
}
function labelLayer(s,ui,view,t,error) {
  const c=$('names'),rect=c.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
  if(!rect.width||!rect.height)return;
  const w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,rect.width,rect.height);
  const xx=x=>(x*TILE*view.z+view.dx)*rect.width/W,yy=y=>(y*TILE*view.z+view.dy)*rect.height/H;
  const placed=[];ui.hitLabels=[];
  g.font='bold 12px Georgia';g.textBaseline='middle';
  for(const p of [...s.people].sort((a,b)=>a.y-b.y)){
    const label=p.name+' · '+workVerb(p),[need,,color]=personalNeed(s,p);
    const badge=({Hungry:'!',Cold:'❄',Idle:'…',Happy:'+'})[need];
    const px=xx(p.x),py=yy(p.y),wide=Math.ceil(g.measureText(label).width)+26+(p.cargo?16:0)+(badge?12:0);
    if(px<0 || px>rect.width || py<0 || py>rect.height)continue;
    const x=clamp(Math.round(px-wide/2),2,rect.width-wide-2),normal=Math.round(py-26*rect.height/H*view.z-18);
    const fits=y=>!placed.some(a=>x<a.x+a.w+2 && x+wide>a.x-2 && y<a.y+18 && y+18>a.y);
    let y=clamp(normal,2,rect.height-20);
    if(!fits(y)){
      let above=y-18,below=y+18;
      while(above>=2 || below<=rect.height-20){
        if(above>=2 && fits(above)){y=above;break;}
        if(below<=rect.height-20 && fits(below)){y=below;break;}
        above-=18;below+=18;
      }
    }
    const selected=p.id===ui.personId;
    if(Math.abs(y-normal)>3){g.strokeStyle='#e8dfb177';g.lineWidth=1;g.beginPath();g.moveTo(px,y+8);g.lineTo(px,py-7);g.stroke();}
    g.fillStyle='#293d2c44';g.fillRect(x+1,y+2,wide,17);g.fillStyle=selected?'#e8d3a2':'#293f31ec';g.fillRect(x,y,wide,16);
    g.strokeStyle=selected?'#69593d':'#c0c39a';g.lineWidth=.8;g.strokeRect(x+.5,y+.5,wide-1,15);
    g.fillStyle=selected?'#655d41':'#293f31';poly(g,[px-3,y+16,px+4,y+16,px,y+19],g.fillStyle);
    g.save();g.translate(x+3,y+1);g.scale(.59,.59);pictogram(g,glyphs[p.job]);g.restore();
    g.fillStyle=selected?'#2d4331':'#fcf2d8';g.fillText(label,x+19,y+8.7);
    if(badge){
      const bx=x+wide-(p.cargo?23:8);oval(g,bx,y+8,5,5,color);g.save();
      g.font='bold 9px system-ui';g.textAlign='center';g.fillStyle='#364333';g.fillText(badge,bx,y+8);g.restore();
    }
    if(p.cargo){
      box(g,x+wide-17,y+3,1,10,'#94a07b');g.save();g.translate(x+wide-15,y+1);
      g.scale(.56,.56);pictogram(g,p.cargo.kind);g.restore();
    }
    placed.push({x,y,w:wide});ui.hitLabels.push({x,y,w:wide,h:18,id:p.id});
  }
  for(const b of s.buildings){
    if(!b.built || !RECIPES[b.type])continue;
    const batch=batchStatus(s,b),x=xx(b.x+b.w/2),y=yy(b.y+b.h-.08);
    if(batch.progress!==undefined){
      box(g,x-18,y,36,4,'#344a37');box(g,x-17,y+1,34*batch.progress,2,'#f3ca76');
    }else if(batch.need){
      g.font='600 10px system-ui';const width=g.measureText(batch.need).width+9;
      box(g,x-width/2,y-5,width,14,'#554737e8');g.fillStyle='#ffdda1';g.textAlign='center';g.fillText(batch.need,x,y+2);g.textAlign='start';
    }
  }
  for(const fx of s.effects){
    const x=xx(fx.x),y=yy(fx.y)-26-(1.8-fx.life)*12;
    g.font='bold 11px system-ui';g.textAlign='center';g.lineWidth=3;g.strokeStyle='#3a4c36';g.strokeText(fx.label,x,y);
    g.fillStyle=({Food:'#ffc183',Grain:'#ffe38d',Wood:'#e9b77f',Flour:'#fff1d2',meal:'#ffba9e',heat:'#ffc87e',Stone:'#e1e7e0'})[fx.kind]||'#f4dc94';g.fillText(fx.label,x,y);g.textAlign='start';
  }
  if(ui.plan && ui.hover){
    const {x,y}=ui.hover,def=PLANS[ui.plan];
    const text=error||'Place '+ui.plan,gx=xx(x+def.w/2),gy=yy(y+def.h)+12;
    g.font='600 11px system-ui';const width=g.measureText(text).width+15;
    box(g,gx-width/2,gy-8,width,17,error?'#784d3f':'#365237');g.fillStyle='#f8eed4';g.textAlign='center';g.fillText(text,gx,gy+1);g.textAlign='start';
  }
}
function batchStatus(s,b){
  const recipe=RECIPES[b.type],worker=s.people.find(p=>p.target===b && p.reserved);
  if(b.reserved || worker){
    const remaining=b.reserved?b.remaining:worker.timer;
    return {progress:clamp(1-remaining/recipe.time,0,1),text:worker?.phase==='walk'?'Worker en route':'Processing'};
  }
  if(b.type==='Sawmill' && s.stock.Planks>=32)return {text:'Plank reserve full'};
  if(b.type==='Windmill' && s.stock.Flour>=2 && !finished(s,'Bakery').length)return {need:'Need bakery',text:'Flour ready for an oven'};
  const missing=Object.entries(recipe.cost).filter(([k,n])=>s.stock[k]<n).map(([k])=>k.toLowerCase());
  if(missing.length){const need='Need '+missing.join(' + ');return {need,text:need};}
  const role=b.type==='Sawmill'?'Builder':'Cook';
  if(b.type!=='Windmill' && !s.people.some(p=>p.job===role))return {need:'Need '+role,text:'Assign a '+role};
  return {text:'Ready for next batch'};
}
function minimap(s,ui){
  const c=$('mini'),g=c.getContext('2d'),scale=c.width/WIDTH;
  const terrain={water:'#6d9e9c',rock:'#919386',fertile:'#bdaf72',forest:'#7c9264',grass:'#a6ad78'};
  for(const [i,t] of s.world.tiles.entries()){
    let color=t.bridge?'#c3a378':terrain[t.type];
    if(s.season==='Winter' && t.type!=='water')color=t.type==='forest'?'#a5b7ad':'#d7dfd3';
    box(g,(i%WIDTH)*scale,Math.floor(i/WIDTH)*scale,scale,scale,color);
  }
  for(const o of s.world.objects)if(o.kind==='pine'||o.kind==='oak')box(g,o.x*scale,o.y*scale,2,2,'#546d53');
  for(const b of s.buildings)box(g,b.x*scale,b.y*scale,b.w*scale-1,b.h*scale-1,b.built?(b.type==='Farm'?'#997c49':'#78583f'):'#d0ac73');
  for(const p of s.people)box(g,p.x*scale,p.y*scale,2,2,'#fff1bd');
  const v=viewTransform(ui);g.strokeStyle='#fff7d8';g.lineWidth=2;g.strokeRect(1-v.dx*scale/TILE/v.z,1-v.dy*scale/TILE/v.z,c.width/v.z-2,c.height/v.z-2);
}
const title=(name,after='')=>'<div class="sectionTitle"><h3>'+name+'</h3>'+after+'</div>';
function panel(s,ui) {
  const p=s.people.find(a=>a.id===ui.personId),b=s.buildings.find(a=>a.id===ui.buildingId);
  const back='<button class="back" data-back="true">‹ &nbsp; Settlement overview</button>';
  if(p){
    const hunger=Math.round(p.hunger),[need,hint,color]=personalNeed(s,p);
    const jobs=PEOPLE.map(([,job])=>'<button data-job="'+job+'" aria-pressed="'+(p.job===job)+'">'+icon(glyphs[job],15)+job+'</button>').join('');
    return '<div class="detail">'+back+'<div class="detailTop">'+icon('person-'+p.id,48)+'<div><h3>'+p.name+'</h3><span>'+p.job+'</span></div></div><p class="needHint" style="border-color:'+color+'"><b>'+need+'</b>'+hint+'</p><dl><dt>Current task</dt><dd>'+p.task+'</dd><dt>Carrying</dt><dd>'+(p.cargo?p.cargo.amount+' '+p.cargo.kind.toLowerCase():'Empty-handed')+'</dd><dt>Hunger</dt><dd>'+hunger+'%</dd></dl><div class="track"><i style="width:'+hunger+'%;background:'+(hunger>60?'#ac7350':'#8c9b64')+'"></i></div><h4>Assign job</h4><div class="jobs">'+jobs+'</div>'+(p.job==='Cook'?'<button class="invite" data-priority>Priority · '+(p.householdFirst?'Meals & hearth':'Bake bread')+' ⇄</button>':'')+'<p>Click ground to move, a resource to gather, or a foundation to build.</p></div>';
  }
  if(b){
    const progress=Math.min(100,Math.round(100*b.work/PLANS[b.type].work));
    let detail=b.built?'In use':progress+'% complete';
    if(b.built && b.type==='Farm')detail=Math.floor(b.growth*100)+'% grown';
    if(b.built && b.type==='House')detail='3 beds';
    if(b.built && b.type==='Storage')detail='Accepting deliveries';
    if(b.built && RECIPES[b.type])detail=batchStatus(s,b).text;
    const last=b.built && b.type==='Storage' && finished(s,'Storage').length===1;
    const remove='<button class="remove" data-demolish '+(last?'disabled':'')+'>'+(b.built?'Demolish':'Cancel foundation')+'</button>';
    const refund=Object.entries(PLANS[b.type].cost).map(([kind,v])=>(b.built?v/2:v)+' '+kind.toLowerCase()).join(' · ');
    return '<div class="detail">'+back+'<div class="detailTop">'+icon(b.type,52)+'<h3>'+b.type+'</h3></div><p>'+PLANS[b.type].purpose+'</p><dl><dt>Status</dt><dd>'+detail+'</dd></dl>'+remove+'<p class="quiet">'+(last?'Keep one storehouse for deliveries.':'Refund · '+refund)+'</p></div>';
  }
  const goal=dailyRations(s,'Winter',5),ratio=Math.min(100,100*provisions(s)/Math.max(1,goal));
  const roster=s.people.map(a=>'<button class="resident" data-person="'+a.id+'" title="'+a.task+'">'+icon('person-'+a.id,34,34,'portrait')+'<span class="personText"><b>'+a.name+'</b><small>'+a.job+'</small></span><i class="statusDot" style="background:'+(a.hunger>65?'#b6784d':'#819452')+'"></i></button>').join('');
  const logs=s.history.map(e=>'<div class="entry '+e.kind+'"><small>D'+e.day+' '+timeText(e.hour)+'</small>'+e.message+'</div>').join('');
  const next=nextMilestone(s),rankGoal=next.length?title('Next · '+ranks[s.rank+1])+next.map(([label,done])=>
    '<p class="checks '+(done?'done':'')+'">'+(done?'✓':'○')+' '+label+'</p>').join(''):title('Township')+'<p class="entry milestone"><small>D'+s.rankAt.day+' '+timeText(s.rankAt.hour)+'</small>Village charter earned.</p>';
  const recruit=s.people.length<beds(s) && s.arrivals<9 && !s.over && !s.events.decision
    ? '<button class="invite" data-invite '+(s.stock.Food<6?'disabled':'')+'>'+ (s.events.guests.length?'Welcome a wayfarer':'Welcome a settler')+' <small>6 food</small></button>' : '';
  const population='<span class="beds" title="Settlers / beds">'+icon('home',15)+s.people.length+' / '+beds(s)+'</span>';
  return '<section class="section">'+title('Settlers',population)+'<div class="roster '+(s.people.length>6?'many':'')+'">'+roster+'</div>'+recruit+'</section>'+
    '<section class="section" title="Winter stops crop growth. Store five days of food and firewood.">'+title('Winter stores')+
    '<div class="rowBetween stockTitle"><span>Food + emergency grain</span><b>'+provisions(s)+' / '+goal+'</b></div>'+
    '<div class="track"><i style="width:'+ratio+'%"></i></div><span class="quiet">Five winter days · '+heatCost(s)+' wood per cold night</span></section>'+
    '<section class="section">'+rankGoal+'</section><section class="section">'+title('Chronicle')+'<div class="journal">'+logs+'</div></section>';
}
function price(cost) {
  return '<span class="price">'+Object.entries(cost).map(([type,v])=>icon(type,14)+'<span data-need="'+type+'" data-cost="'+v+'">'+v+'</span>').join('')+'</span>';
}
export function makeRenderer(s,ui) {
  ui.category??='Food';
  $('categories').innerHTML=['All','Shelter','Food','Industry','Civic'].map(k=>'<button data-category="'+k+'">'+k+'</button>').join('');
  const lines=Object.entries(RECIPES).map(([name,r])=>'<p><strong>'+name+'</strong><br>'+Object.entries(r.cost).map(([k,n])=>n+' '+k).join(' + ')+' → '+r.amount+' '+(name==='Bakery'?'Bread (Food)':r.kind)+' · '+({Windmill:'wind driven',Bakery:'cook',Sawmill:'builder'})[name]+'</p>');
  $('chainLines').innerHTML='<p><strong>Fields & woodland</strong><br>Farmers reap 4–6 grain. Berries and bread share the Food bin. Each grain covers one missing ration.</p>'+lines.join('')+'<p><strong>Village hall</strong><br>12 planks + 20 stone → a shared hearth. Save one wood each cold night.</p><p><strong>Firewood</strong><br>Each occupied house burns 2 wood. A tended hearth saves 1 per house. Early frost adds 1.</p>';
  $('stock').innerHTML=RESOURCES.map(key=>'<div class="stat">'+icon(key,27)+'<div><small>'+key+'</small><b id="stock'+key+'">'+s.stock[key]+'</b><em id="flow'+key+'"></em></div></div>').join('');
  $('plans').innerHTML=Object.entries(PLANS).map(([key,b],i)=>'<button class="plan" data-plan="'+key+'" title="'+key+' ('+((i+1)%10)+') · '+b.purpose+'"><kbd>'+((i+1)%10)+'</kbd>'+icon(key,44,44,'art')+'<span><strong>'+key+'</strong>'+price(b.cost)+'<small class="effect">'+LEDGER[key][1]+'</small></span></button>').join('');
  paintIcons(document,s);
  let base=null,season='',lastPanel='',lastPlan='',lastLight='',lastAudio=null;
  const cache=new Map(),g=$('map').getContext('2d');
  function draw(s,ui,t){
    if(!base || season!==s.season){season=s.season;panorama(s.season);base=ground(s);cache.clear();}
    const view=viewTransform(ui);
    g.setTransform(view.z,0,0,view.z,view.dx,view.dy);g.imageSmoothingEnabled=false;
    g.drawImage(base,0,0);waterLife(g,s,t);groundMarker(g,s,ui,t);drawObjects(g,s,cache,t);
    const error=ui.plan && ui.hover?placement(s,ui.plan,ui.hover.x,ui.hover.y):'';
    atmosphere(g,s,t);drawGhost(g,s,ui,error);labelLayer(s,ui,view,t,error);
  }
  function hud(s,ui) {
    const flow=dailyFlow(s);
    for(const key of RESOURCES){
      $('stock'+key).textContent=String(s.stock[key]);
      const node=$('flow'+key),line=flow[key];
      node.textContent=(line.net>0?'+':'')+line.net+'/d';
      node.className=line.net>0?'gain':line.net<0?'loss':'';
      node.closest('.stat').title=(key==='Food'?'Bread & berries. ':'')+'Last 24 game hours · '+
        (Object.entries(line.items).map(([reason,n])=>reason+' '+(n>0?'+':'')+n).join(' · ')||'No transactions');
    }
    $('day').textContent='Day '+String(s.day).padStart(2,'0');$('season').textContent=s.season;$('morale').textContent=s.morale;
    const mark=(s.day-1)%5;
    $('seasonMarks').innerHTML=Array.from({length:5},(_,i)=>'<i class="'+(i<=mark?'lit':'')+'"></i>').join('');
    $('seasonLeft').textContent=(5-mark)+'d to '+SEASONS[(SEASONS.indexOf(s.season)+1)%4];
    const pace=Math.round((MORALE_PACE[s.morale]-1)*100);$('pace').textContent=(pace>0?'+':'')+pace+'% work pace';
    $('rank').textContent=ranks[s.rank];minimap(s,ui);
    const light=daylight(s.hour);$('light').textContent=light;$('clock').textContent=timeText(s.hour);
    if(lastLight!==light+s.season){
      paintIcon(document.querySelector('.mapTag canvas'),light==='Night'?'moon':'sun');
      paintIcon(document.querySelector('[data-icon="season"]'),s.season==='Winter'?'snow':s.season==='Summer'?'sun':'season');lastLight=light+s.season;
    }
    const warning=supplyWarning(s);$('warning').hidden=!warning || ui.welcome;
    if(warning){$('warning').innerHTML=warning.text+' <b>'+warning.action+' ›</b>';$('warning').classList.toggle('urgent',provisions(s)<dailyRations(s));}
    if(ui.personId!==null && !s.people.some(p=>p.id===ui.personId))ui.personId=null;
    $('welcome').hidden=!ui.welcome;$('endCard').hidden=!s.over && !s.victory;
    $('endTitle').textContent=s.victory?'Winter survived':'Winter’s echo';
    $('restart').hidden=!s.over && !s.victory;$('continue').hidden=!s.victory;
    $('report').hidden=!s.victory;
    if(s.victory){
      $('endText').textContent=s.people.length+' settlers saw the first spring thaw. Together they delivered';
      $('report').innerHTML=RESOURCES.map(k=>'<span>'+k+' <b>'+s.delivered[k]+'</b></span>').join('');
    }
    const e=s.events,d=e.decision,banner=$('eventBanner');
    banner.hidden=s.over || s.victory || !e.banner || (!d && s.elapsed>=e.banner.until);
    if(!banner.hidden){
      $('eventName').textContent=e.banner.name;
      $('eventMessage').textContent=e.banner.message;
      const choices=d?d.options.map((label,i)=>'<button data-choice="'+i+'" '+(choiceAvailable(s,i)?'':'disabled')+'>'+label+(i===d.defaultIndex?' · default':'')+'</button>').join(''):'';
      if($('choices').dataset.signature!==choices){
        $('choices').innerHTML=choices;
      }
      $('choices').dataset.signature=choices;
      $('decisionClock').textContent=d?(s.paused?'Paused · take your time':'Clock held · default in '+Math.ceil(d.remaining)+'s'):'';
    }
    const tutorial=s.tutorial,card=$('onboarding');
    card.hidden=ui.welcome || tutorial.reward || s.over || s.victory;
    if(!card.hidden){
      const goals=[['farm','Order a farm'],['farmer','Assign a farmer'],['house','Finish a new house']];
      const signature=goals.map(([k])=>tutorial[k]).join('/');
      if(card.dataset.signature!==signature){
        card.querySelector('ol').innerHTML=goals.map(([k,label])=>'<li><button data-goal="'+k+'" '+(tutorial[k]?'disabled':'')+'>'+(tutorial[k]?'✓':'○')+' '+label+'</button></li>').join('');
        card.dataset.signature=signature;
      }
    }
    if(s.over)$('endText').textContent='Fern Hollow ran out of food. Your settlement lasted '+s.day+' days.';
    const html=panel(s,ui);
    if(html!==lastPanel){
      const scroll=$('inspection').querySelector('.journal')?.scrollTop||0;
      $('inspection').innerHTML=html;paintIcons($('inspection'),s);lastPanel=html;
      const journal=$('inspection').querySelector('.journal');if(journal)journal.scrollTop=scroll;
    }
    document.body.classList.toggle('inspect',ui.personId!==null || ui.buildingId!==null);
    $('plans').hidden=!ui.buildOpen;
    document.body.classList.toggle('placing',!!ui.plan);
    $('toggleBuild').querySelector('span').textContent=ui.buildOpen?'Hide':'Show';
    $('toggleBuild').setAttribute('aria-expanded',String(ui.buildOpen));
    $('categories').hidden=!ui.buildOpen;
    for(const tab of $('categories').children)tab.setAttribute('aria-pressed',String(ui.category===tab.dataset.category));
    for(const btn of $('plans').children){btn.hidden=ui.category!=='All' && LEDGER[btn.dataset.plan][0]!==ui.category;btn.classList.toggle('active',btn.dataset.plan===ui.plan);btn.setAttribute('aria-pressed',String(btn.dataset.plan===ui.plan));}
    for(const amt of document.querySelectorAll('[data-need]'))amt.classList.toggle('insufficient',s.stock[amt.dataset.need]<Number(amt.dataset.cost));
    $('planCard').hidden=!ui.plan;
    if(ui.plan && ui.plan!==lastPlan){
      const b=PLANS[ui.plan];
      $('planCard').innerHTML='<div class="blueprint">'+icon(ui.plan,46)+'<div><small>Building plan</small><b>'+ui.plan+'</b>'+price(b.cost)+'</div></div><p>'+b.purpose+'</p><div class="planHint">Click to place &nbsp; · &nbsp; Esc to cancel</div>';paintIcons($('planCard'),s);
    }
    lastPlan=ui.plan;
    for(const btn of document.querySelectorAll('[data-speed]'))btn.classList.toggle('on',!s.paused && +btn.dataset.speed===s.speed);
    $('pause').classList.toggle('on',s.paused);$('pause').textContent=s.paused?'▶':'Ⅱ';
    $('mute').setAttribute('aria-pressed',String(ui.muted));
    if(lastAudio!==ui.muted){paintIcon($('mute').firstElementChild,ui.muted?'muted':'sound');lastAudio=ui.muted;}
    const hover=ui.hover,tile=hover&&tileAt(s.world,hover.x,hover.y);
    if(tile){
      const b=buildingAt(s.buildings,hover.x+.5,hover.y+.5);
      const word=b?b.type:tile.bridge?'Footbridge':({grass:'Meadow',rock:'Rock outcrop',water:'Alder stream',fertile:'Fertile soil',forest:'Woodland'})[tile.type];
      $('terrainName').textContent=word+' · '+String(hover.x+1).padStart(2,'0')+', '+String(hover.y+1).padStart(2,'0');
    }else $('terrainName').textContent='Fern Hollow · Valley floor';
  }
  return {draw,hud};
}
