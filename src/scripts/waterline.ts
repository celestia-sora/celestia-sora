// The waterline is an asymmetric pool plus two small beads that the advancing
// meniscus absorbs. Paths retain vertex correspondence between animation samples.
type Pt=[number,number];const TAU=Math.PI*2,STEPS=32;
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
function loop(pts:Pt[]){const n=pts.length,fmt=(v:number)=>Math.abs(v)<.05?'0':v.toFixed(1),point=(p:Pt)=>fmt(p[0])+' '+fmt(p[1]);let d='M'+point(pts[0]);for(let j=0;j<n;j++){const a=pts[(j+n-1)%n],b=pts[j],c=pts[(j+1)%n],e=pts[(j+2)%n],k=1/6;d+='C'+point([b[0]+(c[0]-a[0])*k,b[1]+(c[1]-a[1])*k])+' '+point([c[0]-(e[0]-b[0])*k,c[1]-(e[1]-b[1])*k])+' '+point(c)}return d+'Z'}
export function waterline(w:number,h:number,originX:number,originY:number,toNight:boolean,curved:boolean){
 const x=clamp(originX,0,w),y=clamp(originY,0,h),heading=Math.atan2(h*.46-y,w*.47-x),seed=toNight?.36:-.32;
 const shape=(a:number,p:number)=>{const t=a-heading;return 1+.20*Math.cos(t-.28)+.19*Math.cos(3*t+.48+seed+.70*p)+.095*Math.sin(5*t-.54-.8*p)+.055*Math.sin(7*t+.35*p+seed)+.105*Math.pow(Math.max(0,Math.cos(t+.7)),8)};
 // Sample all screen directions plus the exact corners to guarantee complete cover.
 const dom=[...Array.from({length:128},(_,i)=>TAU*i/128),...[[0,0],[w,0],[w,h],[0,h]].map(([a,b])=>Math.atan2(b-y,a-x))];
 let far=0;for(const a of dom){const c=Math.cos(a),s=Math.sin(a),tx=c>1e-5?(w-x)/c:c<-.00001?-x/c:Infinity,ty=s>1e-5?(h-y)/s:s<-.00001?-y/s:Infinity;far=Math.max(far,Math.min(tx,ty)/shape(a,1))}far=far*1.10+6;
 const drops=[{da:-.59,lead:.12,r:.023},{da:.38,lead:.088,r:.015}];
 const at=(p:number)=>{const spread=p<.001?0:(1-Math.pow(1-p,1.5)),rad=far*spread;
 const pts:Pt[]=Array.from({length:STEPS},(_,i)=>{const a=i*TAU/STEPS,r=rad*shape(a,p);return [x+r*Math.cos(a),y+r*Math.sin(a)]});
 if(!curved)return 'polygon('+pts.map(([x,y])=>x.toFixed(1)+'px '+y.toFixed(1)+'px').join(',')+')';
 let d=loop(pts);for(const [i,s] of drops.entries()){
 const a=heading+s.da+seed*.17+(i?.04:-.07)*p,c=Math.cos(a),f=Math.sin(a);
 // Each bead starts from the source, lands just ahead of the pool, then slows.
 // The main front catches it, making a liquid join instead of a confetti trail.
 const born=clamp((p-.025-i*.025)/.20),merge=clamp((p-.36-i*.045)/.39);
 const lead=s.lead*far*Math.sin(born*Math.PI*.5)*(1-merge)-merge*.12*far;
 const center=rad*shape(a,p)+lead,dis=s.r*far*born*(1-merge*.92);
 const bead:Pt[]=Array.from({length:8},(_,j)=>{const t=j*TAU/8,v=Math.cos(t),u=Math.sin(t),k=1-.24*v;
 const dx=dis*1.45*v,dy=dis*.81*u*k;return [x+center*c+c*dx-f*dy,y+center*f+f*dx+c*dy]});d+=loop(bead)}
 return 'path("'+d+'")'};
 return Array.from({length:16},(_,i)=>({offset:i/15,clipPath:at(i/15)}));
}
export function installWaterline(frames:ReturnType<typeof waterline>,duration:number){
 const sheet=document.createElement('style');sheet.dataset.quartzSpill='';sheet.textContent='@keyframes celestia-spill{'+frames.map(f=>(100*f.offset).toFixed(3)+'%{clip-path:'+f.clipPath+'}').join('')+'}html[data-changing]::view-transition-new(root){animation:celestia-spill '+duration+'ms linear both}';document.head.append(sheet);return ()=>sheet.remove()
}