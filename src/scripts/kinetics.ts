// Transforms and opacity only. The site never needs "hidden until JS" styles.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const canAnimate = () => !reduce.matches && !document.hidden && typeof Element.prototype.animate === 'function';
const running = new Map<Element, {animation:Animation; type:string}>();
let observer:IntersectionObserver | undefined;

function animate(element: Element | null, frames: Keyframe[], duration: number, delay: number, type: string) {
  if (!element || !canAnimate()) return;
  running.get(element)?.animation.cancel();
  const animation = element.animate(frames,{duration,delay,fill:'backwards'});
  animation.id = 'kinetic-' + type;
  running.set(element,{animation,type});
  const clear = () => { if (running.get(element)?.animation === animation) running.delete(element); };
  animation.onfinish = clear; animation.oncancel = clear;
}

function land(e:Element|null, x:number, y:number, s=1, turn=0, duration=520, delay=0, alpha=.35, type='arrive') {
  animate(e,[
    {transform:`translate3d(${x}px,${y}px,0) rotate(${turn}deg) scale(${s})`,opacity:alpha,easing:'cubic-bezier(.18,.72,.24,1)'},
    {offset:.66,transform:`translate3d(${x*-.11}px,${y*-.12}px,0) rotate(${-.13*turn}deg) scale(${1+(1-s)*.12})`,opacity:1,easing:'cubic-bezier(.35,0,.28,1)'},
    {offset:.84,transform:`translate3d(${x*.026}px,${y*.027}px,0) rotate(${turn*.024}deg) scale(${1-(1-s)*.025})`,opacity:1,easing:'ease-out'},
    {transform:'none',opacity:1},
  ],duration,delay,type);
}

const one = (selector:string) => document.querySelector(selector);
const all = (selector:string) => [...document.querySelectorAll(selector)];

export function mountKinetics() {
  const narrow = () => innerWidth <= 740;
  if (canAnimate() && scrollY < 70 && (!location.hash || location.hash === '#main')) {
    land(one('.hero-meta'),0,10,1,0,410,0,.54,'hero-meta');
    land(one('.hero h1 > span'),0,narrow()?25:38,.988,0,590,45,.50,'hero-roman');
    land(one('.hero h1 > em'),0,narrow()?31:46,.98,0,650,108,.5,'hero-italic');
    land(one('.crystal-display'),narrow()?0:9,narrow()?17:26,.91,narrow()?-1.6:-3,750,86,.56,'hero-quartz');
    land(one('.object-meta'),0,8,1,0,440,200,.65,'hero-credit');
    all('.hero-bottom > *').forEach((e,i)=>land(e,0,12,.993,0,460,146+i*54,.57,'hero-controls'));
  }
  if (typeof IntersectionObserver !== 'undefined' && canAnimate()) {
    // Observe nearby actual blocks, not a large section that might never be mostly visible on mobile.
    const reveals = new Map<Element,{nodes:Element[]; y:number; step:number; type:string}>();
    const add = (selector:string, children:string|null, y:number, step:number, type:string) => {
      for (const element of all(selector)) reveals.set(element, {nodes:children?[...element.querySelectorAll(children)]:[element],y,step,type});
    };
    add('.works .section-top, .studio .section-top','.kicker, h2, .counter',25,52,'headline');
    add('.work-index','a',narrow()?13:18,39,'index');
    add('.service-grid article',null,25,0,'service');
    add('.contact','.kicker, h2, .pill',26,60,'contact');
    add('footer',':scope > span, :scope > div',14,64,'footer');
    observer = new IntersectionObserver(entries=>{
      let services = 0;
      for(const entry of entries){
        if(!entry.isIntersecting) continue;
        observer?.unobserve(entry.target);
        const group = reveals.get(entry.target);
        if(!group) continue;
        reveals.delete(entry.target);
        if (!canAnimate() || (group.type==='index' && entry.target.contains(document.activeElement))) continue;
        const delay = group.type==='service'?services++*66:0;
        group.nodes.forEach((e,i)=>land(e,0,narrow()?Math.round(group.y*.72):group.y,.994,0,520,delay+i*group.step,.52,group.type));
      }
    },{threshold:.12,rootMargin:'0px 0px -14px 0px'});
    for (const e of reveals.keys()) observer.observe(e);
  }
  reduce.addEventListener('change',()=>{
    if(!reduce.matches) return;
    observer?.disconnect();
    for(const item of running.values()) item.animation.cancel();
  });
  // Every click (mouse, finger or keyboard) uses the same contained spring. Never waits to navigate.
  document.addEventListener('click',event=>{
    if(!(event.target instanceof Element) || (event instanceof MouseEvent && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey))) return;
    const target = event.target.closest('.pill,.connect,.mood,.jump,#close-demo');
    if(!target) return;
    const hit = target.matches('.jump')?target.firstElementChild:target;
    pop(hit, 'control');
  });
  document.addEventListener('focusin', event=>{
    if (event.target instanceof Element) {
      for (const [e,item] of running) if (item.type!=='control' && (e===event.target || e.contains(event.target))) item.animation.cancel();
    }
  });
}

function pop(e:Element|null, type:string) {
  animate(e,[
    {scale:'.94',easing:'cubic-bezier(.2,.8,.26,1)'},
    {offset:.44,scale:'1.065',easing:'ease-in-out'},
    {offset:.72,scale:'.985',easing:'ease-out'},
    {scale:'1'}
  ],350,0,type);
}

export function changeWork(pane:HTMLElement, tab:HTMLElement, number:HTMLElement, direction:number) {
  // Make the new panel interactive immediately. Only its internals travel, under the poster mask.
  for(const [e,item] of running) if(item.type.startsWith('work-')) item.animation.cancel();
  const x=(innerWidth<=740?24:52)*direction;
  land(pane.querySelector('.poster > :first-child'),x,2,1.055,0,530,0,.62,'work-art');
  land(pane.querySelector('.poster > .poster-tag'),x*.38,0,.99,0,440,31,.70,'work-tag');
  land(pane.querySelector('.pane-copy'),0,19,.994,0,500,44,.53,'work-copy');
  land(number,0,direction*9,.95,0,370,0,.68,'work-number');
  pop(tab.querySelector('.work-name'),'work-tab');
}

export function enterDemo(dialog:HTMLDialogElement) {
  land(dialog,0,17,.953,0,435,0,.56,'demo');
}
