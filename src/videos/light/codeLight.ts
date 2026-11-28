// CODE lighting bake on the GPU (no Cycles): soft-shadow direct light + one bounce of coloured light
// (instant radiosity), accumulated into a lightmap with three.js ProgressiveLightMap.
//   phase 1: direct light only, every light jittered over its size each pass -> soft shadows
//   phase 2: direct + virtual lights placed ON the lit surfaces (picked by how much light they reflect),
//            so moonlit floor / fire-lit hearth spill their own colour into the room, with shadows
// Light units follow Blender: point W -> W/(4pi) cd, area W -> W/pi cd on axis, sun W/m2 -> lux 1:1.
import * as THREE from "three";
import { ProgressiveLightMap } from "three/examples/jsm/misc/ProgressiveLightMap.js";

export type LightJson = { lights: { name: string; type: string; pos: number[]; dir: number[]; color: number[]; energy: number; sx?: number; sy?: number; radius?: number; angle?: number }[] };
const B = (v: number[]) => new THREE.Vector3(v[0], v[2], -v[1]);
const rnd = (() => { let s = 12345; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

export function codeLight(gl: THREE.WebGLRenderer, room: THREE.Mesh, albedoImg: HTMLImageElement | ImageBitmap, J: LightJson,
  o: { res?: number; direct?: number; bounce?: number; vpl?: number; bounceGain?: number; gains?: Record<string, number> } = {}) {
  o = { res: 2048, direct: 101, bounce: 600, vpl: 6, bounceGain: 1.0, gains: {}, ...o } as Required<typeof o>;
  const T0 = performance.now();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  room.updateMatrixWorld(true);
  const keep = room.material; room.material = new THREE.MeshBasicMaterial();
  const plm = new ProgressiveLightMap(gl, o.res!);
  { const um = (plm as unknown as { uvMat: THREE.MeshPhongMaterial }).uvMat; um.specular.setScalar(0); }
  const cam = new THREE.PerspectiveCamera();

  // ---- direct lights ----
  type J = { l: THREE.Light; base: THREE.Vector3; dir: THREE.Vector3; e1: THREE.Vector3; e2: THREE.Vector3; sx: number; sy: number; r: number; ang: number; kind: string };
  const D: J[] = [];
  for (const s0 of J.lights) {
    const s = { ...s0, energy: s0.energy * (o.gains![s0.name] ?? 1) };
    const col = new THREE.Color(s.color[0], s.color[1], s.color[2]);
    const dir = B(s.dir).normalize(), base = B(s.pos);
    const e1 = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
    const e2 = new THREE.Vector3().crossVectors(dir, e1).normalize();
    let l: THREE.Light;
    if (s.type === "SUN") { const d = new THREE.DirectionalLight(col, s.energy); const sc = d.shadow.camera as THREE.OrthographicCamera; sc.left = sc.bottom = -5; sc.right = sc.top = 5; sc.near = 0.5; sc.far = 40; d.shadow.mapSize.set(2048, 2048); l = d; }
    else if (s.type === "POINT") { const p = new THREE.PointLight(col, s.energy / (4 * Math.PI), 0, 2); p.shadow.mapSize.set(1024, 1024); l = p; }
    else { const p = new THREE.SpotLight(col, s.energy / Math.PI, 0, 1.3, 1, 2); p.shadow.mapSize.set(1024, 1024); l = p; }
    l.castShadow = true; l.shadow!.bias = -0.0008; l.shadow!.normalBias = 0.02;
    D.push({ l, base, dir, e1, e2, sx: s.sx ?? 0, sy: s.sy ?? 0, r: s.radius ?? 0, ang: s.angle ?? 0, kind: s.type });
  }
  const jitter = () => {
    for (const d of D) {
      const L = d.l as THREE.DirectionalLight | THREE.SpotLight | THREE.PointLight;
      if (d.kind === "SUN") { const j = d.dir.clone().addScaledVector(d.e1, (rnd() - 0.5) * d.ang).addScaledVector(d.e2, (rnd() - 0.5) * d.ang).normalize();
        const c = new THREE.Vector3(0, 1.2, 0); L.position.copy(c).addScaledVector(j, -15); (L as THREE.DirectionalLight).target.position.copy(c); }
      else if (d.kind === "POINT") { const v = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(2 * d.r); L.position.copy(d.base).add(v); }
      else { L.position.copy(d.base).addScaledVector(d.e1, (rnd() - 0.5) * d.sx).addScaledVector(d.e2, (rnd() - 0.5) * d.sy); (L as THREE.SpotLight).target.position.copy(L.position).add(d.dir); }
      if ("target" in L) (L as THREE.SpotLight).target.updateMatrixWorld();
    }
  };
  const objs: THREE.Object3D[] = [room]; for (const d of D) { objs.push(d.l); }
  plm.addObjectsToLightMap(objs as THREE.Mesh[]);
  // glTF flips V, which mirrors every triangle in UV space (all would be back faces with flipped normals):
  // un-mirror the lightmap layout (v -> 1-v); the room shader samples the lightmap at (u, 1-v) to match
  { const a1 = room.geometry.attributes.uv1 as THREE.BufferAttribute; for (let i = 0; i < a1.count; i++) a1.setY(i, 1 - a1.getY(i)); a1.needsUpdate = true; }
  const pscene = (plm as unknown as { scene: THREE.Scene }).scene;
  for (const d of D) if ("target" in d.l) pscene.add((d.l as THREE.SpotLight).target);

  for (let i = 0; i < o.direct!; i++) { jitter(); plm.update(cam, i + 1, true); }
  const T1 = performance.now();

  // ---- read the direct light + albedo back, place virtual bounce lights on the lit surfaces ----
  const R = o.res!, px = new Float32Array(R * R * 4);
  const lmT = (plm as unknown as { progressiveLightMap2: THREE.WebGLRenderTarget }).progressiveLightMap2;
  { // float read-back is not supported here: copy the lightmap into an 8-bit target as sqrt(v/16), read that, decode
    const rt8 = new THREE.WebGLRenderTarget(R, R, { type: THREE.UnsignedByteType });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { m: { value: lmT.texture } }, depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "uniform sampler2D m; varying vec2 vU; void main(){ gl_FragColor = vec4(sqrt(clamp(texture2D(m, vU).rgb / 16.0, 0.0, 1.0)), 1.0); }" }));
    q.frustumCulled = false; const qs = new THREE.Scene(); qs.add(q);
    const prevT = gl.getRenderTarget(); const tm = gl.toneMapping; gl.toneMapping = THREE.NoToneMapping;
    gl.setRenderTarget(rt8); gl.render(qs, cam); const u8 = new Uint8Array(R * R * 4); gl.readRenderTargetPixels(rt8, 0, 0, R, R, u8); gl.setRenderTarget(prevT); gl.toneMapping = tm;
    for (let i = 0; i < u8.length; i++) { const v = u8[i] / 255; px[i] = v * v * 16; }
    { let na = 0, mr = 0; for (let i = 0; i < u8.length; i += 4) { if (u8[i + 3]) na++; mr = Math.max(mr, u8[i], u8[i + 1], u8[i + 2]); } console.warn(`CODELIGHT u8 alpha-nonzero ${na} maxrgb ${mr} ctxErr ${gl.getContext().getError()} lights ${pscene.children.filter((c) => (c as THREE.Light).isLight).length} kids ${pscene.children.length}`); }
    rt8.dispose();
  }
  { let mx = 0, nz = 0; for (let i = 0; i < px.length; i += 4) { if (px[i] > 0) nz++; mx = Math.max(mx, px[i]); } console.warn(`CODELIGHT readback max ${mx} nonzero ${nz}`); }
  const AW = 1024, cv = document.createElement("canvas"); cv.width = cv.height = AW;
  const cx = cv.getContext("2d")!; cx.drawImage(albedoImg as CanvasImageSource, 0, 0, AW, AW); const al = cx.getImageData(0, 0, AW, AW).data;
  const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const g = room.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, uv1 = g.attributes.uv1, I = g.index!;
  const M = room.matrixWorld, NM = new THREE.Matrix3().getNormalMatrix(M);
  const tri = I.count / 3, area = new Float32Array(tri); let A = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < tri; t++) { a.fromBufferAttribute(P, I.getX(3 * t)).applyMatrix4(M); b.fromBufferAttribute(P, I.getX(3 * t + 1)).applyMatrix4(M); c.fromBufferAttribute(P, I.getX(3 * t + 2)).applyMatrix4(M);
    area[t] = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; A += area[t]; }
  const cdfA = new Float32Array(tri); let acc = 0; for (let t = 0; t < tri; t++) { acc += area[t]; cdfA[t] = acc / A; }
  const pick = (cdf: Float32Array, x: number) => { let lo = 0, hi = cdf.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < x) lo = m + 1; else hi = m; } return lo; };
  const NC = 40000; const cand: { p: THREE.Vector3; n: THREE.Vector3; L: THREE.Color; I: number }[] = [];
  for (let k = 0; k < NC; k++) {
    const t = pick(cdfA, rnd()); let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const ia = I.getX(3 * t), ib = I.getX(3 * t + 1), ic = I.getX(3 * t + 2);
    const p = new THREE.Vector3().fromBufferAttribute(P, ia).multiplyScalar(1 - u - v).addScaledVector(b.fromBufferAttribute(P, ib), u).addScaledVector(c.fromBufferAttribute(P, ic), v).applyMatrix4(M);
    const n = new THREE.Vector3().fromBufferAttribute(N, ia).multiplyScalar(1 - u - v).addScaledVector(b.fromBufferAttribute(N, ib), u).addScaledVector(c.fromBufferAttribute(N, ic), v).applyMatrix3(NM).normalize();
    const tu = U.getX(ia) * (1 - u - v) + U.getX(ib) * u + U.getX(ic) * v, tv = U.getY(ia) * (1 - u - v) + U.getY(ib) * u + U.getY(ic) * v;
    const lu = uv1.getX(ia) * (1 - u - v) + uv1.getX(ib) * u + uv1.getX(ic) * v, lv = uv1.getY(ia) * (1 - u - v) + uv1.getY(ib) * u + uv1.getY(ic) * v;
    const li = (Math.min(R - 1, Math.max(0, Math.floor(lv * R))) * R + Math.min(R - 1, Math.max(0, Math.floor(lu * R)))) * 4;
    const ai = (Math.min(AW - 1, Math.max(0, Math.floor(tv * AW))) * AW + Math.min(AW - 1, Math.max(0, Math.floor(tu * AW)))) * 4;
    const Lc = new THREE.Color(px[li] * lin(al[ai]), px[li + 1] * lin(al[ai + 1]), px[li + 2] * lin(al[ai + 2]));   // reflected radiance
    const In = (Lc.r + Lc.g + Lc.b) / 3;
    if (In > 0) cand.push({ p: p.addScaledVector(n, 0.18), n, L: Lc, I: In });   // 18 cm off the surface: no hot spots where a bounce light sits close to a wall
  }
  console.warn(`CODELIGHT candidates ${cand.length} albedo0 ${al[0]},${al[1]},${al[2]} alpha ${al[3]}`);
  if (!cand.length) throw new Error("no lit samples");
  const sumI = cand.reduce((s, x) => s + x.I, 0); const cdfI = new Float32Array(cand.length); acc = 0; cand.forEach((x, i) => { acc += x.I; cdfI[i] = acc / sumI; });
  const dA = A / NC;   // surface area each candidate stands for
  const V = Array.from({ length: o.vpl! }, () => { const s = new THREE.SpotLight(0xffffff, 0, 0, 1.35, 1, 2); s.castShadow = true; s.shadow.mapSize.set(512, 512); s.shadow.bias = -0.001; s.shadow.normalBias = 0.03; s.shadow.camera.near = 0.03; pscene.add(s, s.target); return s; });
  // the uv render shader must be rebuilt with the extra lights
  (plm as unknown as { uvMat: THREE.Material }).uvMat.needsUpdate = true;
  for (let i = 0; i < o.bounce!; i++) {  // bounce must be EVEN (direct odd) so the last pass lands in progressiveLightMap2
    jitter();
    for (const s of V) {
      const x = cand[pick(cdfI, rnd())];
      // radiant intensity of a small Lambertian patch = L * area; MC estimator divides by pick probability
      const w = (sumI / x.I) * dA / o.vpl! * o.bounceGain!;
      s.color.copy(x.L).multiplyScalar(w); s.intensity = 1;
      s.position.copy(x.p); s.target.position.copy(x.p).add(x.n); s.target.updateMatrixWorld();
    }
    plm.update(cam, i + 1, true);
  }
  for (const s of V) { s.intensity = 0; s.castShadow = false; }
  for (const d of D) d.l.castShadow = false;
  gl.shadowMap.enabled = false;
  room.material = keep;
  const T2 = performance.now();
  const msg = `CODELIGHT direct ${o.direct!} passes ${((T1 - T0) / 1000).toFixed(1)}s, bounce ${o.bounce} passes ${((T2 - T1) / 1000).toFixed(1)}s, total ${((T2 - T0) / 1000).toFixed(1)}s, ${cand.length} lit samples`;
  console.warn(msg);
  return { lightmap: lmT.texture, pad: 3 / o.res!, msg };
}
