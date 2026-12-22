// Nothing is pre-hidden in CSS. Without motion, content renders in its final position.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.19,1,.29,1)';
const canAnimate = () => !reduce.matches && !document.hidden && typeof Element.prototype.animate === 'function';
const running = new Map<Element, {animation:Animation; type:string}>();
let observer:IntersectionObserver | undefined;
let oldArtwork:HTMLElement | undefined;

function animate(element: Element | null, frames: Keyframe[], duration: number, delay: number, type: string, tidy?:()=>void) {
  if (!element || !canAnimate()) { tidy?.(); return; }
  running.get(element)?.animation.cancel();
  const a = element.animate(frames,{duration,delay,easing:ease,fill:'backwards'});
  a.id = 'kinetic-' + type;
  running.set(element,{animation:a,type});
  const clear = () => { if (running.get(element)?.animation === a) running.delete(element); tidy?.(); };
  a.onfinish = clear;
  a.oncancel = clear;
}

type Arrival = {x?:number;y?:number;scale?:number;angle?:number;opacity?:number;mask?:boolean};
function arrive(e:Element|null, f:Arrival, duration:number, delay:number, type:string) {
  const start:Keyframe={transform:`translate3d(${f.x??0}px,${f.y??0}px,0) rotate(${f.angle??0}deg) scale(${f.scale??1})`,opacity:f.opacity??.5};
  const end:Keyframe={transform:'none',opacity:1};
  if (f.mask && CSS.supports('clip-path','inset(70% -8% -18% -8%)')) {
    // A soft upward opening using the line box as a curtain, with bleed for swashes.
    start.clipPath = 'inset(91% -8% -18% -8%)';
    end.clipPath = 'inset(-12% -8% -18% -8%)';
  }
  animate(e,[start,end],duration,delay,type);
}

const one = (s:string) => document.querySelector(s);
const all = (s:string) => [...document.querySelectorAll(s)];

export function mountKinetics() {
  const narrow = innerWidth <= 740;
  if (canAnimate() && scrollY < 70 && (!location.hash || location.hash === '#main')) {
    arrive(one('.hero-meta'),{y:6,opacity:.6},600,0,'hero-meta');
    arrive(one('.hero h1 > span'),{y:narrow?16:24,opacity:.76,mask:true},740,25,'hero-roman');
    arrive(one('.hero h1 > em'),{y:narrow?21:30,opacity:.72,mask:true},860,122,'hero-italic');
    arrive(one('.crystal-display'),{y:narrow?14:21,scale:.97,angle:-1.1,opacity:.6},1100,145,'hero-quartz');
    arrive(one('.object-meta'),{y:6,opacity:.65},540,235,'hero-credit');
    all('.hero-bottom > *').forEach((e,i)=>arrive(e,{y:8,opacity:.60},550,218+i*39,'hero-controls'));
  }
  if (typeof IntersectionObserver !== 'undefined' && canAnimate()) {
    const reveals = new Map<Element,{nodes:Element[]; y:number; step:number; type:string}>();
    const add = (s:string, children:string|null, y:number, step:number, type:string) => {
      for (const e of all(s)) reveals.set(e,{nodes:children?[...e.querySelectorAll(children)]:[e],y,step,type});
    };
    add('.works .section-top, .studio .section-top','.kicker, h2, .counter',16,46,'headline');
    add('.work-index','a',9,37,'index');
    add('.service-grid article',null,15,0,'service');
    add('.contact','.kicker, h2, .pill',16,52,'contact');
    add('footer',':scope > span, :scope > div',8,49,'footer');
    observer = new IntersectionObserver(entries=>{
      let serviceRow=0;
      for(const entry of entries){
        if(!entry.isIntersecting) continue;
        observer?.unobserve(entry.target);
        const group=reveals.get(entry.target);
        if(!group) continue;
        reveals.delete(entry.target);
        if(!canAnimate() || entry.target.contains(document.activeElement)) continue;
        const rowDelay=group.type==='service'?serviceRow++*58:0;
        group.nodes.forEach((e,i)=>{
          const title=e.tagName==='H2';
          arrive(e,{y:narrow?group.y*.75:group.y,opacity:title?.75:.59,mask:title},title?700:540,rowDelay+i*group.step,group.type);
        });
      }
    },{threshold:.14,rootMargin:'0px 0px -15px 0px'});
    for(const e of reveals.keys()) observer.observe(e);
  }
  reduce.addEventListener('change',()=>{
    if(!reduce.matches) return;
    observer?.disconnect();
    for(const item of running.values()) item.animation.cancel();
    oldArtwork?.remove();
    oldArtwork=undefined;
  });
  document.addEventListener('click',event=>{
    if(!(event.target instanceof Element) || (event instanceof MouseEvent && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey))) return;
    const target=event.target.closest('.pill,.connect,.mood,.jump,#close-demo');
    if(target) release(target.matches('.jump')?target.firstElementChild:target);
  });
  document.addEventListener('focusin',event=>{
    if(event.target instanceof Element) for(const [e,item] of running) {
      if(item.type!=='control' && (e===event.target || e.contains(event.target))) item.animation.cancel();
    }
  });
}

function release(e:Element|null) {
  animate(e,[{scale:'.976'},{offset:.65,scale:'1.003'},{scale:'1'}],260,0,'control');
}

export function changeWork(pane:HTMLElement, previous:HTMLElement|undefined, number:HTMLElement, direction:number) {
  for(const item of running.values()) if(item.type.startsWith('work-')) item.animation.cancel();
  oldArtwork?.remove();
  oldArtwork=undefined;
  if(!canAnimate()) return;

  const to=pane.querySelector<HTMLElement>(':scope > .poster');
  const from=previous?.querySelector<HTMLElement>(':scope > .poster');
  const x=(innerWidth<=740?13:23)*direction;
  const media=to?.firstElementChild??null;
  const tag=to?.querySelector(':scope > .poster-tag')??null;
  if(to&&from) {
    // Fade only the outgoing image above the new one; card height and accessibility change immediately.
    const copy=from.cloneNode(true) as HTMLElement;
    copy.classList.add('art-dissolve');
    copy.inert=true;
    copy.setAttribute('aria-hidden','true');
    copy.querySelectorAll('img').forEach(i=>{i.loading='eager'; i.fetchPriority='low'});
    to.append(copy);
    oldArtwork=copy;
    animate(copy,[
      {opacity:1, transform:'none'},
      {opacity:0, transform:`translate3d(${-x*.67}px,0,0)`},
    ],420,0,'work-dissolve',()=>{copy.remove();if(oldArtwork===copy) oldArtwork=undefined;});
  }
  arrive(media,{x,scale:1.026,opacity:.87},595,0,'work-art');
  arrive(tag,{x:x*.4,opacity:.65},440,56,'work-tag');
  arrive(pane.querySelector('.pane-copy'),{y:11,opacity:.63},510,66,'work-copy');
  arrive(number,{y:direction*5,opacity:.6},420,0,'work-number');
}

export function enterDemo(dialog:HTMLDialogElement) {
  arrive(dialog,{y:12,scale:.983,opacity:.65},460,0,'demo');
}
