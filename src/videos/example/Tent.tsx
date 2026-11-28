// USA vs RUSSIA - Ep 1 "INCOMING". The squad's tent at dusk, seen through YOUR eyes (first person).
// ONE set for the whole episode: army GP tent (tan canvas, poles, rafters), card game on an ammo crate,
// lantern = the warm practical, open door at the back onto the camp (tents, sandbags, watchtower, siren pole, red sky).
// Three.js world (ink pass + AGX), toon cards for the squad, 2D POV hands drawn on top.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, NOINK } from "../candy/ink";
import * as K from "../kit/detailKit";

export const TENT_FRAMES = 90;
const FPS = 30;
type V3 = [number, number, number];

// ---------------- helpers ----------------
const lam = (c: string, x: Partial<THREE.MeshLambertMaterialParameters> = {}) => new THREE.MeshLambertMaterial({ color: c, ...x });
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, seg = 20) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.castShadow = true; o.receiveShadow = true; return o; };
const rod = (a: V3, b: V3, r: number, m: THREE.Material) => {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), o = cyl(r, r, d.length(), m, 12);
  o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o;
};
const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, rep?: [number, number]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
};
const STENCIL = (px: number) => `900 ${px}px 'Arial Black', Impact, sans-serif`;
const HAND = (px: number) => `700 ${px}px 'Comic Sans MS', 'Segoe Print', cursive`;
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ink = (g: CanvasRenderingContext2D, w: number, W: number, H: number) => { g.strokeStyle = "#1a1416"; g.lineWidth = w; g.strokeRect(w / 2, w / 2, W - w, H - w); };

// ---------------- the tent ----------------
const TW = 5.2, TD = 6.4, WALL = 1.75, RIDGE = 3.05;           // width (x), depth (z), eave + ridge height
const DOOR_X = 0.0, DOOR_W = 1.3, DOOR_H = 1.95;               // back-wall door (z = -TD/2)
const CANVAS = "#cfb27a", CANVAS_D = "#b8975e";

const canvasMat = (rx: number, ry: number) => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: tex(512, 512, (g, W, H) => {
  g.fillStyle = CANVAS; g.fillRect(0, 0, W, H);
  g.fillStyle = "#c6a76d"; for (let i = 0; i < 4; i++) g.fillRect(i * W / 4 + W / 8 - 40, 0, 80, H);          // soft two-tone panels
  g.strokeStyle = CANVAS_D; g.lineWidth = 7; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * W / 4, 0); g.lineTo(i * W / 4, H); g.stroke(); } // seams
  g.setLineDash([10, 12]); g.lineWidth = 3; g.strokeStyle = "#9c7c48"; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * W / 4 + 14, 0); g.lineTo(i * W / 4 + 14, H); g.stroke(); }
}, [rx, ry]) });

const plankMat = () => new THREE.MeshLambertMaterial({ map: tex(512, 512, (g, W, H) => {
  const cols = ["#c08d52", "#b5824a", "#c99a5e", "#b98a50"];
  for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.fillRect(0, i * H / 8, W, H / 8); }
  g.fillStyle = "#6e4a26"; for (let i = 0; i <= 8; i++) g.fillRect(0, i * H / 8 - 3, W, 6);
  for (let i = 0; i < 8; i++) { const x = (rnd(i) * 0.6 + 0.2) * W; g.fillRect(x, i * H / 8, 5, H / 8); g.fillStyle = "#3a2a1a"; g.beginPath(); g.arc(x - 18, i * H / 8 + 20, 4, 0, 7); g.arc(x + 18, i * H / 8 + 20, 4, 0, 7); g.fill(); g.fillStyle = "#6e4a26"; }
}, [3, 4]) });

const buildTent = (G: THREE.Group) => {
  const x0 = -TW / 2, x1 = TW / 2, z0 = -TD / 2, z1 = TD / 2;
  // floor: plank pallets on sand
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD), plankMat()); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; G.add(floor);
  // side walls
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(TD, WALL), canvasMat(3, 1)); w.position.set(s * TW / 2, WALL / 2, 0); w.rotation.y = -s * Math.PI / 2; w.receiveShadow = true; G.add(w); }
  // roof slopes
  const slope = Math.hypot(TW / 2, RIDGE - WALL), ang = Math.atan2(RIDGE - WALL, TW / 2);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(TD, slope), canvasMat(3, 1)); r.position.set(s * TW / 4, (WALL + RIDGE) / 2, 0); r.rotation.set(-Math.PI / 2, 0, 0); r.rotateY(s * ang); r.rotateZ(Math.PI / 2); r.receiveShadow = true; G.add(r); }
  // end walls (pentagon); the back one has the door
  const endShape = (door: boolean) => {
    const sh = new THREE.Shape(); sh.moveTo(x0, 0); sh.lineTo(x1, 0); sh.lineTo(x1, WALL); sh.lineTo(0, RIDGE); sh.lineTo(x0, WALL); sh.lineTo(x0, 0);
    if (door) { const h = new THREE.Path(); h.moveTo(DOOR_X - DOOR_W / 2, 0.02); h.lineTo(DOOR_X + DOOR_W / 2, 0.02); h.lineTo(DOOR_X + DOOR_W / 2, DOOR_H); h.lineTo(DOOR_X - DOOR_W / 2, DOOR_H); sh.holes.push(h); }
    const g = new THREE.ShapeGeometry(sh); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.8, uv.getY(i) / 1.8);
    return g;
  };
  const back = new THREE.Mesh(endShape(true), canvasMat(1, 1)); back.position.z = z0; back.receiveShadow = true; G.add(back);
  const front = new THREE.Mesh(endShape(false), canvasMat(1, 1)); front.position.z = z1; front.rotation.y = Math.PI; G.add(front);
  // frame: end poles, ridge pole, rafters, eave rails (olive-painted wood)
  const wood = lam("#6f7448");
  for (const z of [z1 - 0.06, 0]) G.add(rod([0, 0, z], [0, RIDGE - 0.04, z], 0.045, wood));
  G.add(rod([0, DOOR_H + 0.08, z0 + 0.06], [0, RIDGE - 0.04, z0 + 0.06], 0.045, wood)); // back pole stops on the door header
  G.add(rod([0, RIDGE - 0.08, z0], [0, RIDGE - 0.08, z1], 0.05, wood));
  for (const z of [z0 + 0.08, -1.6, 0, 1.6, z1 - 0.08]) for (const s of [-1, 1]) G.add(rod([0, RIDGE - 0.1, z], [s * (TW / 2 - 0.06), WALL - 0.02, z], 0.03, wood));
  for (const s of [-1, 1]) G.add(rod([s * (TW / 2 - 0.06), WALL - 0.04, z0], [s * (TW / 2 - 0.06), WALL - 0.04, z1], 0.035, wood));
  for (const s of [-1, 1]) for (const z of [z0 + 0.08, -1.6, 0, 1.6, z1 - 0.08]) G.add(rod([s * (TW / 2 - 0.06), 0, z], [s * (TW / 2 - 0.06), WALL - 0.02, z], 0.03, wood));
  // door: frame battens + rolled-up flap with ties
  const dm = lam("#8a6a3e");
  for (const s of [-1, 1]) G.add(box(0.07, DOOR_H, 0.06, dm, DOOR_X + s * (DOOR_W / 2 + 0.035), DOOR_H / 2, z0 + 0.03));
  G.add(box(DOOR_W + 0.2, 0.08, 0.06, dm, DOOR_X, DOOR_H + 0.04, z0 + 0.03));
  const roll = cyl(0.075, 0.075, DOOR_W + 0.1, lam(CANVAS_D)); roll.rotation.z = Math.PI / 2; roll.position.set(DOOR_X, DOOR_H + 0.14, z0 + 0.1); G.add(roll);
  for (const s of [-1, 1]) G.add(box(0.03, 0.2, 0.18, lam("#3c3a2a"), DOOR_X + s * 0.45, DOOR_H + 0.14, z0 + 0.1));
  // sandbags along the bottom of the side walls (inside skirt)
  const bagM = lam("#b49a64");
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 10), bagM); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.75); b.position.set(s * (TW / 2 - 0.12), 0.08, z0 + 0.3 + i * 0.5); b.castShadow = true; b.receiveShadow = true; G.add(b); }
};

// ---------------- props ----------------
const cardFace = (rank: string, suit: string, red: boolean) => tex(200, 280, (g, W, H) => {
  g.fillStyle = "#fbf8f0"; g.fillRect(0, 0, W, H); g.fillStyle = red ? "#d42a35" : "#151515";
  g.font = STENCIL(64); g.textAlign = "center"; g.fillText(rank, 44, 76); g.font = STENCIL(48); g.fillText(suit, 44, 128);
  g.font = STENCIL(120); g.fillText(suit, W / 2 + 16, H / 2 + 72); ink(g, 10, W, H);
});
const cardBack = tex(200, 280, (g, W, H) => { g.fillStyle = "#2a5fb8"; g.fillRect(0, 0, W, H); g.strokeStyle = "#f4f0e6"; g.lineWidth = 8; g.strokeRect(18, 18, W - 36, H - 36);
  for (let i = -10; i < 20; i++) { g.beginPath(); g.moveTo(i * 22, 0); g.lineTo(i * 22 + H, H); g.stroke(); } ink(g, 10, W, H); });
const playingCard = (t: THREE.Texture) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.063, 0.088), new THREE.MeshLambertMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; };

const ammoCrate = (w: number, h: number, d: number, label: string[], col = "#55622f") => {
  const G = new THREE.Group();
  const side = tex(512, 300, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); g.fillStyle = "#475226"; g.fillRect(0, 0, W, 34); g.fillRect(0, H - 34, W, 34);
    g.fillStyle = "#f2c230"; g.textAlign = "center"; label.forEach((l, i) => { g.font = STENCIL(i ? 40 : 58); g.fillText(l, W / 2, 110 + i * 70); }); ink(g, 8, W, H); });
  const plain = lam(col);
  const m = [plain, plain, plain, plain, new THREE.MeshLambertMaterial({ map: side }), plain];
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; G.add(b);
  for (const s of [-1, 1]) G.add(box(0.05, 0.05, d * 0.5, lam("#2e2a22"), s * (w / 2 + 0.025), h * 0.7, 0)); // rope-handle blocks
  for (const s of [-1, 1]) G.add(box(0.03, h + 0.01, d + 0.01, lam("#4a5428"), s * (w / 2 - 0.08), h / 2, 0)); // end battens
  return G;
};

const cot = (len = 1.9) => {
  const G = new THREE.Group(), fr = lam("#5a5f3a"), cloth = lam("#6c7a40");
  for (const s of [-1, 1]) G.add(rod([s * 0.32, 0.42, -len / 2], [s * 0.32, 0.42, len / 2], 0.02, fr));
  for (const z of [-len / 2 + 0.1, 0, len / 2 - 0.1]) { G.add(rod([-0.32, 0.42, z], [-0.1, 0, z], 0.016, fr)); G.add(rod([0.32, 0.42, z], [0.1, 0, z], 0.016, fr)); }
  G.add(box(0.62, 0.03, len, cloth, 0, 0.43, 0));
  const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, len * 0.6, 6, 14), lam("#3e5a3a")); bag.rotation.x = Math.PI / 2; bag.scale.set(1.25, 1, 0.45); bag.position.set(0, 0.52, 0.1); bag.castShadow = bag.receiveShadow = true; G.add(bag);
  const pil = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 10), lam("#e9e2cc")); pil.rotation.z = Math.PI / 2; pil.scale.set(1, 1, 0.6); pil.position.set(0, 0.55, -len / 2 + 0.2); pil.castShadow = true; G.add(pil);
  return G;
};

const flag = () => {
  const t = tex(760, 400, (g, W, H) => {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f6f1e6" : "#c8242f"; g.fillRect(0, (i * H) / 13, W, H / 13 + 1); }
    g.fillStyle = "#24346e"; g.fillRect(0, 0, W * 0.4, (H * 7) / 13);
    g.fillStyle = "#f6f1e6";
    for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) {
      const x = 22 + c * 48 + (r % 2 ? 24 : 0), y = 18 + r * 21; g.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 3.5 : 8.5; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } g.fill();
    }
    ink(g, 10, W, H);
  });
  const geo = new THREE.PlaneGeometry(1.14, 0.6, 24, 4); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.025 * Math.sin(p.getX(i) * 9) + 0.02);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); m.receiveShadow = true; return m;
};

const sign = (lines: string[], w: number, h: number, bg: string, fg: string, hand = false) => {
  const t = tex(Math.round(w * 1000), Math.round(h * 1000), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textAlign = "center";
    const px0 = (H * 0.78) / lines.length;
    lines.forEach((l, i) => { let px = px0; const f = hand ? HAND : STENCIL; g.font = f(px); while (g.measureText(l).width > W * 0.9 && px > 10) { px -= 2; g.font = f(px); } g.fillText(l, W / 2, (H / lines.length) * (i + 0.5) + px * 0.36); });
    ink(g, Math.max(6, H * 0.03), W, H); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t })); m.receiveShadow = true; return m;
};

const calendarArmy = () => {
  const t = tex(560, 800, (g, W, H) => {
    g.fillStyle = "#fffaf0"; g.fillRect(0, 0, W, H);
    // picture: a cartoon pickup truck on a beach (home)
    g.fillStyle = "#7fc4ea"; g.fillRect(24, 24, W - 48, 300); g.fillStyle = "#f1d27a"; g.fillRect(24, 240, W - 48, 84);
    g.fillStyle = "#ffd23a"; g.beginPath(); g.arc(W - 110, 90, 40, 0, 7); g.fill();
    g.fillStyle = "#d8283a"; g.strokeStyle = "#111"; g.lineWidth = 7; g.beginPath(); g.roundRect(150, 170, 250, 80, 14); g.fill(); g.stroke(); g.beginPath(); g.roundRect(250, 120, 110, 60, 10); g.fill(); g.stroke();
    g.fillStyle = "#222"; for (const x of [200, 350]) { g.beginPath(); g.arc(x, 252, 28, 0, 7); g.fill(); }
    g.strokeRect(24, 24, W - 48, 300);
    g.fillStyle = "#d8283a"; g.font = STENCIL(70); g.textAlign = "center"; g.fillText("OCTOBER", W / 2, 400);
    const x0 = 40, y0 = 430, cw = (W - 80) / 7, ch = 58; g.font = STENCIL(26);
    for (let d = 1; d <= 31; d++) { const i = (d + 2) % 7, j = Math.floor((d + 2) / 7), x = x0 + i * cw + cw / 2, y = y0 + j * ch + 40;
      g.fillStyle = "#222"; g.fillText(String(d), x, y);
      if (d <= 17) { g.strokeStyle = "#d8283a"; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 18, y - 26); g.lineTo(x + 18, y + 6); g.moveTo(x + 18, y - 26); g.lineTo(x - 18, y + 6); g.stroke(); }
      if (d === 28) { g.strokeStyle = "#1a56c8"; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y - 10, 30, 26, 0, 0, 7); g.stroke(); g.fillStyle = "#1a56c8"; g.font = HAND(36); g.fillText("HOME!", x - 30, y + 40); g.font = STENCIL(26); }
    }
    ink(g, 10, W, H);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.48), new THREE.MeshLambertMaterial({ map: t })); return m;
};

const mumPhoto = () => tex(300, 380, (g, W, H) => {
  g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, W, H); g.fillStyle = "#8fd0f0"; g.fillRect(18, 18, W - 36, H - 110); g.fillStyle = "#7cc25a"; g.fillRect(18, H - 160, W - 36, 68);
  // Rico's mum at the grill: round milk head, apron, spatula
  g.strokeStyle = "#1a1416"; g.lineWidth = 7; g.fillStyle = "#e85a6a"; g.beginPath(); g.roundRect(100, 170, 100, 110, 30); g.fill(); g.stroke();
  g.fillStyle = "#fdfaf6"; g.beginPath(); g.ellipse(150, 125, 48, 46, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#5a3b2a"; g.beginPath(); g.ellipse(150, 92, 52, 26, 0, Math.PI, 0); g.fill(); g.stroke();
  g.fillStyle = "#1a1416"; for (const x of [134, 166]) { g.beginPath(); g.arc(x, 124, 5, 0, 7); g.fill(); } g.beginPath(); g.arc(150, 138, 14, 0.1, Math.PI - 0.1); g.stroke();
  g.fillStyle = "#333"; g.fillRect(205, 215, 70, 40); g.strokeRect(205, 215, 70, 40); g.fillStyle = "#ff8a3a"; g.fillRect(215, 205, 50, 10);
  g.fillStyle = "#1a1416"; g.font = HAND(30); g.textAlign = "center"; g.fillText("love u Rico!", W / 2, H - 42); ink(g, 8, W, H);
});

const lantern = (wire = 0.28) => {
  const G = new THREE.Group(), metal = lam("#4f5a36"), L = new THREE.Group(); L.position.y = 0.28 - wire;
  G.add(rod([0, 0, 0], [0, 0.28 - wire - 0.28, 0], 0.006, lam("#2a2a2a")));                                          // wire from the ridge
  G.add(L);
  const hood = cyl(0.03, 0.11, 0.06, metal); hood.position.y = -0.31; L.add(hood);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 1.0) })); glass.position.y = -0.42; L.add(glass);
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.4, 2.2) })); mantle.position.y = -0.42; L.add(mantle);
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; L.add(rod([0.08 * Math.cos(a), -0.34, 0.08 * Math.sin(a)], [0.08 * Math.cos(a), -0.5, 0.08 * Math.sin(a)], 0.006, metal)); }
  const base = cyl(0.09, 0.08, 0.05, metal); base.position.y = -0.525; L.add(base);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.007, 6, 20, Math.PI), metal); handle.position.y = -0.31; L.add(handle);
  return G;
};

const rifle = () => {
  const G = new THREE.Group(), blk = lam("#24262a"), tan = lam("#a98d5f");
  G.add(box(0.05, 0.72, 0.035, blk, 0, 0.36, 0)); G.add(box(0.06, 0.24, 0.05, tan, 0, 0.12, 0)); G.add(box(0.035, 0.12, 0.05, blk, 0.03, 0.5, 0));
  G.add(box(0.03, 0.14, 0.03, tan, 0.04, 0.38, 0)); G.add(rod([0, 0.72, 0], [0, 0.92, 0], 0.008, blk)); return G;
};

const radio = () => {
  const G = new THREE.Group();
  G.add(box(0.36, 0.22, 0.2, lam("#4c5233"), 0, 0.11, 0));
  const face = sign(["PRC-117"], 0.2, 0.05, "#24262a", "#e9e2c8"); face.position.set(-0.04, 0.17, 0.101); G.add(face);
  for (let k = 0; k < 3; k++) { const kn = cyl(0.018, 0.018, 0.03, lam("#1a1a1a")); kn.rotation.x = Math.PI / 2; kn.position.set(0.1 + (k % 2) * 0.05, 0.06 + k * 0.04, 0.11); G.add(kn); }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 2.5, 0.4) })); led.position.set(-0.14, 0.06, 0.105); G.add(led);
  G.add(rod([0.14, 0.22, -0.05], [0.15, 0.55, -0.05], 0.006, lam("#1a1a1a")));
  const hs = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14), lam("#1a1a1a")); hs.position.set(-0.22, 0.05, 0.05); hs.rotation.y = 0.6; G.add(hs);
  return G;
};

const stoveCoffee = () => {
  const G = new THREE.Group();
  G.add(box(0.26, 0.08, 0.2, lam("#5a5f62"), 0, 0.04, 0));
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.05, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.8, 3.0) })); flame.position.y = 0.105; G.add(flame);
  const pot = cyl(0.07, 0.09, 0.2, lam("#3f5f9a")); pot.position.y = 0.19; G.add(pot);
  const lid = cyl(0.04, 0.072, 0.04, lam("#3f5f9a")); lid.position.y = 0.31; G.add(lid);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), lam("#e9e2c8")); knob.position.y = 0.34; G.add(knob);
  const spout = rod([0.08, 0.2, 0], [0.13, 0.26, 0], 0.012, lam("#3f5f9a")); G.add(spout);
  return G;
};

const mug = (col: string, txt?: string) => {
  const G = new THREE.Group(); const b = cyl(0.04, 0.036, 0.1, lam(col)); b.position.y = 0.05; G.add(b);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 12), lam(col)); h.position.set(0.045, 0.05, 0); G.add(h);
  const c = new THREE.Mesh(new THREE.CircleGeometry(0.034, 16), lam("#3a1e10")); c.rotation.x = -Math.PI / 2; c.position.y = 0.092; G.add(c);
  if (txt) { const s = sign([txt], 0.06, 0.03, col, "#fff"); s.position.set(0, 0.05, 0.041); G.add(s); }
  return G;
};

const chips = (col: string, n: number) => { const G = new THREE.Group(); for (let i = 0; i < n; i++) { const c = cyl(0.02, 0.02, 0.007, lam(i % 3 === 2 ? "#f4efe4" : col), 16); c.position.set(rnd(i) * 0.004, 0.0035 + i * 0.0072, 0); G.add(c); } return G; };

const duffel = (col: string) => { const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 6, 14), lam(col)); d.rotation.z = Math.PI / 2; d.scale.set(1, 1, 0.85); d.position.y = 0.16; d.castShadow = d.receiveShadow = true; const G = new THREE.Group(); G.add(d);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 20), lam("#2a2a22")); strap.rotation.y = Math.PI / 2; strap.position.set(0.12, 0.16, 0); G.add(strap); return G; };

const jerry = (col: string, label: string) => { const G = new THREE.Group(); G.add(box(0.34, 0.46, 0.16, lam(col), 0, 0.23, 0)); G.add(box(0.12, 0.05, 0.05, lam("#1a1a1a"), -0.06, 0.48, 0));
  const s = sign([label], 0.24, 0.08, col, "#f4efe4"); s.position.set(0, 0.26, 0.081); G.add(s); return G; };

const mreBox = () => ammoCrate(0.42, 0.26, 0.3, ["MEAL", "READY-TO-EAT"], "#b89a62");

// ---------------- outside (through the door) ----------------
const skyDome = () => {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0);
      vec3 low = vec3(1.0, 0.55, 0.18), mid = vec3(0.95, 0.3, 0.22), top = vec3(0.36, 0.2, 0.52);
      vec3 c = h < 0.12 ? mix(low, mid, h / 0.12) : mix(mid, top, clamp((h - 0.12) / 0.4, 0.0, 1.0));
      float sun = smoothstep(0.996, 0.9985, dot(vP, normalize(vec3(-0.4, 0.04, -1.0)))); c += vec3(1.0,0.45,0.15) * 0.35 * smoothstep(0.9, 1.0, dot(vP, normalize(vec3(-0.4, 0.04, -1.0))));
      gl_FragColor = vec4(c, 1.0); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), m); s.layers.set(NOINK); return s;
};
const outTent = (w: number, d: number, col: string) => {
  const G = new THREE.Group(), m = lam(col);
  G.add(box(w, 1.6, d, m, 0, 0.8, 0));
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, 1.2); sh.lineTo(-w / 2, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), lam(new THREE.Color(col).multiplyScalar(0.85).getStyle(), { side: THREE.DoubleSide })); roof.position.set(0, 1.6, -d / 2); roof.castShadow = true; G.add(roof);
  G.add(box(0.9, 1.5, 0.02, lam("#3c3424"), 0, 0.75, d / 2 + 0.01));
  return G;
};
const sandbagWall = (n: number, rows: number) => { const G = new THREE.Group(), m = lam("#c2a46c");
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.35, 4, 10), m); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.7); b.position.set(i * 0.6 + (r % 2) * 0.3, 0.1 + r * 0.19, 0); b.castShadow = true; G.add(b); } return G; };
const tower = () => { const G = new THREE.Group(), w = lam("#7a6040");
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) G.add(rod([x * 1.1, 0, z * 1.1], [x * 0.8, 6, z * 0.8], 0.09, w));
  for (const y of [2, 4]) for (const s of [-1, 1]) { G.add(rod([-1, y, s * 0.95], [1, y, s * 0.95], 0.05, w)); G.add(rod([s * 0.95, y, -1], [s * 0.95, y, 1], 0.05, w)); }
  G.add(box(2.2, 0.15, 2.2, w, 0, 6, 0)); G.add(box(2.2, 1.0, 0.1, lam("#c2a46c"), 0, 6.55, 1.05)); G.add(box(0.1, 1.0, 2.2, lam("#c2a46c"), 1.05, 6.55, 0)); G.add(box(0.1, 1.0, 2.2, lam("#c2a46c"), -1.05, 6.55, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) G.add(rod([x, 6, z], [x, 7.6, z], 0.06, w));
  G.add(box(2.6, 0.12, 2.6, lam("#5a6a3a"), 0, 7.65, 0));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 1.6) })); lamp.position.set(0.9, 7.3, 1.2); G.add(lamp);
  return G; };
const sirenPole = () => { const G = new THREE.Group(); G.add(rod([0, 0, 0], [0, 7, 0], 0.08, lam("#6a6a62")));
  for (const a of [0, Math.PI]) { const h = cyl(0.08, 0.32, 0.6, lam("#d8d4c8")); h.rotation.z = Math.PI / 2; h.position.set(Math.cos(a) * 0.35, 6.8, 0); if (a) h.rotation.z = -Math.PI / 2; G.add(h); }
  G.add(box(0.3, 0.3, 0.3, lam("#c8242f"), 0, 6.8, 0)); return G; };


// underground bunker: a low concrete box half-buried in an earth + sandbag mound, a ramp of steps going DOWN to a
// heavy steel gate (bars, wheel lock, hazard stripes, stencil), a red lamp over it
const bunker = () => {
  const G = new THREE.Group(), conc = lam("#a9a49a"), steel = lam("#5b6066"), earth = lam("#b48a58");
  const mound = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), earth); mound.scale.set(1.3, 0.38, 1); mound.position.set(0, 0, -4); mound.castShadow = mound.receiveShadow = true; G.add(mound);
  G.add(box(5.2, 1.0, 1.2, conc, 0, 0.5, -0.9));                                         // concrete lip around the stairwell
  for (const sx of [-1, 1]) G.add(box(0.4, 1.0, 4.2, conc, sx * 1.6, 0.5, 0.9));        // side walls of the ramp
  for (let k = 0; k < 7; k++) G.add(box(2.8, 0.18, 0.5, conc, 0, -0.1 - k * 0.22, 2.6 - k * 0.5)); // steps going down
  const gate = new THREE.Group(); gate.position.set(0, -1.6, -0.25); G.add(gate);
  gate.add(box(2.2, 2.4, 0.18, steel, 0, 1.2, 0));
  for (let k = -3; k <= 3; k++) gate.add(box(0.06, 2.3, 0.08, lam("#3b4046"), k * 0.3, 1.2, 0.12));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 24), lam("#c8242f")); wheel.position.set(0, 1.25, 0.2); gate.add(wheel);
  const st = sign(["BUNKER B-2"], 1.6, 0.36, "#f2c230", "#1a1416"); st.position.set(0, 2.75, 0.12); gate.add(st);
  const hz = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.25), new THREE.MeshLambertMaterial({ map: tex(512, 64, (g, W, H) => { g.fillStyle = "#f2c230"; g.fillRect(0, 0, W, H); g.fillStyle = "#1a1416"; for (let i = -2; i < 20; i++) { g.beginPath(); g.moveTo(i * 40, H); g.lineTo(i * 40 + 20, H); g.lineTo(i * 40 + 44, 0); g.lineTo(i * 40 + 24, 0); g.fill(); } }) }));
  hz.position.set(0, 0.15, 0.1); gate.add(hz);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.4, 0.3) })); lamp.position.set(0, 1.15, -0.25); G.add(lamp);
  const sb = sandbagWall(8, 2); sb.position.set(-2.4, 1.0, -1.0); G.add(sb);
  return G;
};

// ---------------- characters (toon cards) ----------------
const cardMat = (t: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { map: { value: t }, warm: { value: new THREE.Color("#fff8ee") } }, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: "uniform sampler2D map; uniform vec3 warm; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; gl_FragColor = vec4(pow(c.rgb, vec3(1.15)) * warm * 3.4, 1.0); }",
});
const makeCard = (t: THREE.Texture) => { const g = new THREE.PlaneGeometry(1.296, 2.16); g.translate(0, 1.08 - 0.047, 0); const m = new THREE.Mesh(g, cardMat(t)); m.layers.set(NOINK); return m; };

// ---------------- shot list (three.js coords, metres) ----------------
type Shot = { at: number; pos: V3; tgt: V3; fov: number };
const SHOTS: Shot[] = [
  { at: 0, pos: [-0.52, 1.12, 2.2], tgt: [-0.5, 0.66, -0.9], fov: 78 },
];
const camAt = (_t: number) => SHOTS[0];

const CAST: { n: string; at: V3; seat?: V3 }[] = [
  { n: "benny_smug_sit", at: [-0.62, 0, -0.08], seat: [-0.62, 0, -0.38] },
  { n: "rico_laugh_sit", at: [0.08, 0, 0.62], seat: [0.26, 0, 0.54] },
  { n: "sarge_smile_sit", at: [-1.14, 0, 0.56], seat: [-1.32, 0, 0.48] },
];

const useTextures = () => {
  const [h] = useState(() => delayRender("cards"));
  const [T, setT] = useState<Record<string, THREE.Texture> | null>(null);
  useEffect(() => {
    const L = new THREE.TextureLoader();
    Promise.all(CAST.map((c) => L.loadAsync(staticFile(`example/cards/${c.n}.png`)))).then((ts) => {
      const r: Record<string, THREE.Texture> = {}; ts.forEach((t, i) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; r[CAST[i].n] = t; }); setT(r); continueRender(h);
    }).catch((e) => { console.error(e); continueRender(h); });
  }, [h]);
  return T;
};

const Scene: React.FC<{ T: Record<string, THREE.Texture>; t: number }> = ({ T, t }) => {
  const { scene, camera, gl } = useThree();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  K.NOINK_LAYER.value = NOINK;
  const W = useMemo(() => {
    const G = new THREE.Group();
    buildTent(G);
    // ---- the card table: ammo crate, cards, chips, mugs, cash ----
    const crate = ammoCrate(0.86, 0.5, 0.56, ["CTG 5.56MM", "1680 ROUNDS  M855"]); crate.position.set(-0.48, 0, 0.66); G.add(crate);
    const top = 0.5, cx = -0.48, cz = 0.66;
    const faces: [string, string, boolean][] = [["K", "♥", true], ["7", "♣", false], ["Q", "♠", false], ["3", "♦", true]];
    faces.forEach(([r, s, red], i) => { const c = playingCard(cardFace(r, s, red)); c.position.set(cx - 0.1 + i * 0.075, top + 0.002 + i * 0.0006, cz + 0.02); c.rotation.z = (rnd(i + 3) - 0.5) * 0.5; G.add(c); });
    for (let i = 0; i < 5; i++) { const c = playingCard(cardBack); c.position.set(cx + 0.3 - i * 0.012, top + 0.002 + i * 0.006, cz - 0.17); c.rotation.z = 0.2 + i * 0.03; G.add(c); }    // the deck
    for (let i = 0; i < 4; i++) { const c = playingCard(cardBack); c.position.set(cx - 0.3 + rnd(i) * 0.05, top + 0.002 + i * 0.0006, cz - 0.15 + i * 0.03); c.rotation.z = -0.6 + rnd(i + 9); G.add(c); } // dealt
    const ch1 = chips("#c8242f", 8); ch1.position.set(cx - 0.33, top, cz + 0.18); G.add(ch1);
    const ch2 = chips("#2a5fb8", 6); ch2.position.set(cx - 0.28, top, cz + 0.2); G.add(ch2);
    const ch3 = chips("#1c1c1c", 5); ch3.position.set(cx + 0.33, top, cz + 0.16); G.add(ch3);
    const cash = sign(["$20"], 0.15, 0.065, "#9fc28a", "#2d4a2a"); cash.rotation.x = -Math.PI / 2; cash.rotation.z = 0.4; cash.position.set(cx + 0.06, top + 0.004, cz + 0.2); G.add(cash);
    const m1 = mug("#d8283a", "#1"); m1.position.set(cx + 0.36, top, cz - 0.02); G.add(m1);
    const gum = sign(["GUM"], 0.07, 0.035, "#2fa39b", "#fff"); gum.rotation.x = -Math.PI / 2; gum.position.set(cx - 0.18, top + 0.003, cz - 0.2); G.add(gum);
    for (const [x, z] of [[cx, cz]]) { const s = K.contactShadow(1.2, 0.85, 0.5); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.004, z); G.add(s); }
    // seats behind the sitters (crates / MRE boxes)
    for (const c of CAST) { const b = ammoCrate(0.3, 0.42, 0.28, [""], "#4a5428"); b.position.set(c.at[0], 0, c.at[2] - 0.2); G.add(b); }
    // ---- cots, bags, rifles ----
    const cL = cot(); cL.position.set(-1.95, 0, -1.4); G.add(cL);
    const cL2 = cot(); cL2.position.set(-1.95, 0, 1.2); G.add(cL2);
    const cR = cot(); cR.position.set(1.95, 0, -1.6); G.add(cR);
    for (const [x, z, col, r] of [[1.85, 0.0, "#4f5a36", 0.3], [-1.2, -2.6, "#3e4a2e", 1.4], [2.05, -2.7, "#5e5640", 1.6]] as [number, number, string, number][]) { const d = duffel(col); d.position.set(x, 0, z); d.rotation.y = r; G.add(d); }
    // rifle rack on the right wall
    G.add(box(0.06, 0.06, 1.0, lam("#6a4a2a"), TW / 2 - 0.2, 0.95, -0.3));
    G.add(box(0.2, 0.05, 1.0, lam("#6a4a2a"), TW / 2 - 0.25, 0.04, -0.3));
    for (let i = 0; i < 3; i++) { const r = rifle(); r.position.set(TW / 2 - 0.22, 0.05, -0.65 + i * 0.32); r.rotation.z = 0.12; G.add(r); }
    // ---- back wall: flag, unit board, calendar, radio table, stove ----
    const fl = flag(); fl.position.set(-1.65, 1.3, -TD / 2 + 0.05); G.add(fl);
    const board = sign(["BRAVO 2-1", "TENT 4"], 0.9, 0.3, "#3e4a2e", "#f2c230"); board.position.set(DOOR_X, DOOR_H + 0.42, -TD / 2 + 0.14); G.add(board);
    const cal = calendarArmy(); cal.position.set(1.15, 1.25, -TD / 2 + 0.04); G.add(cal);
    const rt = ammoCrate(0.6, 0.6, 0.45, ["RADIO"], "#55622f"); rt.position.set(1.85, 0, -2.75); G.add(rt);
    const rd = radio(); rd.position.set(1.8, 0.6, -2.75); G.add(rd);
    const st = ammoCrate(0.5, 0.42, 0.4, ["COFFEE"], "#4a5428"); st.position.set(-2.1, 0, -2.2); G.add(st);
    const sc = stoveCoffee(); sc.position.set(-2.1, 0.42, -2.2); G.add(sc);
    const note = K.tapedNote(["NO SMOKING", "IN TENT!!", "- SARGE"], 0.36, 0.26); note.position.set(TW / 2 - 0.02, 1.25, 0.9); note.rotation.y = -Math.PI / 2; G.add(note);
    const note2 = K.tapedNote(["BENNY OWES", "RICO $40"], 0.34, 0.2, "#ffd3e0", "#8a1a2a"); note2.position.set(-TW / 2 + 0.02, 1.2, -0.4); note2.rotation.y = Math.PI / 2; G.add(note2);
    // Rico's mum photo, taped to the middle pole
    // socks drying on a line between the poles
    const jc = jerry("#3e5a3a", "WATER"); jc.position.set(-2.2, 0, 0.1); jc.rotation.y = Math.PI / 2; G.add(jc);
    const mre = mreBox(); mre.position.set(2.05, 0, 1.4); mre.rotation.y = -0.3; G.add(mre); const mre2 = mreBox(); mre2.position.set(2.05, 0.26, 1.4); mre2.rotation.y = -0.1; G.add(mre2);
    // boots by the cot
    for (const s of [-1, 1]) { const bt = box(0.11, 0.18, 0.28, lam("#6b5236"), -1.55 + s * 0.08, 0.09, 1.95); G.add(bt); }
    // ---- lantern ----
    const ln = lantern(0.95); ln.position.set(-0.95, RIDGE - 0.1, -0.55); G.add(ln);
    const pl = new THREE.PointLight("#ffbe78", 14, 10, 1.5); pl.position.set(-0.95, RIDGE - 1.3, -0.47); pl.castShadow = true; pl.shadow.mapSize.set(2048, 2048); pl.shadow.radius = 6; pl.shadow.bias = -0.002; G.add(pl);
    G.add(new THREE.HemisphereLight("#fff4e6", "#8a6a50", 1.9));
    const doorL = new THREE.SpotLight("#ff8a6a", 6, 10, 0.6, 0.8, 1.2); doorL.position.set(DOOR_X, 1.6, -TD / 2 - 1.5); doorL.target.position.set(0.3, 0, 0); G.add(doorL, doorL.target);
    // ---- outside ----
    const O = new THREE.Group(); G.add(O);
    O.add(skyDome());
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), lam("#d9a86a")); sand.rotation.x = -Math.PI / 2; sand.position.y = -0.02; sand.receiveShadow = true; O.add(sand);
    for (const [x, z, w, d, col] of [[-3.5, -9, 4, 5, "#b9a06c"], [4.2, -10.5, 4, 5, "#8a8a5a"], [-0.6, -16, 5, 6, "#c2a874"], [-7, -17, 4, 5, "#8a8a5a"]] as [number, number, number, number, string][]) { const ot = outTent(w, d, col); ot.position.set(x, 0, z); O.add(ot); }
    const sw = sandbagWall(7, 3); sw.position.set(-2.4, 0, -5.6); O.add(sw);
    const tw = tower(); tw.position.set(6.5, 0, -20); O.add(tw);
    const sp = sirenPole(); sp.position.set(-1.0, 0, -12.5); O.add(sp);
    const bu = bunker(); bu.position.set(-3.5, 0, -42); bu.rotation.y = 0.25; O.add(bu);
    const bk = sign(["BUNKER", "40 M ↓"], 2.0, 1.1, "#f2c230", "#1a1416"); bk.position.set(-1.1, 2.6, -28); O.add(bk); O.add(rod([-1.1, 0, -28.05], [-1.1, 2.05, -28.05], 0.07, lam("#5a4a32")));
    for (let i = 0; i < 6; i++) { const lp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 1.0) })); lp.layers.set(NOINK); lp.position.set(-4 + i * 1.6, 2.4 - Math.sin((i / 5) * Math.PI) * 0.3, -7.4); O.add(lp); }
    O.add(new THREE.DirectionalLight("#ff9a6a", 1.2));
    // ---- cast ----
    const cards: Record<string, THREE.Mesh> = {};
    for (const c of CAST) { const m = makeCard(T[c.n]); m.position.set(...c.at); cards[c.n] = m; G.add(m);
      const s = K.contactShadow(0.9, 0.55, 0.55); s.rotation.x = -Math.PI / 2; s.position.set(c.at[0], 0.005, c.at[2] + 0.05); G.add(s); }
    // props in the cast's hands (children of the billboard, card-local metres: x right, y up from the floor, z toward camera)
    const dealt = playingCard(cardBack); dealt.rotation.set(0, 0, 0.5); dealt.scale.setScalar(1.3); dealt.position.set(0.43, 0.66, 0.04); dealt.layers.set(NOINK); cards["benny_smug_sit"].add(dealt);
    const cup = mug("#3f5f9a", "SGT"); cup.position.set(cx - 0.36, top, cz - 0.05); cup.rotation.y = 0.4; G.add(cup);
    const sm = mug("#3f5f9a"); sm.position.set(1.85, 0.6, -2.55); G.add(sm);
    return { G, cards };
  }, [T]);
  // camera
  const c = camAt(t), cam = camera as THREE.PerspectiveCamera;
  const bob = Math.sin(t * 2.1) * 0.006;
  cam.position.set(c.pos[0], c.pos[1] + bob, c.pos[2]); cam.lookAt(new THREE.Vector3(...c.tgt)); cam.fov = c.fov; cam.near = 0.02; cam.far = 150; cam.updateProjectionMatrix(); cam.layers.enable(NOINK);
  for (const m of Object.values(W.cards)) { const yaw = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z); m.rotation.set(0, yaw, 0); }
  const fx = useMemo(() => ({ ink: new InkPass(scene, cam, { widthNear: 4.4, widthFar: 3.0 }), tone: new ToneMappingEffect({ mode: ToneMappingMode.AGX }) }), [scene, cam]);
  return (<>
    <primitive object={W.G} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
    </EffectComposer>
  </>);
};

// ---------------- POV hands: OUR character style (thin black line arms + round milk-white hands, ink ring) ----------------
const INKC = "#1a1416", MILKC = "#fdfaf6";
const PovHands: React.FC<{ t: number }> = ({ t }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, 1080, 1920);
    const sway = Math.sin(t * 2.1) * 5;
    g.lineJoin = "round"; g.lineCap = "round";
    // a limb = one black line, slightly thicker nearer the camera (tapered polyline along a quadratic curve)
    const limb = (a: [number, number], c: [number, number], b: [number, number], w0: number, w1: number) => {
      const N = 24; let px = a[0], py = a[1];
      for (let i = 1; i <= N; i++) { const t2 = i / N, u = 1 - t2;
        const x = u * u * a[0] + 2 * u * t2 * c[0] + t2 * t2 * b[0], y = u * u * a[1] + 2 * u * t2 * c[1] + t2 * t2 * b[1];
        g.strokeStyle = INKC; g.lineWidth = w0 + (w1 - w0) * t2; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y; }
    };
    const hand = (x: number, y: number, r: number) => {
      const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.2, x, y, r * 1.05); gr.addColorStop(0, MILKC); gr.addColorStop(0.75, MILKC); gr.addColorStop(1, "#e6e0ec");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = INKC; g.lineWidth = r * 0.36; g.stroke();
    };
    // ---- left: holds the fan of cards, the round hand pinches the bottom corner ----
    const P: [number, number] = [430 + sway, 1500];
    limb([170, 1960], [250, 1700], [P[0] - 8, P[1] + 30], 30, 20);
    const fan = [["J", "♥", true], ["9", "♠", false], ["A", "♣", false], ["4", "♦", true], ["A", "♠", false]] as [string, string, boolean][];
    fan.forEach(([r, s, red], i) => {
      g.save(); g.translate(P[0], P[1]); g.rotate(-0.42 + i * 0.19);
      g.fillStyle = "#fbf8f0"; g.strokeStyle = INKC; g.lineWidth = 8; g.beginPath(); g.roundRect(-66, -300, 132, 196, 14); g.fill(); g.stroke();
      g.fillStyle = red ? "#d42a35" : "#151515"; g.textAlign = "center";
      g.font = "900 46px 'Arial Black', sans-serif"; g.fillText(r, -36, -250); g.font = "900 36px 'Arial Black', sans-serif"; g.fillText(s, -36, -212);
      g.restore();
    });
    hand(P[0] + 4, P[1] - 92, 46);
    // ---- right: resting on the crate edge ----
    limb([930, 1960], [900, 1760], [800, 1640], 30, 20);
    hand(792, 1630, 46);
  }, [t]);
  return <canvas ref={ref} width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920 }} />;
};

export const UsaTent: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const T = useTextures();
  if (!T) return null;
  return (
    <AbsoluteFill style={{ background: "#1a1008" }}>
      <ThreeCanvas width={2160} height={3840} style={{ position: "absolute", left: 0, top: 0, transform: "scale(0.5)", transformOrigin: "0 0" }} gl={{ antialias: false, toneMapping: THREE.NoToneMapping }} camera={{ fov: 66, near: 0.02, far: 150 }}>
        <Scene T={T} t={t} />
      </ThreeCanvas>
      {/* lantern glow + soft vignette (POV) */}
      <AbsoluteFill style={{ mixBlendMode: "screen", background: "radial-gradient(circle at 335px 445px, rgba(255,200,110,0.85) 0px, rgba(255,160,70,0.35) 90px, rgba(255,130,50,0.12) 300px, rgba(0,0,0,0) 620px)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,8,0,0.3) 100%)" }} />
      <PovHands t={t} />
    </AbsoluteFill>
  );
};
