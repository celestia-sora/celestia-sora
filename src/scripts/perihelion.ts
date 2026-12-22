import {waterline,installWaterline} from './waterline';
import {mountKinetics,changeWork,enterDemo} from './kinetics';
import '../styles/kinetics.css';
import '../styles/pearl-crescent.css';
const root=document.documentElement,mood=document.querySelector<HTMLButtonElement>('#mood')!,label=document.querySelector<HTMLElement>('#mood-name')!,region=document.querySelector<HTMLElement>('#object')!,host=document.querySelector<HTMLElement>('#glass-layer')!,poster=document.querySelector<HTMLImageElement>('#glass-poster')!,rm=matchMedia('(prefers-reduced-motion:reduce)');
const nav=navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string};deviceMemory?:number};
let engine:Awaited<ReturnType<typeof import('./pearl-crescent').startCrescent>>|undefined,starting=false,unavailable=false;
const lightweight=()=>rm.matches||!!nav.connection?.saveData||/2g/.test(nav.connection?.effectiveType||'')||(nav.deviceMemory??8)<=3;
function sync(){const allow=!lightweight()&&!unavailable;engine?.pause(!allow);region.classList.toggle('live',!!engine&&allow)}
async function enable(){if(starting||engine||unavailable||lightweight())return;starting=true;
try{const mod=await import('./pearl-crescent');if(lightweight())return;engine=mod.startCrescent(host,region,()=>{unavailable=true;region.classList.remove('live')});sync()}catch{unavailable=true;host.replaceChildren();region.classList.remove('live')}finally{starting=false}}
function idle(){if(!lightweight()){if('requestIdleCallback'in window)window.requestIdleCallback(enable,{timeout:1600});else setTimeout(enable,450)}}
idle();region.addEventListener('pointerenter',enable);rm.addEventListener('change',()=>{sync();idle()});matchMedia('(max-width:740px)').addEventListener('change',()=>{sync();idle()});
function paint(isNight:boolean){root.dataset.mood=isNight?'night':'day';mood.setAttribute('aria-pressed',String(isNight));label.textContent=isNight?'Nightfall':'Daylight';const src='/media/pearl-crescent-'+(isNight?'night':'day')+'.webp';if(poster.getAttribute('src')!==src)poster.src=src;document.querySelector('meta[name=theme-color]')?.setAttribute('content',isNight?'#262628':'#f4f2ed');engine?.paint()}
try{paint(localStorage.getItem('celestia-mood')==='night')}catch{paint(false)}mood.hidden=false;
let switching=false;
async function toggle(e:MouseEvent){
 if(switching)return;switching=true;const next=root.dataset.mood!=='night',b=mood.getBoundingClientRect(),x=e.detail?e.clientX:b.left+b.width/2,y=e.detail?e.clientY:b.top+b.height/2;
 let cleanup:(()=>void)|undefined;const apply=()=>{paint(next);try{localStorage.setItem('celestia-mood',root.dataset.mood!)}catch{}};
 try{if(rm.matches){apply();return}
 const curved=CSS.supports('clip-path','path("M0 0L1 0L1 1Z")');if(!curved&&!CSS.supports('clip-path','polygon(0 0,100% 0,100% 100%)')){apply();return}
 // When no live GPU scene exists, decode its matching optical render before taking snapshots.
 if(!engine||lightweight()){const p=new Image();p.src='/media/pearl-crescent-'+(next?'night':'day')+'.webp';await Promise.race([p.decode().catch(()=>{}),new Promise(r=>setTimeout(r,160))])}
 const duration=innerWidth<620?725:800,frames=waterline(innerWidth,innerHeight,x,y,next,curved);
 root.dataset.changing='1';cleanup=installWaterline(frames,duration);
 const start=(document as Document &{startViewTransition?:(cb:()=>void)=>{ready:Promise<void>,finished:Promise<void>}}).startViewTransition;
 if(start){engine?.paint();const t=start.call(document,apply);await t.finished.catch(()=>{});}
 else if(typeof Element.prototype.animate==='function'){const film=document.createElement('div');film.className='water-veil';film.setAttribute('aria-hidden','true');film.style.background=next?'#262628':'#f4f2ed';film.style.clipPath=frames[0].clipPath;document.body.append(film);
 try{await film.animate(frames,{duration:duration*.78,easing:'linear',fill:'forwards'}).finished;apply();await film.animate([{opacity:1},{opacity:0}],{duration:115,fill:'forwards'}).finished}finally{film.remove()}}
 else apply()}catch{apply()}finally{delete root.dataset.changing;cleanup?.();switching=false}
}
mood.onclick=toggle;
const tabs=Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-tab]')),panes=Array.from(document.querySelectorAll<HTMLElement>('[data-pane]')),count=document.querySelector<HTMLElement>('#current-num')!;let selected=-1;
function show(i:number,animate:boolean){if(i===selected||i<0||i>=panes.length)return;const previous=panes[selected],direction=i>=selected?1:-1;selected=i;tabs.forEach((t,j)=>{if(j===i)t.setAttribute('aria-current','true');else t.removeAttribute('aria-current')});panes.forEach((p,j)=>p.hidden=j!==i);count.textContent='0'+(i+1);if(animate)changeWork(panes[i],previous,count,direction)}
tabs.forEach((t,i)=>{t.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();show(i,true)});t.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();const j=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+tabs.length)%tabs.length;show(j,true);tabs[j].focus()})});
document.querySelector('.panes')?.classList.add('enhanced');show(Math.max(0,panes.findIndex(p=>'#'+p.id===location.hash)),false);window.addEventListener('hashchange',()=>{const n=panes.findIndex(p=>'#'+p.id===location.hash);if(n>=0)show(n,false)});
const d=document.querySelector<HTMLDialogElement>('#demo')!,v=d.querySelector('video')!,op=document.querySelector<HTMLButtonElement>('#show-demo')!;op.hidden=false;op.onclick=()=>{d.showModal();enterDemo(d);v.currentTime=0;v.play().catch(()=>{})};d.querySelector<HTMLButtonElement>('#close-demo')!.onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});d.addEventListener('close',()=>{v.pause();op.focus()});
mountKinetics();
