// 연구소 안 둘러보기: 빛을 그림에 구워 둔 방 모형(방이름.glb) 하나 + 움직이는 작은 것들
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { MeshoptDecoder } from './lib/meshopt_decoder.module.js';
import { ROOMS } from './data.js';
const $ = i => document.getElementById(i), stage = $('stage'), Q = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, V = (x, y, z) => new THREE.Vector3(x, z, -y), rad = d => d * Math.PI / 180;
const SHOW = (Q.get('rooms') || 'room,lab').split(',').filter(k => ROOMS[k]);
const inFrame = parent !== self;
const R = new THREE.WebGLRenderer({ canvas: $('g'), alpha: true, antialias: false, powerPreference: 'high-performance' });
R.setClearColor(0, 0); R.autoClear = false;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60);
// ── 외곽선 (골목과 같은 방식: 거리가 확 바뀌는 곳에 짙은 선) ──
const RT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
const QM = new THREE.ShaderMaterial({ transparent: true, uniforms: { tC: { value: RT.texture }, tD: { value: RT.depthTexture }, px: { value: new THREE.Vector2() }, span: { value: cam.far - cam.near }, lit: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tC,tD;uniform vec2 px;uniform float span,lit;varying vec2 u;
  void main(){vec4 c=texture2D(tC,u);float d=texture2D(tD,u).x,z=d*span,e=0.;
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){if(x==0&&y==0)continue;float k=(x==0||y==0)?1.:.6;e=max(e,k*smoothstep(.05,.3,z-texture2D(tD,u+vec2(x,y)*px).x*span));}
   vec3 ink=vec3(.075,.035,.05);float a=max(c.a,e*.9);vec3 o=mix(c.a>0.?c.rgb/max(c.a,.001):ink,ink,e*.8);
   gl_FragColor=vec4(o*mix(vec3(.10,.10,.2),vec3(1.),lit),a);gl_FragDepth=d;
   #include <colorspace_fragment>
  }` });
const QS = new THREE.Scene(), QC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); QS.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), QM));
let W = 1, H = 1;
function fit() { W = stage.clientWidth || 1; H = stage.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H, false); const s = R.getDrawingBufferSize(new THREE.Vector2()); RT.setSize(s.x, s.y); QM.uniforms.px.value.set(1 / s.x, 1 / s.y); }
addEventListener('resize', fit); fit();
// ── 말랑: 누른 물건의 자리(상자) 안에 있는 점만 눌렸다 튀어 오름 ──
const SQ = { bmin: { value: new THREE.Vector3() }, bmax: { value: new THREE.Vector3() }, amt: { value: 0 } };
function bakedMat(map) {
  map.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
  const m = new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, SQ);
    s.vertexShader = 'uniform vec3 bmin,bmax;uniform float amt;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp=modelMatrix*vec4(transformed,1.);
      if(amt!=0.&&all(greaterThan(wp.xyz,bmin))&&all(lessThan(wp.xyz,bmax))){vec3 c=(bmin+bmax)*.5;wp.y=bmin.y+(wp.y-bmin.y)*(1.+amt);wp.xz=c.xz+(wp.xz-c.xz)*(1.-amt*.45);}
      vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`); };
  return m;
}
const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const starT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 6 : 30; x.lineTo(32 + r * Math.sin(a), 32 - r * Math.cos(a)); } x.fill(); return new THREE.CanvasTexture(c); })();
const sprite = (map, color, s, o = 1, add = true) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: o, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); p.scale.setScalar(s); return p; };
const solid = (geo, c) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
const cyl = (r1, r2, h, c, n = 28) => solid(new THREE.CylinderGeometry(r1, r2, h, n), c);
const rnd = (a, b) => a + Math.random() * (b - a);
// ── 방마다 움직이는 것 ──
function living(k, J, S, F) {
  const act = [], hits = {};
  for (const b of J.bulbs || []) { const p = sprite(glowT, '#ffab4a', k === 'room' ? .34 : 1.1, .5), f = rnd(0, 6), v = rnd(1.2, 2.6); p.position.copy(V(...b)); F.add(p); act.push(t => p.material.opacity = (k === 'room' ? .42 + .34 * Math.sin(t * v + f) : .36 + .04 * Math.sin(t * 7 + f) * Math.sin(t * 1.3))); }
  if (J.clock) { const c = V(...J.clock), hand = (l, w, col, o) => { const g = new THREE.BoxGeometry(.006, l, w); g.translate(o, l * .42, 0); const m = solid(g, col); m.position.copy(c); S.add(m); return m; };
    const h = hand(.09, .02, '#4a2f28', .022), m = hand(.135, .013, '#4a2f28', .028), s = hand(.14, .006, '#cf4a30', .034);
    act.push(() => { const d = new Date(Date.now() + 3e5), M = d.getMinutes() + d.getSeconds() / 60; h.rotation.x = rad((d.getHours() % 12 + M / 60) * 30); m.rotation.x = rad(M * 6); s.rotation.x = rad(d.getSeconds() * 6); }); }   // 벽시계는 늘 오 분 빠름
  if (J.tail) {   // 이불 밖으로 나온 삼색 꼬리
    const N = 26, M = 10, g = new THREE.BufferGeometry(), P = new Float32Array((N + 1) * M * 3), C = new Float32Array((N + 1) * M * 3), I = [], pal = ['#d97c2f', '#4a3230', '#d97c2f', '#4a3230', '#d97c2f', '#4a3230', '#f0dfc6', '#f0dfc6'].map(c => new THREE.Color(c));
    for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) { const c = pal[Math.min(7, i * 8 / (N + 1) | 0)], sh = .72 + .28 * Math.max(0, Math.cos(j / M * 6.283)); C.set([c.r * sh, c.g * sh, c.b * sh], (i * M + j) * 3); if (i < N) { const a = i * M + j, b = i * M + (j + 1) % M; I.push(a, b, a + M, b, b + M, a + M); } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })); mesh.frustumCulled = false; S.add(mesh); hits.tail = 0;
    act.push(t => { const ex = Math.max(0, 1 - (t - hits.tail) / 1.6), sw = calm ? .15 : Math.sin(t * 1.5) * .35 + Math.sin(t * 13) * .5 * ex, tip = Math.max(0, Math.sin(t * .9)) * .5; let p = V(...J.tail), a = 0; const L = .66 / N;
      for (let i = 0; i <= N; i++) { const u = i / N, up = -.75 + 2.1 * u + tip * u * u, yaw = sw * u * 1.3; const d = V(Math.cos(up) * Math.cos(yaw), Math.sin(yaw) * Math.cos(up), Math.sin(up)); if (i) p = p.clone().addScaledVector(d, L);
        const s = V(-Math.sin(yaw), Math.cos(yaw), 0), n = d.clone().cross(s).normalize(), r = .047 * Math.sqrt(Math.max(.02, 1 - Math.max(0, (u - .82) / .18) ** 2)) * (.8 + .25 * u);
        for (let j = 0; j < M; j++) { const q = j / M * 6.283; P.set([p.x + r * (n.x * -Math.cos(q) + s.x * Math.sin(q)), p.y + r * (n.y * -Math.cos(q) + s.y * Math.sin(q)), p.z + r * (n.z * -Math.cos(q) + s.z * Math.sin(q))], (i * M + j) * 3); } }
      g.attributes.position.needsUpdate = true; }); }
  if (J.rug) {   // 빙글이
    const b = new THREE.Group(); let m = cyl(.17, .18, .07, '#c9b9a6'); m.position.y = .06; b.add(m); m = cyl(.183, .183, .03, '#4d8f98'); m.position.y = .045; b.add(m); m = cyl(.075, .075, .02, '#efe2cc'); m.position.y = .1; b.add(m);
    for (const s of [-1, 1]) { m = solid(new THREE.SphereGeometry(.018, 10, 8), '#3a2a2c'); m.position.set(.075, .1, s * .05); m.scale.y = .5; b.add(m); m = solid(new THREE.ConeGeometry(.04, .07, 4), '#4d8f98'); m.position.set(-.03, .125, s * .11); b.add(m); }
    const sh = sprite(glowT, '#1a0a10', 1, .5, false); S.add(b); let a = 0, last = 0, stop = 0; hits.bing = 0;
    act.push(t => { const dt = Math.min(.05, t - last); last = t; const spin = Math.max(0, 1.4 - (t - hits.bing)); if (hits.bing === 0 || spin <= 0) { if (!calm && Math.sin(t * .4) > -.75) a += dt * .42; } const r = .8 + .1 * Math.sin(a * 3); b.position.copy(V(J.rug[0] + r * Math.cos(a), J.rug[1] + r * Math.sin(a), .022)); b.rotation.y = a + Math.PI / 2 + (hits.bing ? spin * spin * 6 : 0);
      J.items.bing = [[b.position.x - .2, -b.position.z - .2, 0], [b.position.x + .2, -b.position.z + .2, .2]]; }); }
  if (J.mug) for (let i = 0; i < 3; i++) { const p = sprite(glowT, '#fff0dc', .1, 0, false); F.add(p); act.push(t => { const u = (t * .28 + i / 3) % 1; p.position.copy(V(J.mug[0] + .02 * Math.sin(u * 6 + i), J.mug[1], J.mug[2] + .24 * u)); p.scale.setScalar(.06 + .1 * u); p.material.opacity = calm ? 0 : .3 * Math.sin(u * Math.PI); }); }
  const sn = J.snow || J.snowL; if (sn && !calm) for (let i = 0; i < 26; i++) { const p = sprite(glowT, '#f2f0ff', rnd(.04, .08), .95, false), a = Math.random(), f = Math.random(), v = rnd(.07, .15); F.add(p); act.push(t => { const h = sn[0] + (sn[1] - sn[0]) * ((a + .03 * Math.sin(t + f * 9) + 1) % 1), z = sn[3] - (sn[3] - sn[2]) * ((f + t * v) % 1); p.position.copy(J.snow ? V(h, sn[4], z) : V(sn[4], h, z)); }); }
  if (J.dust) for (let i = 0; i < 34; i++) { const p = sprite(glowT, '#ffd9a0', rnd(.02, .045), 0), f = [rnd(0, 6), rnd(.1, 1.9), rnd(.1, 1.7), rnd(-.5, .5)]; F.add(p); act.push(t => { p.position.copy(V(J.dust[0] + f[3] * (.3 + f[1] * .5) + .08 * Math.sin(t * .3 + f[0]), J.dust[1] - f[1], f[2] + .1 * Math.sin(t * .23 + f[0] * 2))); p.material.opacity = calm ? .3 : .28 + .28 * Math.sin(t * .8 + f[0]); }); }
  if (J.jar) { const p = sprite(glowT, '#3fe0cf', 1.7, .25), c = V(J.jar[0] + .1, J.jar[1] - .2, J.jar[2] + .45); p.position.copy(c); F.add(p); act.push(t => p.material.opacity = .2 + .06 * Math.sin(t * 1.1)); }
  return { act, hits };
}
// ── 방 불러오기 ──
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = {};
function load(k) {
  return cache[k] ||= Promise.all([loader.loadAsync(k + '.glb'), fetch(k + '.json').then(r => r.json())]).then(([g, J]) => {
    const S = new THREE.Scene(), F = new THREE.Scene(), meshes = [];
    g.scene.traverse(o => { if (o.isMesh) { o.material = bakedMat(o.material.emissiveMap || o.material.map); o.frustumCulled = false; meshes.push(o); } });
    S.add(g.scene); S.updateMatrixWorld(true); return { k, S, F, J, meshes, D: ROOMS[k], ...living(k, J, S, F) };
  }).catch(e => { delete cache[k]; throw e; });
}
let cur = null, lit = 0, litTo = 0, busy = false, near = null, t0 = -9;
const AZ = -50, view = { az: AZ, el: 31, z: 1, x: 0, y: 1.02, w: 0 }, to = { ...view };
const center = b => [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2];
const base = () => { to.z = 1; to.x = 0; to.y = 1.02; to.w = 0; };
async function enter(k) {
  if (busy || cur?.k === k) return; busy = true; close(); $('fade').style.opacity = 1; $('load').style.opacity = 1; $('load').textContent = '불 켜는 중';
  try { const [r] = await Promise.all([load(k), new Promise(d => setTimeout(d, cur ? 450 : 0))]);
    cur = r; base(); to.az = AZ; Object.assign(view, to, { z: .88, az: AZ - 16 }); lit = 0; litTo = 0; setTimeout(() => litTo = 1, 260);
    $('title').textContent = r.D.name; $('sub').textContent = r.D.sub; document.body.classList.toggle('cold', !!r.D.cold); document.title = r.D.name + ' · 딸깍냥이 연구소';
    for (const b of $('nav').children) b.setAttribute('aria-current', b.dataset.k === k); $('fade').style.opacity = 0; $('load').style.opacity = 0;
    if (inFrame) parent.postMessage('bang:ready', '*'); window.READY = k;
    const nx = SHOW[(SHOW.indexOf(k) + 1) % SHOW.length]; setTimeout(() => load(nx).catch(() => {}), 1500);
  } catch (e) { console.error(e); $('load').textContent = '불이 안 켜져요. 한 번 더 눌러 주세요'; }
  busy = false;
}
function focus(id) {
  const d = cur.D.items[id], b = cur.J.items[id]; if (!d || !b) return;
  if (d.go) { if (SHOW.includes(d.go)) enter(d.go); return; }
  near = id; t0 = performance.now() / 1000; if (id === 'bed') cur.hits.tail = t0; if (id === 'bing') cur.hits.bing = t0;
  const [x, y, z] = center(b), big = Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]);
  to.z = Math.min(4.2, Math.max(1.25, 2.6 / (big + .35))); to.x = x; to.w = y; to.y = z;
  SQ.amt.value = 0; const p = .004, A = V(b[0][0] - p, b[1][1] + p, b[0][2] - p), B = V(b[1][0] + p, b[0][1] - p, b[1][2] + p); SQ.bmin.value.copy(A); SQ.bmax.value.copy(B); SQ.on = !d.still && id !== 'bing';
  $('cn').textContent = d.n; $('ct').textContent = d.t; const l = $('cl'); l.hidden = !d.link; if (d.link) { l.textContent = d.link[0]; l.href = d.link[1]; } document.body.classList.add('near');
}
function close() { near = null; document.body.classList.remove('near'); base(); }
$('x').onclick = close;
$('nav').innerHTML = SHOW.length > 1 ? SHOW.map(k => `<button data-k="${k}">${ROOMS[k].name}</button>`).join('') : '';
$('nav').onclick = e => { const k = e.target.dataset.k; if (k) enter(k); };
if (inFrame) { $('back').hidden = false; $('back').onclick = () => parent.postMessage('bang:back', '*'); }
// ── 손가락 ──
const pts = new Map(); let moved = 0, pin = 0, touched = false;
stage.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); try { stage.setPointerCapture(e.pointerId); } catch {} if (pts.size === 1) moved = 0; else { moved = 99; pin = 0; } });
stage.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (pts.size === 1) { if (moved > 8) { touched = true; to.az = Math.max(-84, Math.min(-16, to.az - dx * .22)); to.el = Math.max(20, Math.min(46, to.el + dy * .1)); } }
  else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) to.z = Math.max(.8, Math.min(4.5, to.z * d / pin)); pin = d;
    const u = unit(), a_ = rad(view.az), mx = -dx / 2 / u, my = dy / 2 / u; to.x = Math.max(-2, Math.min(2, to.x - Math.sin(a_) * mx)); to.w = Math.max(-2, Math.min(2, to.w + Math.cos(a_) * mx)); to.y = Math.max(.2, Math.min(2.4, to.y + my)); } });
const up = e => { const had = pts.delete(e.pointerId); pin = 0; if (had && e.type === 'pointerup' && !pts.size && moved <= 8 && cur && !busy) tap(e.clientX, e.clientY); };
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', e => { e.preventDefault(); to.z = Math.max(.8, Math.min(4.5, to.z * Math.exp(-e.deltaY * .0012))); }, { passive: false });
stage.addEventListener('keydown', e => { if (!cur) return; if (e.key === 'ArrowLeft') to.az = Math.max(-84, to.az - 8); else if (e.key === 'ArrowRight') to.az = Math.min(-16, to.az + 8); else if (e.key === 'Escape') close(); else if (e.key === 'Enter') { const K = Object.keys(cur.D.items).filter(k => !cur.D.items[k].go); focus(K[(K.indexOf(near) + 1) % K.length]); } });
const ray = new THREE.Raycaster();
const inside = (b, p, g) => p.x > b[0][0] - g && p.x < b[1][0] + g && -p.z > b[0][1] - g && -p.z < b[1][1] + g && p.y > b[0][2] - g && p.y < b[1][2] + g, vol = b => (b[1][0] - b[0][0] + .02) * (b[1][1] - b[0][1] + .02) * (b[1][2] - b[0][2] + .02);
function pick(cx, cy) {   // 손가락은 두꺼우니 둘레 여덟 곳도 같이 봄: 가운데가 물건이면 그것, 아니면 가까운 작은 물건
  let best = null, score = 1e9; const T = cur.J.items;
  for (const [r, n] of [[0, 1], [9, 6], [18, 8]]) { for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const h = ray.intersectObjects(cur.meshes, false)[0]; if (T.bing && cur.D.items.bing) { const q = ray.ray.intersectBox(new THREE.Box3(V(T.bing[0][0], T.bing[1][1], 0), V(T.bing[1][0], T.bing[0][1], .2)), new THREE.Vector3()); if (q && (!h || q.distanceTo(ray.ray.origin) < h.distance)) return 'bing'; } if (!h) continue;
      for (const k in T) { if (!cur.D.items[k] || !inside(T[k], h.point, .012)) continue; const s = vol(T[k]) * (r ? 1 : .2); if (s < score) { score = s; best = k; } } } if (best && (r === 0 ? vol(T[best]) < .35 : true)) return best; }
  return best;
}
function tap(x, y) { const k = pick(x, y); if (k && k !== near) focus(k); else close(); }
// ── 반짝이: 글 대신 가끔 별 하나가 '여기 눌러 봐' ──
const tw = sprite(starT, '#fff3c4', .3, 0); let twAt = 2.5;
function twinkle(t) { const u = t - twAt; if (near || !cur || calm) { tw.material.opacity = 0; if (near) twAt = t + 2; return; } if (u > 1.1) { twAt = t + rnd(.5, 1.2); tw.material.opacity = 0; return; } if (u < 0) { tw.material.opacity = 0; tw.userData.set = 0; return; }
  if (!tw.userData.set) { const K = Object.keys(cur.D.items).filter(k => cur.J.items[k]), k = K[Math.random() * K.length | 0], b = cur.J.items[k], c = center(b); const a = rad(view.az); tw.position.copy(V(Math.min(b[1][0], c[0] + Math.cos(a) * .3), Math.max(b[0][1], c[1] + Math.sin(a) * .3), Math.min(b[1][2], c[2] + .2))); tw.userData.set = 1; cur.F.add(tw); }
  const s = Math.sin(u / 1.1 * Math.PI); tw.material.opacity = s; tw.scale.setScalar(.1 + .24 * s); tw.material.rotation = u * .8; }
// ── 그리기 ──
const unit = () => Math.min(W / 6.75, H / 7.4, 150) * view.z;
let run = true, last = 0, fr = 0;
function setCam() { const u = unit(), a = rad(view.az), e = rad(view.el), lift = view.lift || 0; cam.left = -W / 2 / u; cam.right = W / 2 / u; cam.top = H / 2 / u - lift; cam.bottom = -H / 2 / u - lift; cam.updateProjectionMatrix();
  const T = V(view.x, view.w, view.y); cam.position.copy(T).add(V(Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)).multiplyScalar(25)); cam.lookAt(T); cam.updateMatrixWorld(); }
function frame(ms) {
  if (run) requestAnimationFrame(frame); const t = ms / 1000, dt = Math.min(.05, t - last); last = t; if (!cur) return; fr++;
  const k = calm ? 1 : 1 - Math.exp(-dt * 6.5); if (!touched && !near && !calm) to.az = AZ + 9 * Math.sin(t * .35);
  for (const q of ['az', 'el', 'z', 'x', 'y', 'w']) view[q] += (to[q] - view[q]) * k;
  view.lift = (view.lift || 0) + ((near ? H * .1 / unit() : 0) - (view.lift || 0)) * k;   // 카드가 아래를 가리니 물건을 조금 위로
  lit += (litTo - lit) * (1 - Math.exp(-dt * 5)); QM.uniforms.lit.value = lit;
  const s = t - t0; SQ.amt.value = near && SQ.on && !calm && s < 1 ? -.2 * Math.exp(-s * 4.5) * Math.cos(s * 17) * Math.min(1, s * 12) : 0;
  setCam(); for (const f of cur.act) f(t); twinkle(t);
  R.setRenderTarget(RT); R.clear(); R.render(cur.S, cam); R.setRenderTarget(null); R.clear(); R.render(QS, QC); if (lit > .3) R.render(cur.F, cam);
}
requestAnimationFrame(frame);
addEventListener('message', e => { if (e.data === 'bang:stop') run = false; else if (e.data === 'bang:start' && !run) { run = true; requestAnimationFrame(frame); } else if (typeof e.data === 'string' && e.data.startsWith('bang:go:') && SHOW.includes(e.data.slice(8))) enter(e.data.slice(8)); });
window.방 = { focus, enter, close, pick, to, view, get cur() { return cur; }, get fr() { return fr; }, scr(id) { const c = center(cur.J.items[id]), p = V(...c).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; } };
const first = Q.get('at'); enter(SHOW.includes(first) ? first : SHOW[0]);
