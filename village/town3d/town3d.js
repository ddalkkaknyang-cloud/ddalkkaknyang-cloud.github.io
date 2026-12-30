// 첫 화면 마을 전경 = 진짜 3D (블렌더에서 빛을 무늬에 구워 둔 모형 하나). 사진(전경.jpg)과 같은 틀·같은 안개.
// 불러오는 동안은 사진이 보이고, 다 되면 같은 자리에서 3D 로 살짝 바뀜. 못 불러오면 사진 그대로.
import * as THREE from 'three';
import { GLTFLoader } from 'gltfloader';
import { MeshoptDecoder } from 'meshopt';
const GLB=new URL(document.querySelector('meta[name=town3d]').content,location.href).href;
const town=document.getElementById('town'), map=document.getElementById('map');
const gl2=document.createElement('canvas').getContext('webgl2'); if(!gl2) throw 0;
// 전경 사진을 찍은 사진기 (tview4): 가운데 C, 가로 130m, 4:3, 방향 -54°, 높이 37°
const AZ=-54*Math.PI/180, EL=37*Math.PI/180, C=[19,-1,1.5], FW=130, FH=97.5, DIST=260;
const d=[Math.cos(EL)*Math.cos(AZ),Math.cos(EL)*Math.sin(AZ),Math.sin(EL)], rt=[-Math.sin(AZ),Math.cos(AZ),0];
const up=[d[1]*rt[2]-d[2]*rt[1],d[2]*rt[0]-d[0]*rt[2],d[0]*rt[1]-d[1]*rt[0]];
const V=(x,y,z)=>new THREE.Vector3(x,z,-y);
const at=(u,v,w)=>[0,1,2].map(i=>C[i]+rt[i]*u+up[i]*v+d[i]*w);
const cv=document.createElement('canvas'); cv.id='town3d'; cv.setAttribute('aria-hidden','true');
const layer=document.createElement('div'); layer.id='spots3d';
const R=new THREE.WebGLRenderer({canvas:cv,antialias:false,alpha:false,powerPreference:'high-performance'});
R.setClearColor(0x3d3866,1);
const S=new THREE.Scene(), cam=new THREE.OrthographicCamera(-1,1,1,-1,1,DIST*2);
const RT=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthTexture:new THREE.DepthTexture(4,4,THREE.UnsignedIntType)});
const U={tC:{value:RT.texture},tD:{value:RT.depthTexture},px:{value:new THREE.Vector2(1,1)},near:{value:1},span:{value:DIST*2},
  win:{value:new THREE.Vector4(0,0,FW,FH)},ppm:{value:10},C:{value:new THREE.Vector3(...C)},D:{value:new THREE.Vector3(...d)},RTV:{value:new THREE.Vector3(...rt)},UPV:{value:new THREE.Vector3(...up)}};
const QS=new THREE.Scene(), QC=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
QS.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`precision highp float;uniform sampler2D tC,tD;uniform vec2 px;uniform float near,span,ppm;uniform vec4 win;uniform vec3 C,D,RTV,UPV;varying vec2 vU;
 vec3 srgb(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
 float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
 float dz(vec2 o){return texture2D(tD,vU+o*px).x*span;}
 vec3 sc(vec2 o){vec4 c=texture2D(tC,vU+o*px);return c.a>0.?srgb(c.rgb):vec3(0);}
 void main(){
  vec4 c=texture2D(tC,vU);float dd=texture2D(tD,vU).x,z0=dd*span,e=0.;bool m=c.a>.5;
  vec2 O[8];O[0]=vec2(1,0);O[1]=vec2(-1,0);O[2]=vec2(0,1);O[3]=vec2(0,-1);O[4]=vec2(1,1);O[5]=vec2(-1,1);O[6]=vec2(1,-1);O[7]=vec2(-1,-1);
  for(int i=0;i<8;i++){float q=2.*z0-dz(O[i])-dz(-O[i]);e=max(e,smoothstep(.1,.6,q)*(i<4?1.:.6));}   // 두 번 차이: 비스듬한 땅·물결은 선 안 생김
  vec3 ink=vec3(.12,.07,.12);vec3 o=m?srgb(c.rgb):ink;o=mix(o,ink,e*.92);
  // 전경 사진의 안개 (tview4 와 같은 식): 불 켜진 동네 둘레만 맑고 나머지는 보랏빛 안개
  float u=win.x+(vU.x-.5)*win.z, v=win.y+(vU.y-.5)*win.w, w=DIST_-(near+z0);
  vec3 P=C+RTV*u+UPV*v+D*w;
  float r=length(vec2((P.x-.8)/17.5,(P.y+3.)/14.5));r=min(r,length(vec2((P.x-74.)/25.,(P.y+23.)/19.)));r=min(r,length(vec2((P.x-13.)/10.5,(P.y+17.5)/9.)));
  if(P.z>8.)r=min(r,length(vec2((P.x-61.2)/9.,(P.y-25.6)/9.)));
  float f=clamp((r-.82)/.75,0.,1.);f=f*f*(3.-2.*f)*.53;float far=clamp((length(P.xy-vec2(2,-3))-24.)/80.,0.,1.);f+=min(far,clamp(r-.9,0.,1.))*.2;
  vec2 g=vec2(u,-v)*12.3;float n=(vn(g/90.)*.6+vn(g/36.+7.)*.4-.5)/.16;
  f=clamp(f+clamp(r-.9,0.,.5)*2.*.10*n,0.,.9);float ed=min(min(P.x+64.,113.-P.x),min(P.y+66.,70.-P.y));ed=clamp(1.-ed/20.,0.,1.);f=max(f,ed*ed*(3.-2.*ed));if(!m)f=1.;
  float top=clamp((FH_*.5-v)/FH_,0.,1.);vec3 fog=vec3(.36,.33,.55)*(1.-top)+vec3(.50,.45,.66)*top;
  float gry=(o.r+o.g+o.b)/3.;vec3 base=o*(1.-f*.45)+gry*f*.45;
  float lit=m?clamp((o.r-o.b-.30)*2.6,0.,1.):0.;float ff=f*(1.-.45*lit);base*=1.+.16*(1.-f);vec3 im=base*(1.-ff)+fog*ff;
  // 창불 번짐 (사진의 흐린 빛 = 0.4m 쯤)
  vec3 gl=vec3(0);float s=.41*ppm;float k=.9*f+.12;
  for(int i=0;i<12;i++){float a=float(i)*.5236;vec2 q=vec2(cos(a),sin(a));
    for(int j=1;j<3;j++){vec3 t=sc(q*s*float(j)*1.1);float l=clamp((t.r-t.b-.30)*2.6,0.,1.);gl+=l*t*(j==1?.06:.025);}}
  gl+=lit*o*.1;gl*=k;
  im=1.-(1.-clamp(im,0.,1.))*(1.-clamp(gl*.7,0.,1.));
  gl_FragColor=vec4(im,1.);
 }`.replace('DIST_',DIST.toFixed(1)).replace(/FH_/g,FH.toFixed(2))})));
const model=new THREE.Group(); S.add(model);
// 사진에 얹었던 주민·등대 눈 (배·도토·양·구름) = 각 동네 돌려 보기의 같은 그림, 안개 위에 얹음 (사진과 같은 방식)
const SP=[["sp_sea.webp", [81.0, -18.8, 4.9], 0.147, -3.493, 17.577, 20.004], ["sp_oak.webp", [14.0, -16.6, 3.9], -1.007, -4.898, 1.182, 1.614], ["sp_cloud.webp", [61.4, 25.4, 15.0], -2.39, -0.383, 8.318, 2.466]], SPS=new THREE.Scene(), spm=[];
for(const[f,T,du,dv,w,h]of SP){const t=new THREE.TextureLoader().load(new URL(f,GLB).href,()=>{need=true});t.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
  m.position.copy(V(...[0,1,2].map(i=>T[i]+rt[i]*du+up[i]*dv)));SPS.add(m);spm.push(m)}
// 보는 창: 가운데(cu,cv)·배율 z. z=1 이면 사진처럼 높이 꽉, 옆으로만 밀림
let cu=0, cvv=0, z=1, need=true, on=false;
const view=()=>{const w=town.clientWidth,h=town.clientHeight,Hv=FH/z,Wv=Hv*w/h;
  cu=Wv>=FW?0:Math.max(-FW/2+Wv/2,Math.min(FW/2-Wv/2,cu)); cvv=Math.max(-FH/2+Hv/2,Math.min(FH/2-Hv/2,cvv)); return{w,h,Hv,Wv}};
function render(){const{w,h,Hv,Wv}=view();
  const pr=Math.min(devicePixelRatio,1.5); if(cv.width!==Math.round(w*pr)||cv.height!==Math.round(h*pr)){R.setPixelRatio(pr);R.setSize(w,h,false)}
  const sz=R.getDrawingBufferSize(new THREE.Vector2()); if(RT.width!==sz.x||RT.height!==sz.y){RT.setSize(sz.x,sz.y);U.px.value.set(1/sz.x,1/sz.y)}
  cam.left=-Wv/2;cam.right=Wv/2;cam.top=Hv/2;cam.bottom=-Hv/2;cam.updateProjectionMatrix();
  const p=at(cu,cvv,DIST); cam.position.copy(V(...p)); cam.up.copy(V(...up)); cam.lookAt(V(...at(cu,cvv,0)));
  U.win.value.set(cu,cvv,Wv,Hv); U.ppm.value=sz.y/Hv; U.near.value=cam.near; U.span.value=cam.far-cam.near;
  R.setRenderTarget(RT);R.setClearColor(0,0);R.clear();R.render(S,cam);R.setRenderTarget(null);R.render(QS,QC);for(const m of spm)m.quaternion.copy(cam.quaternion);R.autoClear=false;R.render(SPS,cam);R.autoClear=true;
  for(const b of spots){const u=(b._at[0]/2000-.5)*FW, v=(.5-b._at[1]/1496)*FH; b.style.left=((u-cu)/Wv*w+w/2)+'px'; b.style.top=((cvv-v)/Hv*h+h/2)+'px'}
}
let spots=[];
const loop=()=>{if(need&&on&&document.body.classList.contains('v-town')){need=false;render()}requestAnimationFrame(loop)};
const ask=()=>{need=true};
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(GLB,g=>{
  g.scene.traverse(o=>{if(o.isMesh){const t=o.material.emissiveMap||o.material.map;if(t)t.anisotropy=Math.min(4,R.capabilities.getMaxAnisotropy());o.material=new THREE.MeshBasicMaterial({map:t,toneMapped:false,side:THREE.DoubleSide})}});
  model.add(g.scene);
  // 지금 사진이 밀려 있는 자리에서 그대로 시작
  const mw=map.offsetWidth||1; cu=((town.scrollLeft+town.clientWidth/2)/mw-.5)*FW;
  spots=[...map.querySelectorAll('.spot')]; for(const b of spots){b._at=DIST_AT[b.textContent.trim()]||[0,0];layer.appendChild(b)}
  town.appendChild(cv); town.appendChild(layer); R.compile(S,cam); render(); on=true; document.body.classList.add('t3d'); ask();
  window.centerTown=()=>{cu=(770/2000-.5)*FW;z=1;cvv=0;ask()};
  window.TOWN3D={get:()=>({cu,cv:cvv,z}),set:(a,b,c)=>{cu=a;cvv=b;z=c;render()},render};
  requestAnimationFrame(loop);
},undefined,()=>{});
const DIST_AT=Object.fromEntries((typeof DISTRICTS!=='undefined'?DISTRICTS:[]).map(x=>[x.name,x.at]));
addEventListener('resize',ask); addEventListener('hashchange',ask);
// 밀기·두 손가락 벌리기·휠 = 3D 창 옮기기/키우기 (짧게 누르면 그대로 이름표 버튼)
const pts=new Map(); let moved=0, pinch=null;
town.addEventListener('pointerdown',e=>{if(!on)return;pts.set(e.pointerId,[e.clientX,e.clientY]);moved=0;if(pts.size===2){const[a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z}}});
town.addEventListener('pointermove',e=>{if(!on||!pts.has(e.pointerId))return;const p=pts.get(e.pointerId),dx=e.clientX-p[0],dy=e.clientY-p[1];pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pts.size===2&&pinch){const[a,b]=[...pts.values()];z=Math.max(1,Math.min(3,pinch.z*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.d));moved=99;ask();return}
  moved+=Math.abs(dx)+Math.abs(dy); if(moved<8)return; try{town.setPointerCapture(e.pointerId)}catch{}
  const{h}=view(),m=FH/z/h; cu-=dx*m; cvv+=dy*m; ask()});
const end=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null};
town.addEventListener('pointerup',end);town.addEventListener('pointercancel',end);
town.addEventListener('click',e=>{if(moved>=8){e.stopPropagation();e.preventDefault()}},true);
town.addEventListener('wheel',e=>{if(!on)return;e.preventDefault();z=Math.max(1,Math.min(3,z*Math.exp(-e.deltaY*.0015)));ask()},{passive:false});
