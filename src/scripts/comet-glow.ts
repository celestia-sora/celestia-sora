import * as T from 'three';

type Orbit=(phase:number,out:T.Vector3)=>void;

// One sprite for the head and one point draw call for all the motes. No postprocessing.
export function makeCometGlow(scene:T.Scene,orbit:Orbit,coarse:boolean) {
  const n=coarse?29:51;
  const position=new Float32Array(n*3),life=new Float32Array(n),sizes=new Float32Array(n),spec=new Float32Array(n);
  const slot=Array.from({length:n},()=>({x:0,y:0,z:0,dx:0,dy:0,dz:0,born:-1,duration:1}));
  let index=0,time=0,budget=0,seed=6509,lastPhase=.51;
  const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  const at=new T.Vector3(),tangent=new T.Vector3();
  const pointsGeo=new T.BufferGeometry();
  for(const [name,value,width] of [['position',position,3],['fade',life,1],['dotSize',sizes,1],['specularBit',spec,1]] as const){
    pointsGeo.setAttribute(name,new T.BufferAttribute(value,width).setUsage(T.DynamicDrawUsage));
  }
  const particles=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(0xb1869e)},rim:{value:new T.Color(0xe2b2cc)},dpi:{value:1},night:{value:0}},
    vertexShader:`
      attribute float fade,dotSize,specularBit;
      uniform float dpi;
      varying float A,S;
      void main(){ A=fade; S=specularBit; gl_PointSize=dotSize*dpi;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform vec3 tint,rim;
      uniform float night;
      varying float A,S;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=length(p), cloud=.23*exp(-d*d*20.), dot=1.-smoothstep(.07,.27,d);
        float x=exp(-abs(p.y)*55.)*max(0.,1.-abs(p.x)*2.14);
        float y=exp(-abs(p.x)*57.)*max(0.,1.-abs(p.y)*2.14);
        float star=max(x,y)*S;
        vec3 color=mix(tint,rim,clamp(dot*.43+star*.45,0.,1.));
        color=mix(color,vec3(1.,.97,.98),star*.83+(1.-smoothstep(0.,.097,d))*.35*S);
        gl_FragColor=vec4(color,clamp(dot*.88+cloud+star*.79,0.,1.)*pow(A,mix(.9,.54,night)));
        #include <colorspace_fragment>
      }
    `,transparent:true,depthWrite:false,toneMapped:false
  });
  const points=new T.Points(pointsGeo,particles);points.frustumCulled=false;points.renderOrder=3;scene.add(points);
  const glowCanvas=document.createElement('canvas');
  glowCanvas.width=glowCanvas.height=96;
  const ctx=glowCanvas.getContext('2d');
  if(ctx){
    const g=ctx.createRadialGradient(48,48,1,48,48,47);
    for(const [s,a] of [[0,.95],[.20,.62],[.43,.24],[.73,.055],[1,0]])g.addColorStop(s,`rgba(255,247,255,${a})`);
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  }
  const glowTex=new T.CanvasTexture(glowCanvas);glowTex.colorSpace=T.SRGBColorSpace;
  const glowMat=new T.SpriteMaterial({map:glowTex,color:0xd6a3c1,opacity:.87,transparent:true,depthWrite:false,toneMapped:false});
  const glow=new T.Sprite(glowMat);glow.scale.setScalar(.235);glow.renderOrder=2;scene.add(glow);

  function create(theta:number,dir:number,speed:number,age=0) {
    const i=index++%n,r=slot[i];
    const star=rand()>.78,spread=rand()-.5;
    orbit(theta,at);orbit(theta+.006,tangent);tangent.sub(at).normalize();
    const sidex=-tangent.y,sidey=tangent.x;
    const s=.016+Math.abs(spread)*.07;
    r.x=at.x+sidex*s*spread*2;r.y=at.y+sidey*s*spread*2;r.z=at.z+(rand()-.5)*.065;
    const impulse=.075+rand()*.12+Math.min(speed,.96)*.15,drift=spread*(.14+speed*.07);
    r.dx=-tangent.x*dir*impulse+sidex*drift;
    r.dy=-tangent.y*dir*impulse+sidey*drift-.017;
    r.dz=-tangent.z*dir*impulse+(rand()-.5)*.19;
    r.duration=.58+rand()*.75;
    r.born=time-age;
    sizes[i]=star?11+rand()*5:3.3+rand()*4;
    spec[i]=star?1:0;
  }
  for(let i=0;i<(coarse?10:15);i++)create(.51-(i+1)*.044,1,.27,i*.038+.10);
  function sim(dt:number,theta:number,velocity:number) {
    time+=dt; const speed=Math.abs(velocity), dir=velocity<0?-1:1;
    budget+=dt*((coarse?13:17)+Math.min(2.8,speed)*(coarse?6:9));
    const count=Math.min(4,Math.floor(budget)); budget-=count;
    const angular=T.MathUtils.clamp(theta-lastPhase,-.62,.62);
    for(let i=0;i<count;i++){
      // Some light slips off the plume as well as the nucleus. The old motes keep
      // their own inertia when the drag changes direction.
      const slip=(speed<.55||rand()<.31)?Math.pow(rand(),1.4)*(.54+Math.min(.34,speed*.13)):0;
      create(theta-angular*(i+.24)/count-dir*slip,dir,speed,.035+slip*.16);
    }
    lastPhase=theta;
  }
  function draw(head:T.Vector3,speed:number) {
    for(let i=0;i<n;i++) {
      const s=slot[i],age=time-s.born,t=(s.born===-1?1:age/s.duration),j=i*3;
      // No reseeding on render or resize. The dormant simulation resumes from the latest frame.
      position[j]=s.x+s.dx*age;position[j+1]=s.y+s.dy*age;position[j+2]=s.z+s.dz*age;
      const flicker=.83+.17*Math.cos(15*age+i*.73);
      life[i]=t>=1?0:(1-t)**1.65*Math.min(1,.42+t*7.8)*(spec[i]?flicker:.72);
    }
    pointsGeo.attributes.position.needsUpdate=true;pointsGeo.attributes.fade.needsUpdate=true;
    pointsGeo.attributes.dotSize.needsUpdate=true;pointsGeo.attributes.specularBit.needsUpdate=true;
    glow.position.copy(head);glow.position.z+=.022;
    glow.scale.setScalar(.235+Math.min(.09,speed*.021));
  }
  return {
    sim,draw,
    size(factor:number){particles.uniforms.dpi.value=Math.max(.86,Math.min(1.32,factor));},
    paint(night:boolean){
      particles.uniforms.night.value=night?1:0;
      particles.uniforms.tint.value.set(night?0xe8b3dc:0x845773);
      particles.uniforms.rim.value.set(night?0xffe1e6:0xc698b3);
      glowMat.color.set(night?0xf9bdde:0xbd82aa);
      glowMat.opacity=night?.84:.55;
    },
    dispose(){pointsGeo.dispose();particles.dispose();glowTex.dispose();glowMat.dispose();}
  };
}
