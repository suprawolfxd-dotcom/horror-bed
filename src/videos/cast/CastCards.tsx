// Exports one character card as a transparent PNG (1080 x 1800, same drawing and scale the Actor card uses),
// so Blender can stand it in the set as an image plane. Card = 600 x 1000 design units (1.296 m x 2.16 m),
// bottom edge 25 units below the floor line.
import React, { useEffect, useRef, useState } from "react";
import { continueRender, delayRender } from "remotion";
import { Pen, bodyFront, MILK, INK, type Outfit, type FrontOpts } from "../candy/toon";

const BLACK = "#1b1c21";
const ROBBER = (shape: Outfit["shape"], x: Partial<Outfit> = {}): Outfit =>
  ({ jacket: BLACK, pants: "#202127", boots: INK, skin: MILK, bold: true, shape, buttons: "#3a3b42", build: "stout", mask: "#0e0e12", hat: "cap", cap: "#141418", ...x });
const NED: Outfit = { jacket: "#30333a", pants: "#26282e", boots: "#0e0e10", skin: MILK, bold: true, shape: "egg", build: "slim", hat: "beanie", cap: "#232428", buttons: "#5a5d66", belt: null };
const MUM: Outfit = { jacket: "#e9dfe6", pants: "#e9dfe6", dress: "#e9dfe6", boots: "#b06a7a", skin: MILK, bold: true, shape: "round", hat: "bonnet", buttons: "#d6a3b4", belt: null };

const CAMO = ["#7d7550", "#5c5a3c", "#c9b98d", "#8f6f4a"];
const ARMY = (shape: Outfit["shape"], x: Partial<Outfit> = {}): Outfit =>
  ({ jacket: "#a8996f", pants: "#9a8b62", boots: "#6b5236", skin: MILK, bold: true, shape, camo: CAMO, plate: "#8a7650", hat: "combat", cap: "#8c8358", tags: true, belt: null, ...x });
export const RICO = ARMY("apple", { build: "adult" });
export const BENNY = ARMY("pear", { build: "slim", plate: "#5d6448", cap: "#6f7350" });
export const SARGE = ARMY("block", { build: "stout", moustache: "#4a3424", radio: true, plate: "#6f6248" });
const squad = (): Record<string, [Outfit, FrontOpts]> => {
  const r: Record<string, [Outfit, FrontOpts]> = {};
  const E: [string, Outfit, number, number, string[]][] = [
    ["rico", RICO, 21, 0.2, ["laugh", "grin", "smile", "shock", "terrified", "panic", "dazed", "neutral"]],
    ["benny", BENNY, 22, -0.3, ["smug", "grin", "laugh", "shock", "angry", "cry", "terrified", "sad", "panic", "neutral"]],
    ["sarge", SARGE, 23, 0.1, ["smile", "laugh", "stern", "shock", "angry", "sad", "furious", "neutral"]],
  ];
  for (const [n, o, seed, look, ex] of E) for (const e of ex) {
    r[`${n}_${e}`] = [o, { mode: "stand", expr: e as FrontOpts["expr"], wave: 0, blink: false, look, seed }];
    r[`${n}_${e}_sit`] = [o, { mode: "sit", expr: e as FrontOpts["expr"], wave: 0, blink: false, look, seed }];
  }
  return r;
};
export const CARDS: Record<string, [Outfit, FrontOpts]> = {
  ace: [ROBBER("egg"), { mode: "stand", expr: "grin", blink: false, look: 0.2, seed: 7 }],
  ace_up: [ROBBER("egg"), { mode: "stand", expr: "grin", wave: 0, blink: false, look: 0.2, seed: 7 }],
  brick_up: [ROBBER("block", { hat: "hair", hair: "#141418" }), { mode: "stand", expr: "stern", wave: 0, blink: false, look: 0.5, seed: 4 }],
  pip: [ROBBER("pear", { cap: "#26272e" }), { mode: "stand", expr: "nervous", blink: false, look: -0.5, seed: 2 }],
  ace_proud: [ROBBER("egg"), { mode: "stand", expr: "proud", wave: 0, blink: false, look: 0.1, seed: 7 }],
  brick_laugh: [ROBBER("block", { hat: "hair", hair: "#141418" }), { mode: "stand", expr: "laugh", wave: 0, blink: false, look: -0.3, seed: 4 }],
  pip_grin: [ROBBER("pear", { cap: "#26272e" }), { mode: "stand", expr: "grin", blink: false, look: 0.4, seed: 2 }],
  // Ned the burglar: ordinary 1930s clothes, no mask
  ned_grin: [NED, { mode: "stand", expr: "grin", wave: 0, blink: false, look: 0.15, seed: 6 }],
  ned_sneak: [NED, { mode: "stand", expr: "sneaky", blink: false, look: 0.9, seed: 6 }],
  ned_confused: [NED, { mode: "stand", expr: "confused", wave: 0, blink: false, look: 0.1, seed: 6 }],
  ned_shock: [NED, { mode: "stand", expr: "shock", blink: false, look: 0, seed: 6 }],
  ned_panic: [NED, { mode: "stand", expr: "panic", wave: 0, blink: false, look: -0.6, seed: 6 }],
  ned_nervous: [NED, { mode: "stand", expr: "nervous", blink: false, look: 0.5, seed: 6 }],
  ned_relief: [NED, { mode: "stand", expr: "relief", wave: 0, blink: false, look: 0, seed: 6 }],
  ned_laugh: [NED, { mode: "stand", expr: "laugh", wave: 0, blink: false, look: 0, seed: 6 }],
  ned_smug: [NED, { mode: "stand", expr: "smug", blink: false, look: 0.4, seed: 6 }],
  ned_terrified: [NED, { mode: "stand", expr: "terrified", blink: false, look: -0.3, seed: 6 }],
  ned_cry: [NED, { mode: "stand", expr: "cry", blink: false, look: 0, seed: 6 }],
  ned_sheepish: [NED, { mode: "stand", expr: "smile", wave: 0, blink: false, look: -0.4, seed: 6 }],
  // In This Town townsfolk (toon engine, milk-white heads, thin black limbs, bold clothes; a different head shape each)
  baker_smile: [{ jacket: "#f4f1ea", pants: "#3e4a6e", boots: INK, skin: MILK, bold: true, shape: "round", build: "stout", hat: "chef", moustache: "#5a4030", buttons: "#c9b48a", belt: "#c9a46a" }, { mode: "stand", expr: "smile", blink: false, look: -0.3, seed: 3 }],
  teacher_smile: [{ jacket: "#7b5ac9", pants: "#3b3f52", boots: INK, skin: MILK, bold: true, shape: "tall", build: "slim", hat: "hair", hair: "#4a3428", glasses: "#241726", buttons: "#d9c9ff", belt: null }, { mode: "stand", expr: "smile", blink: false, look: 0.2, seed: 8 }],
  nurse_relief: [{ jacket: "#f4f4f4", pants: "#f4f4f4", dress: "#f4f4f4", boots: INK, skin: MILK, bold: true, shape: "round", build: "adult", hat: "cap", cap: "#ffffff", buttons: "#c0353a", belt: null }, { mode: "stand", expr: "relief", wave: 0, blink: false, look: 0.1, seed: 9 }],
  oldlady_stern: [{ jacket: "#5a8fc2", pants: "#5a8fc2", dress: "#7a4f8a", boots: INK, skin: MILK, bold: true, shape: "pear", build: "adult", hat: "bonnet", buttons: "#f4efe4", belt: null }, { mode: "stand", expr: "stern", blink: false, look: 0.4, seed: 12 }],
  kid_a_grin: [{ jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", skin: MILK, bold: true, shape: "apple", build: "kid", hat: "cap", cap: "#e2453c", buttons: "#ffd27a", belt: null }, { mode: "stand", expr: "grin", blink: false, look: 0.3, seed: 14 }],
  kid_b_grin: [{ jacket: "#3fa7ff", pants: "#3b3f52", boots: "#f4f1ea", skin: MILK, bold: true, shape: "bun", build: "kid", hat: "beanie", cap: "#2f8a5a", buttons: "#dff3ff", belt: null }, { mode: "stand", expr: "laugh", blink: false, look: -0.2, seed: 15 }],
  milkman_shock: [{ jacket: "#f4f1ea", pants: "#3b5b9a", boots: INK, skin: MILK, bold: true, shape: "egg", build: "stout", hat: "cap", cap: "#2f5f8f", moustache: "#4a3020", buttons: "#e8c45a", belt: "#2f5f8f" }, { mode: "stand", expr: "shock", blink: false, look: 0, seed: 16 }],
  postman_shock: [{ jacket: "#b3262e", pants: "#2a2a34", boots: INK, skin: MILK, bold: true, shape: "block", build: "adult", hat: "cap", cap: "#22262e", buttons: "#e8c45a", belt: "#22262e" }, { mode: "stand", expr: "shock", blink: false, look: -0.1, seed: 17 }],
  policeman_stern: [{ jacket: "#22365e", pants: "#1b2b4a", boots: INK, skin: MILK, bold: true, shape: "block", build: "tall", hat: "cap", cap: "#1f3a6e", buttons: "#e8c45a", belt: "#0e0e10", moustache: "#5a5a5a" }, { mode: "stand", expr: "stern", blink: false, look: 0.1, seed: 18 }],
  newsagent_smile: [{ jacket: "#5d7a3a", pants: "#3b3f52", boots: INK, skin: MILK, bold: true, shape: "pear", build: "adult", hat: "tophat", buttons: "#c9b48a", belt: null, glasses: "#241726" }, { mode: "stand", expr: "smile", blink: false, look: 0.3, seed: 19 }],
  // USA vs RUSSIA squad: multicam uniforms, plate carriers, combat helmets (toon engine, a different head shape each)
  ...squad(),
  // Mum: nightcap and nightgown, round head
  mum_shock: [MUM, { mode: "stand", expr: "shock", blink: false, look: 0.3, seed: 11 }],
  mum_dazed: [MUM, { mode: "stand", expr: "dazed", blink: false, look: 0, seed: 11 }],
  mum_furious: [MUM, { mode: "stand", expr: "furious", wave: 0, blink: false, look: 0.2, seed: 11 }],
  mum_bored: [MUM, { mode: "stand", expr: "bored", wave: 0, blink: false, look: 0.1, seed: 11 }],
  kid_b_terrified: [{ jacket: "#3fa7ff", pants: "#3b3f52", boots: "#f4f1ea", skin: MILK, bold: true, shape: "bun", build: "kid", hat: "beanie", cap: "#2f8a5a", buttons: "#dff3ff", belt: null }, { mode: "stand", expr: "terrified", blink: false, look: -0.2, seed: 15 }],
  manager_sit: [{ jacket: "#6b7a8c", pants: "#3b3f5c", boots: INK, skin: MILK, bold: true, shape: "round", hat: "hair", hair: "#b8b0a2", glasses: "#241726", moustache: "#8a8070", buttons: "#f1efe6" }, { mode: "sit", expr: "terrified", wave: 0, blink: false, look: -0.3, seed: 1 }],
};

export const CastCard: React.FC<{ who: string }> = ({ who }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [h] = useState(() => delayRender("card"));
  useEffect(() => {
    const c = ref.current!; const g = c.getContext("2d")!;
    g.clearRect(0, 0, 1080, 1800); g.setTransform(1.8, 0, 0, 1.8, 0, 0);
    const [o, opts] = CARDS[who];
    bodyFront(new Pen(g), o, { light: -2.2, ...opts });
    continueRender(h);
  }, [who, h]);
  return <canvas ref={ref} width={1080} height={1800} style={{ width: 1080, height: 1800, background: "transparent" }} />;
};
