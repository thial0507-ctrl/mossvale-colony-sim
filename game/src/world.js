import { WIDTH, HEIGHT, START_BUILDINGS, EXPANDED_BUILDINGS, PLANS } from './config.js';
import { hash, mulberry32, noise } from './random.js';

export function streamX(y, seed) {
  const offset = (seed % 47 - 23) * .018;
  return 5.9 + offset + 3.35 * Math.cos(y * .179 + .65) + 1.25 * Math.cos(y * .385 - .26);
}
export function streamDistance(x, y, seed) {
  return Math.abs(x - streamX(y, seed)) - (1.22 + .24 * Math.sin(y * .62));
}
export const BRIDGE_Y = 14.5;
export const trailLines = [
  [[-1,BRIDGE_Y],[5,BRIDGE_Y],[8,14],[11.9,17.45],[15,17],[17,15.65],[19.8,16.4],[23.4,15.3],[26.2,15.4],[30.3,13.8],[34,13.4]],
  [[12.5,2.5],[12.9,5.9],[15.6,9.4],[17.8,10.4],[18,12.2],[19.8,13],[20.5,16.05]],
  [[16,9.5],[18.6,8.7],[21.6,7.35],[23,8.6],[25.9,10.35],[27.3,11.6],[27,15.15]],
  [[23.5,13],[23.1,15.4],[22.6,18.6],[23.3,20.5],[21.4,23.35],[18.4,24],[16.6,26.4],[15.8,29]],
  [[23.2,20.6],[26,20.4],[29.5,19.7],[31,18.1]],
  [[8,14],[10.4,12.8],[12.1,11.2],[15.6,9.4]]
];
function segmentDistance(x, y, a, b) {
  const dx = b[0]-a[0], dy = b[1]-a[1];
  const t = Math.max(0, Math.min(1, ((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
  return Math.hypot(x-a[0]-t*dx, y-a[1]-t*dy);
}
export function trailDistance(x, y) {
  let d = 99;
  for (const line of trailLines) for (let i=1; i<line.length; i++) {
    d = Math.min(d, segmentDistance(x,y,line[i-1],line[i]));
  }
  return d;
}
export function fertileAt(x,y) {
  return ((x-26.2)/4.7)**2 + ((y-18.4)/3.2)**2 < 1 ||
    ((x-19.7)/3.5)**2 + ((y-21.5)/2.8)**2 < 1 || ((x-32.3)/3.4)**2 + ((y-22.4)/2.2)**2 < 1;
}
const clearings = [...START_BUILDINGS, ...EXPANDED_BUILDINGS, ['House',16,10]];
function inClearing(x,y) {
  return clearings.some(([type,a,b]) => x > a-.6 && x < a+PLANS[type].w+.6 && y > b-.5 && y < b+PLANS[type].h+.55);
}
export function makeWorld(seed) {
  const rng = mulberry32(seed), tiles = [], objects = [];
  const groves = [[1,3,6,6],[6,7,3.2,4],[17,-1,7,4],[29,1,7,4.1],[36,6,4.5,4.8],
    [38,17,4.7,4.7],[32,28,7.4,5],[12,27,5,4],[0,23,5,5],[12,19.5,3,2.8],[30,6,2.1,1.8],[16.5,4,2,1.7]];
  for (let y=0; y<HEIGHT; y++) for (let x=0; x<WIDTH; x++) {
    const u=x+.5, v=y+.5, bank=streamDistance(u,v,seed);
    const bridge = v===BRIDGE_Y && Math.abs(u-streamX(BRIDGE_Y,seed))<2.5;
    let type = bank < 0 ? 'water' : fertileAt(u,v) ? 'fertile' : 'grass';
    const forest = groves.reduce((sum,[a,b,w,h]) => Math.max(sum,1-((u-a)/w)**2-((v-b)/h)**2),0);
    const isRock = ((u-33.7)/3.8)**2 + ((v-9.7)/3)**2 < 1.1 || ((u-10.8)/2.7)**2 + ((v-23.4)/1.7)**2 < 1;
    const lane = trailDistance(u,v);
    if (bank>.32 && !inClearing(u,v) && lane>.65) {
      let kind = '';
      if (rng() < (forest * .92 + (lane>1.5 && !fertileAt(u,v) ? .021 : 0))) {
        kind = rng() < .54 ? 'pine' : 'oak';
        type = 'forest';
      } else if (isRock && rng()<.78) {
        kind='rock'; type='rock';
      } else if (rng() < (forest>.05 ? .2 : .047)) kind=rng()<.35?'berry':'bush';
      if (kind) objects.push({ kind, x:x+.28+rng()*.46, y:y+.34+rng()*.46, variant:Math.floor(rng()*10000), ready:0 });
    }
    tiles.push({type,bridge});
  }
  for (const [kind,x,y] of [['oak',13.4,9.2],['pine',14.8,19.6],['berry',28.9,19.2],['berry',16.4,17.8],
    ['berry',29.4,7],['rock',33.5,9],['rock',32,14.5],['oak',28.6,4.5]]) {
    objects.push({kind,x,y,variant:Math.floor(rng()*10000),ready:0});
  }
  return {seed,tiles,objects};
}
export function tileAt(world,x,y) {
  x=Math.floor(x); y=Math.floor(y);
  return x>=0 && y>=0 && x<WIDTH && y<HEIGHT ? world.tiles[y*WIDTH+x] : null;
}
export function buildingAt(buildings,x,y) {
  return buildings.find(b=>x>=b.x && x<b.x+b.w && y>=b.y && y<b.y+b.h);
}
export function passable(s,x,y) {
  const t=tileAt(s.world,x,y);
  return !!t && (t.bridge || t.type!=='water') && !buildingAt(s.buildings,x+.5,y+.5);
}
export function reachable(s,from,end=-1) {
  const start=Math.floor(from.y)*WIDTH+Math.floor(from.x);
  const queue=[start], prev=new Int16Array(WIDTH*HEIGHT).fill(-1);
  prev[start]=start;
  for (let i=0; i<queue.length && (end<0 || prev[end]<0); i++) {
    const cur=queue[i], x=cur%WIDTH, y=Math.floor(cur/WIDTH);
    for (const [a,b] of [[x+1,y],[x,y+1],[x-1,y],[x,y-1]]) {
      const id=b*WIDTH+a;
      if (passable(s,a,b) && prev[id]===-1) {prev[id]=cur; queue.push(id);}
    }
  }
  return prev;
}
export function route(s,from,to) {
  const tx=Math.floor(to.x), ty=Math.floor(to.y);
  if (!passable(s,tx,ty)) return null;
  const start=Math.floor(from.y)*WIDTH+Math.floor(from.x), end=ty*WIDTH+tx;
  const prev=reachable(s,from,end);
  if (prev[end]<0) return null;
  const path=[];
  for (let cur=end; cur!==start; cur=prev[cur]) path.push({x:cur%WIDTH+.5,y:Math.floor(cur/WIDTH)+.5});
  path.reverse();
  if (path.length) path[path.length-1]={...to};
  else path.push({...to});
  return path;
}
export function groundNoise(x,y,seed) {
  return noise(x*.24,y*.24,seed)*.62 + noise(x*.78,y*.78,seed+91)*.28+hash(Math.floor(x*8),Math.floor(y*8),seed)*.1;
}
