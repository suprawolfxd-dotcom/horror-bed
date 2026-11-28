// THE 3:07 PHOTO - a horror/mystery Short. Ana wakes in her bedroom at night and finds a camera photo
// dated three minutes in the future. ONE set for the whole video: a dark bedroom, a moonlit window,
// a clock on the nightstand, a door with a warm hall glow under it.
// Three.js world (ink pass + AGX), toon card for Ana, 2D phone screens and captions on top.
import React, { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, NOINK } from "../candy/ink";

export const HORROR_FRAMES = 750;
const FPS = 30;
type V3 = [number, number, number];

// ---------------- helpers ----------------
const lam = (c: string, side: THREE.Side = THREE.FrontSide) => new THREE.MeshLambertMaterial({ color: c, side });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
};
const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) =>
  mesh(new THREE.BoxGeometry(w, h, d), lam(c), x, y, z);
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!; draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const wallTex = () => canvasTex(256, 256, (g) => {
  g.fillStyle = "#2a3a4c"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#324559"; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 22, 0, 16, 256);
});
const clockTex = (txt: string) => canvasTex(512, 256, (g) => {
  g.fillStyle = "#0d0a0a"; g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#ff3b3b"; g.font = "900 170px 'Arial Black', Impact, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 256, 135);
});
// a pale hand with ink outline, rising out from under the bed (transparent background)
const handTex = () => canvasTex(256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); g.lineJoin = "round"; g.lineCap = "round";
  g.fillStyle = "#fdfaf6"; g.strokeStyle = "#0a0708"; g.lineWidth = 10;
  const fingers: [number, number][] = [[84, 40], [108, 22], [132, 20], [156, 34]];
  for (const [x, top] of fingers) { g.beginPath(); g.roundRect(x - 11, top, 22, 170 - top, 11); g.fill(); g.stroke(); }
  g.beginPath(); g.ellipse(120, 190, 62, 48, 0, 0, Math.PI * 2); g.fill(); g.stroke();
});
const cardMat = (t: THREE.Texture) => new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
const makeCard = (t: THREE.Texture) => {
  const g = new THREE.PlaneGeometry(1.296, 2.16); g.translate(0, 1.08 - 0.047, 0);
  const m = new THREE.Mesh(g, cardMat(t)); m.layers.set(NOINK); return m;
};

// ---------------- the bedroom ----------------
const CARD_NAMES = ["kid_b_terrified"];
const ANA_AT: V3 = [-0.35, 0, 0.25];
const ANA_SCALE = 0.55; // a teen, about 1.2 m tall

type Built = {
  G: THREE.Group;
  ana: THREE.Mesh;
  hand: THREE.Mesh;
  doorPivot: THREE.Group;
  lever: THREE.Group;
  clockA: THREE.Mesh;
  clockB: THREE.Mesh;
};

const buildRoom = (T: Record<string, THREE.Texture>): Built => {
  const G = new THREE.Group();
  const wall = new THREE.MeshLambertMaterial({ map: wallTex(), side: THREE.DoubleSide });

  // floor and ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.5), lam("#3a2a20"));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; G.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.5), lam("#161c26", THREE.DoubleSide));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = 2.6; G.add(ceil);

  // side walls
  const lw = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.6), wall);
  lw.position.set(-2, 1.3, 0); lw.rotation.y = Math.PI / 2; lw.receiveShadow = true; G.add(lw);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.6), wall);
  rw.position.set(2, 1.3, 0); rw.rotation.y = -Math.PI / 2; rw.receiveShadow = true; G.add(rw);

  // back wall with a window hole (moonlight comes through it)
  const backShape = new THREE.Shape();
  backShape.moveTo(-2, 0); backShape.lineTo(2, 0); backShape.lineTo(2, 2.6); backShape.lineTo(-2, 2.6); backShape.lineTo(-2, 0);
  const win = new THREE.Path(); win.moveTo(0.5, 1.2); win.lineTo(1.3, 1.2); win.lineTo(1.3, 2.3); win.lineTo(0.5, 2.3); win.lineTo(0.5, 1.2);
  backShape.holes.push(win);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(backShape), wall);
  back.position.set(0, 0, -1.75); back.receiveShadow = true; G.add(back);

  // front wall: four plain pieces around the door opening (no hole geometry), the hall is behind it
  const wallPiece = (x0: number, x1: number, y0: number, y1: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), wall);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 1.75); m.receiveShadow = true; G.add(m);
  };
  wallPiece(-2, 0.45, 0, 2.6);   // left of the door
  wallPiece(1.35, 2, 0, 2.6);    // right of the door
  wallPiece(0.45, 1.35, 2.1, 2.6); // above the door

  // outside: night sky and moon behind the window
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ color: "#1c2a44" }));
  sky.position.set(0.9, 1.75, -2.4); sky.layers.set(NOINK); G.add(sky);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), new THREE.MeshBasicMaterial({ color: "#e8f1ff" }));
  moon.position.set(1.0, 2.0, -2.38); moon.layers.set(NOINK); G.add(moon);

  // door: a panel on a hinge at its left edge, with a lever handle on the free edge
  const doorPivot = new THREE.Group(); doorPivot.position.set(0.45, 0, 1.73); G.add(doorPivot);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.05), new THREE.MeshBasicMaterial({ color: "#6a4a32" }));
  panel.position.set(0.45, 1.05, 0); panel.layers.set(NOINK); doorPivot.add(panel);
  const lever = new THREE.Group(); lever.position.set(0.75, 1.0, 0.07); doorPivot.add(lever);
  lever.add(box(0.22, 0.05, 0.05, "#c8b48a", 0.11, 0, 0));
  // the hall glow: a warm plane right behind the door hole, visible when the door swings
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.1), new THREE.MeshBasicMaterial({ color: "#ffb06a", side: THREE.DoubleSide }));
  hall.position.set(0.9, 1.05, 1.8); hall.layers.set(NOINK); G.add(hall);

  // bed
  G.add(box(1.0, 0.35, 2.0, "#5b4636", -1.2, 0.175, -0.6));
  G.add(box(0.96, 0.18, 1.9, "#d8d3c8", -1.2, 0.44, -0.6));
  G.add(box(0.98, 0.08, 1.0, "#3c5a7a", -1.2, 0.56, -0.2));
  G.add(box(0.5, 0.12, 0.3, "#eeeae0", -1.2, 0.58, -1.35));
  G.add(box(1.02, 0.9, 0.06, "#3e2e22", -1.2, 0.45, -1.72));

  // nightstand with the clock
  G.add(box(0.4, 0.55, 0.4, "#4a3a2c", -0.45, 0.275, -1.45));
  G.add(box(0.36, 0.2, 0.1, "#2b2622", -0.45, 0.66, -1.42));
  const clockA = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: clockTex("3:04") }));
  clockA.position.set(-0.45, 0.66, -1.365); G.add(clockA);
  const clockB = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: clockTex("3:07") }));
  clockB.position.set(-0.45, 0.66, -1.365); clockB.visible = false; G.add(clockB);

  // wardrobe and rug
  G.add(box(0.9, 2.2, 0.55, "#5a4536", 1.5, 1.1, -1.45));
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4), lam("#5a2b2b"));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0.3, 0.004, -0.1); rug.receiveShadow = true; G.add(rug);

  // hand under the bed, at the foot edge (moved every frame)
  const hand = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), new THREE.MeshLambertMaterial({ map: handTex(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
  hand.position.set(-1.05, -0.25, 0.46); hand.layers.set(NOINK); G.add(hand);

  // Ana (toon card) standing by the bed
  const ana = makeCard(T["kid_b_terrified"]);
  ana.position.set(...ANA_AT); ana.scale.setScalar(ANA_SCALE); G.add(ana);

  // lights: cool moonlight through the window, one warm hall glow through the door
  G.add(new THREE.HemisphereLight("#5a7ab0", "#2e2219", 3.8));
  const moonLight = new THREE.DirectionalLight("#9fc0ff", 2.2);
  moonLight.position.set(-1.5, 3, 3); moonLight.target.position.set(0, 0, 0); G.add(moonLight, moonLight.target);
  const hallLight = new THREE.SpotLight("#ffa870", 3.5, 8, 0.9, 1, 1);
  hallLight.position.set(0.9, 1.5, 1.2); hallLight.target.position.set(0.9, 0.5, -0.8); G.add(hallLight, hallLight.target);

  return { G, ana, hand, doorPivot, lever, clockA, clockB };
};

// ---------------- camera keys: [frame, pos, target, fov] - piecewise linear; 1-frame steps are whip-pans ----------------
type Key = [number, V3, V3, number];
const KEYS: Key[] = [
  [0, [0.12, 1.0, 1.45], [-0.35, 0.7, 0.25], 70],
  [74, [0.05, 1.0, 1.1], [-0.35, 0.7, 0.1], 70],
  [150, [0.05, 1.0, 1.1], [-0.35, 0.7, 0.1], 70],
  [151, [-0.2, 1.15, 0.45], [-0.45, 0.66, -1.4], 40],
  [224, [-0.2, 1.15, 0.45], [-0.45, 0.66, -1.4], 40],
  [225, [-0.25, 1.3, -0.7], [0.9, 1.0, 1.75], 58],
  [299, [0.6, 1.15, -0.5], [0.9, 1.0, 1.75], 50],
  [300, [0.6, 1.15, -0.5], [0.9, 1.0, 1.75], 50],
  [390, [0.6, 1.15, -0.5], [0.9, 1.0, 1.75], 50],
  [480, [0.5, 1.2, -0.9], [0.9, 1.0, 1.75], 52],
  [570, [0.5, 1.2, -0.9], [0.9, 1.0, 1.75], 52],
  [571, [-0.9, 0.22, 1.3], [-1.0, 0.2, 0.4], 50],
  [750, [-0.9, 0.22, 1.3], [-1.0, 0.2, 0.4], 50],
];
const camAt = (f: number) => {
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [f0, p0, t0, z0] = KEYS[i], [f1, p1, t1, z1] = KEYS[i + 1];
    if (f <= f1) {
      const u = f1 === f0 ? 1 : (f - f0) / (f1 - f0);
      const L = (a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      return { pos: L(p0, p1), tgt: L(t0, t1), fov: z0 + (z1 - z0) * u };
    }
  }
  const last = KEYS[KEYS.length - 1];
  return { pos: last[1], tgt: last[2], fov: last[3] };
};

// ---------------- textures (cards) ----------------
const useTextures = () => {
  const [h] = useState(() => delayRender("cards"));
  const [T, setT] = useState<Record<string, THREE.Texture> | null>(null);
  useEffect(() => {
    const L = new THREE.TextureLoader();
    Promise.all(CARD_NAMES.map((n) => L.loadAsync(staticFile(`horror/cards/${n}.png`)))).then((ts) => {
      const r: Record<string, THREE.Texture> = {};
      ts.forEach((t, i) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; r[CARD_NAMES[i]] = t; });
      setT(r); continueRender(h);
    }).catch((e) => { console.error(e); continueRender(h); });
  }, [h]);
  return T;
};

// ---------------- 3D scene ----------------
const Room: React.FC<{ T: Record<string, THREE.Texture>; f: number }> = ({ T, f }) => {
  const { scene, camera, gl } = useThree();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const W = useMemo(() => buildRoom(T), [T]);
  const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

  // animate: handle turns, door swings a crack open, hand rises from under the bed
  W.lever.rotation.z = interpolate(f, [300, 320], [0, -0.7], clamp);
  W.doorPivot.rotation.y = interpolate(f, [330, 360, 480], [0, 0.12, 0.2], clamp);
  W.hand.position.y = interpolate(f, [590, 640], [-0.25, 0.2], clamp);
  W.clockA.visible = f < 570;
  W.clockB.visible = f >= 570;

  // camera (handheld shake in shot 1)
  const c = camAt(f), cam = camera as THREE.PerspectiveCamera;
  const shake: V3 = f < 150 ? [Math.sin(f * 1.7) * 0.012, Math.sin(f * 2.3) * 0.009, 0] : [0, 0, 0];
  cam.position.set(c.pos[0] + shake[0], c.pos[1] + shake[1], c.pos[2] + shake[2]);
  cam.lookAt(new THREE.Vector3(...c.tgt)); cam.fov = c.fov; cam.near = 0.02; cam.far = 80; cam.updateProjectionMatrix(); cam.layers.enable(NOINK);
  // Ana always faces the camera
  const yaw = Math.atan2(cam.position.x - W.ana.position.x, cam.position.z - W.ana.position.z);
  W.ana.rotation.set(0, yaw, 0);

  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, { widthNear: 4.4, widthFar: 3.0 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
  }), [scene, cam]);
  return (<>
    <primitive object={W.G} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
    </EffectComposer>
  </>);
};

// ---------------- 2D: phone screens (security photos) ----------------
const grain = (g: CanvasRenderingContext2D) => {
  for (let i = 0; i < 5000; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 800, y = (Math.sin(i * 78.233) * 12345.678) % 1080;
    g.fillStyle = `rgba(255,255,255,${(i % 7) / 60})`; g.fillRect(Math.abs(x), Math.abs(y), 2, 2);
  }
};
// photo A: the dark room, a sleeper in bed, a masked figure standing at the foot of the bed
const drawPhotoA = (g: CanvasRenderingContext2D) => {
  g.fillStyle = "#1a2231"; g.fillRect(0, 0, 800, 1080);
  g.fillStyle = "#24324a"; g.fillRect(0, 0, 800, 520);
  g.fillStyle = "#2c3446"; g.fillRect(120, 600, 560, 330);
  g.fillStyle = "#222a3a"; g.fillRect(100, 560, 600, 50);
  g.fillStyle = "#3b4a66"; g.beginPath(); g.ellipse(360, 700, 190, 70, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2a2014"; g.beginPath(); g.ellipse(230, 650, 55, 45, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#0b0c10"; g.fillRect(560, 330, 70, 360);
  g.fillStyle = "#e9ebf0"; g.beginPath(); g.ellipse(595, 300, 38, 48, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#000"; g.beginPath(); g.ellipse(582, 298, 6, 10, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(608, 298, 6, 10, 0, 0, Math.PI * 2); g.fill();
  grain(g);
};
// photo B: Ana under the covers, eyes open, looking straight at the camera
const drawPhotoB = (g: CanvasRenderingContext2D) => {
  g.fillStyle = "#1a2231"; g.fillRect(0, 0, 800, 1080);
  g.fillStyle = "#24324a"; g.fillRect(0, 0, 800, 300);
  g.fillStyle = "#2c3446"; g.fillRect(100, 300, 600, 780);
  g.fillStyle = "#e6e0d4"; g.beginPath(); g.ellipse(400, 430, 170, 120, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1a1412"; g.beginPath(); g.ellipse(400, 380, 190, 110, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#3b5d84"; g.fillRect(120, 520, 560, 560);
  g.fillStyle = "#fff"; g.beginPath(); g.ellipse(350, 445, 30, 24, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(450, 445, 30, 24, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#000"; g.beginPath(); g.arc(350, 447, 11, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(450, 447, 11, 0, Math.PI * 2); g.fill();
  grain(g);
};
const PhotoPhone: React.FC<{ variant: "A" | "B" }> = ({ variant }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, 800, 1080);
    if (variant === "A") drawPhotoA(g); else drawPhotoB(g);
  }, [variant]);
  return (
    <AbsoluteFill style={{ background: "#040508" }}>
      <div style={{ position: "absolute", left: 110, top: 170, width: 860, height: 1560, borderRadius: 90, background: "#15161b", boxShadow: "0 0 0 6px #2a2c33 inset" }} />
      <div style={{ position: "absolute", left: 150, top: 230, width: 780, height: 1440, borderRadius: 36, background: "#07080b", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 30, width: 780, textAlign: "center", color: "#d8dde6", fontFamily: "Arial, sans-serif", fontSize: 34, letterSpacing: 2 }}>FRONT BEDROOM · CAM 1</div>
        <canvas ref={ref} width={800} height={1080} style={{ position: "absolute", left: -10, top: 150, width: 800, height: 1080 }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 1200, textAlign: "center", color: "#ffffff", fontFamily: "'Arial Black', Impact, sans-serif", fontSize: 110 }}>3:07 AM</div>
        {variant === "B" && <div style={{ position: "absolute", left: 40, top: 1080 + 170, background: "#e0202a", color: "#fff", fontFamily: "Arial Black, Impact, sans-serif", fontSize: 40, padding: "8px 22px", borderRadius: 12 }}>NEW</div>}
      </div>
    </AbsoluteFill>
  );
};

// ---------------- captions (the lines, since there is no voice track yet) ----------------
const LINES: [number, number, string, string][] = [
  [0, 74, "No... no, no, NO!", "#ffffff"],
  [75, 149, "This photo was taken... tonight.", "#ffffff"],
  [151, 224, "Three minutes from now.", "#ffffff"],
  [226, 299, "Someone's in the hall.", "#ffffff"],
  [301, 389, "...Don't look.", "#ffffff"],
  [391, 479, "Nothing...", "#ffffff"],
  [661, 749, "Check your camera roll.", "#e0202a"],
];
const Caption: React.FC<{ f: number }> = ({ f }) => {
  const L = LINES.find(([a, b]) => f >= a && f <= b);
  if (!L) return null;
  const op = interpolate(f, [L[0], L[0] + 4], [0, 1], { extrapolateRight: "clamp", extrapolateLeft: "clamp" });
  return (
    <div style={{
      position: "absolute", left: 0, right: 0, top: 1560, textAlign: "center", opacity: op, padding: "0 60px",
      fontFamily: "'Arial Black', Impact, sans-serif", fontSize: 86, lineHeight: 1.05, color: L[3],
      textShadow: "0 6px 0 #0a0708, 0 -4px 0 #0a0708, 4px 0 0 #0a0708, -4px 0 0 #0a0708, 0 0 24px rgba(0,0,0,0.9)",
    }}>{L[2]}</div>
  );
};

// ---------------- the final card: 3:07 AM in red, black screen ----------------
const Ending: React.FC<{ f: number }> = ({ f }) => {
  const op = interpolate(f, [655, 668], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const flick = f >= 690 ? (Math.sin(f * 2.7) > -0.4 ? 1 : 0.35) : 0;
  return (
    <AbsoluteFill style={{ background: `rgba(0,0,0,${op})` }}>
      {f >= 690 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 820, textAlign: "center", fontFamily: "'Arial Black', Impact, sans-serif", fontSize: 250, color: "#e0202a", opacity: flick, textShadow: "0 0 40px rgba(224,32,42,0.6)" }}>3:07 AM</div>
      )}
    </AbsoluteFill>
  );
};

// ---------------- the composition ----------------
export const HorrorBedroom: React.FC = () => {
  const f = useCurrentFrame();
  const T = useTextures();
  const showScene = f < 75 || (f >= 150 && f < 480) || (f >= 570 && f < 668);
  if (!T) return null;
  return (
    <AbsoluteFill style={{ background: "#05060a" }}>
      {showScene && (
        <ThreeCanvas width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }} gl={{ antialias: false, toneMapping: THREE.NoToneMapping }} camera={{ fov: 70, near: 0.02, far: 80 }}>
          <Room T={T} f={f} />
        </ThreeCanvas>
      )}
      {f < 75 && <AbsoluteFill style={{ mixBlendMode: "screen", background: "radial-gradient(circle at 50% 78%, rgba(120,170,255,0.35) 0px, rgba(40,70,120,0.12) 380px, rgba(0,0,0,0) 900px)" }} />}
      {f >= 75 && f < 150 && <PhotoPhone variant="A" />}
      {f >= 480 && f < 570 && <PhotoPhone variant="B" />}
      <Ending f={f} />
      <Caption f={f} />
    </AbsoluteFill>
  );
};
