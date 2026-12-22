import * as T from 'three';
import {makeCometGlow} from './comet-glow';

const TAU=Math.PI*2, STEPS=88, clamps=T.MathUtils.clamp;
// The C opens above its horizontal centre. Two intersecting contours keep both tips crisp.
const outerRadius=1.19,innerRadius=1.055,cut=.465,cutAngle=.08;
const meet=(outerRadius**2-innerRadius**2+cut**2)/(2*cut);
const crown=Math.acos(meet/outerRadius), bowl=Math.acos((meet-cut)/innerRadius);

type Section=Array<[number,number]>;
function jewel(section:Section) {
  const xyz:number[]=[],indices:number[]=[], cs=Math.cos(cutAngle),sn=Math.sin(cutAngle),K=section.length;
  for(let i=0;i<=STEPS;i++){
    const u=.001+i/STEPS*.998;
    const a=crown+(TAU-2*crown)*u,b=bowl+(TAU-2*bowl)*u;
    const ax=outerRadius*Math.cos(a),ay=outerRadius*Math.sin(a);
    const bx=cut+innerRadius*Math.cos(b),by=innerRadius*Math.sin(b);
    const width=Math.hypot(bx-ax,by-ay),tip=T.MathUtils.smoothstep(width,.004,.31);
    for(const [v,z] of section){
      const x=T.MathUtils.lerp(ax,bx,v),y=T.MathUtils.lerp(ay,by,v);
      xyz.push(x*cs-y*sn+.11,x*sn+y*cs, z*tip + .018*Math.sin((u-.5)*Math.PI)*tip);
    }
  }
  for(let i=0;i<STEPS;i++)for(let j=0;j<K;j++){
    const a=i*K+j,b=a+K,c=i*K+(j+1)%K,d=c+K;
    indices.push(a,b,c,b,d,c);
  }
  for(let j=1;j<K-1;j++){indices.push(0,j,j+1);indices.push(STEPS*K,STEPS*K+j+1,STEPS*K+j);}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(indices);g.computeVertexNormals();
  return g;
}

function studioMap(){
  const w=192,h=96,buf=new Float32Array(w*h*4);
  const lamps=[
    [new T.Vector3(-.54,.69,.48).normalize(), 2.8, 20, 1.00,.96,.90],
    [new T.Vector3(.62,-.03,.78).normalize(), 2.7, 48, .86,.91,1.0],
    [new T.Vector3(.48,.41,-.78).normalize(), 4.4, 85, .96,.87,.94],
    [new T.Vector3(-.94,-.12,-.28).normalize(), 1.5, 27, .76,.82,1.0],
  ] as const;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=x/w*TAU,b=y/h*Math.PI,nx=Math.sin(b)*Math.cos(a),ny=Math.cos(b),nz=Math.sin(b)*Math.sin(a);
    let v=.17+.12*Math.max(ny,0),r=v,g=v*.99,blue=v*1.07;
    for(const [l,strength,focus,cr,cg,cb] of lamps){
      const k=Math.pow(Math.max(nx*l.x+ny*l.y+nz*l.z,0),focus)*strength; r+=k*cr;g+=k*cg;blue+=k*cb;
    }
    const stripe=Math.exp(-Math.abs(nx+.53*nz+.42)*16)*Math.max(0,.6+ny)*.62;
    const idx=(y*w+x)*4;
    buf[idx]=r+stripe;buf[idx+1]=g+stripe;buf[idx+2]=blue+stripe;buf[idx+3]=1;
  }
  const t=new T.DataTexture(buf,w,h,T.RGBAFormat,T.FloatType);
  t.mapping=T.EquirectangularReflectionMapping;t.needsUpdate=true;
  return t;
}

export function startCrescent(host:HTMLElement,region:HTMLElement,onLoss:()=>void){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',premultipliedAlpha:false});
  renderer.setClearColor(0,0);renderer.setPixelRatio(1);renderer.transmissionResolutionScale=.48;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
  const scene=new T.Scene(),eye=new T.OrthographicCamera(-2,2,1.55,-1.55,.1,30);
  eye.position.z=7.8;
  const raw=studioMap(),pmrem=new T.PMREMGenerator(renderer),lightbox=pmrem.fromEquirectangular(raw);
  scene.environment=lightbox.texture;raw.dispose();pmrem.dispose();

  const silver=new T.MeshPhysicalMaterial({
    color:0xdfdfea,metalness:.81,roughness:.20,clearcoat:.72,clearcoatRoughness:.16,
    iridescence:.34,iridescenceIOR:1.3,iridescenceThicknessRange:[185,335],envMapIntensity:1.24
  });
  const rim=new T.MeshPhysicalMaterial({color:0xdfdeea,metalness:.85,roughness:.153,clearcoat:.62,envMapIntensity:1.35});
  const clear=new T.MeshPhysicalMaterial({
    color:0xf5f7ff,metalness:0,roughness:.073,transmission:.96,thickness:.34,ior:1.47,
    dispersion:.12,attenuationDistance:1.1,attenuationColor:new T.Color(0xc3d4ee),
    clearcoat:.4,clearcoatRoughness:.08,envMapIntensity:1.12,
  });
  const opticalNight={value:0};
  clear.onBeforeCompile=shader=>{
    shader.uniforms.opticalNight=opticalNight;
    shader.fragmentShader="uniform float opticalNight;\n"+shader.fragmentShader.replace("#include <transmission_fragment>",T.ShaderChunk.transmission_fragment.replace("material.transmissionAlpha = mix",
        `// Sample the studio light bands along the bent ray, not in screen space.
        vec3 glassRay = refract(-v,n,1.0/material.ior);
        vec2 field=pos.xy+glassRay.xy*(-1.6-pos.z)/min(-.25,glassRay.z);
        float f=field.x + field.y*.42;
        float darkBand=exp(-abs(f+.32)*6.5);
        float lightBand=exp(-abs(f+.14)*20.0);
        float blueBand=exp(-abs(f-.27)*8.0);
        transmitted.rgb*=1.0-darkBand*.37;
        transmitted.rgb+= lightBand*mix(vec3(.17,.18,.22),vec3(.25,.27,.34),opticalNight)+blueBand*vec3(.014,.025,.052);
        transmitted.a=clamp(transmitted.a*.69 + lightBand*.24 + blueBand*.072,.23,1.0);
        material.transmissionAlpha = mix`));
  };
  const outer=jewel([[0,0],[.017,.089],[.063,.153],[.137,.207],[.198,.217],[.217,.178],[.219,-.106],[.142,-.166],[.06,-.126],[.015,-.069]]);
  const inside=jewel([[.184,.148],[.244,.203],[.34,.290],[.55,.386],[.752,.345],[.90,.233],[.955,.158],[.96,-.106],[.895,-.162],[.704,-.193],[.463,-.193],[.236,-.157],[.184,-.083]]);
  const edge=jewel([[.917,.03],[.922,.122],[.943,.184],[.967,.149],[.989,.102],[1,0],[.99,-.083],[.956,-.149],[.93,-.111]]);
  const model=new T.Group();model.add(new T.Mesh(outer,silver),new T.Mesh(inside,clear),new T.Mesh(edge,rim));scene.add(model);
  scene.add(new T.HemisphereLight(0xf7f1ff,0xd1c4ba,.74));
  const key=new T.DirectionalLight(0xfff5ee,2.05);key.position.set(-2,3,4);scene.add(key);
  const fill=new T.DirectionalLight(0xe3e9ff,1.18);fill.position.set(2,-1,-2);scene.add(fill);
  const glint=new T.PointLight(0xe7dcff,1.25,2.2);scene.add(glint);

  const cometGeo=new T.IcosahedronGeometry(.053,2),cometMat=new T.MeshPhysicalMaterial({color:0xfff1f4,metalness:.18,roughness:.115,emissive:0xf8c7e6,emissiveIntensity:.60});
  const comet=new T.Mesh(cometGeo,cometMat);scene.add(comet);
  const trailCount=38,coords=new Float32Array(trailCount*6),shine=new Float32Array(trailCount*2),spread=new Float32Array(trailCount*2),ix:number[]=[];
  for(let s=0;s<trailCount-1;s++)ix.push(s*2,s*2+1,s*2+2,s*2+1,s*2+3,s*2+2);
  const ribbon=new T.BufferGeometry();
  ribbon.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
  for(let s=0;s<trailCount;s++){spread[s*2]=-1;spread[s*2+1]=1;}
  ribbon.setAttribute('shine',new T.BufferAttribute(shine,1).setUsage(T.DynamicDrawUsage));
  ribbon.setAttribute('across',new T.BufferAttribute(spread,1));ribbon.setIndex(ix);
  const trailMat=new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(0xd49bbc)},spine:{value:new T.Color(0xf2c7df)},night:{value:0}},
    vertexShader:`
      attribute float shine,across; varying float K,D;
      void main(){K=shine;D=across;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      uniform vec3 tint,spine; uniform float night; varying float K,D;
      void main() {
        float w=abs(D), body=1.-smoothstep(.1,1.,w), filament=1.-smoothstep(.04,.26,w);
        gl_FragColor=vec4(mix(tint,spine,filament*.88), pow(K,mix(.88,.61,night))*(body*.47+filament*.53));
        #include <colorspace_fragment>
      }
    `,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  const tail=new T.Mesh(ribbon,trailMat);tail.frustumCulled=false;scene.add(tail);
  const a=new T.Vector3(),q=new T.Vector3(),u=new T.Vector3();
  function orbital(theta:number,p:T.Vector3) {
    const x=1.47*Math.cos(theta),sy=Math.sin(theta);
    const y=.620*sy,nz=.92*sy;
    p.set(x*.924-y*.383+.095,x*.383+y*.924+.024,nz);
  }
  let xyA=-.115,xyB=-.27,fx=0,fy=0;
  let phase=.51,velocity=.135,rest=.135,gestureSpeed=0, lastDraw=0, lastTime=0, pointer:number|null=null,px=0,py=0,sx=0,sy=0,active=false,ended=0;
  let raf=0,seen=true,paused=false,dead=false;
  const thermal=matchMedia('(pointer:coarse)').matches;
  const glow=makeCometGlow(scene,orbital,thermal);
  let plume=.67;
  tail.renderOrder=1;
  const night=()=>document.documentElement.dataset.mood==='night';
  let isNight=false,cachedNight:boolean|undefined;
  function draw(){
    if(isNight!==cachedNight){
      const d=isNight; cachedNight=d;opticalNight.value=d?1:0;scene.environmentIntensity=d?.91:1.06;
      key.intensity=d?1.75:2.05;fill.intensity=d?.88:1.18;
      rim.color.set(d?0xd5d2df:0xe8e7ee);clear.attenuationColor.set(d?0xc4cfe7:0xdadff1);
      trailMat.uniforms.night.value=d?1:0;
      trailMat.uniforms.tint.value.set(d?0xfdabde:0x9a607c);
      trailMat.uniforms.spine.value.set(d?0xffefe8:0xe3b3cf);
      cometMat.emissive.set(d?0xffc8e2:0xc693b3);
      cometMat.emissiveIntensity=d?.90:.48;
      glow.paint(d);
    }
    model.rotation.set(.085+xyA,-.18+xyB,-.175,'YXZ');
    orbital(phase,comet.position);glint.position.copy(comet.position);
    orbital(phase+.012,q);u.subVectors(q,comet.position);
    comet.rotation.set(.09,0,Math.atan2(u.y,u.x));
    comet.scale.set(1.31+Math.min(.26,Math.abs(velocity)*.045),.80,.81);
    glow.draw(comet.position,Math.abs(velocity));
    const intensity=.72+Math.min(.28,Math.abs(velocity)*.12);
    for(let s=0;s<trailCount;s++){
      const k=s/(trailCount-1),angle=phase-k*plume;
      orbital(angle,a);orbital(angle+.001,q);u.subVectors(q,a);
      const r=Math.hypot(u.x,u.y)||1;
      const thick=(.039*(1-k)**1.28+.002)*(1+Math.min(.72,Math.abs(velocity)*.12));
      const nx=-u.y/r*thick,ny=u.x/r*thick,j=s*6;
      const sway=Math.sin(k*6.1+phase*.78)*.041*k*k*plume;
      a.x+=-u.y/r*sway;a.y+=u.x/r*sway;
      coords[j]=a.x+nx;coords[j+1]=a.y+ny;coords[j+2]=a.z;coords[j+3]=a.x-nx;coords[j+4]=a.y-ny;coords[j+5]=a.z;
      shine[2*s]=shine[2*s+1]=intensity*(1-k)**1.38;
    }
    ribbon.attributes.position.needsUpdate=true;ribbon.attributes.shine.needsUpdate=true;
    renderer.render(scene,eye);
  }
  function resize(){
    if(dead||paused||!seen||document.hidden)return;
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const s=Math.min(devicePixelRatio,thermal?1.06:1.29,(thermal?440:760)/Math.max(w,h,1));
    renderer.setSize(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)),false);glow.size(s);
    const aspect=w/h, half=Math.max(1.43,1.65/aspect);
    eye.top=half;eye.bottom=-half;eye.right=half*aspect;eye.left=-eye.right;eye.updateProjectionMatrix();draw();wake();
  }
  function step(now:number){
    raf=0;
    if(dead||paused||!seen||document.hidden)return;
    raf=requestAnimationFrame(step);
    if(now-lastDraw<(thermal?50:39))return;
    lastDraw=now;const dt=Math.min(.065,(now-lastTime)/1e3||.03);lastTime=now;
    const follow=1-Math.exp(-dt*(active?14:4.0));
    xyA+=(fx-xyA)*follow;xyB+=(fy-xyB)*follow;
    if(active)gestureSpeed*=Math.exp(-dt*3.4);
    const want=active?gestureSpeed:rest;
    velocity+=(want-velocity)*(1-Math.exp(-dt*(active?9:2.2)));
    phase+=velocity*dt;
    const desired=(velocity<0?-1:1)*(.68+Math.min(.69,Math.abs(velocity)*.33));
    plume+=(desired-plume)*(1-Math.exp(-dt*(active?13:6.8)));
    glow.sim(dt,phase,velocity);
    draw();
  }
  function wake(){if(!raf&&!dead&&!paused&&seen&&!document.hidden){lastTime=performance.now()-17;raf=requestAnimationFrame(step)}}
  const finish=()=>{
    const id=pointer;pointer=null;
    if(id!==null&&host.hasPointerCapture(id))host.releasePointerCapture(id);
    if(active){ended=performance.now();rest=(Math.abs(gestureSpeed)>.12?Math.sign(gestureSpeed):Math.sign(velocity)||1)*.135;}
    pointer=null;active=false;fx=0;fy=0;region.classList.remove('orbit-drag');wake();
  };
  const down=(e:PointerEvent)=>{
    if(pointer!==null||e.button!==0||!e.isPrimary)return;
    pointer=e.pointerId;px=sx=e.clientX;py=sy=e.clientY;gestureSpeed=0;
    if(e.pointerType==='mouse')host.setPointerCapture(e.pointerId);
  };
  const move=(e:PointerEvent)=>{
    if(pointer!==e.pointerId){
      if(e.pointerType==='mouse'&&pointer===null&&performance.now()-ended>650){
        const b=host.getBoundingClientRect(),x=clamps((e.clientX-b.left)/b.width-.5,-.5,.5),y=clamps((e.clientY-b.top)/b.height-.5,-.5,.5);
        fx=y*.20;fy=x*.38;wake();
      }
      return;
    }
    if(!active){
      const dx=e.clientX-sx,dy=e.clientY-sy;
      if(e.pointerType!=='mouse'&&(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*1.11))return;
      if(e.pointerType==='mouse'&&Math.hypot(dx,dy)<3)return;
      active=true;host.setPointerCapture(e.pointerId);region.classList.add('orbit-drag');
    }
    const w=Math.max(220,host.clientWidth),dx=e.clientX-px,dy=e.clientY-py;
    px=e.clientX;py=e.clientY;
    const spin=clamps(dx/w*5.7,-.68,.68);
    phase+=spin;gestureSpeed=clamps(spin*22,-5,5);
    if(Math.abs(spin)>.008)velocity=gestureSpeed;
    fy=clamps(fy+dx/w*.90,-.44,.44);fx=clamps(fx+dy/w*.82,-.3,.3);wake();
  };
  const up=(e:PointerEvent)=>{
    // Touch starts with implicit capture on the canvas. Transferring it to the host
    // bubbles a lostpointercapture event from the canvas, not a gesture release.
    if(e.type==='lostpointercapture'&&e.target!==host)return;
    if(pointer===e.pointerId)finish();
  };
  const leave=()=>{if(pointer===null){fx=0;fy=0;wake()}};
  const keydown=(e:KeyboardEvent)=>{
    if(e.key==='Escape'){finish();return}
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();const d=e.key==='ArrowRight'?1:-1;velocity=d*1.37;rest=d*.135;phase+=d*.24;wake();
  };
  const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;finish()}else resize()};
  const ro=new ResizeObserver(resize),io=new IntersectionObserver(([x])=>{seen=x.isIntersecting;if(seen)resize();else{cancelAnimationFrame(raf);raf=0;finish()}});
  host.append(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true');
  host.tabIndex=0;host.addEventListener('keydown',keydown);
  host.addEventListener('pointerdown',down);host.addEventListener('pointermove',move);host.addEventListener('pointerleave',leave);
  host.addEventListener('pointerup',up);host.addEventListener('pointercancel',up);host.addEventListener('lostpointercapture',up);
  ro.observe(host);io.observe(region);document.addEventListener('visibilitychange',visibility);
  isNight=night();resize();
  renderer.domElement.addEventListener('webglcontextlost',e=>{
    e.preventDefault();dead=true;finish();cancelAnimationFrame(raf);ro.disconnect();io.disconnect();
    host.removeAttribute('tabindex');host.removeEventListener('keydown',keydown);
    host.removeEventListener('pointerdown',down);host.removeEventListener('pointermove',move);host.removeEventListener('pointerleave',leave);
    host.removeEventListener('pointerup',up);host.removeEventListener('pointercancel',up);host.removeEventListener('lostpointercapture',up);
    document.removeEventListener('visibilitychange',visibility);renderer.domElement.remove();
    for(const g of [outer,inside,edge,cometGeo,ribbon])g.dispose();
    for(const m of [silver,rim,clear,cometMat,trailMat])m.dispose();
    glow.dispose();lightbox.dispose();renderer.dispose();onLoss();
  },{once:true});
  return {paint(){isNight=night();if(!dead&&!paused&&seen)draw()},pause(value:boolean){paused=value;host.tabIndex=value?-1:0;if(value){finish();cancelAnimationFrame(raf);raf=0;}else resize();}};
}
