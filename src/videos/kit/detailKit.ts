// DETAIL KIT (reference-style detailing, rules in AGENTS.md "DETAIL"):
// readable story objects in bold flat colours, ink-outlined by InkPass, each with a soft contact shadow so it sits
// on its surface. Every builder returns a THREE.Group in metres, built facing +Z (three.js), base/centre at origin.
// Place with at(): Blender coords (Z-up) + which way the object faces.
import * as THREE from "three";

const lam = (c: string, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const font = (px: number, w = 900) => `${w} ${px}px 'Arial Black', Arial, sans-serif`;
const hand = (px: number) => `700 ${px}px 'Comic Sans MS', 'Segoe Print', cursive`;

// soft dark blob that grounds an object on a wall or floor (reference-style soft contact shadow)
const shadowTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 62); r.addColorStop(0, "rgba(10,6,4,0.75)"); r.addColorStop(1, "rgba(10,6,4,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export const NOINK_LAYER = { value: 2 };
export const contactShadow = (w: number, h: number, opacity = 0.55) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity, toneMapped: true }));
  m.layers.set(NOINK_LAYER.value); m.renderOrder = -1; return m;
};

/** Place a kit object: Blender position (Z-up), facing = Blender direction the object's front points to. */
export const at = (o: THREE.Object3D, p: [number, number, number], facing: [number, number, number] = [0, -1, 0], tiltDeg = 0) => {
  o.position.set(p[0], p[2], -p[1]);
  const f = new THREE.Vector3(facing[0], facing[2], -facing[1]).normalize();
  o.rotation.set(0, Math.atan2(f.x, f.z), 0); o.rotateX(-(tiltDeg * Math.PI) / 180); return o;
};

/** Cast-iron column radiator with pipes + valve. Back face on the wall (z=0), front toward +Z, sits on y=floor. */
export const radiator = (w = 0.9, h = 0.58, color = "#e9e2d0") => {
  const G = new THREE.Group(), m = lam(color), dark = lam("#8c8676");
  const n = Math.round(w / 0.065);
  for (let i = 0; i < n; i++) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, h - 0.12, 4, 10), m); c.position.set(-w / 2 + 0.032 + i * (w - 0.064) / (n - 1), 0.1 + h / 2, 0.06); G.add(c); }
  G.add(box(w, 0.035, 0.07, m, 0, 0.13, 0.06), box(w, 0.035, 0.07, m, 0, h + 0.06, 0.06));
  for (const s of [-1, 1]) G.add(box(0.05, 0.12, 0.08, m, s * (w / 2 - 0.05), 0.04, 0.06));
  const pipe = cyl(0.014, 0.014, 0.2, dark); pipe.position.set(-w / 2 - 0.06, 0.1, 0.06); G.add(pipe);
  const valve = cyl(0.03, 0.03, 0.03, lam("#b0332a")); valve.rotation.z = Math.PI / 2; valve.position.set(-w / 2 - 0.06, 0.22, 0.06); G.add(valve);
  const sh = contactShadow(w * 1.25, h * 1.1, 0.45); sh.position.set(0, 0.08 + h / 2, 0.004); G.add(sh);
  return G;
};

/** Glass milk bottle (the video's THEME PROP): optional foil cap colour, full or empty. Base at origin. */
export const milkBottle = (full = false, cap = "#d8a52a") => {
  const G = new THREE.Group();
  const pts = [[0.0001, 0], [0.045, 0], [0.048, 0.02], [0.048, 0.15], [0.03, 0.2], [0.024, 0.24], [0.026, 0.25], [0.0001, 0.255]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshLambertMaterial({ color: full ? "#fbf9f2" : "#cfe6ee", transparent: !full, opacity: full ? 1 : 0.55 }));
  G.add(glass);
  if (full) { const c = cyl(0.027, 0.027, 0.012, lam(cap)); c.position.y = 0.255; G.add(c); }
  const sh = contactShadow(0.16, 0.16, 0.5); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.003; G.add(sh);
  return G;
};

/** Wall calendar with month name, crossed-off days, one circled day + a handwritten note. Hangs from a nail. */
export const wallCalendar = (month: string, crossedTo: number, circled: number, note: string, w = 0.28, h = 0.4, accent = "#d8283a") => {
  const tex = canvasTex(560, 800, (g, W, H) => {
    g.fillStyle = "#fffaf0"; g.fillRect(0, 0, W, H);
    // picture half: a little milk bottle cartoon (theme) on a sky
    g.fillStyle = "#7fc4ea"; g.fillRect(24, 24, W - 48, 300); g.fillStyle = "#9ad66a"; g.fillRect(24, 250, W - 48, 74);
    g.fillStyle = "#fff"; g.strokeStyle = "#111"; g.lineWidth = 8; g.beginPath(); g.roundRect(W / 2 - 50, 110, 100, 170, 26); g.fill(); g.stroke();
    g.fillStyle = "#d8a52a"; g.fillRect(W / 2 - 30, 92, 60, 22); g.strokeRect(W / 2 - 30, 92, 60, 22);
    g.strokeRect(24, 24, W - 48, 300);
    g.fillStyle = accent; g.font = font(64); g.textAlign = "center"; g.fillText(month, W / 2, 400);
    const x0 = 40, y0 = 430, cw = (W - 80) / 7, ch = 58;
    g.font = font(26, 700);
    for (let d = 1; d <= 30; d++) {
      const i = (d + 4) % 7, j = Math.floor((d + 4) / 7), x = x0 + i * cw + cw / 2, y = y0 + j * ch + 40;
      g.fillStyle = "#222"; g.fillText(String(d), x, y);
      if (d <= crossedTo) { g.strokeStyle = accent; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 18, y - 26); g.lineTo(x + 18, y + 6); g.moveTo(x + 18, y - 26); g.lineTo(x - 18, y + 6); g.stroke(); }
      if (d === circled) { g.strokeStyle = "#1a56c8"; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y - 10, 30, 26, 0, 0, 7); g.stroke();
        g.fillStyle = "#1a56c8"; g.font = hand(34); g.save(); g.translate(x + 10, y + 34); g.rotate(-0.12); g.fillText(note, 0, 0); g.restore(); g.font = font(26, 700); }
    }
    g.strokeStyle = "#111"; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
  });
  const G = new THREE.Group();
  const page = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex })); page.position.set(0, -h / 2 - 0.02, 0.006); page.rotation.x = -0.04; G.add(page);
  const nail = cyl(0.006, 0.006, 0.02, lam("#444")); nail.rotation.x = Math.PI / 2; nail.position.set(0, 0, 0.01); G.add(nail);
  const sh = contactShadow(w * 1.35, h * 1.25, 0.5); sh.position.set(0.015, -h / 2 - 0.04, 0.002); G.add(sh);
  return G;
};

/** Framed photo on a little easel stand (for a mantel/table). draw() paints the picture. Base at origin. */
export const standingPhoto = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 0.18, h = 0.23, frame = "#b8862e") => {
  const G = new THREE.Group();
  const tex = canvasTex(360, 460, (g, W, H) => { draw(g, W, H); });
  const f = box(w + 0.03, h + 0.03, 0.02, lam(frame), 0, (h + 0.03) / 2, 0); G.add(f);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex })); pic.position.set(0, (h + 0.03) / 2, 0.0115); G.add(pic);
  G.rotation.x = -0.18;
  return G;
};

/** Cartoon photo of two of our bean characters (e.g. Ned + Mum at the seaside) */
export const drawFamilyPhoto = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#8fd0f2"; g.fillRect(0, 0, W, H * 0.6); g.fillStyle = "#f3d58a"; g.fillRect(0, H * 0.6, W, H * 0.4);
  g.fillStyle = "#ffe36b"; g.beginPath(); g.arc(W * 0.8, H * 0.15, 30, 0, 7); g.fill();
  const bean = (x: number, s: number, cap: boolean, body: string) => {
    g.lineWidth = 7; g.strokeStyle = "#111";
    g.fillStyle = body; g.beginPath(); g.ellipse(x, H * 0.7, 46 * s, 80 * s, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x, H * 0.42, 52 * s, 0, 7); g.fill(); g.stroke();
    if (cap) { g.fillStyle = "#1b1b1f"; g.beginPath(); g.arc(x, H * 0.42 - 6, 52 * s, Math.PI, 0); g.fill(); g.stroke(); }
    else { g.fillStyle = "#c9b8a0"; g.beginPath(); g.arc(x, H * 0.42 - 30 * s, 40 * s, Math.PI, 0); g.fill(); g.stroke(); }
    g.fillStyle = "#111"; g.beginPath(); g.arc(x - 16 * s, H * 0.42 + 4, 5, 0, 7); g.arc(x + 16 * s, H * 0.42 + 4, 5, 0, 7); g.fill();
    g.beginPath(); g.arc(x, H * 0.42 + 16 * s, 16 * s, 0.15, Math.PI - 0.15); g.stroke();
  };
  bean(W * 0.33, 0.85, true, "#2a2a30"); bean(W * 0.66, 1.0, false, "#e9e4dc");
  g.strokeStyle = "#fff"; g.lineWidth = 14; g.strokeRect(7, 7, W - 14, H - 14);
};

/** Ceiling rose (plaster medallion) for a pendant lamp. Built facing DOWN (-Y). */
export const ceilingRose = (r = 0.2, color = "#f1e9da") => {
  const G = new THREE.Group(), m = lam(color);
  for (const [rr, hh] of [[r, 0.02], [r * 0.72, 0.035], [r * 0.4, 0.05]] as const) { const c = cyl(rr, rr * 1.04, hh, m, 40); c.position.y = -hh / 2; G.add(c); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), m); b.position.set(Math.cos(a) * r * 0.86, -0.02, Math.sin(a) * r * 0.86); G.add(b); }
  return G;
};

/** Wall plate: light switch (one rocker) or a double socket. Back on the wall. */
export const wallPlate = (kind: "switch" | "socket", color = "#f4efe4") => {
  const G = new THREE.Group(), m = lam(color), dk = lam("#2a2a2a");
  if (kind === "switch") { G.add(box(0.085, 0.085, 0.012, m, 0, 0, 0.006), box(0.02, 0.04, 0.012, lam("#e6dccb"), 0, 0.006, 0.016)); }
  else { G.add(box(0.15, 0.085, 0.012, m, 0, 0, 0.006)); for (const s of [-1, 1]) { G.add(box(0.008, 0.016, 0.004, dk, s * 0.035 - 0.012, 0.01, 0.0135), box(0.008, 0.016, 0.004, dk, s * 0.035 + 0.012, 0.01, 0.0135), box(0.009, 0.012, 0.004, dk, s * 0.035, -0.016, 0.0135)); } }
  const sh = contactShadow(kind === "switch" ? 0.13 : 0.2, 0.13, 0.35); sh.position.set(0.006, -0.008, 0.001); G.add(sh);
  return G;
};

/** Fireplace companion set: stand with poker, shovel and brush. Base at origin. */
export const fireTools = (metal = "#2e2b2a", brass = "#c9973a") => {
  const G = new THREE.Group(), m = lam(metal), b = lam(brass);
  const base = cyl(0.09, 0.1, 0.02, m); base.position.y = 0.01; G.add(base);
  const pole = cyl(0.012, 0.012, 0.62, m); pole.position.y = 0.32; G.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), b); knob.position.y = 0.65; G.add(knob);
  const hook = cyl(0.07, 0.07, 0.012, m); hook.position.y = 0.56; G.add(hook);
  [-0.05, 0.0, 0.05].forEach((dx, i) => {
    const tool = new THREE.Group(); const h = cyl(0.008, 0.008, 0.52, m); h.position.y = 0.26; tool.add(h);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), b); hd.position.y = 0.53; tool.add(hd);
    if (i === 0) tool.add(box(0.05, 0.06, 0.006, m, 0, 0.0, 0)); if (i === 2) { const br = cyl(0.025, 0.02, 0.08, lam("#3a2a1c")); br.position.y = 0.0; tool.add(br); }
    tool.position.set(dx, 0.06, 0.03 * (i - 1)); tool.rotation.z = -dx * 1.2; G.add(tool);
  });
  const sh = contactShadow(0.3, 0.3, 0.55); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.002; G.add(sh);
  return G;
};

/** A fluffy slipper (story prop: kicked off when Mum slipped). Base at origin, toe toward +Z. */
export const slipper = (color = "#ff6fa8", scale = 1.5) => {
  const G = new THREE.Group(), m = lam(color); G.scale.setScalar(scale);
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 12), lam("#f6e6d8")); sole.rotation.x = Math.PI / 2; sole.scale.set(1, 1, 0.35); sole.position.y = 0.012; G.add(sole);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); top.scale.set(0.85, 0.7, 1.1); top.position.set(0, 0.02, 0.05); G.add(top);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), lam("#fff3f8")); pom.position.set(0, 0.065, 0.08); G.add(pom);
  const sh = contactShadow(0.2, 0.3, 0.5); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.002; G.add(sh);
  return G;
};

/** Handwritten note taped up (SIGN WITH WORDS: joke / story). */
export const tapedNote = (lines: string[], w = 0.24, h = 0.16, paper = "#fff6a8", ink = "#1b2a6b") => {
  const tex = canvasTex(480, 320, (g, W, H) => {
    g.fillStyle = paper; g.fillRect(0, 0, W, H);
    g.fillStyle = ink; g.textAlign = "center";
    const px0 = Math.min(78, (H * 0.8) / lines.length);
    lines.forEach((l, i) => { let px = px0; g.font = hand(px); while (g.measureText(l).width > W * 0.88 && px > 12) { px -= 2; g.font = hand(px); }   // fit every line inside the paper
      g.save(); g.translate(W / 2, (H / (lines.length + 1)) * (i + 1) + px * 0.35); g.rotate(-0.04 + i * 0.03); g.fillText(l, 0, 0); g.restore(); });
    g.strokeStyle = "#111"; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
  });
  const G = new THREE.Group();
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex })); p.position.z = 0.003; p.rotation.z = 0.05; G.add(p);
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.025), new THREE.MeshLambertMaterial({ color: "#cfe0ea", transparent: true, opacity: 0.8 })); t.position.set(s * (w / 2 - 0.02), h / 2 - 0.005, 0.005); t.rotation.z = s * 0.6; G.add(t); }
  const sh = contactShadow(w * 1.3, h * 1.4, 0.35); sh.position.set(0.01, -0.01, 0.001); G.add(sh);
  return G;
};

/** Pendant lamp insides (a lamp is never an empty shade): bakelite lampholder + pear bulb. Origin = the top of
 *  the shade's opening (where the flex enters); hangs DOWN. lit=true makes the glass glow (use with a light). */
export const pendantBulb = (lit = false) => {
  const G = new THREE.Group();
  const holder = cyl(0.022, 0.026, 0.07, lam("#3a2c22")); holder.position.y = -0.035; G.add(holder);
  const ring = cyl(0.03, 0.03, 0.012, lam("#c9973a")); ring.position.y = -0.072; G.add(ring);
  const neck = cyl(0.016, 0.02, 0.03, lam("#d9d2c2")); neck.position.y = -0.09; G.add(neck);
  const glassM = lit ? new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 1.1) }) : new THREE.MeshLambertMaterial({ color: "#f3ead2", emissive: "#3a3020" });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), glassM); bulb.scale.set(1, 1.25, 1); bulb.position.y = -0.14; G.add(bulb);
  return G;
};
