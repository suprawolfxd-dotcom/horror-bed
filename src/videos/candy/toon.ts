// Our own flat 2D cartoon cast (riflemen, officer, townsfolk, kid, parent) + 2D effects, drawn on a canvas.
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.96, 0.86, 0.84]; // measured shadow/lit ratio on skin heads
const SH_PALE: C3 = [0.8, 0.79, 0.9]; // milk-white heads: lavender shadow
const skinSh = (c: string): C3 => { const n = parseInt(c.slice(1), 16); return ((n >> 16) + ((n >> 8) & 255) + (n & 255)) / 765 > 0.93 ? SH_PALE : SH_SKIN; };
export const MILK = "#fdfaf6";
const SH_CLOTH: C3 = [0.64, 0.66, 0.74]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];

export type Build = "adult" | "stout" | "kid" | "tall" | "slim";
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string;
  build?: Build;
  /** Pisa cast: white cross on the tunic (soldiers), spear instead of a rifle, hi-vis band colour (engineers) */
  cross?: string; spear?: boolean; vest?: string;
  /** kick gag cast: round glasses (frame colour), hair bun, rosy cheeks, pearl necklace, knitted shawl, sweatband */
  glasses?: string; bun?: string; blush?: boolean; necklace?: string; shawl?: string; headband?: string;
  /** robber's eye mask (band colour): a band across the eyes with white eye holes and pupils */
  mask?: string;
  /** Chosin winter cast: frost on brows + a cold red nose; a star on the cap (the general) */
  frost?: boolean; star?: boolean;
  /** proper limbs (2026-11-10): sleeve- and trouser-coloured arms / legs with an ink rim, round skin hands with an outline, bigger shoes */
  bold?: boolean;
  /** head silhouette (default "round") */
  shape?: HeadShape;
  /** long robe to the floor (seated: drapes over the knees to a trimmed hem), fur collar colour, pointed beard colour, trim colour */
  robe?: string; collar?: string; beard?: string; trim?: string;
  /** army cast: camo blob colours on the jacket, plate-carrier vest colour (pouches + radio), dog tags */
  camo?: string[]; plate?: string; radio?: boolean; tags?: boolean;
};
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const RIFLEMAN: Outfit = { jacket: "#357650", pants: "#3d4440", boots: INK, hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true };
export const OFFICER: Outfit = { ...RIFLEMAN, hat: "shako_tall", buttons: "#e8c45a", sash: "#c0353a", sword: true, moustache: "#4a3020", rifle: false, belt: null, build: "stout" };
export const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid" };
export const PARENT: Outfit = { jacket: "#7b5ac9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a" };
export const SKINS = [SKIN, "#f5c9a0", "#ecd0b6", "#c99067"];

export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { ...RIFLEMAN, skin: SKINS[v % 4] };
  if (v % 4 === 1) o.moustache = "#4a3426";
  if (v % 4 === 3) o.moustache = "#2a201a";
  return { ...o, ...extra };
};

// ---- Pisa cast (our own designs): 1170s stone builders, Pisan militia, 1990s engineers, today's tourists ----
export const builder = (v = 0): Outfit => {
  const tunic = ["#9a6a3f", "#c08a4a", "#7d8a5a", "#b4583e", "#8a7a66"][v % 5];
  return { jacket: tunic, pants: ["#5a4636", "#4a4f3a", "#6a4a3a"][v % 3], boots: "#4a3426", skin: SKINS[v % 4], hat: v % 3 === 2 ? "hair" : "hood",
    cap: ["#e6d8b8", "#d9c49a", "#cdb48a"][v % 3], hair: "#5a3b2a", belt: "#5a3b2a", buttons: shade(tunic, 0.8), moustache: v % 4 === 1 ? "#4a3426" : undefined };
};
export const pisanSoldier = (v = 0): Outfit => ({
  jacket: "#c23a34", pants: "#4a3f3a", boots: "#3a2e28", skin: SKINS[v % 4], hat: "helmet", cross: "#f4efe4", spear: true, buttons: "#c23a34",
  moustache: v % 3 === 1 ? "#3a2a20" : undefined,
});
export const engineer = (v = 0): Outfit => ({
  jacket: "#f07a1e", pants: "#2f3a52", boots: "#3a2e28", skin: SKINS[(v + 1) % 4], hat: "hardhat", cap: v % 2 ? "#f4f2ea" : "#f2c230", vest: "#e9ecef",
  buttons: "#f07a1e", moustache: v % 3 === 2 ? "#3a2a20" : undefined,
});
export const tourist = (v = 0): Outfit => {
  const tee = ["#2fa7c9", "#f05a7e", "#f2b82e", "#5fbf6a", "#8a6ad9", "#f0763a"][v % 6];
  const o: Outfit = { jacket: tee, pants: ["#3b5b9a", "#e8dcc0", "#3b3f52"][v % 3], boots: "#f4f1ea", skin: SKINS[v % 4], buttons: tee };
  return v % 3 === 0 ? { ...o, hat: "sunhat", cap: "#f0dca0" } : v % 3 === 1 ? { ...o, hat: "cap", cap: ["#e2453c", "#2f5f9a"][v % 2] } : { ...o, hat: "hair", hair: ["#5a3b2a", "#2a201a", "#c98a3a"][v % 3] };
};

// ---- Egg War cast (our own designs): Gold Rush miners, egg collectors, company guards, rival raiders, an official ----
const SHIRTS = ["#c0453a", "#3f6fb5", "#5d7a3a", "#b5653f", "#8c3b4a", "#2f5f6a"];
export const miner = (v = 0): Outfit => ({
  jacket: SHIRTS[v % 6], pants: ["#3b4f7a", "#6a5040", "#4a4f3a"][v % 3], boots: "#4a3426", skin: SKINS[v % 4], belt: "#5a3b2a", buttons: shade(SHIRTS[v % 6], 0.75),
  hat: v % 3 === 1 ? "cap" : "sunhat", cap: v % 3 === 1 ? "#6a5040" : ["#9a7a52", "#7d5f3f", "#b08a5a"][v % 3], moustache: v % 2 ? ["#4a3426", "#2a201a", "#8a5a30"][v % 3] : undefined,
});
export const egger = (v = 0): Outfit => ({
  jacket: ["#d9c49a", "#9a6a3f", "#7d8a5a", "#c08a4a"][v % 4], pants: ["#3b4f7a", "#5a4636"][v % 2], boots: "#3a2e28", skin: SKINS[(v + 1) % 4], belt: "#5a3b2a",
  hat: "cap", cap: ["#3a4a66", "#7a3a34", "#4a4f3a"][v % 3], buttons: "#5a4636", moustache: v % 3 === 0 ? "#3a2a20" : undefined,
});
export const guard = (v = 0): Outfit => ({
  jacket: ["#3a4a6a", "#4a3f52", "#3d5a4a"][v % 3], pants: "#2f3440", boots: INK, skin: SKINS[v % 4], hat: "sunhat", cap: ["#5a4636", "#3a3a3a", "#6a5040"][v % 3],
  belt: "#d9c49a", buttons: "#d9c49a", rifle: true, moustache: v % 2 ? "#2a201a" : undefined,
});
export const raider = (v = 0): Outfit => ({
  jacket: ["#8c3b4a", "#b5653f", "#5a5a5a", "#6a4a3a"][v % 4], pants: ["#3b3f52", "#4a3f3a"][v % 2], boots: INK, skin: SKINS[(v + 2) % 4], hat: v % 2 ? "cap" : "sunhat",
  cap: ["#2a2a2a", "#4a3426"][v % 2], buttons: "#2a2a2a", rifle: v % 3 !== 2, moustache: v % 3 === 1 ? "#2a201a" : "#4a3426",
});
export const OFFICIAL: Outfit = { jacket: "#2a3350", pants: "#2a2a34", boots: INK, hat: "tophat", buttons: "#e8c45a", sash: "#c0353a", moustache: "#5a5a5a", build: "stout", skin: SKINS[0] };
export const FARMER: Outfit = { jacket: "#c0453a", pants: "#3b5b9a", boots: "#4a3426", hat: "sunhat", cap: "#e6d29a", buttons: "#f4efe4", skin: SKINS[1] };

export const townsfolk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9"];
  const o: Outfit = { jacket: coats[v % 6], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4] };
  return v % 2 ? { ...o, hat: "bonnet", dress: ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3] } : { ...o, hat: "tophat" };
};

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
    gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
/** head silhouettes: "bun" = wide and squashed with low, full cheeks; "apple" = round crown over a flat, wide jaw;
 *  "block" = a rounded square with flat sides; "egg" = taller, narrowing to the chin; "round" = the old near-circle */
export type HeadShape = "bun" | "apple" | "block" | "egg" | "round" | "pear" | "tall";
const SHAPES: Record<HeadShape, { hw: number; nTop: number; nBot: number; egg: number }> = {
  bun: { hw: 0.8, nTop: 2.5, nBot: 3.0, egg: 0.1 },
  apple: { hw: 0.9, nTop: 2.05, nBot: 3.1, egg: 0.07 },
  block: { hw: 0.97, nTop: 3.2, nBot: 3.4, egg: 0.02 },
  egg: { hw: 1.05, nTop: 2.3, nBot: 2.35, egg: -0.07 },
  round: { hw: 0.94, nTop: 1.75, nBot: 2.3, egg: -0.12 },
  pear: { hw: 1.0, nTop: 2.1, nBot: 2.9, egg: 0.2 },   // narrow crown, heavy jowls
  tall: { hw: 1.2, nTop: 2.6, nBot: 2.6, egg: 0.0 },   // a tall capsule
};
export const headBlob = (seed: number, a = 118, facing = 0, shape: HeadShape = "round"): Blob => {
  const S = SHAPES[shape], wide = shape === "bun" ? 1.08 : shape === "egg" ? 0.94 : shape === "tall" ? 0.86 : 1;
  return {
    a: a * wide, b: a * wide * (S.hw + 0.05 * (rnd(seed, 1) - 0.5)),
    nTop: S.nTop + 0.25 * (rnd(seed, 2) - 0.5), nBot: S.nBot + 0.25 * (rnd(seed, 3) - 0.5),
    egg: S.egg + 0.04 * (rnd(seed, 4) - 0.5),
    asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
    rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: shape === "round" ? 0.008 : 0.016, seed, // a wobblier, hand-drawn contour
  };
};

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick"
  // +16 (2026-11-10): the full acting set, 30 faces
  | "angry" | "furious" | "scared" | "terrified" | "smug" | "bored" | "sleepy" | "suspicious" | "confused" | "sad" | "cry" | "proud" | "disgust" | "wink" | "awe" | "panic"
  // the burglar: watchful half-lidded eyes looking sideways, low determined brows, a tight shut mouth
  | "sneaky";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick" | "shout" | "pout";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK }> = {
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
  angry: { eye: ["lid", "lid"], brow: [7, -4], mouth: "teeth" },
  furious: { eye: ["slit", "slit"], brow: [9, -6], mouth: "shout" },
  scared: { eye: ["shock", "shock"], brow: [-6, 3], mouth: "wave" },
  terrified: { eye: ["shock", "shock"], brow: [-8, -2], mouth: "shout" },
  smug: { eye: ["slit", "lid"], brow: [1, -5], mouth: "smirk" },
  bored: { eye: ["slit", "slit"], brow: [0, 0], mouth: "dash" },
  sleepy: { eye: ["dash", "dash"], brow: [1, 2], mouth: "o" },
  suspicious: { eye: ["slit", "slit"], brow: [4, -1], mouth: "pout" },
  confused: { eye: ["dot", "small"], brow: [-5, 3], mouth: "wave" },
  sad: { eye: ["lid", "lid"], brow: [-5, 4], mouth: "frown" },
  cry: { eye: ["squeeze", "squeeze"], brow: [-6, 4], mouth: "shout" },
  proud: { eye: ["happy", "happy"], brow: [-1, -4], mouth: "smirk" },
  disgust: { eye: ["slit", "lid"], brow: [4, 1], mouth: "wave" },
  wink: { eye: ["dash", "dot"], brow: [-1, -4], mouth: "grin" },
  awe: { eye: ["shock", "shock"], brow: [-6, -6], mouth: "o" },
  panic: { eye: ["shock", "shock"], brow: [-7, 4], mouth: "teeth" },
  sneaky: { eye: ["lid", "lid"], brow: [6, -3], mouth: "dash" },
};
export const EXPRS = Object.keys(FACE) as Expr[];
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
const eyeKind = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, skin: string) => {
  const lx = x + look * 3 * u, lw = 3.8 * u;
  switch (kind) {
    case "dot": p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0); break;
    case "small": p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey], [x + 9 * u, ey]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "shock": case "shockHalf":
      p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
      if (kind === "shockHalf") { p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360); p.stroke([[x - 11 * u, ey], [x + 11 * u, ey]], 2.6 * u); }
      break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
    case "shout": // wide-open yell: teeth along the top, tongue at the bottom
      p.ell(mx, my + 3 * u, 13 * u * k, 12 * u, MOUTH, 0);
      p.clip([[mx - 14 * u, my - 10 * u], [mx + 14 * u, my - 10 * u], [mx + 14 * u, my - 4 * u], [mx - 14 * u, my - 4 * u]], () => p.ell(mx, my + 3 * u, 13 * u * k, 12 * u, WHITE, 0));
      p.ell(mx + 2 * u, my + 10 * u, 6 * u * k, 3.5 * u, TONGUE, 0); p.ell(mx, my + 3 * u, 13 * u * k, 12 * u, null, 3.2 * u); break;
    case "pout": p.arc(mx, my + 2 * u, 4.5 * u * k, 3 * u, 200, 340, mw); break;
  }
};

/** face v2 (front / 3-4). u = 1 % of the head path width W. Eyes 26u apart on the centre line, brows 20u up, mouth 20u
 *  down, everything slid toward the facing side. No blush, no catchlights. */
const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false) => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
  const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
    eye(p, kind, x, ey, u, side, look, skin);
    const [dI, dO] = F.brow, by = ey - (brim ? 17 : 20) * u;
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
    else taper(p, [x - side * 8.5 * u, by + dI * u], [x + side * 8.5 * u, by + dO * u], 5 * u, 2.5 * u);
  }
  const mx = cx + 8 * u * facing, my = cy + 20 * u;
  mouth(p, F.mouth, mx, my, u);
  if (moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 12.5 * u], [mx + s * (stout ? 19 : 15) * u, cy + (stout ? 10.5 : 15) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
  // acting marks of the extended set: sweat, tears, an anger vein, fear lines
  if (expr === "scared" || expr === "panic" || expr === "terrified") for (const [dx, dy] of [[40, -22], [-38, -6]] as const) p.ell(cx + dx * u, cy + dy * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
  if (expr === "cry") for (const side of [-1, 1]) { const x = fx + side * ex; p.stroke([[x, cy + 6 * u], [x + side * u, cy + 16 * u], [x + side * 2 * u, cy + 30 * u]], 4.5 * u, "#9fd4ff"); }
  if (expr === "angry" || expr === "furious") { const vx = cx - 30 * u * (facing || 1), vy = cy - 34 * u; for (const [a, b] of [[[-5, -2], [-1, -1]], [[1, -1], [5, -2]], [[-5, 2], [-1, 1]], [[1, 1], [5, 2]]] as const) p.stroke([[vx + a[0] * u, vy + a[1] * 2 * u], [vx + b[0] * u, vy + b[1] * 2 * u]], 2.6 * u, "#d6303a"); }
  if (expr === "terrified" || expr === "scared") for (let k = -1; k <= 1; k++) p.stroke([[cx + k * 9 * u, cy - 44 * u], [cx + k * 9 * u, cy - 33 * u + Math.abs(k) * 3 * u]], 2 * u, "#8aa0d8");
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge; no skin bump nose, no ear */
const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false) => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey, u, 1, 0.6, skin);
  const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
  if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
  else taper(p, [ex + 8 * u, by + dI * u], [ex - 7 * u, by - u + dO * u], 5 * u, 2.5 * u);
  p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47.5 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u);
  mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
  if (moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + (stout ? 11.5 : 16) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

/** face extras drawn over the face (front or profile): rosy cheeks, round glasses, a sweatband */
const extras = (p: Pen, o: Outfit, cx: number, hc: number, W: number, facing: number, side: boolean) => {
  const u = W / 100;
  if (o.blush) for (const s of side ? [1] : [-1, 1]) p.ell(cx + (side ? 20 : 7 * facing + s * 22) * u, hc + 11 * u, 7 * u, 4.5 * u, "rgba(240,120,130,0.45)", 0);
  if (o.headband) { p.band([[cx - 47 * u, hc - 26 * u], [cx + 47 * u, hc - 30 * u]], o.headband, 7 * u, 1.4 * u); }
  if (o.frost) {
    const nx = cx + (side ? 46 : 7 * facing) * u, ny = hc + (side ? 8 : 8) * u;
    p.ell(nx, ny, (side ? 5 : 7) * u, (side ? 5 : 6) * u, "#e8606a", 0);
    for (const s of side ? [1] : [-1, 1]) for (let k = 0; k < 4; k++) p.ell(cx + (side ? 27 : 7 * facing + s * 13) * u - 6 * u + k * 4 * u, hc - 21 * u - (k % 2) * 2 * u, 2.2 * u, 1.6 * u, "#ffffff", 0);
  }
  if (o.mask) {
    const xs = side ? [cx + 27 * u] : [cx + 7 * u * facing - 15 * u, cx + 7 * u * facing + 15 * u];
    p.band(side ? [[cx - 46 * u, hc - 3 * u], [cx + 47 * u, hc - 1 * u]] : [[cx - 49 * u, hc - 2 * u], [cx + 49 * u, hc - 4 * u]], o.mask, 21 * u, 1.6 * u);
    if (!side) for (const s of [-1, 1]) p.band([[cx + s * 49 * u, hc - 3 * u], [cx + s * 60 * u, hc + 9 * u]], o.mask, 5 * u, 1.2 * u, "round"); // knot tails
    for (const x of xs) { p.ell(x, hc - 2 * u, 8.5 * u, 6.5 * u, "#fdfaf6", 1.6 * u); p.ell(x + 2 * u * facing, hc - 2 * u, 3.2 * u, 3.8 * u, INK, 0); }
  }
  if (o.star) p.poly(Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 4 * u : 9 * u, a = rad(k * 36 - 90); return [cx + r * Math.cos(a), hc - 40 * u + r * Math.sin(a)] as P2; }), "#f2c230", 1.4 * u);
  if (o.glasses) {
    const xs = side ? [cx + 27 * u] : [cx + 7 * u * facing - 13 * u, cx + 7 * u * facing + 13 * u];
    for (const x of xs) p.ell(x, hc, 11 * u, 10 * u, "rgba(220,240,255,0.25)", 2.6 * u);
    if (!side) p.arc(cx + 7 * u * facing, hc - 1 * u, 3 * u, 2 * u, 200, 340, 2.2 * u);
    p.stroke(side ? [[cx + 16 * u, hc - 2 * u], [cx - 10 * u, hc - 4 * u]] : [[xs[0] - 11 * u, hc - 2 * u], [xs[0] - 20 * u, hc - 5 * u]], 2.2 * u, o.glasses);
  }
};

// ---------------- hats ----------------
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
/** parts of a hat that sit behind the head (bonnet) */
const hatBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean) => {
  if (o.hat !== "bonnet") return;
  const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, { ...H, a: H.a * 1.17, b: H.b * 1.13, asym: 0, egg: 0.04, seed: H.seed + 3 });
  p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
  p.inkRing(bb, ow * 0.85, thick);
};

const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5)); // tilt with the head, +-2 deg extra
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "combat") {
    // modern combat helmet: deep rounded shell low over the brow, cut higher at the ears, cloth cover with
    // flat blotches, a band with a rear light, NVG shroud on the front, chin straps
    const col = o.cap ?? "#6b6f4a", deg = (a * 180) / Math.PI, yb = crown + 0.36 * HH, dw = 0.56 * W, dh = 0.42 * HH;
    const sh: P2[] = [];
    for (let i = 0; i <= 28; i++) { const t = Math.PI * (i / 28); sh.push([cx - dw * Math.cos(t), yb - dh * Math.sin(t) ** 0.75]); }
    sh.push([cx + dw * 0.98, yb + 0.06 * HH], [cx + dw * 0.8, yb + 0.03 * HH]); sh.unshift([cx - dw * 0.8, yb + 0.03 * HH], [cx - dw * 0.98, yb + 0.06 * HH]);
    const D = R(sh);
    for (const sd of [-1, 1]) p.stroke(R([[cx + sd * dw * 0.88, yb + 0.04 * HH], [cx + sd * 0.42 * W, hc + 0.42 * H.b]]), 2.6 * u, "#3a3a2c"); // chin straps
    p.shadedFill(D, col, mul(col, SH_FELT), light, dw, 0.4);
    p.clip(D, () => {
      for (let k = 0; k < 9; k++) p.ell(...R([[cx + (rnd(seed, 200 + k) * 2 - 1) * dw, yb - rnd(seed, 220 + k) * dh]])[0], (7 + 6 * rnd(seed, 240 + k)) * u, (4 + 3 * rnd(seed, 260 + k)) * u, k % 2 ? shade(col, 0.78) : mix(col, "#c8b88a", 0.35), 0, 0, 360, deg + rnd(seed, 280 + k) * 120);
      p.band(R([[cx - dw - 4 * u, yb - 0.17 * HH], [cx + dw + 4 * u, yb - 0.17 * HH]]), "#3e4030", 0.06 * HH, 0.8 * u);
    });
    p.poly(D, null, ow);
    const [nx, ny] = R([[cx + 2 * u * facing, yb - 0.3 * HH]])[0];
    p.poly(rrect(nx - 8 * u, ny - 5 * u, nx + 8 * u, ny + 6 * u, 2 * u), "#2b2d30", 2 * u); // NVG shroud
    p.dot(nx, ny + 0.5 * u, 2 * u, "#8a8f96");
  } else if (o.hat === "helmet" || o.hat === "hardhat" || o.hat === "sunhat") {
    // dome over the crown + a brim: kettle helmet (grey iron, wide flat brim), hard hat (narrow peak), straw sun hat
    const col = o.hat === "helmet" ? "#9aa0a8" : o.cap ?? "#f2c230", deg = (a * 180) / Math.PI;
    const yb = crown + (o.hat === "sunhat" ? 0.24 : 0.28) * HH, dw = (o.hat === "sunhat" ? 0.5 : 0.53) * W, dh = (o.hat === "hardhat" ? 0.36 : 0.32) * HH;
    const dome: P2[] = [];
    for (let i = 0; i <= 24; i++) { const t = Math.PI * (i / 24); dome.push([cx - dw * Math.cos(t), yb - dh * Math.sin(t) ** 0.8]); }
    const D = R(dome);
    p.shadedFill(D, col, mul(col, SH_FELT), light, dw, 0.4);
    if (o.hat === "hardhat") p.clip(D, () => p.band(R([[cx, yb - dh - 4 * u], [cx, yb + 2 * u]]), shade(col, 0.88), 0.12 * W, 0.8 * u));
    if (o.hat === "sunhat") p.clip(D, () => p.band(R([[cx - dw - 4 * u, yb - 0.08 * HH], [cx + dw + 4 * u, yb - 0.08 * HH]]), "#c0533e", 0.08 * HH, 0.8 * u));
    p.poly(D, null, ow);
    const bw = o.hat === "helmet" ? 0.78 * W : o.hat === "sunhat" ? 0.86 * W : 0.6 * W, [bx, by] = R([[cx + (o.hat === "hardhat" ? 4 * u * (facing || 1) : 0), yb]])[0];
    p.ell(bx, by, bw, (o.hat === "hardhat" ? 0.04 : 0.055) * HH, o.hat === "helmet" ? "#8a9098" : shade(col, 0.92), ow, 0, 360, deg);
  } else if (o.hat === "cap" || o.hat === "hair" || o.hat === "hood" || o.hat === "beanie") {
    const cut = crown + (o.hat === "hair" ? 0.42 : o.hat === "hood" ? 0.36 : o.hat === "beanie" ? 0.27 : 0.3) * HH;
    const keep = (x: number, y: number) => y < cut || (side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (o.hat === "hair") { // scalloped lower edge
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "hair" ? o.hair! : o.cap!;
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    p.poly(arc, null, ow);
    if (o.hat === "hair") {
      const s = side ? -1 : facing || 1;
      p.stroke([[cx + s * 10 * u, cut - 30 * u], [cx + s * 2 * u, cut - 12 * u]], 1.2 * u);
    }
    if (o.hat === "beanie") { // knitted watch cap: a folded cuff band with ribbing, no brim (so nothing reads as hair)
      const cuffY = cut - 0.075 * HH;
      p.clip(arc, () => {
        p.band(R([[cx - 0.7 * W, cuffY], [cx + 0.7 * W, cuffY]]), shade(col, 1.18), 0.13 * HH, 1.4 * u);
        for (let k = -9; k <= 9; k++) p.stroke(R([[cx + k * 7 * u, cuffY - 0.055 * HH], [cx + k * 7 * u, cuffY + 0.055 * HH]]), 1.1 * u, shade(col, 0.82));
        for (let k = -6; k <= 6; k++) p.stroke(R([[cx + k * 10 * u, cuffY - 0.1 * HH], [cx + k * 9 * u, crown - 0.02 * HH]]), 0.9 * u, shade(col, 0.88));
      });
      p.poly(arc, null, ow);
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
      }
    }
  } else if (o.hat === "chef") { // white chef's toque (baker): puffy top on a short ribbed band
    const yb = crown + 0.22 * HH, col = "#fbfbf6", deg = (a * 180) / Math.PI;
    p.band(R([[cx - 0.3 * W, yb], [cx + 0.3 * W, yb]]), "#e9e7df", 0.13 * HH, 0.8 * u);
    const [lx, ly] = R([[cx - 0.2 * W, yb - 0.5 * HH]])[0], [mx, my] = R([[cx + 0.16 * W, yb - 0.55 * HH]])[0], [tx, ty] = R([[cx, yb - 0.78 * HH]])[0];
    p.ell(lx, ly, 0.2 * W, 0.22 * HH, col, ow, 0, 360, deg);
    p.ell(mx, my, 0.2 * W, 0.22 * HH, col, ow, 0, 360, deg);
    p.ell(tx, ty, 0.24 * W, 0.2 * HH, col, ow, 0, 360, deg);
    p.ell(cx, yb - 0.4 * HH, 0.3 * W, 0.16 * HH, col, ow, 0, 360, deg);
  } else if (o.hat === "tophat") {
    const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "crown") { // gold crown: band + five points, jewels (emperor)
    const yb = crown + 0.2 * HH, wb = 0.36 * W, ht = 0.34 * HH, col = o.cap ?? "#f0b429", pts: P2[] = [...sag(yb, wb).reverse()];
    for (let i = 0; i <= 10; i++) pts.push([cx - wb * 1.04 + (i / 10) * wb * 2.08, yb - (i % 2 ? 0.42 : 1) * ht - (i === 5 ? 0.18 * ht : 0)]);
    const body = R(pts);
    p.shadedFill(body, col, mul(col, [0.74, 0.6, 0.5]), light, wb, 0.4); p.poly(body, null, ow);
    p.clip(body, () => p.band(R([[cx - wb - 4 * u, yb - 0.07 * HH], [cx + wb + 4 * u, yb - 0.07 * HH]]), "#c0353a", 0.06 * HH, 0.8 * u));
    for (const [k, c] of [[-0.62, "#3fa7ff"], [0, "#e0364a"], [0.62, "#3fd08a"]] as const) { const [jx, jy] = R([[cx + k * wb, yb - 0.07 * HH]])[0]; p.ell(jx, jy, 3.4 * u, 3.4 * u, c, 1.4 * u); }
    for (let i = 0; i <= 10; i += 2) { const [jx, jy] = R([[cx - wb * 1.04 + (i / 10) * wb * 2.08, yb - ht - (i === 4 || i === 6 ? 0 : 0) - 2 * u - (i === 5 ? 0.18 * ht : 0)]])[0]; p.ell(jx, jy, 2.6 * u, 2.6 * u, "#fff3c4", 1.3 * u); }
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : 0), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | ["hammer", number] | "stone" | "camera" | "push" | "basket" | "hold";

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 },
  stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 },
  tall: { a: 100, torso: 1.5, legs: 1.7, tw: 0.98 }, // smaller head on a long body: an adult, regal figure
  slim: { a: 112, torso: 1.25, legs: 1.55, tw: 0.62 }, // a lean, wiry figure (the burglar)
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
};

const footStroke = (p: Pen, a: P2, b: P2, w: number, col: string) => {
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};

export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H = headBlob(seed, Bd.a, facing, o.shape), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  // body bob 5 % (march) / 3 % (stroll) of the height, lowest at contact (phase 0 and 0.5)
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - (o.robe ? 1.12 : 0.2) * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u;
  const legCol = mix(o.pants, INK, 0.55), armCol = mix(o.jacket, INK, 0.5), footCol = o.boots;
  const bold = !!o.bold, legW = 5.8 * u, footW = (bold ? 6.6 : 7.5) * u;
  const limbS = (pts: P2[], w: number, col: string, c2: string, cloth = false) => { if (bold && cloth) { p.stroke(pts, w * 2.05, INK); p.stroke(pts, w * 1.45, c2); } else if (bold) p.stroke(pts, w * 0.9, INK); else p.stroke(pts, w, col); };
  const handAt = (x: number, y: number) => { if (bold) p.ell(x, y, 6.2 * u, 6.2 * u, skin, 2.4 * u); else p.dot(x, y, 5.5 * u); };
  // ---- legs + feet (not rotated) ----
  p.rot = null;
  if (mode === "sit" && o.robe) {
    // shoes peek out under the hem (the robe is drawn after the torso, see below)
    for (const side of [-1, 1]) p.ell(300 + side * 0.24 * W, sole - 3 * u, 11 * u, 6 * u, o.boots, 2.8 * u);
  } else if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 15 * u, hipY], k: P2 = [300 + side * 36 * u, hipY + 0.2 * HH], f: P2 = [300 + side * 44 * u, sole - 8 * u];
      limbS(curve(h, k, f), legW, legCol, o.pants);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 12 * u, f[1] - 5 * u], footW, footCol);
    }
  } else if (mode === "fall") {
    const legs: [P2, P2, P2][] = [
      [[300 - 15 * u, hipY], [300 - 46 * u, hipY + 0.5 * HH], [300 - 70 * u, hipY + 0.72 * HH]],
      [[300 + 15 * u, hipY], [300 + 50 * u, hipY + 0.45 * HH], [300 + 76 * u, hipY + 0.22 * HH]],
    ];
    legs.forEach(([h, k, f], i) => {
      limbS(curve(h, k, f), legW, legCol, o.pants);
      footStroke(p, f, [f[0] + (i ? 14 : -14) * u, f[1] + (i ? -6 : 4) * u], footW, footCol);
    });
  } else if (o.dress) {
    for (const side of [-1, 1]) {
      const fx = 300 + side * 12 * u, fy = sole - 4 * u;
      limbS([[fx, sole - 0.4 * HH], [fx + side * u, fy]], legW, legCol, o.pants);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + u], footW, footCol);
    }
  } else {
    const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
      const k: P2 = [(hx + fx) / 2 + side * (1.5 * u + up * 0.16), (hipY + fy) / 2 - up * 0.08];
      limbS(curve([hx, hipY], k, [fx, fy]), legW, legCol, o.pants);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u], footW, footCol);
    }
  }
  // ---- upper body: rotates about the hips (tilt + a small weight-shift sway on every step) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const dress = !!o.dress && mode !== "sit" && mode !== "fall";
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: o.build === "stout" ? 0.17 : 0.12,
    asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const sh = (side: number): P2 => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
    const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return [S, [ex, S[1] + 0.48 * HH], [hx, chin + 1.04 * HH - Math.abs(fwd) * 9 * u]];
  };
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  // rifle at the order: butt by the right hip, held by the hanging right hand, muzzle past the crown
  const R0: P2 = [300 + 47 * u, torsoBot + 0.12 * HH], R1: P2 = [300 + 64 * u, crown - 0.32 * HH];
  const rifle = !!(o.rifle || o.spear) && (mode === "march" || mode === "stand" || mode === "stroll");
  const both = prop === "stone" || prop === "camera" || prop === "push" || prop === "basket" || prop === "hold"; // two-handed props
  type Arm = { pts: [P2, P2, P2]; front: boolean; finger?: boolean };
  const arms: Arm[] = [];
  if (mode === "sit") for (const side of [-1, 1]) {
    // seated: hands on the armrests; `wave` (0..1) throws the right arm out to POINT / command, a negative wave slaps both arms up (laugh / shock)
    if (o.robe) {
      // regal: forearms along the armrests, hands gripping their ends; `wave` 0..1 swings the right arm up STRAIGHT with a pointing finger
      // (0 = arm on the rest); a negative wave throws both arms up (laugh / shock)
      const S = sh(side), rest: [P2, P2, P2] = [S, [tcx + side * (1.12 * T.a + 20 * u), S[1] + 0.36 * HH], [tcx + side * (1.16 * T.a + 44 * u), S[1] + 0.5 * HH]];
      if (wave !== undefined && wave < 0) arms.push({ pts: [S, [tcx + side * (1.2 * T.a + 22 * u), S[1] - 0.05 * HH], [tcx + side * (1.2 * T.a + 36 * u), S[1] - (0.3 - 0.3 * wave) * HH]], front: false });
      else if (wave !== undefined && side === 1) {
        const E: P2 = [tcx + 1.16 * T.a + 62 * u, S[1] + (0.5 - 0.56 * wave) * HH];
        arms.push({ pts: [S, wave > 0.5 ? [(S[0] + E[0]) / 2, (S[1] + E[1]) / 2] : lerp2(rest[1], [(S[0] + E[0]) / 2, (S[1] + E[1]) / 2], wave * 2), E], front: false, finger: wave > 0.35 });
      } else arms.push({ pts: rest, front: false });
      continue;
    }
    if (wave !== undefined && wave < 0) arms.push({ pts: [sh(side), [tcx + side * (1.2 * T.a + 12 * u), sh(side)[1] - 0.1 * HH], [tcx + side * (1.25 * T.a + 20 * u), sh(side)[1] - (0.3 - 0.25 * wave) * HH]], front: false });
    else if (wave !== undefined && side === 1) arms.push({ pts: [sh(1), [tcx + 1.25 * T.a + 16 * u, sh(1)[1] + (0.12 - 0.2 * wave) * HH], [tcx + 1.45 * T.a + 40 * u, sh(1)[1] + (0.05 - 0.32 * wave) * HH]], front: false });
    else arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false });
  }
  else if (mode === "fall") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.15 * T.a + 12 * u), sh(side)[1] - 0.25 * HH], [tcx + side * (1.3 * T.a + 24 * u), sh(side)[1] - 0.68 * HH]], front: false });
  else if (both) {
    for (const side of [-1, 1]) {
      const S = sh(side);
      if (prop === "stone" || prop === "basket" || prop === "hold") // block / basket / anything held at the belly
        arms.push({ pts: [S, [tcx + side * (1.05 * T.a + 2 * u), S[1] + 0.42 * HH], [tcx + side * 0.42 * T.a, S[1] + 0.62 * HH]], front: true });
      else if (prop === "camera") // camera held up at the chin
        arms.push({ pts: [S, [tcx + side * (1.1 * T.a + 4 * u), S[1] + 0.3 * HH], [tcx + side * 0.3 * T.a, S[1] - 0.08 * HH]], front: true });
      else // "push": both palms up and out to the left, propping up something tall
        arms.push({ pts: [S, [tcx - 1.25 * T.a - 8 * u + side * 6 * u, S[1] - 0.25 * HH], [tcx - 1.5 * T.a - 22 * u + side * 4 * u, S[1] - 0.62 * HH - side * 6 * u]], front: false });
    }
  } else {
    arms.push({ pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw), front: false });
    if (rifle) {
      const G = lerp2(R0, R1, 0.1);
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G], front: false });
    } else if (wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.1 * T.a + 10 * u + 3 * u * wave, S[1] - 0.22 * HH], [tcx + 1.18 * T.a + 16 * u + 12 * u * wave, S[1] - 0.6 * HH]], front: false });
    } else if (prop === "icecream") {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]], front: true });
    } else if (Array.isArray(prop)) {
      const S = sh(1), k = clamp(prop[1], 0, 1);
      const E = lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k);
      const Hd = lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else arms.push({ pts: hang(1, sw), front: false });
  }
  const drawArm = (a: Arm) => {
    limbS(curve(a.pts[0], a.pts[1], a.pts[2]), (o.robe ? 8.2 : 5.2) * u, armCol, shade(o.jacket, 0.9), !!o.robe);
    if (o.robe && bold) { const [hx, hy] = a.pts[2], [kx, ky] = a.pts[1], l = Math.hypot(hx - kx, hy - ky) || 1, dx = (hx - kx) / l, dy = (hy - ky) / l; // cuff
      p.stroke([[hx - dx * 13 * u, hy - dy * 13 * u], [hx - dx * 5 * u, hy - dy * 5 * u]], 19 * u, INK); p.stroke([[hx - dx * 12 * u, hy - dy * 12 * u], [hx - dx * 6 * u, hy - dy * 6 * u]], 15.5 * u, o.trim ?? "#f0b429"); }
    if (a.finger) { const [hx, hy] = a.pts[2], [kx, ky] = a.pts[1], l = Math.hypot(hx - kx, hy - ky) || 1, dx = (hx - kx) / l, dy = (hy - ky) / l;
      p.stroke([[hx + dx * 4 * u, hy + dy * 4 * u], [hx + dx * 17 * u, hy + dy * 17 * u]], 7.4 * u, INK); p.stroke([[hx + dx * 4 * u, hy + dy * 4 * u], [hx + dx * 16.4 * u, hy + dy * 16.4 * u]], 3.6 * u, skin); }
    handAt(a.pts[2][0], a.pts[2][1]);
  };
  // behind the body: rifle, sword, arms
  if (rifle && o.spear) { // ash-wood spear past the crown with a leaf-shaped iron head
    const S1: P2 = [R1[0] + 4 * u, R1[1] - 0.35 * HH];
    p.band([R0, S1], "#9a6a3f", 4 * u, 1.4 * u, "round");
    p.poly([[S1[0], S1[1] - 30 * u], [S1[0] + 7 * u, S1[1] + 2 * u], [S1[0], S1[1] + 10 * u], [S1[0] - 7 * u, S1[1] + 2 * u]], "#b9bec6", 2 * u);
  } else if (rifle) {
    p.band([R0, R1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(R0, R1, 0.6), R1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (o.sword && mode !== "sit") {
    const s0: P2 = [tcx - 0.75 * T.a, torsoBot - 0.2 * HH];
    p.band([s0, [s0[0] - Math.sin(rad(25)) * 0.8 * HH, s0[1] + Math.cos(rad(25)) * 0.8 * HH]], "#c9ccd2", 3 * u, 1.2 * u, "round");
  }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso / dress: shaded fill -> clothing clipped to it -> thick-thin ink ring
  if (dress) {
    const D: Blob = { a: 0.5 * W * 0.98, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, o.dress!, mul(o.dress!, SH_CLOTH), light);
    p.inkRing(dp, ow, thick);
    const Sw: Blob = { a: 0.37 * W, b: 0.3 * HH, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 8 };
    const sp = blobPts(300, chin + 0.12 * HH, Sw);
    p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.inkRing(sp, ow * 0.9, thick);
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.clip(tp, () => {
      if (o.belt) {
        for (const s of [-1, 1]) p.band([[tcx - s * 0.75 * T.a, chin - 0.05 * HH], [tcx + s * 0.8 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
        const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
        p.poly([[xc - 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc + 3.5 * u], [xc - 3.5 * u, yc + 3.5 * u]], "#d9dde0", 1.5 * u);
      }
      if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
      if (o.vest) for (const yy of [0.42, 0.72]) p.band([[tcx - 1.3 * T.a, chin + yy * HH], [tcx + 1.3 * T.a, chin + yy * HH]], o.vest, 0.07 * HH, 1.2 * u);
      if (o.cross) { // white cross on the tunic
        const yc = chin + 0.5 * HH;
        p.band([[tcx, yc - 0.32 * HH], [tcx, yc + 0.32 * HH]], o.cross, 0.1 * HH, 1.4 * u);
        p.band([[tcx - 0.55 * T.a, yc - 0.06 * HH], [tcx + 0.55 * T.a, yc - 0.06 * HH]], o.cross, 0.1 * HH, 1.4 * u);
      }
      if (o.camo) for (let k = 0; k < 26; k++) { // flat camo blobs (woodland / desert)
        const bx = tcx + (rnd(seed, 40 + k) * 2.4 - 1.2) * T.a, by = chin - 0.1 * HH + rnd(seed, 70 + k) * (torsoBot - chin + 0.2 * HH);
        p.ell(bx, by, (7 + 7 * rnd(seed, 90 + k)) * u, (4 + 4 * rnd(seed, 110 + k)) * u, o.camo[k % o.camo.length], 0, 0, 360, rnd(seed, 130 + k) * 180);
      }
      if (o.plate) { // plate carrier: front panel, 3 mag pouches, shoulder straps, name tape
        const pw = 0.82 * T.a, y0 = chin + 0.1 * HH, y1 = torsoBot - 0.12 * HH;
        for (const sd of [-1, 1]) p.band([[tcx + sd * 0.55 * T.a, chin - 0.2 * HH], [tcx + sd * 0.6 * T.a, y0 + 0.05 * HH]], o.plate, 9 * u, 1.6 * u);
        p.poly(rrect(tcx - pw, y0, tcx + pw, y1, 6 * u), o.plate, 2.4 * u);
        p.stroke([[tcx - pw + 4 * u, y0 + 0.12 * HH], [tcx + pw - 4 * u, y0 + 0.12 * HH]], 1.4 * u, shade(o.plate, 0.75));
        p.poly(rrect(tcx - 0.36 * pw, y0 + 0.03 * HH, tcx + 0.36 * pw, y0 + 0.09 * HH, 1.5 * u), "#e9e2c8", 1.2 * u); // name tape
        const pt = y1 - 0.3 * HH;
        for (const k of [-1, 0, 1]) { const px = tcx + k * 0.6 * pw; p.poly(rrect(px - 0.27 * pw, pt, px + 0.27 * pw, y1 - 2 * u, 3 * u), shade(o.plate, 0.88), 2 * u);
          p.poly(rrect(px - 0.27 * pw, pt, px + 0.27 * pw, pt + 0.07 * HH, 2 * u), shade(o.plate, 1.08), 1.6 * u); }
        if (o.radio) { p.poly(rrect(tcx + 0.55 * pw, y0 + 0.14 * HH, tcx + 0.95 * pw, y0 + 0.42 * HH, 3 * u), "#2e3236", 2 * u); p.stroke([[tcx + 0.85 * pw, y0 + 0.14 * HH], [tcx + 0.9 * pw, y0 - 0.12 * HH]], 2.6 * u, INK); }
      }
      if (o.plate) {} else for (let i = 0; i < 4; i++) {
        const y = chin + 0.12 * HH + i * 0.2 * HH;
        if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
        p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK); p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
      }
    });
    if (o.tags) { p.stroke(curve([tcx - 0.3 * T.a, chin - 0.04 * HH], [tcx, chin + 0.16 * HH], [tcx + 0.3 * T.a, chin - 0.04 * HH]), 1.2 * u, "#9aa0a8");
      p.poly(rrect(tcx - 3 * u, chin + 0.14 * HH, tcx + 3 * u, chin + 0.22 * HH, 1.2 * u), "#c9ced6", 1.2 * u); }
    if (o.sash) { const s = facing || 1; p.poly([[tcx + s * 0.55 * T.a, torsoBot - 0.3 * HH], [tcx + s * 0.75 * T.a, torsoBot + 0.05 * HH], [tcx + s * 0.45 * T.a, torsoBot + 0.02 * HH]], o.sash, 1.6 * u); }
    p.inkRing(tp, ow, thick);
  }
  if (o.shawl) { // knitted shawl over the shoulders, a knot at the chest
    const sp: P2[] = [[tcx - 1.15 * T.a, chin + 0.05 * HH], [tcx, chin + 0.42 * HH], [tcx + 1.15 * T.a, chin + 0.05 * HH], [tcx + 0.9 * T.a, chin - 0.04 * HH], [tcx, chin + 0.2 * HH], [tcx - 0.9 * T.a, chin - 0.04 * HH]];
    p.poly(sp, o.shawl, 2 * u); for (let k = 0; k < 5; k++) p.stroke([[tcx - 0.8 * T.a + k * 0.4 * T.a, chin + 0.02 * HH], [tcx - 0.55 * T.a + k * 0.27 * T.a, chin + 0.2 * HH]], 1.4 * u, mul(o.shawl, SH_CLOTH));
    p.ell(tcx, chin + 0.4 * HH, 5 * u, 4 * u, mul(o.shawl, SH_CLOTH), 1.6 * u);
  }
  if (o.necklace) for (let k = -4; k <= 4; k++) p.ell(tcx + k * 0.15 * T.a, chin + 0.07 * HH + 0.012 * HH * (16 - k * k), 2.6 * u, 2.6 * u, o.necklace, 1 * u);
  // in front of the body: hands holding props
  for (const a of arms) if (a.front) {
    drawArm(a);
    const [hx, hy] = a.pts[2];
    if (prop === "icecream") {
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx, hy + 7 * u]], "#e0a35a", 1.8 * u);
      p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
      handAt(hx, hy);
    } else if (Array.isArray(prop)) {
      const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
      const Rh = (pts: P2[]) => rotPts(pts, ang, hx, hy);
      p.band(Rh([[hx, hy + 12 * u], [hx, hy - 44 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
      p.poly(Rh([[hx - 12 * u, hy - 58 * u], [hx + 20 * u, hy - 58 * u], [hx + 20 * u, hy - 42 * u], [hx - 12 * u, hy - 42 * u]]), "#7d848c", 2.2 * u);
      handAt(hx, hy);
    }
  }
  if (prop === "stone") { // a squared marble block between the hands
    const [lx, ly] = arms[0].pts[2], [rx] = arms[1].pts[2];
    p.poly([[lx - 4 * u, ly - 16 * u], [rx + 4 * u, ly - 16 * u], [rx + 4 * u, ly + 14 * u], [lx - 4 * u, ly + 14 * u]], "#eee7da", 2.4 * u);
    p.stroke([[lx + 4 * u, ly - 4 * u], [rx - 6 * u, ly - 6 * u]], 1.2 * u, "#c9bfae");
    for (const a of arms) handAt(a.pts[2][0], a.pts[2][1]);
  } else if (prop === "basket") { // wicker basket heaped with speckled murre eggs
    const [lx, ly] = arms[0].pts[2], [rx] = arms[1].pts[2], x0 = lx - 8 * u, x1 = rx + 8 * u, yt = ly - 6 * u, yb = ly + 24 * u;
    for (let k = 0; k < 5; k++) { const ex = x0 + 6 * u + k * (x1 - x0 - 12 * u) / 4, ey = yt - 4 * u - (k % 2) * 6 * u; p.ell(ex, ey, 6.5 * u, 8.5 * u, k % 2 ? "#cfe6d6" : "#a9d6c4", 1.6 * u, 0, 360, (k - 2) * 12); p.dot(ex - 2 * u, ey - 2 * u, 1.4 * u, "#3a3a3a"); p.dot(ex + 2 * u, ey + 3 * u, 1.1 * u, "#3a3a3a"); }
    p.poly([[x0, yt], [x1, yt], [x1 - 5 * u, yb], [x0 + 5 * u, yb]], "#c99a5a", 2.2 * u);
    for (let k = 1; k < 4; k++) p.stroke([[x0 + 2 * u, yt + k * (yb - yt) / 4], [x1 - 2 * u, yt + k * (yb - yt) / 4]], 1.2 * u, "#8a6030");
    for (const a of arms) handAt(a.pts[2][0], a.pts[2][1]);
  } else if (prop === "camera") {
    const [lx, ly] = arms[0].pts[2], [rx] = arms[1].pts[2], cy = ly - 4 * u;
    p.poly([[lx - 2 * u, cy - 11 * u], [rx + 2 * u, cy - 11 * u], [rx + 2 * u, cy + 11 * u], [lx - 2 * u, cy + 11 * u]], "#2e3440", 2.2 * u);
    p.ell((lx + rx) / 2, cy, 8 * u, 8 * u, "#5d7fa8", 2 * u);
    for (const a of arms) handAt(a.pts[2][0], a.pts[2][1]);
  }
  if (prop === "shako") { // carried by the left hand
    const [hx, hy] = arms[0].pts[2];
    p.poly([[hx - 14 * u, hy + 3 * u], [hx + 14 * u, hy + 3 * u], [hx + 16 * u, hy + 30 * u], [hx - 16 * u, hy + 30 * u]], "#3a3d47", 2.2 * u);
    p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
    handAt(hx, hy);
  }
  // ---- head: rotates with the body, plus its own tilt about the chin ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  if (o.bun) { const bb = blobPts(300 + 4 * u, hc - H.b - 0.02 * HH, { ...H, a: H.a * 0.42, b: H.b * 0.36, seed: H.seed + 5 }); p.shadedFill(bb, o.bun, mul(o.bun, SH_CLOTH), light, H.a * 0.42); p.inkRing(bb, ow * 0.8, thick); p.arc(300 + 4 * u, hc - H.b - 0.02 * HH, H.a * 0.25, H.b * 0.18, 200, 340, 2 * u, mul(o.bun, SH_CLOTH)); }
  hatBehind(p, o, H, 300, hc, light, thick, ow, false);
  const hp = blobPts(300, hc, H);
  p.shadedFill(hp, skin, mul(skin, skinSh(skin)), light, H.a);
  p.inkRing(hp, ow, thick);
  if (mode === "sit" && o.robe) {
    const yT = torsoBot - 0.34 * HH, yK = torsoBot + 0.1 * HH, yH = sole - 7 * u, wT = 0.97 * T.a, wK = 0.78 * W, wH = 0.72 * W;
    const L: P2[] = [...curve([tcx - wT, yT], [300 - wK - 2 * u, yT + 0.12 * HH], [300 - wK, yK], 10), ...curve([300 - wK, yK], [300 - wK + 2 * u, (yK + yH) / 2], [300 - wH, yH], 8).slice(1)];
    const Rr: P2[] = L.map(([x, y]) => [600 - x + 2 * (tcx - 300), y] as P2).reverse();
    const sk: P2[] = [...L, ...Rr];
    p.shadedFill(sk, o.robe, mul(o.robe, SH_CLOTH), light, wK, 0.4);
    p.clip(sk, () => {
      p.band([[300 - wK - 10 * u, yH - 0.05 * HH], [300 + wK + 10 * u, yH - 0.05 * HH]], o.trim ?? "#f0b429", 0.1 * HH, 1.8 * u);              // hem
      p.band([[tcx, yT], [tcx, yH - 0.1 * HH]], o.trim ?? "#f0b429", 0.2 * W, 1.8 * u);                                                       // front panel
      if (o.sash) p.band([[tcx, yT], [tcx, yH - 0.1 * HH]], o.sash, 0.08 * W, 1.2 * u);
      for (const side of [-1, 1]) p.stroke(curve([tcx + side * 0.34 * W, yK - 0.02 * HH], [tcx + side * 0.42 * W, (yK + yH) / 2], [tcx + side * 0.38 * W, yH - 0.14 * HH]), 2 * u, mul(o.robe!, SH_CLOTH)); // folds
      p.stroke(curve([300 - wK + 8 * u, yK + 0.02 * HH], [tcx, yK - 0.07 * HH], [300 + wK - 8 * u, yK + 0.02 * HH]), 2.2 * u, mul(o.robe!, SH_CLOTH)); // the lap / knee line
    });
    p.stroke(sk, ow * 1.15);                                                                                                                   // ONE solid outline: side, hem, side
    if (o.sash) p.band([[tcx - wT - 1.5 * u, yT], [tcx + wT + 1.5 * u, yT]], o.sash, 0.13 * HH, 2 * u);                                       // the sash covers the join
  }
  hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap" && o.hat !== "hood";
  faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, o.build === "stout");
  if (o.beard) { const bxc = 300 + 8 * u * facing, by = hc + 30 * u; p.poly([[bxc - 9 * u, by], [bxc + 9 * u, by], [bxc + 2 * u, by + 26 * u], [bxc, by + 30 * u], [bxc - 2 * u, by + 26 * u]], o.beard, 2 * u); }
  extras(p, o, 300, hc, W, facing, false);
  p.rot = null;
};

/** grip point of the last `carry` side view drawn (canvas units) */
export const LAST_HAND: [number, number] = [300, 600];
export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "swing" | "push"; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
  /** both hands held out in front, gripping something (a tray, a goblet): LAST_HAND gives the grip point in canvas units */
  carry?: boolean;
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H: Blob = { ...headBlob(seed, Bd.a, 1, o.shape), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
  const thick = thickAngle(light), ow = 5 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), footCol = o.boots;
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid in world space, so the foot leaves and lands at zero ground speed
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = 4 + 3 * Math.cos(2 * two * phase); // 7 deg at contact, 1 deg at passing
    nearFwd = nL.x / (S / 2);
  } else if (mode === "push") {
    hipY = ankY - 0.87 * legLen;
    legs.push({ ank: [300 - 0.5 * legLen, ankY], pitch: rad(-8), near: false }, { ank: [300 + 0.32 * legLen, ankY], pitch: 0, near: true });
    lean = 14 * pose;
  } else if (mode === "swing") {
    hipY = SWING_HIP;
    const a = rad(60 * pose);
    for (const [dx, near] of [[-6, false], [0, true]] as const) {
      const knee: P2 = [300 + l1 * 0.98 + dx * u, hipY + 6 * u];
      legs.push({ ank: [knee[0] + l2 * Math.sin(a), knee[1] + l2 * Math.cos(a)], pitch: -a * 0.5, near });
    }
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = mode === "swing" ? ([300 + l1 * 0.98 + (L.near ? 0 : -6 * u), hipY + 6 * u] as P2) : ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    if (o.bold) p.stroke([hp0, knee, L.ank], 4.3 * u, INK); else p.stroke([hp0, knee, L.ank], 5.8 * u, L.near ? nearCol : farCol);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u],
      7.5 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.36 : 0.31) * W, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const armCol = mix(o.jacket, INK, 0.5), farArm = mix(o.jacket, INK, 0.68);
  const bold = !!o.bold;
  const limbS = (pts: P2[], w: number, col: string, _c2: string) => { if (bold) p.stroke(pts, w * 0.9, INK); else p.stroke(pts, w, col); };
  const handAt = (x: number, y: number) => { if (bold) p.ell(x, y, 6.2 * u, 6.2 * u, o.skin ?? SKIN, 2.4 * u); else p.dot(x, y, 5.5 * u); };
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const rifle = !!o.rifle && (mode === "march" || mode === "stand");
  const B0: P2 = [tcx + 0.72 * T.a, chin + 0.58 * HH], B1: P2 = [tcx - 0.95 * T.a - 22 * u, crown - 0.4 * HH];
  let near: [P2, P2, P2], far: [P2, P2, P2] | null;
  if (mode === "swing") { near = [S, [S[0] + 12 * u, S[1] - 0.16 * HH], [300 + 6 * u, chin - 0.3 * HH]]; far = [S, [S[0] + 8 * u, S[1] - 0.18 * HH], [300 + 2 * u, chin - 0.36 * HH]]; }
  else if (mode === "push") {
    const reach = 0.55 * HH + 0.45 * HH * pose;
    let hN: P2 = [S[0] + reach, S[1] + 0.06 * HH];
    if (opts.hand) {
      // target is in final canvas units; the arm is drawn inside the lean rotation, so undo it
      const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
      const tg: P2 = [300 + dx * Math.cos(th) - dy * Math.sin(th), hipY + dx * Math.sin(th) + dy * Math.cos(th)];
      hN = [hN[0] + (tg[0] - hN[0]) * pose, hN[1] + (tg[1] - hN[1]) * pose];
    }
    near = [S, [(S[0] + hN[0]) / 2, (S[1] + hN[1]) / 2 + 0.06 * HH], hN];
    far = [S, [(S[0] + hN[0]) / 2 - 4 * u, (S[1] + hN[1]) / 2 - 0.02 * HH], [hN[0] - 6 * u, hN[1] - 0.08 * HH]];
  } else if (rifle) { near = [S, [S[0] - 4 * u, S[1] + 0.42 * HH], B0]; far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0); }
  else if (opts.carry) { const G: P2 = [S[0] + 0.5 * HH, S[1] + 0.2 * HH]; LAST_HAND[0] = G[0]; LAST_HAND[1] = G[1];
    near = [S, [S[0] + 0.2 * HH, S[1] + 0.34 * HH], [G[0] - 2 * u, G[1] + 3 * u]]; far = [S, [S[0] + 0.24 * HH, S[1] + 0.26 * HH], [G[0] + 3 * u, G[1] - 2 * u]]; }
  else { near = swingArm(rad(-30) * nearFwd); far = mode === "march" ? swingArm(rad(30) * nearFwd) : null; }
  if (far) { limbS(curve(far[0], far[1], far[2]), 5.2 * u, farArm, shade(o.jacket, 0.7)); handAt(far[2][0], far[2][1]); }
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => {
    if (o.belt) p.band([[tcx - 0.65 * T.a, chin - 0.05 * HH], [tcx + 0.75 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
    if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
    if (!o.dress) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.24 * HH; p.dot(tcx + 0.8 * T.a, y, 3 * u, INK); p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
  });
  p.inkRing(tp, ow, thick);
  if (rifle) {
    p.band([B0, B1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(B0, B1, 0.6), B1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  limbS(curve(near[0], near[1], near[2]), 5.2 * u, armCol, shade(o.jacket, 0.9)); handAt(near[2][0], near[2][1]);
  // ---- head ----
  const hx = 300 + 4 * u;
  hatBehind(p, o, H, hx, hc, light, thick, ow, true);
  const hp = blobPts(hx, hc, H);
  p.shadedFill(hp, skin, mul(skin, skinSh(skin)), light, H.a);
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap" && o.hat !== "hood";
  faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout");
  extras(p, o, hx, hc, W, 1, true);
  p.rot = null;
};

/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

// ---- birds (our own designs): the common murre (dark-brown back, white front, dagger bill) and a farm hen ----
// Same 600 x 1000 design space as the people (feet at y = 975), facing +x (the card mirrors for -x).
export type BirdOpts = { expr?: "neutral" | "smug" | "shock" | "happy"; blink?: number; sit?: boolean; bob?: number; light?: number; flap?: number };
export const murre = (p: Pen, o: BirdOpts = {}) => {
  const { expr = "neutral", blink = 0, sit = false, bob = 0, light = DEF_LIGHT, flap = 0 } = o;
  const BACK = "#3b2f33", y0 = (sit ? 120 : 0) + bob, thick = thickAngle(light);
  if (!sit) for (const dx of [-38, 38]) { p.stroke([[300 + dx, 900], [300 + dx, 962]], 16, "#2a2226"); p.stroke([[300 + dx - 18, 968], [300 + dx + 26, 968]], 18, "#2a2226"); }
  const body = ellPts(300, 640 + y0 * 0.6, 175, sit ? 230 : 300, 0, 360, 0, 64);
  p.shadedFill(body, BACK, shade(BACK, 0.7), light, 220);
  p.clip(body, () => p.ell(345, 690 + y0 * 0.6, 120, sit ? 175 : 245, "#fbf7f0", 0));
  p.inkRing(body, 14, thick);
  for (const sd of [-1, 1]) p.poly([[300 + sd * 150, 470 + y0], [300 + sd * (205 + 50 * flap), 600 + y0 - 160 * flap], [300 + sd * 175, 760 + y0]], shade(BACK, 0.85), 10);
  const hy = 300 + y0, head = ellPts(310, hy, 120, 112, 0, 360, 0, 48);
  p.shadedFill(head, BACK, shade(BACK, 0.75), light, 120);
  p.inkRing(head, 13, thick);
  p.poly([[415, hy - 18], [560, hy + 8], [415, hy + 30]], "#2a2226", 9);
  const ex = 350, ey = hy - 20;
  p.ell(ex, ey, 30, 32, "#ffffff", 7);
  const lid = expr === "smug" ? Math.max(0.5, blink) : blink;
  if (expr === "shock") p.dot(ex + 4, ey, 9);
  else if (expr === "happy") p.arc(ex, ey + 6, 18, 12, 200, 340, 8);
  else p.dot(ex + 8, ey + 4, 13);
  if (lid > 0 && expr !== "happy") p.ell(ex, ey, 31, 33, BACK, 7, 180, 180 + 180 * Math.min(1, lid));
  if (expr === "smug") p.arc(470, hy + 48, 40, 18, 20, 150, 8);
};
export const hen = (p: Pen, o: BirdOpts = {}) => {
  const { blink = 0, bob = 0, light = DEF_LIGHT } = o, thick = thickAngle(light), W0 = "#f6efe2";
  for (const dx of [-40, 40]) { p.stroke([[300 + dx, 860], [300 + dx, 960]], 14, "#e8a23a"); p.stroke([[300 + dx - 20, 966], [300 + dx + 30, 966]], 14, "#e8a23a"); }
  const body = ellPts(290, 720 + bob, 230, 170, 0, 360, -12, 64);
  p.shadedFill(body, W0, shade(W0, 0.8), light, 230); p.inkRing(body, 14, thick);
  p.poly([[70, 640 + bob], [110, 540 + bob], [150, 660 + bob]], W0, 10);
  const hy = 470 + bob, head = ellPts(430, hy, 85, 90, 0, 360, 0, 40);
  p.shadedFill(head, W0, shade(W0, 0.8), light, 90); p.inkRing(head, 12, thick);
  p.poly([[400, hy - 85], [430, hy - 130], [455, hy - 95], [480, hy - 125], [495, hy - 70]], "#e0453a", 9);
  p.poly([[505, hy - 10], [565, hy + 8], [505, hy + 24]], "#f2b82e", 8);
  p.ell(480, hy + 55, 16, 26, "#e0453a", 7);
  p.ell(460, hy - 18, 18, 20, "#ffffff", 6); if (blink < 0.5) p.dot(465, hy - 15, 9);
};
/** a speckled murre egg (blue-green, pointed top), upright, in a 120 x 160 card */
export const eggArt = (p: Pen, col = "#a9d6c4") => {
  const pts: P2[] = [];
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, y = Math.sin(a), w = 44 * (1 - 0.32 * (1 - y) / 2); pts.push([60 + w * Math.cos(a), 92 + 62 * y]); }
  p.poly(pts, col, 7);
  const r = (k: number) => { const x = Math.sin(k * 91.7) * 43758.5; return x - Math.floor(x); };
  for (let k = 0; k < 14; k++) p.ell(32 + r(k) * 56, 50 + r(k + 40) * 84, 3 + r(k + 9) * 6, 2 + r(k + 19) * 4, "#2e2a2a", 0, 0, 360, r(k + 3) * 180);
  p.ell(44, 70, 9, 16, "rgba(255,255,255,0.55)", 0, 0, 360, -20);
};

// ---- What-If cast (our own designs): Kamal the camel (our recurring host), a hippo, a crocodile, a stranded fish ----
// All in the 600 x 1000 design space (feet / waterline at y = 975), facing +x; the card mirrors for -x.
export type CamelOpts = {
  expr?: "neutral" | "shock" | "happy" | "worried" | "smug" | "sad"; blink?: number; phase?: number; mode?: "stand" | "walk" | "run" | "swim";
  look?: number; goggles?: boolean; light?: number; wet?: boolean;
};
const CAMEL = "#e0a85e", CAMEL_D = "#b97f3e", CAMEL_L = "#f2c88a", HOOF = "#6a4a2e";
/** hump-backed body outline: bean underside, one big round hump on top */
const camelHull = (bx: number, by: number): P2[] => {
  const pts: P2[] = [];
  for (let i = 0; i <= 80; i++) {
    const a = Math.PI + (i / 80) * Math.PI * 2, x = bx + 205 * Math.cos(a), base = by + 140 * Math.sin(a);
    const hx = (x - (bx - 20)) / 125, hump = Math.abs(hx) < 1 ? 130 * Math.sqrt(1 - hx * hx) : 0;
    pts.push([x, Math.sin(a) < 0 ? Math.min(base, by - 60 - hump) : base]);
  }
  return pts;
};
export const camel = (p: Pen, o: CamelOpts = {}) => {
  const { expr = "neutral", blink = 0, phase = 0, mode = "stand", look = 0, goggles = false, light = DEF_LIGHT } = o;
  const thick = thickAngle(light), two = Math.PI * 2, run = mode === "run", swim = mode === "swim";
  const bob = mode === "walk" ? 10 * Math.cos(2 * two * phase) : run ? 24 * Math.abs(Math.sin(two * phase)) : swim ? 8 * Math.sin(two * phase) : 0;
  const by = 640 - bob + (swim ? 140 : 0), bx = 270;
  if (!swim) {
    const sw = mode === "walk" ? 0.35 : run ? 0.85 : 0;
    for (const [x0, ph, far] of [[175, 0.5, 1], [345, 0, 1], [205, 0, 0], [375, 0.5, 0]] as const) {
      const a = sw * Math.sin(two * (phase + ph)), lift = Math.max(0, Math.sin(two * (phase + ph))) * (run ? 60 : 26) * (sw ? 1 : 0);
      const top: P2 = [x0, by + 70], knee: P2 = [x0 + 28 * a, by + 200 - lift * 0.4], foot: P2 = [x0 + 62 * a, 955 - lift];
      const col = far ? CAMEL_D : CAMEL;
      p.line([top, knee], col, 50); p.line([knee, foot], col, 40);
      p.ell(knee[0], knee[1], 24, 22, col, 8);
      p.ell(foot[0] + 8, foot[1] + 8, 30, 14, HOOF, 8);
    }
  }
  const hull = camelHull(bx, by);
  p.shadedFill(hull, CAMEL, CAMEL_D, light, 230);
  p.clip(hull, () => p.ell(bx + 10, by + 80, 150, 60, CAMEL_L, 0));
  p.inkRing(hull, 14, thick);
  p.line([[72, by - 30], [52, by + 60 - (run ? 50 : 0)]], CAMEL_D, 16); p.ell(50, by + 70 - (run ? 50 : 0), 14, 22, HOOF, 6);
  const hx = 505 - 40 * look, hy = 300 - 110 * look + (run ? 50 : 0) + (swim ? 150 : 0);
  p.line([[bx + 170, by - 40], [bx + 230, (by + hy) / 2 + 10], [hx - 20, hy + 50]], CAMEL, 104, true);
  const head = ellPts(hx, hy, 96, 74, 0, 360, -22 * look, 48);
  p.shadedFill(head, CAMEL, CAMEL_D, light, 96); p.inkRing(head, 12, thick);
  const mx = hx + 70 * Math.cos(look * 0.9), my = hy + 26 - 60 * look;
  p.ell(mx, my, 44, 40, CAMEL_L, 10);
  p.dot(mx + 26, my - 10, 6);
  p.ell(hx - 58, hy - 66, 16, 26, CAMEL_D, 8, 0, 360, -25);
  p.ell(hx - 10, hy - 76, 42, 18, "#8a5a30", 0, 0, 360, -10);
  const ex = hx + 10, ey = hy - 18;
  p.ell(ex, ey, 26, 28, "#ffffff", 7);
  if (expr === "shock") p.dot(ex + 4, ey - 2, 8); else if (expr === "happy") p.arc(ex, ey + 6, 16, 12, 200, 340, 8); else p.dot(ex + 7, ey + 3 - 12 * look, 12);
  const lid = expr === "smug" ? Math.max(0.5, blink) : expr === "sad" ? Math.max(0.4, blink) : blink;
  if (lid > 0 && expr !== "happy") p.ell(ex, ey, 27, 29, CAMEL, 7, 180, 180 + 180 * Math.min(1, lid));
  for (const k of [-1, 0, 1]) p.stroke([[ex - 6 + k * 12, ey - 28], [ex - 10 + k * 16, ey - 44]], 6);
  if (expr === "worried" || expr === "sad") p.stroke([[ex - 26, ey - 52], [ex + 20, ey - 60]], 8);
  if (expr === "shock") p.ell(mx + 6, my + 24, 18, 20, "#5a1e28", 6);
  else if (expr === "happy" || expr === "smug") p.arc(mx + 2, my + 16, 26, 12, 20, 160, 7);
  else if (expr === "sad") p.arc(mx + 2, my + 30, 22, 9, 200, 340, 7);
  else p.stroke([[mx - 16, my + 22], [mx + 22, my + 20]], 7);
  if (goggles) { p.ell(ex, ey, 36, 36, "rgba(120,200,240,0.4)", 9); p.stroke([[ex - 36, ey], [hx - 90, hy - 8]], 10, "#2f5f9a"); }
};
export const hippo = (p: Pen, o: { blink?: number; open?: number; light?: number } = {}) => {
  const { blink = 0, open = 0, light = DEF_LIGHT } = o, thick = thickAngle(light), C = "#8a7f9c", CD = "#6a5f80";
  const head = ellPts(300, 820, 230, 150, 0, 360, 0, 56);
  p.shadedFill(head, C, CD, light, 230); p.inkRing(head, 13, thick);
  p.ell(300, 900 - 40 * open, 200, 90 + 60 * open, "#c8a0b8", 10); // snout
  if (open > 0.2) p.ell(300, 920, 150, 60 * open, "#7a2a3a", 8);
  for (const sx of [-1, 1]) { p.dot(300 + sx * 70, 880 - 40 * open, 12); p.ell(300 + sx * 120, 690, 40, 42, "#ffffff", 8); if (blink < 0.5) p.dot(300 + sx * 116, 694, 14); p.ell(300 + sx * 170, 640, 30, 22, CD, 8); }
};
export const croc = (p: Pen, o: { blink?: number; grin?: boolean; light?: number } = {}) => {
  const { blink = 0, grin = true, light = DEF_LIGHT } = o, thick = thickAngle(light), C = "#5f9a4a", CD = "#3f7a3a";
  const body: P2[] = [[20, 930], [120, 860], [330, 850], [560, 890], [590, 935], [330, 965], [60, 965]];
  p.poly(body, C, 11);
  for (let k = 0; k < 6; k++) p.poly([[130 + k * 60, 860], [150 + k * 60, 820], [170 + k * 60, 858]], CD, 6);
  if (grin) for (let k = 0; k < 7; k++) p.poly([[400 + k * 26, 912], [412 + k * 26, 930], [424 + k * 26, 912]], "#ffffff", 4);
  p.stroke([[380, 912], [585, 912]], 7);
  p.ell(360, 846, 24, 26, "#f2e27a", 7); if (blink < 0.5) p.ell(364, 846, 6, 18, INK, 0);
  void thick;
};
/** a stranded fish, 200 x 120 card, flop 0..1 bends it */
export const fishArt = (p: Pen, flop = 0, col = "#f0a63a") => {
  const b = 18 * Math.sin(flop * Math.PI * 2);
  p.poly([[20, 60 + b], [60, 30], [130, 34], [160, 60], [130, 88], [60, 90]], col, 7);
  p.poly([[160, 60], [195, 30 - b], [195, 92 - b]], shade(col, 0.85), 7);
  p.dot(55, 52 + b * 0.5, 8);
};

// ---- Chosin cast (our own designs): Marines in winter parkas + fur-lined hoods, their general, an Air Force radioman ----
const PARKA = ["#6b7a4a", "#5f6e44", "#77845a", "#68724c"];
export const marine = (v = 0): Outfit => ({
  jacket: PARKA[v % 4], pants: "#4a5236", boots: "#3a2e24", skin: SKINS[v % 4], hat: "hood", cap: ["#8a8f6a", "#7d8260", "#9a9a7a"][v % 3],
  belt: "#3a3a2a", buttons: "#4a5236", frost: true, moustache: v % 4 === 1 ? "#4a3426" : undefined, rifle: v % 3 === 0,
});
export const GENERAL: Outfit = { jacket: "#5f6e44", pants: "#4a5236", boots: "#3a2e24", skin: SKINS[0], hat: "cap", cap: "#4a5a3a", buttons: "#e8c45a", star: true, frost: true, build: "stout", belt: "#3a3a2a" };
export const AIRMAN: Outfit = { jacket: "#8a5a34", pants: "#3b4f7a", boots: "#2a2220", skin: SKINS[1], hat: "cap", cap: "#3b4f7a", buttons: "#e8c45a", belt: "#5a3b22" };
/** a chewy candy log in twisted wax paper (no brand), 240 x 120 card; bite = 0..1 eaten from the right */
export const candyArt = (p: Pen, bite = 0) => {
  p.poly([[8, 40], [44, 52], [44, 68], [8, 80], [24, 60]], "#f4f0e2", 5);
  p.poly([[232, 40], [196, 52], [196, 68], [232, 80], [216, 60]], "#f4f0e2", 5);
  const x1 = 196 - 120 * bite;
  p.poly([[44, 38], [x1, 38], [x1, 82], [44, 82]], "#6a3a1e", 6);
  p.stroke([[54, 48], [x1 - 10, 48]], 6, "#8a5230");
  if (bite > 0) for (let k = 0; k < 3; k++) p.ell(x1, 46 + k * 14, 8, 8, "#4a2814", 0);
};
