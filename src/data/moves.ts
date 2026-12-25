import { go, type Move, type Pair, type Pose, type Prop, type Pt } from "../lib/figure";

/**
 * How each exercise moves, drawn from scratch. An exercise stores a short code
 * such as "bench 45 db": a pattern from the list below, then its options.
 */
type Options = { has: (word: string) => boolean; number: (otherwise: number) => number };
type Pattern = (o: Options) => Move;

const LOADS = ["bar", "ez", "db", "hammer", "grip", "kettlebell"] as const;
const load = (o: Options, otherwise: Prop[] = []): Prop[] => { const found = LOADS.filter(o.has); return found.length ? found.map((is) => ({ is })) : otherwise; };

const STAND: Pose = { hip: [105, 74], torso: 90, leg: [-90, -90] };
const SIT: Pose = { hip: [104, 106], torso: 90, foot: [142, 146] };
const FRONT: Pose = { hip: [120, 74], torso: 90, leg: [-86, -90] };
const FRONT_SIT: Pose = { hip: [120, 110], torso: 90, leg: [-40, -90], short: [1, 1, 1, 0.62] };
/** Bent over, seen from the front: the back is nearly level, so it looks short. */
const FRONT_BENT: Pose = { hip: [120, 78], torso: 90, leg: [-84, -92], neck: -75, short: [0.45, 1, 1, 1] };
const FRONT_BENT_SIT: Pose = { ...FRONT_BENT, hip: [120, 112], leg: [-40, -90], short: [0.4, 0.95, 0.95, 0.62] };
const ABOVE: Pose = { hip: [120, 108], torso: 90, short: [0.2, 1, 1, 1] };

const SEAT: Prop = { is: "box", at: [86, 118], w: 34, h: 32 };
const FRONT_SEAT: Prop = { is: "box", at: [98, 122], w: 44, h: 28 };
const COLUMN: Prop = { is: "post", from: [214, -28], to: [214, 150] };
const pulley = (y: number, x = 208): Prop[] => [COLUMN, { is: "cable", from: [x, y] }];

/** Repeats a base pose with different arms. */
const arms = (base: Pose, ...list: Pair[]) => list.map((arm) => ({ ...base, arm }));
const seated = (o: Options): [Pose, Prop[]] => (o.has("sit") ? [SIT, [SEAT]] : [STAND, []]);
const frontSeated = (o: Options): [Pose, Prop[]] => (o.has("sit") ? [FRONT_SIT, [FRONT_SEAT]] : [FRONT, []]);

/** Lying on a bench tilted by `tilt` degrees, face up, head to the left. */
function lying(tilt: number): { base: Pose; pad: Prop[]; shoulder: Pt } {
  const hip: Pt = tilt > 20 ? [128, 112] : tilt < 0 ? [126, 92] : [128, 100];
  const neck = go(hip, 180 - tilt, 46);
  const under = (p: Pt): Pt => go(p, 270 - tilt, 13);
  const head = under(go(neck, 180 - tilt, 24));
  const seat = under(hip);
  const pad: Prop[] = [{ is: "pad", from: head, to: seat }, { is: "post", from: go(head, -tilt, 14), to: [go(head, -tilt, 14)[0], 150] }, { is: "post", from: seat, to: [seat[0], 150] }];
  if (tilt > 20) pad.push({ is: "pad", from: seat, to: [seat[0] + 20, seat[1] - 2] });
  const legs: Pose = tilt < 0 ? { hip, torso: 180 - tilt, foot: [172, 104] } : { hip, torso: 180 - tilt, foot: [172, 146] };
  if (tilt < 0) pad.push({ is: "pad", from: seat, to: [158, 92] }, { is: "pads", at: "ankle" });
  return { base: legs, pad, shoulder: [neck[0], neck[1] + 4] };
}
/** Chest down on a bench tilted by `tilt` degrees, head to the right, toes on the floor. */
function prone(tilt: number): { base: Pose; pad: Prop[] } {
  const hip: Pt = [98, 100 - tilt / 6];
  const under = (p: Pt): Pt => go(p, tilt - 90, 14);
  const [low, high] = [under(hip), under(go(hip, tilt, 44))];
  return { base: { hip, torso: tilt, foot: [52, 142], toe: [60, 149] }, pad: [{ is: "pad", from: low, to: high }, { is: "post", from: go(low, tilt, 20), to: [go(low, tilt, 20)[0] + 6, 150] }] };
}
const hinge = (torso: number, x = 90): Pose => ({ hip: [x, 82], torso, foot: [105, 146] });

const PATTERNS: Record<string, Pattern> = {
  // Presses
  bench(o) {
    const { base, pad, shoulder: [x, y] } = lying(o.number(0));
    const low: Pt = o.has("mid") ? [x + 9, y - 27] : [x + 12, y - 15];
    const props = [...pad, ...load(o)];
    if (o.has("mid")) props.push({ is: "post", from: [x + 30, y - 25], to: [x + 30, 150] });
    if (o.has("bands")) props.push({ is: "band", from: [x + 6, 150] });
    if (o.has("smith")) props.push({ is: "post", from: [x + 4, -28], to: [x + 4, 150] });
    if (o.has("lever")) props.push({ is: "lever", from: [x - 45, y - 45] });
    const frames: Pose[] = [{ ...base, hand: [x + 3, y - 48] }, { ...base, hand: low }];
    return { view: "side", lowerFirst: true, frames, props };
  },
  fly(o) {
    const base: Pose = { hip: [120, 100], torso: 90, short: [0.1, 1, 1, 1] };
    return { view: "end", lowerFirst: true, frames: arms(base, [78, 100], [-8, 22]), props: [{ is: "pad", from: [104, 120], to: [136, 120] }, { is: "post", from: [120, 122], to: [120, 150] }, { is: o.has("neutral") ? "hammer" : "db" }] };
  },
  machinePress(o) {
    const slope = o.number(0);
    const base: Pose = { ...SIT, torso: slope < 0 ? 105 : 95 };
    const [x, y]: Pt = slope < 0 ? [92, 66] : [100, 64];
    return { view: "side", frames: [{ ...base, hand: [x + 18, y + (slope < 0 ? 16 : slope > 0 ? 6 : 12)] }, { ...base, hand: go([x, y + 6], slope, 47) }], props: [SEAT, { is: "back" }, { is: "lever", from: slope < 0 ? [150, 0] : [170, slope > 0 ? 140 : 10] }, { is: "grip" }] };
  },
  dip(o) {
    const base: Pose = { hip: [106, 80], torso: 78, leg: [-80, -165] };
    const hand: Pt = [120, 88];
    const at = (y: number, torso = 78): Pose => ({ ...base, hip: [106, y], torso, hand });
    const props: Prop[] = [{ is: "pad", from: [92, 92], to: [150, 92] }, { is: "post", from: [146, 92], to: [146, 150] }];
    return { view: "side", lowerFirst: true, frames: o.has("mid") ? [at(88), at(101, 72)] : [at(82), at(108, 70)], props };
  },
  dipMachine: () => ({ view: "side", frames: arms(SIT, [-140, 0], [-95, -80]), props: [SEAT, { is: "back" }, { is: "lever", from: [180, 130] }, { is: "grip" }] }),
  benchDip: () => ({ view: "side", lowerFirst: true, frames: [94, 118].map((y): Pose => ({ hip: [104, y], torso: 90, hand: [88, 98], foot: [166, 142] })), props: [{ is: "box", at: [54, 102], w: 38, h: 48 }] }),
  pushup: () => ({ view: "side", lowerFirst: true, frames: [{ hip: [96, 118], torso: 22, hand: [138, 147], leg: [-154, -156] }, { hip: [96, 136], torso: 6, hand: [138, 147], leg: [-174, -174] }], props: [] }),

  // Shoulders
  press(o) {
    const [base, props] = frontSeated(o);
    const wide = o.has("bar");
    const low: Pair = wide ? [-62, 78] : [-40, 88];
    return { view: "front", frames: arms(base, low, [72, 94]), props: [...props, wide ? { is: "wideBar", half: 72 } : o.has("lever") ? { is: "lever", from: [226, 90] } : { is: o.has("hammer") ? "hammer" : "db" }] };
  },
  pushPress: () => ({ view: "front", quick: true, frames: [{ ...FRONT, arm: [-62, 78] }, { ...FRONT, hip: [120, 86], leg: [-52, -118], arm: [-62, 78] }, { ...FRONT, arm: [72, 94] }], props: [{ is: "wideBar", half: 72 }] }),
  arnold(o) {
    const [base, props] = frontSeated(o);
    return { view: "front", frames: [{ ...base, arm: [-95, 98] }, { ...base, arm: [-20, 90] }, { ...base, arm: [74, 94] }, { ...base, arm: [-20, 90] }], props: [...props, { is: "db" }] };
  },
  lateral(o) {
    const [base, props] = frontSeated(o);
    const bent = o.has("bent");
    if (o.has("lever")) props.push({ is: "lever", from: [160, 24] }, { is: "grip" });
    else props.push({ is: "db" });
    return { view: "front", frames: arms(base, bent ? [-80, 0] : o.has("front") ? [-98, -98] : [-82, -82], bent ? [0, -10] : [4, -4]), props };
  },
  cableLateral(o) {
    const lean = o.has("lean");
    const base: Pose = lean ? { ...FRONT, hip: [132, 78], torso: 72, foot: [116, 146], foot2: [104, 146], hand2: [92, 46] } : { ...FRONT, hip: [130, 74], arm2: [-120, -70] };
    return { view: "front", frames: arms(base, [-112, -125], [2, -6]), props: [{ is: "post", from: [74, -28], to: [74, 150] }, ...(lean ? [{ is: "post", from: [90, 0], to: [90, 60] } as Prop] : []), { is: "cable", from: [78, 142], side: "near" }] };
  },
  frontRaise(o) {
    const cable: Prop[] = [{ is: "post", from: [26, -28], to: [26, 150] }, { is: "cable", from: [32, 142] }];
    return { view: "side", frames: arms({ ...STAND, foot: [116, 146], foot2: [96, 146], leg: undefined }, [-88, -88], [2, 4]), props: o.has("db") ? [{ is: "hammer" }] : [...cable, { is: "grip" }] };
  },
  /** Lying back on a bench: raise forward, or out to the sides. */
  lyingRaise(o) {
    const { base, pad } = lying(45);
    if (o.has("front")) return { view: "side", frames: arms(base, [-90, -90], [30, 34]), props: [...pad, { is: "hammer" }] };
    const front: Pose = { ...FRONT_SIT, hip: [120, 112], short: [0.8, 1, 1, 0.62] };
    return { view: "front", frames: arms(front, [-80, -80], [4, -2]), props: [{ is: "pad", from: [120, 40], to: [120, 116] }, FRONT_SEAT, { is: "db" }] };
  },
  sixWay(o) {
    const [base, props] = frontSeated(o);
    const steps: Pair[] = [[-84, -84], [2, 0], [-10, 130], [84, 92], [-10, 130], [2, 0]];
    return { view: "front", frames: arms(base, ...steps), props: [...props, { is: "db" }] };
  },
  upright(o) {
    const wide = o.has("wide");
    const prop: Prop[] = o.has("cable") ? [{ is: "cable", from: [120, 148], at: "middle" }, { is: "grip" }] : [{ is: "wideBar", half: 70 }];
    return { view: "front", frames: arms(FRONT, wide ? [-80, -88] : [-94, -96], wide ? [0, -78] : [18, -128]), props: prop };
  },
  swordDraw: () => ({ view: "front", frames: [{ ...FRONT, torso: 84, arm: [-125, -140], arm2: [-40, -140] }, { ...FRONT, torso: 92, arm: [40, 48], arm2: [-40, -140] }], props: [{ is: "lever", from: [46, 146], side: "near" }, { is: "grip", side: "near" }] }),
  externalRotation: () => ({ view: "side", frames: [{ hip: [118, 128], torso: 172, arm: [-12, -40], arm2: [-165, -178], leg: [6, -14], leg2: [2, -10], toe: undefined }, { hip: [118, 128], torso: 172, arm: [-12, 82], arm2: [-165, -178], leg: [6, -14], leg2: [2, -10] }], props: [{ is: "db" }] }),
  shrug: () => ({ view: "front", frames: [{ ...FRONT, arm: [-84, -88], lift: 0 }, { ...FRONT, arm: [-84, -88], lift: 9 }], props: [{ is: "db" }] }),
  bandApart: () => ({ view: "above", frames: arms(ABOVE, [84, 92], [8, 4]), props: [{ is: "stretch" }] }),

  // Rear shoulders and traps
  rearRaise(o) {
    const base = o.has("sit") ? FRONT_BENT_SIT : FRONT_BENT;
    const up: Pair = o.has("swing") ? [-38, -40] : [4, -2];
    if (o.has("one")) return { view: "front", frames: [{ ...base, arm: [-88, -88], hand2: [92, 106] }, { ...base, arm: up, hand2: [92, 106] }], props: [{ is: "box", at: [72, 110], w: 34, h: 40 }, { is: "hammer", side: "near" }] };
    return { view: "front", quick: o.has("swing"), frames: arms(base, [-88, -88], up), props: [...(o.has("sit") ? [FRONT_SEAT] : []), { is: o.has("swing") ? "db" : "hammer" }] };
  },
  /** Chest on a bench or pad, arms out to the sides, seen from the front. */
  chestRaise(o) {
    const steep = o.has("steep");
    const base: Pose = { ...FRONT, hip: [120, steep ? 80 : 92], leg: [-78, -92], short: [steep ? 0.95 : 0.7, 1, 1, steep ? 0.9 : 0.75] };
    return { view: "front", frames: arms(base, [-88, -88], [4, -2]), props: [{ is: "hammer" }, { is: "frontPad" }] };
  },
  cableRearFly(o) {
    if (o.has("lying")) { const { base, pad } = lying(0); return { view: "side", frames: arms(base, [60, 60], [128, 40]), props: [...pad, { is: "cable", from: [214, 0] }, { is: "grip" }] }; }
    return { view: "above", frames: [{ ...ABOVE, arm: [150, 160], arm2: [150, 120] }, { ...ABOVE, arm: [10, 0], arm2: [150, 120] }], props: [{ is: "post", from: [70, 60], to: [70, 84] }, { is: "cable", from: [64, 92], side: "near" }] };
  },
  pecDeck(o) {
    const frames = arms(ABOVE, [84, 100], [6, 14]);
    const chest = o.has("rear");
    return { view: "above", lowerFirst: !chest, frames, props: [{ is: "pad", from: chest ? [104, 84] : [104, 120], to: chest ? [136, 84] : [136, 120] }, { is: "grip" }, { is: "lever", from: [138, 96] }] };
  },
  cableFly(o) {
    const [y, start, end]: [number, Pair, Pair] = o.has("high") ? [-20, [28, 40], [-62, -112]] : o.has("low") ? [140, [-40, -30], [-10, 120]] : [40, [-4, 4], [-22, 176]];
    const base: Pose = { ...FRONT, foot: [130, 146], foot2: [108, 146], leg: undefined };
    return { view: "front", lowerFirst: false, frames: arms(base, start, end), props: [{ is: "post", from: [14, -28], to: [14, 150] }, { is: "post", from: [226, -28], to: [226, 150] }, { is: "cable", from: [222, y] }, { is: "grip" }] };
  },
  facePull(o) {
    const [base, props] = seated(o);
    const y = base.hip[1] - 58;
    const b: Pose = o.has("sit") ? base : { ...base, leg: undefined, foot: [116, 146], foot2: [96, 146] };
    return { view: "side", frames: [{ ...b, arm: [6, 6] }, { ...b, arm: [-172, 28], short: [1, 0.75, 1, 1] }], props: [...props, ...pulley(y), { is: "grip" }] };
  },
  proneY(o) {
    const { base, pad } = prone(35);
    return { view: "side", frames: arms(base, [-90, -90], [36, 38]), props: [...pad, { is: "hammer" }, ...(o.has("bar") ? [{ is: "bar" } as Prop] : [])] };
  },
  cableY: () => ({ view: "side", frames: [{ ...STAND, hip: [95, 74], arm: [-50, -50], arm2: [-60, 60] }, { ...STAND, hip: [95, 74], arm: [72, 74], arm2: [-60, 60] }], props: [...pulley(142).slice(0, 1), { is: "cable", from: [208, 142], side: "near" }, { is: "grip" }] }),

  // Pulls
  pulldown(o) {
    const wide = o.has("wide");
    const close = o.has("close");
    const base = FRONT_SIT;
    const up: Pair = wide ? [48, 52] : close ? [82, 106] : [66, 82];
    const down: Pair = wide ? [-40, 74] : close ? [-80, 108] : [-58, 84];
    const frames: Pose[] = arms(base, up, down);
    if (o.has("quarter")) frames.push({ ...base, arm: close ? [-30, 100] : [-10, 80] }, { ...base, arm: down });
    return { view: "front", quick: o.has("quarter"), frames, props: [FRONT_SEAT, { is: "pads", at: "knee" }, { is: "cable", from: [120, -28], at: "middle" }, { is: "wideBar", half: wide ? 62 : close ? 12 : 44, plates: false }] };
  },
  leanPulldown: () => ({ view: "side", frames: arms({ ...SIT, hip: [98, 106], torso: 116, foot: [138, 146] }, [66, 66], [-88, 58]), props: [{ is: "box", at: [80, 118], w: 34, h: 32 }, { is: "pads", at: "knee" }, { is: "cable", from: [140, -26] }, { is: "grip" }] }),
  pullup(o) {
    const hand: Pt = [o.has("close") ? 138 : 146, -14];
    const y = (v: number): Pose => ({ ...FRONT, hip: [120, v], hand, leg: [-88, -92], short: [1, 1, 1, 0.8] });
    const bar: Prop = o.has("neutral") ? { is: "grip" } : { is: "post", from: [60, -16], to: [180, -16] };
    return { view: "front", frames: [y(78), y(48)], props: [bar, ...(o.has("neutral") ? [{ is: "post", from: [60, -22], to: [180, -22] } as Prop] : [])] };
  },
  row(o) {
    const base = hinge(o.number(18));
    if (o.has("one")) {
      const b: Pose = { hip: [92, 82], torso: 8, foot: [84, 146], hand2: [146, 110], leg2: [-85, -178] };
      return { view: "side", frames: [{ ...b, arm: [-90, -90] }, { ...b, arm: [-196, -88] }], props: [{ is: "pad", from: [66, 121], to: [160, 116] }, { is: "post", from: [112, 118], to: [112, 150] }, { is: "hammer", side: "near" }] };
    }
    return { view: "side", frames: arms(base, [-90, -90], [-190, -84]), props: o.has("landmine") ? [{ is: "lever", from: [16, 146] }, { is: "bar" }] : load(o) };
  },
  /** Bent over with the elbows out to the sides, seen from the front. */
  wideRow: (o) => ({ view: "front", frames: o.has("one") ? [{ ...FRONT_BENT, arm: [-88, -88], hand2: [92, 100] }, { ...FRONT_BENT, arm: [14, -90], hand2: [92, 100] }] : arms(FRONT_BENT, o.has("db") ? [-88, -88] : [-70, -88], [12, -86]), props: o.has("one") ? [{ is: "box", at: [72, 104], w: 34, h: 46 }, { is: "db", side: "near" }] : [o.has("db") ? { is: "db" } : { is: "wideBar", half: 74 }] }),
  proneRow(o) {
    const { base, pad } = prone(o.number(35));
    return { view: "side", frames: arms(base, [-90, -90], [-172, -86]), props: [...pad, ...load(o, [{ is: "hammer" }]), ...(o.has("lever") ? [{ is: "lever", from: [190, 146] } as Prop] : [])] };
  },
  cableRow(o) {
    const base: Pose = { hip: [84, 108], torso: 92, foot: [146, 122], toe: [150, 110] };
    return { view: "side", frames: [{ ...base, torso: 76, arm: [-8, -8] }, { ...base, arm: [-128, 4] }], props: [{ is: "box", at: [60, 120], w: 48, h: 30 }, { is: "post", from: [156, 100], to: [156, 134] }, ...pulley(84), o.has("bar") ? { is: "ez", r: 5 } : { is: "grip" }] };
  },
  machineRow(o) {
    const stand = o.has("stand");
    const base: Pose = stand ? { ...STAND, hip: [94, 78], torso: 74, foot: [90, 146], leg: undefined } : { ...SIT, hip: [92, 106], foot: [126, 146] };
    const start: Pair = o.has("high") ? [58, 56] : [2, 2];
    const end: Pair = o.has("high") ? [-125, 52] : stand ? [-165, 4] : [-138, 4];
    const pad: Prop = stand ? { is: "pad", from: [118, 60], to: [124, 36] } : { is: "pad", from: [108, 88], to: [108, 60] };
    return { view: "side", frames: arms(base, start, end), props: [...(stand ? [] : [{ is: "box", at: [74, 118], w: 34, h: 32 } as Prop]), pad, { is: "post", from: [stand ? 124 : 108, stand ? 60 : 88], to: [stand ? 134 : 128, 150] }, { is: "lever", from: o.has("high") ? [200, -10] : [186, 140] }, { is: "grip" }] };
  },
  pullover(o) {
    const { base, pad } = lying(o.number(0));
    const frames = arms(base, [86, 90], [172, 186]);
    if (o.has("across")) {
      const b: Pose = { hip: [128, 104], torso: 172, foot: [164, 146] };
      return { view: "side", lowerFirst: true, frames: arms(b, [84, 90], [170, 184]), props: [{ is: "box", at: [72, 112], w: 28, h: 38 }, { is: "hammer" }] };
    }
    return { view: "side", lowerFirst: true, frames, props: [...pad, { is: "hammer" }] };
  },
  straightPulldown: () => ({ view: "side", frames: arms({ hip: [82, 80], torso: 55, foot: [92, 146] }, [42, 44], [-100, -92]), props: [...pulley(-14), { is: "grip" }] }),

  // Biceps
  curl(o) {
    const low = o.has("cable");
    const [stand, props] = seated(o);
    const base: Pose = low ? { ...stand, hip: [95, 74] } : stand;
    const start: Pair = [-90, -86];
    const top: Pair = [-82, 62];
    const frames: Pose[] = o.has("alternate") ? [{ ...base, arm: top, arm2: start }, { ...base, arm: start, arm2: top }] : arms(base, start, top);
    return { view: "side", frames, props: [...props, ...(low ? pulley(142) : []), ...load(o, [{ is: "db" }])] };
  },
  crossCurl: () => ({ view: "front", frames: [{ ...FRONT, arm: [-84, -86], arm2: [-96, -94] }, { ...FRONT, arm: [-88, 128], arm2: [-96, -94] }], props: [{ is: "hammer" }] }),
  inclineCurl(o) {
    const { base, pad } = lying(o.number(55));
    return { view: "side", frames: arms(base, [-90, -88], [-84, 52]), props: [...pad, { is: "db" }] };
  },
  preacher(o) {
    const base: Pose = { ...SIT, hip: [84, 104], torso: 76, foot: [120, 146] };
    const one = o.has("one");
    const set = (lower: number): Pose => ({ ...base, arm: [-42, lower], ...(one ? { arm2: [-60, 10] as Pair } : {}) });
    return { view: "side", frames: [set(-36), set(84)], props: [{ is: "box", at: [66, 116], w: 34, h: 34 }, { is: "pad", from: [104, 76], to: [128, 100] }, { is: "post", from: [118, 92], to: [118, 150] }, ...(o.has("lever") ? [{ is: "lever", from: [117, 82] } as Prop] : []), ...load(o, [{ is: "grip" }]).map((p) => (one ? { ...p, side: "near" } as Prop : p))] };
  },
  spider(o) {
    const { base, pad } = prone(48);
    return { view: "side", frames: arms(base, [-90, -88], [-86, 52]), props: [...pad, ...load(o, [{ is: "db" }])] };
  },
  bentCurl: (o) => ({ view: "side", frames: arms(hinge(16), [-90, -88], [-86, 42]), props: load(o, [{ is: "bar" }]) }),
  zottman: () => ({ view: "side", frames: arms(SIT, [-90, -86], [-82, 62]), props: [SEAT, { is: "db" }] }),
  wristCurl: () => ({ view: "side", frames: [-60, 45].map((wrist): Pose => ({ ...SIT, torso: 62, arm: [-78, -4], wrist })), props: [SEAT, { is: "db" }] }),

  // Triceps
  pushdown(o) {
    const base: Pose = { ...STAND, hip: [100, 74], torso: 86 };
    const down: Pair = [-90, -84];
    const up: Pair = [-88, 56];
    const one = o.has("one");
    return { view: "side", frames: [up, down].map((arm) => ({ ...base, arm, ...(one ? { arm2: [-130, -40] as Pair } : {}) })), props: [{ is: "post", from: [150, -28], to: [150, 150] }, { is: "cable", from: [144, -24], side: one ? "near" : undefined }, { is: "grip", side: one ? "near" : undefined }] };
  },
  overheadExt(o) {
    const [base, props] = seated(o);
    const frames: Pose[] = arms(base, [84, 88], [80, 226]);
    if (o.has("one")) for (const f of frames) f.arm2 = [-70, -20];
    if (o.has("cable")) { props.push({ is: "post", from: [26, -28], to: [26, 150] }, { is: "cable", from: [32, 50] }); return { view: "side", frames: [frames[1], frames[0]], props: [...props, { is: "grip" }] }; }
    return { view: "side", lowerFirst: true, frames, props: [...props, ...load(o, [{ is: "db" }]).map((p) => (o.has("one") ? { ...p, side: "near" } as Prop : p))] };
  },
  forwardExt: () => ({ view: "side", frames: arms({ hip: [88, 78], torso: 48, foot: [122, 146], foot2: [70, 146] }, [34, 158], [30, 22]), props: [{ is: "post", from: [26, -28], to: [26, 150] }, { is: "cable", from: [32, -20] }, { is: "grip" }] }),
  skull(o) {
    const { base, pad } = lying(o.number(0));
    return { view: "side", lowerFirst: true, frames: arms(base, [92, 90], [98, 206]), props: [...pad, ...load(o, [{ is: "hammer" }])] };
  },

  // Squats, presses and lunges
  squat(o) {
    const half = o.has("mid");
    const heel = o.has("heel");
    const front = o.has("front") || o.has("goblet");
    const foot: Pt = heel ? [107, 140] : [108, 146];
    const arm: Pose = front ? (o.has("goblet") ? { hip: [0, 0], torso: 0, arm: [-70, 78] } : { hip: [0, 0], torso: 0, arm: [2, 160] }) : o.has("free") ? { hip: [0, 0], torso: 0, arm: [-20, 60] } : o.has("belt") ? { hip: [0, 0], torso: 0, arm: [-30, 0] } : { hip: [0, 0], torso: 0, arm: [-125, 70] };
    const top: Pose = { ...arm, hip: [106, heel ? 70 : 75], torso: 88, foot, ...(heel ? { toe: [121, 147] as Pt } : {}) };
    const low: Pose = { ...top, hip: half ? [90, 96] : [front || heel || o.has("smith") ? 86 : 80, 116], torso: half ? 68 : front || heel || o.has("smith") ? 72 : 58 };
    const props: Prop[] = [];
    if (heel) props.push({ is: "wedge", at: [100, 150] });
    if (o.has("box")) props.push({ is: "box", at: [46, 128], w: 38, h: 22 });
    if (half) props.push({ is: "post", from: [150, 60], to: [150, 150] }, { is: "post", from: [96, 62], to: [154, 62] });
    if (o.has("smith")) props.push({ is: "post", from: [102, -28], to: [102, 150] });
    if (o.has("bands")) props.push({ is: "band", from: [112, 150], at: front ? "chest" : "neck" });
    if (o.has("belt")) props.push({ is: "cable", from: [112, 148], at: "hip" }, { is: "post", from: [140, 40], to: [140, 150] });
    props.push(...(o.has("goblet") ? [{ is: "hammer" } as Prop] : o.has("free") || o.has("belt") ? [] : [{ is: "bar", at: front ? "chest" : "neck" } as Prop]));
    if (o.has("jump")) return { view: "side", quick: true, frames: [{ ...top }, { ...low, hip: [92, 98], torso: 66, arm: [-140, -120] }, { ...top, hip: [106, 48], foot: undefined, toe: undefined, leg: [-88, -92], arm: [-60, 0] }], props: o.has("step") ? [{ is: "box", at: [150, 116], w: 44, h: 34 }] : [] };
    return { view: "side", lowerFirst: true, frames: half ? [low, top] : [top, low], props: half ? props : props };
  },
  boxJump: () => ({ view: "side", quick: true, frames: [{ hip: [66, 100], torso: 60, foot: [70, 146], arm: [-150, -130] }, { hip: [106, 44], torso: 78, leg: [-30, -110], arm: [20, 40] }, { hip: [152, 82], torso: 62, foot: [164, 118], arm: [0, 10] }, { hip: [162, 46], torso: 90, foot: [164, 118], arm: [-90, -88] }], props: [{ is: "box", at: [140, 122], w: 58, h: 28 }] }),
  hack(o) {
    const lean = o.has("pendulum") ? 100 : 112;
    const foot: Pt = [140, 136];
    const pose = (deep: number): Pose => ({ hip: [116 + deep * (o.has("pendulum") ? -4 : 12), 70 + deep * 38], torso: lean + (o.has("pendulum") ? deep * 14 : 0), foot, toe: [152, 130], arm: [-40, 60] });
    return { view: "side", lowerFirst: true, frames: [pose(0), pose(1)], props: [{ is: "back" }, { is: "pad", from: [128, 150], to: [160, 133] }, ...(o.has("pendulum") ? [{ is: "lever", from: [60, -20], at: "neck" } as Prop] : [{ is: "post", from: [70, 0], to: [126, 150] } as Prop])] };
  },
  legPress(o) {
    const hip: Pt = [82, 116];
    const at = (d: number, tip = 0): Pose => { const foot = go(hip, 36, d); return { hip, torso: 138, arm: [-60, -20], foot, toe: go(foot, 126 + tip, 13), ...(o.has("one") ? { foot2: [116, 146] as Pt, toe2: [129, 148] as Pt } : {}) }; };
    const props: Prop[] = [{ is: "pad", from: [36, 86], to: [74, 126] }, { is: "pad", from: [74, 128], to: [98, 128] }];
    if (o.has("calf")) {
      // The balls of the feet stay on the edge of the platform while the heels move.
      const move = (ankle: number, tip: number): Pose => { const foot = go(hip, 36, ankle); return { hip, torso: 138, arm: [-60, -20], foot, toe: go(foot, tip, 13) }; };
      const [deep, high] = [move(57, 118), move(67, 58)];
      const frames = o.has("double") ? [deep, move(60, 98), deep, high, move(64, 76), high] : [high, deep];
      return { view: "side", lowerFirst: true, quick: o.has("double"), frames, props: [...props, { is: "platform", angle: 36, at: "toe" }] };
    }
    return { view: "side", lowerFirst: true, frames: [at(69), at(38)], props: [...props, { is: "platform", angle: 36 }] };
  },
  splitSquat(o) {
    const raised = o.has("back");
    const front = o.has("front");
    const foot: Pt = front ? [138, 136] : [132, 146];
    const foot2: Pt = raised ? [58, 106] : [66, 138];
    const toe2: Pt = raised ? [48, 110] : [76, 148];
    const pose = (hip: Pt): Pose => ({ hip, torso: 84, foot, foot2, toe2, toe: [foot[0] + 13, foot[1] + 2], arm: [-90, -88] });
    return { view: "side", lowerFirst: true, frames: [pose([108, front ? 78 : 80]), pose([100, front ? 112 : 110])], props: [...(raised ? [{ is: "box", at: [34, 112], w: 32, h: 38 } as Prop] : []), ...(front ? [{ is: "box", at: [126, 140], w: 34, h: 10 } as Prop] : []), { is: "hammer" }] };
  },
  lunge(o) {
    const bar = o.has("bar");
    const arm: Pair = bar ? [-125, 70] : [-90, -88];
    const step = (hip: Pt, foot: Pt, foot2: Pt, toe?: Pt, toe2?: Pt): Pose => ({ hip, torso: 86, arm, foot, foot2, toe: toe ?? [foot[0] + 13, foot[1] + 2], toe2: toe2 ?? [foot2[0] + 13, foot2[1] + 2] });
    const up = step([106, 75], [106, 146], [106, 146]);
    const load: Prop = bar ? { is: "bar", at: "neck" } : { is: "hammer" };
    if (o.has("drop")) {
      const top = step([134, 62], [134, 134], [134, 134]);
      return { view: "side", lowerFirst: true, frames: [top, step([106, 104], [140, 134], [66, 138], undefined, [76, 148]), top, step([106, 104], [66, 138], [140, 134], [76, 148])], props: [{ is: "box", at: [122, 138], w: 40, h: 12 }, load] };
    }
    const near = step([106, 110], [138, 146], [68, 138], undefined, [78, 148]);
    const far = step([106, 110], [68, 138], [138, 146], [78, 148]);
    return { view: "side", lowerFirst: true, frames: [near, up, far, up], props: [load] };
  },
  stepup: () => ({ view: "side", frames: [{ hip: [98, 78], torso: 74, foot: [128, 118], foot2: [92, 146], arm: [-90, -88] }, { hip: [126, 48], torso: 88, foot: [128, 118], foot2: [120, 118], arm: [-90, -88] }], props: [{ is: "box", at: [112, 122], w: 48, h: 28 }, { is: "hammer" }] }),
  sissy: () => ({ view: "side", lowerFirst: true, frames: [{ hip: [106, 74], torso: 90, foot: [104, 144], toe: [116, 149], arm: [-20, 0] }, { hip: [100, 108], torso: 128, foot: [104, 138], toe: [116, 149], arm: [20, 10] }], props: [{ is: "post", from: [160, 30], to: [160, 150] }] }),
  legExt: () => ({ view: "side", frames: [-100, -4].map((shin): Pose => ({ hip: [92, 98], torso: 98, arm: [-80, -60], leg: [0, shin] })), props: [{ is: "box", at: [72, 110], w: 48, h: 40 }, { is: "back" }, { is: "lever", from: [128, 98], at: "ankle" }, { is: "pads", at: "ankle" }] }),
  spread(o) {
    const [a, b] = o.has("in") ? [-12, -62] : [-62, -12];
    return { view: "front", frames: [a, b].map((thigh): Pose => ({ ...FRONT_SIT, arm: [-74, -96], leg: [thigh, -90] })), props: [FRONT_SEAT, { is: "pads", at: "knee" }] };
  },

  // Hips and hamstrings
  deadlift(o) {
    const pins = o.has("pins");
    const wide = o.has("wide");
    const trap = o.has("trap");
    const low: Pose = pins ? { hip: [84, 90], torso: 42, foot: [108, 146], arm: [-92, -90] } : { hip: [82, wide ? 112 : trap ? 110 : 106], torso: wide ? 32 : trap ? 46 : 36, foot: [106, 146], arm: [-92, -90] };
    const top: Pose = { hip: [106, 75], torso: 90, foot: [106, 146], arm: [-86, -84] };
    return { view: "side", frames: [low, top], props: [...(pins ? [{ is: "post", from: [92, 126], to: [150, 126] }, { is: "post", from: [150, 40], to: [150, 150] }] as Prop[] : []), trap ? { is: "bar", r: 12 } : { is: "bar", r: 14 }] };
  },
  rdl(o) {
    const stiff = o.has("stiff");
    const top: Pose = { hip: [104, 75], torso: 90, foot: [106, 146], arm: [-86, -84] };
    const low: Pose = { hip: [84, stiff ? 80 : 84], torso: stiff ? 2 : 8, foot: [106, 146], arm: [-96, -92] };
    return { view: "side", lowerFirst: true, frames: [top, low], props: load(o, [{ is: "bar", r: 12 }]) };
  },
  goodMorning: () => ({ view: "side", lowerFirst: true, frames: [{ hip: [106, 75], torso: 88, foot: [106, 146], arm: [-125, 70] }, { hip: [84, 82], torso: 14, foot: [106, 146], arm: [160, -10] }], props: [{ is: "bar", at: "neck" }] }),
  swing: () => ({ view: "side", quick: true, frames: [{ hip: [84, 86], torso: 26, foot: [106, 146], arm: [-128, -124] }, { hip: [106, 75], torso: 92, foot: [106, 146], arm: [-4, 0] }], props: [{ is: "kettlebell" }] }),
  legCurl(o) {
    const line = (shin: number): Pose => ({ hip: [104, 96], torso: 0, neck: 0, arm: [-75, -20], leg: [184, shin] });
    if (o.has("sit")) return { view: "side", frames: [4, -108].map((shin): Pose => ({ hip: [92, 98], torso: 98, arm: [-40, 10], leg: [0, shin] })), props: [{ is: "box", at: [72, 110], w: 40, h: 40 }, { is: "back" }, { is: "lever", from: [128, 98], at: "ankle" }, { is: "pads", at: "ankle" }] };
    if (o.has("stand")) return { view: "side", frames: [-94, -196].map((shin): Pose => ({ ...STAND, torso: 80, leg: [-90, shin], leg2: [-90, -90], arm: [-20, 20] })), props: [{ is: "pad", from: [120, 74], to: [120, 100] }, { is: "post", from: [146, 20], to: [146, 150] }, { is: "pads", at: "ankle", side: "near" }] };
    return { view: "side", frames: [line(186), line(74)], props: [{ is: "pad", from: [78, 110], to: [164, 110] }, { is: "post", from: [92, 112], to: [92, 150] }, { is: "post", from: [146, 112], to: [146, 150] }, { is: "lever", from: [68, 98], at: "ankle" }, { is: "pads", at: "ankle" }] };
  },
  backExt: (o) => ({ view: "side", lowerFirst: true, frames: [28, -62].map((torso): Pose => ({ hip: [112, 86], torso, arm: o.has("arms") ? [torso - 90, torso + 100] : [torso - 130, torso + 60], leg: [206, 206] })), props: [{ is: "pad", from: [92, 106], to: [118, 94] }, { is: "post", from: [104, 102], to: [104, 150] }, { is: "pads", at: "ankle" }] }),
  hipThrust: () => ({ view: "side", frames: [{ hip: [124, 124], torso: 152, foot: [158, 146], arm: [-30, -10], neck: 130 }, { hip: [124, 98], torso: 180, foot: [158, 146], arm: [-20, 0], neck: 160 }], props: [{ is: "box", at: [52, 110], w: 34, h: 40 }, { is: "bar", at: "lap" }] }),

  // Calves and shins
  calf(o) {
    const toe: Pt = [122, 138];
    const one = o.has("one");
    const pose = (heel: number, x: number): Pose => ({ ...STAND, hip: [x, heel - 71], leg: undefined, foot: [x, heel], toe, arm: o.has("machine") ? [-60, 60] : [-20, 30], ...(one ? { leg2: [-95, -140] as Pair, toe2: undefined, arm2: [-20, 30] as Pair } : {}) });
    const props: Prop[] = [{ is: "box", at: [116, 141], w: 36, h: 9 }];
    if (o.has("machine")) props.push({ is: "pads", at: "neck" }, { is: "lever", from: [190, 10], at: "neck" }, { is: "post", from: [190, 10], to: [190, 150] });
    else props.push({ is: "post", from: [156, 0], to: [156, 150] });
    if (o.has("donkey")) return { view: "side", frames: [144, 126].map((y): Pose => ({ hip: [110, y - 71], torso: 10, foot: [111, y], toe, arm: [-80, -40] })), props: [{ is: "box", at: [116, 141], w: 36, h: 9 }, { is: "post", from: [176, 104], to: [176, 150] }, { is: "pad", from: [160, 104], to: [190, 104] }] };
    return { view: "side", frames: [pose(145, 110), pose(126, 113)], props };
  },
  seatedCalf: () => ({ view: "side", frames: [146, 130].map((y): Pose => ({ hip: [84, 108], torso: 90, foot: [122, y], toe: [135, 138], arm: [-60, 0] })), props: [{ is: "box", at: [66, 120], w: 34, h: 30 }, { is: "box", at: [130, 141], w: 28, h: 9 }, { is: "lever", from: [172, 126], at: "knee" }, { is: "pads", at: "knee" }] }),
  tibialis: () => ({ view: "side", frames: [[128, 148], [124, 134]].map((toe): Pose => ({ hip: [92, 80], torso: 96, foot: [114, 146], toe: toe as Pt, arm: [-90, -90] })), props: [{ is: "post", from: [72, -10], to: [72, 150] }] }),

  // Core
  lyingLegs: () => ({ view: "side", frames: [{ hip: [116, 136], torso: 180, arm: [-6, 0], leg: [6, 6] }, { hip: [116, 136], torso: 180, arm: [-6, 0], leg: [88, 90] }], props: [] }),
  garhammer(o) {
    if (o.has("hang")) return { view: "side", frames: [{ hip: [106, 80], torso: 90, arm: [88, 90], leg: [2, -90] }, { hip: [112, 74], torso: 104, arm: [82, 86], leg: [64, -40] }], props: [{ is: "post", from: [80, -20], to: [140, -20] }] };
    return { view: "side", frames: [{ hip: [116, 116], torso: 158, arm: [150, 170], leg: [78, 0] }, { hip: [110, 108], torso: 158, arm: [150, 170], leg: [118, 14] }], props: [{ is: "pad", from: [44, 104], to: [150, 146] }, { is: "post", from: [56, 108], to: [56, 150] }, { is: "grip" }] };
  },
  hangingLegs: () => ({ view: "side", frames: [{ hip: [106, 80], torso: 90, arm: [88, 90], leg: [-90, -92] }, { hip: [108, 78], torso: 100, arm: [84, 88], leg: [12, 10] }], props: [{ is: "post", from: [80, -20], to: [140, -20] }] }),
  crunch(o) {
    if (o.has("kneel")) return { view: "side", frames: [{ hip: [92, 112], torso: 74, arm: [20, 130], leg: [-90, -176] }, { hip: [92, 114], torso: 12, neck: -30, arm: [-50, 60], leg: [-90, -176] }], props: [...pulley(-20), { is: "grip" }] };
    const base: Pose = { ...STAND, hip: [92, 78], leg: undefined, foot: [100, 146] };
    return { view: "side", frames: [{ ...base, torso: 88, neck: 86, arm: [-60, 96] }, { ...base, hip: [86, 80], torso: 42, neck: 5, arm: [-80, 50] }], props: [{ is: "post", from: [40, -28], to: [40, 150] }, { is: "cable", from: [46, -24] }, { is: "grip" }] };
  },
  plank: () => ({ view: "side", still: true, frames: [{ hip: [104, 122], torso: 14, arm: [-90, 0], leg: [-164, -164], toe: [40, 149] }, { hip: [104, 121], torso: 14, arm: [-90, 0], leg: [-164, -164], toe: [40, 149] }], props: [] }),
  rollout: () => ({ view: "side", lowerFirst: true, frames: [{ hip: [84, 112], torso: 34, hand: [128, 138], leg: [-90, -178] }, { hip: [102, 124], torso: 8, arm: [-6, -10], leg: [-128, -178] }], props: [{ is: "wheel" }] }),
  pallof: () => ({ view: "above", frames: [{ ...ABOVE, arm: [-20, 150] }, { ...ABOVE, arm: [102, 106] }], props: [{ is: "cable", from: [222, 70], at: "middle" }, { is: "post", from: [226, 56], to: [226, 84] }] }),

  // Whole body
  walk(o) {
    const push = o.has("push");
    const pull = o.has("pull");
    const base: Pose = push ? { hip: [82, 84], torso: 46, arm: [-20, 40] } : pull ? { hip: [96, 86], torso: 98, arm: [-14, -8] } : { hip: [106, 78], torso: 88, arm: [-90, -88] };
    const x = push ? 72 : pull ? 104 : 106;
    const feet = (a: Pt, b: Pt): Pose => ({ ...base, foot: a, foot2: b });
    const frames = [feet([x + 24, 146], [x - 24, 144]), feet([x, 146], [x, 134]), feet([x - 24, 144], [x + 24, 146]), feet([x, 134], [x, 146])];
    return { view: "side", quick: true, frames: pull ? frames.reverse() : frames, props: push ? [{ is: "sled" }] : pull ? [{ is: "box", at: [186, 126], w: 40, h: 20 }, { is: "box", at: [178, 146], w: 54, h: 4 }, { is: "band", from: [186, 128] }] : [{ is: "hammer" }] };
  },
  clean: () => ({ view: "side", quick: true, frames: [{ hip: [82, 106], torso: 36, foot: [106, 146], arm: [-92, -90] }, { hip: [108, 70], torso: 96, foot: [108, 140], toe: [120, 148], arm: [-140, -70] }, { hip: [94, 92], torso: 80, foot: [106, 146], arm: [0, 165] }, { hip: [106, 75], torso: 90, foot: [106, 146], arm: [-4, 165] }], props: [{ is: "bar" }] }),
  slam: () => ({ view: "side", quick: true, frames: [{ ...STAND, arm: [84, 90] }, { hip: [84, 94], torso: 34, foot: [104, 146], arm: [-70, -74], leg: undefined }], props: [{ is: "ball" }] }),
};

const WORDS = /^-?\d+$/;
const made = new Map<string, Move | undefined>();
/** The movement for a code, or nothing when this version of the app doesn't know it. */
export function moveOf(code: string | undefined): Move | undefined {
  if (!code) return undefined;
  if (!made.has(code)) {
    const [name, ...words] = code.split(" ");
    const given = words.find((w) => WORDS.test(w));
    made.set(code, Object.hasOwn(PATTERNS, name) ? PATTERNS[name]({ has: (w) => words.includes(w), number: (otherwise) => (given === undefined ? otherwise : Number(given)) }) : undefined);
  }
  return made.get(code);
}

/** Built-in exercises: id, then the code. */
const TABLE = `
bench|bench bar
incline_bench|bench 35 bar
close_bench|bench bar
pause_bench|bench bar
db_bench|bench db
incline_db|bench 30 db
machine_press|machinePress
incline_machine|machinePress 30
cable_fly|cableFly mid
low_fly|cableFly low
pec_deck|pecDeck
db_fly|fly neutral
dip|dip
pushup|pushup
pullover|pullover
deadlift|deadlift
row|row bar
db_row|row one
chest_row|proneRow 40
cable_row|cableRow
tbar_row|row landmine 30
pullup|pullup
chinup|pullup close
pulldown|pulldown
close_pulldown|pulldown close
straight_pulldown|straightPulldown
rack_pull|deadlift pins
back_ext|backExt
shrug|shrug
ohp|press bar
push_press|pushPress
db_shoulder|press sit
machine_shoulder|press sit lever
lateral|lateral
cable_lateral|cableLateral
front_raise|frontRaise
rear_fly|pecDeck rear
bent_rear|rearRaise
face_pull|facePull
upright_row|upright cable
pushdown|pushdown
rope_ext|forwardExt
skull|skull ez
db_ext|overheadExt db
bench_dip|benchDip
curl|curl ez
db_curl|curl db
incline_curl|inclineCurl 50
hammer|curl hammer
preacher|preacher lever
cable_curl|curl cable grip
rev_curl|curl ez
wrist_curl|wristCurl
squat|squat
front_squat|squat front
pause_squat|squat
box_squat|squat box
goblet|squat goblet
hack|hack
leg_press|legPress
leg_ext|legExt
split_squat|splitSquat back
lunge|lunge
stepup|stepup
rdl|rdl
db_rdl|rdl hammer
lying_curl|legCurl
seated_curl|legCurl sit
good_morning|goodMorning
hip_thrust|hipThrust
abduction|spread
adduction|spread in
stand_calf|calf machine
seat_calf|seatedCalf
tib|tibialis
hang_raise|hangingLegs
cable_crunch|crunch kneel
ab_wheel|rollout
pallof|pallof
carry|walk
trap_dead|deadlift trap
power_clean|clean
jump_squat|squat free jump
box_jump|boxJump
med_slam|slam
kb_swing|swing
sled|walk push
plate_press|machinePress
incline_neutral|bench 30 hammer
close_incline|bench 30 bar
plate_shoulder|press sit lever
lateral_machine|lateral bent
bent_lateral|lateral bent
rope_front|frontRaise
rope_pushdown|pushdown
single_pushdown|pushdown one
high_row|machineRow high
chest_tbar|proneRow 35 bar lever
neutral_pullup|pullup neutral
cable_rear|cableRearFly
lying_face_pull|cableRearFly lying
spider_curl|spider db
cross_hammer|crossCurl
belt_squat|squat belt
sissy|sissy
single_press|legPress one
single_curl|legCurl stand
donkey_calf|calf donkey
smith_incline|bench 30 bar smith
incline_pullover|pullover 25
arnold_press|arnold sit
arm_pushdown|pushdown one
`;
export const MOVES = new Map(TABLE.trim().split("\n").map((line) => line.split("|") as [string, string]));
