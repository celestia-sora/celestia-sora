import * as T from 'three';
// Original two-ended quartz cut. Each of the 21 planes is intersected twice:
// first in air, then from inside the dielectric. No crystal mesh/texture download.
export function startCrystal(host:HTMLElement,region:HTMLElement,onLoss:()=>void){
const gpu=new T.WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power',premultipliedAlpha:false});gpu.setClearColor(0,0);gpu.setPixelRatio(1);
const planes:T.Vector4[]=[];function pl(x:number,y:number,z:number,d:number){const l=Math.hypot(x,y,z);planes.push(new T.Vector4(x/l,y/l,z/l,d))}
for(let i=0;i<6;i++){let a=(i+.14)*Math.PI/3;pl(Math.cos(a),.025*Math.sin(a*2),Math.sin(a),[.79,.82,.75,.79,.74,.86][i])}
for(let i=0;i<6;i++){let a=(i+.16)*Math.PI/3;pl(.9*Math.cos(a),.85+.17*Math.sin(a+.3),.9*Math.sin(a),[1.02,1.12,1.04,1.01,.92,1.04][i])}
for(let i=0;i<6;i++){let a=(i+.15)*Math.PI/3;pl(.82*Math.cos(a),-.93-.09*Math.cos(a),.82*Math.sin(a),[1.02,.95,.87,.92,1.13,.99][i])}pl(.32,.95,.06,1.18);pl(-.87,-.35,.53,.89);pl(.83,-.24,-.51,.94);
const uniforms={P:{value:planes},I:{value:new T.Matrix3()},R:{value:new T.Matrix3()},night:{value:0},res:{value:new T.Vector2(500,440)}};
const vertexShader='varying vec2 UV;void main(){UV=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fragmentShader=`
precision highp float;varying vec2 UV;uniform vec4 P[21];uniform mat3 I,R;uniform float night;uniform vec2 res;
float fres(float c,float r){float f=pow((r-1.)/(r+1.),2.);return f+(1.-f)*pow(1.-clamp(c,0.,1.),5.);}
vec3 studio(vec3 p,vec3 v){
 vec3 paper=mix(vec3(.949,.942,.923),vec3(.149,.149,.157),night);float sky=clamp(.52+.5*v.y,0.,1.);
 vec3 c=mix(paper*.80,mix(vec3(.86,.89,.96),vec3(.44,.47,.59),night),sky);
 if(v.z<-.001){vec2 q=p.xy+v.xy*max((-2.4-p.z)/v.z,0.);c=paper;
 float cool=exp(-dot((q-vec2(-.82,.41))*vec2(1.4,.66),(q-vec2(-.82,.41))*vec2(1.4,.66)));c=mix(c,mix(vec3(.78,.83,.91),vec3(.32,.34,.45),night),cool*.68);
 float glow=exp(-abs(q.x+.42*q.y-1.2)*2.1);c+=glow*mix(vec3(.055,.04,.02),vec3(.12,.085,.053),night);
 vec2 grid=abs(fract((q+vec2(.41,.25))/1.64+.5)-.5)*1.64;
 c=mix(c,mix(vec3(.52,.49,.57),vec3(.53,.52,.65),night),.32*(1.-smoothstep(.004,.022,min(grid.x,grid.y))));
 c=mix(c,mix(vec3(.51,.55,.65),vec3(.34,.34,.45),night),smoothstep(1.25,2.35,-q.x)*.8);
 c+=vec3(.11,.09,.13)*exp(-abs(q.x+1.76+.24*q.y)*6.);}
 float a=dot(v,normalize(vec3(-.83,.72,.49))),b=dot(v,normalize(vec3(.76,.31,-.4)));
 c=mix(c,vec3(.995,.99,1.),smoothstep(.91,.93,a)*.98);c=mix(c,vec3(.83,.89,1.),smoothstep(.976,.986,b)*.95);
 float flag=dot(v,normalize(vec3(.72,-.08,.62)));c=mix(c,mix(vec3(.18,.19,.23),vec3(.087,.087,.095),night),smoothstep(.85,.88,flag)*.9);
 float dark=dot(v,normalize(vec3(-.62,-.36,-.87)));c=mix(c,mix(vec3(.26,.30,.39),vec3(.15,.15,.25),night),smoothstep(.954,.969,dark)*.8);
 float rim=dot(v,normalize(vec3(-.91,.22,.68)));c=mix(c,vec3(.95,.975,1.),.88*smoothstep(.76,.83,rim)*(1.-smoothstep(.85,.875,rim)));
 c+=vec3(.33,.25,.18)*smoothstep(.975,.986,dot(v,normalize(vec3(-.25,.65,-.36))));
 return c;}
bool intersect(vec3 o,vec3 d,out float lo,out float hi,out vec3 n,out float second){lo=-1.e4;hi=1.e4;second=-1.e4;n=vec3(0.);
 for(int i=0;i<21;i++){float a=dot(P[i].xyz,d),b=P[i].w-dot(P[i].xyz,o);if(abs(a)<.00001){if(b<0.)return false;continue;}float t=b/a;
 if(a<0.){if(t>lo){second=lo;lo=t;n=P[i].xyz;}else second=max(second,t);}else hi=min(hi,t);}return lo<=hi&&hi>0.;}
float exitAt(vec3 o,vec3 d,out vec3 n){float best=1.e4;n=vec3(0.,1.,0.);for(int i=0;i<21;i++){float a=dot(d,P[i].xyz);if(a>.0001){float t=(P[i].w-dot(o,P[i].xyz))/a;if(t<best){best=t;n=P[i].xyz;}}}return max(0.,best);}
void main(){vec2 q=(UV-.5)*3.02*vec2(res.x/res.y,1.);vec3 o=I*vec3(q,6.2),d=I*normalize(vec3(q*.042,-1.)),n;float lo,hi,second;if(!intersect(o,d,lo,hi,n,second))discard;
 vec3 p=o+d*lo;const float eta=1.544;vec3 refl=studio(R*p,normalize(R*reflect(d,n))),inside=refract(d,n,1./eta),origin=p+inside*.0008;
 vec3 body=vec3(0.);float weight=1.,total=0.;
 for(int step=0;step<4;step++){vec3 en;float len=exitAt(origin,inside,en);total+=len;vec3 pt=origin+len*inside,ex=refract(inside,-en,eta);
 if(dot(ex,ex)>.001){vec3 hit=R*pt,env=studio(hit,normalize(R*ex));float F=fres(dot(inside,en),eta);
 if(step==0){vec3 red=refract(inside,-en,eta-.006),blue=refract(inside,-en,eta+.007);if(dot(red,red)>.001)env.r=studio(hit,normalize(R*red)).r;if(dot(blue,blue)>.001)env.b=studio(hit,normalize(R*blue)).b;}
 body+=weight*(1.-F)*env;weight*=F;if(weight<.018)break;}
 inside=reflect(inside,en);origin=pt+inside*.0008;if(step==3)body+=weight*studio(R*pt,normalize(R*inside))*.82;}
 body*=exp(-min(total,6.)*vec3(.01,.006,.003));vec3 c=mix(body,refl,fres(-dot(d,n),eta));
 float edge=1.-smoothstep(.002,.026,max(lo-second,0.));c=mix(c,vec3(.99,.99,1.),edge*.47);
 float bevel=1.-smoothstep(0.,.03,hi-lo);c=mix(c,mix(vec3(.40,.44,.53),vec3(.77,.81,.94),night),bevel*.5);
 gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
const scene=new T.Scene(),mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,depthTest:false,depthWrite:false})),cam=new T.Camera();scene.add(mesh);let x=0,y=0,tx=0,ty=0,vx=0,vy=0,last=0,raf=0,visible=true,paused=false,dead=false;
function draw(){const mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(.13+x,-.33+y,-.54,'YXZ'));uniforms.R.value.setFromMatrix4(mat);uniforms.I.value.copy(uniforms.R.value).transpose();uniforms.night.value=document.documentElement.dataset.mood==='night'?1:0;gpu.render(scene,cam)}
function resize(){if(dead||!visible||document.hidden||paused)return;const b=host.getBoundingClientRect(),s=Math.min(1.35,devicePixelRatio,770/Math.max(b.width,b.height,1));let w=Math.max(1,Math.round(b.width*s)),h=Math.max(1,Math.round(b.height*s));gpu.setSize(w,h,false);uniforms.res.value.set(w,h);draw()}
function tick(t:number){raf=0;if(dead||paused||!visible||document.hidden)return;if(t-last<30){raf=requestAnimationFrame(tick);return}const h=Math.min(.04,(t-last)/1000)/3;last=t;for(let i=0;i<3;i++){vx+=(134*(tx-x)-18*vx)*h;vy+=(138*(ty-y)-18*vy)*h;x+=vx*h;y+=vy*h}draw();if(Math.max(Math.abs(tx-x),Math.abs(ty-y),Math.abs(vy),Math.abs(vx))>.0005)raf=requestAnimationFrame(tick)}
const wake=()=>{if(!raf&&!paused&&visible&&!document.hidden&&!dead){last=performance.now()-35;raf=requestAnimationFrame(tick)}},move=(e:PointerEvent)=>{const b=region.getBoundingClientRect();tx=((e.clientY-b.top)/b.height-.5)*.54;ty=((e.clientX-b.left)/b.width-.5)*1.12;wake()},reset=()=>{tx=0;ty=0;wake()};
const ro=new ResizeObserver(resize),io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)resize()});ro.observe(host);io.observe(region);region.addEventListener('pointermove',move);region.addEventListener('pointerdown',move);region.addEventListener('pointerleave',reset);region.addEventListener('pointercancel',reset);document.addEventListener('visibilitychange',resize);gpu.domElement.setAttribute('aria-hidden','true');host.append(gpu.domElement);resize();
gpu.domElement.addEventListener('webglcontextlost',(e)=>{e.preventDefault();dead=true;cancelAnimationFrame(raf);ro.disconnect();io.disconnect();region.removeEventListener('pointermove',move);region.removeEventListener('pointerdown',move);region.removeEventListener('pointerleave',reset);region.removeEventListener('pointercancel',reset);document.removeEventListener('visibilitychange',resize);mesh.material.dispose();mesh.geometry.dispose();gpu.domElement.remove();onLoss()},{once:true});
return {paint:()=>{if(!dead&&!paused&&visible)draw()},pause(v:boolean){paused=v;if(v){cancelAnimationFrame(raf);raf=0}else resize()}}
}