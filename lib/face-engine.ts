// The free lane's face engine: a deterministic, parametric portrait renderer
// that runs entirely in the visitor's browser (tool spec: execution "client",
// privacy "in-browser"). No model download, no network call — every face is
// computed on the visitor's own device, so nothing is uploaded (structural
// no-upload, P2 of the parity table). The same parameters with the same seed
// draw the same face, pixel for pixel, on every device.
//
// The portrait is drawn at 512x512 and shipped as a 256x256 PNG (the spec's
// output size), supersampled so edges stay smooth.

export type Gender = "female" | "male";
/** Age in years. The free lane accepts 5–80; the same age always draws the same face. */
export type Age = number;
export type Emotion = "neutral" | "happy" | "sad" | "surprised" | "angry";
/** Presentation crop drawn into the PNG itself, so a download matches the preview. */
export type FaceCrop = "square" | "profile" | "circle";

export type FaceParams = {
  gender: Gender;
  age: Age;
  emotion: Emotion;
  seed: number;
  crop?: FaceCrop;
};

export const FACE_AGE_MIN = 5;
export const FACE_AGE_MAX = 80;

export type FaceResult = {
  dataUrl: string;
  seed: number;
  width: number;
  height: number;
  params: FaceParams;
};

export const FACE_WIDTH = 256;
export const FACE_HEIGHT = 256;
export const SEED_MIN = 1;
export const SEED_MAX = 999999;

const RENDER_SCALE = 2; // draw at 512, export 256

/** "1717" → 1717; anything out of range or non-numeric → null. */
export function parseSeed(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d{1,6}$/.test(text)) return null;
  const value = Number(text);
  if (!Number.isInteger(value) || value < SEED_MIN || value > SEED_MAX) return null;
  return value;
}

export function randomSeed(): number {
  return SEED_MIN + Math.floor(Math.random() * (SEED_MAX - SEED_MIN + 1));
}

export function fileNameFor(seed: number): string {
  return `face-seed-${seed}-${FACE_WIDTH}x${FACE_HEIGHT}.png`;
}

// ---- deterministic randomness ----

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashParams(seed: number, gender: Gender, age: Age, emotion: Emotion): number {
  let h = (seed + 1) >>> 0;
  h = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h ^= gender === "male" ? 0x27d4eb2f : 0x165667b1;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= Math.imul(((age + 3) * 0x9e3779b1) >>> 0, 0x27220a95) >>> 0;
  h ^= emotion === "neutral" ? 0x49b39f2f : emotion === "happy" ? 0x8d3fb3ab : emotion === "sad" ? 0x2c1b3c6d : emotion === "surprised" ? 0xa1e35b7f : 0x6d84c5b9;
  h = Math.imul(h, 0x9e3779b1) >>> 0;
  return h >>> 0;
}

type Rng = () => number;

function chance(rng: Rng, p: number): boolean {
  return rng() < p;
}
function range(rng: Rng, min: number, max: number): number {
  return min + rng() * (max - min);
}
function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length) % list.length];
}

// ---- colour helpers ----

function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** amount > 0 lightens toward white, < 0 darkens toward black. */
function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const target = amount >= 0 ? 255 : 0;
  const t = Math.abs(amount);
  const mix = (channel: number) => Math.round(channel + (target - channel) * t);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ---- palettes ----

const SKIN_TONES = ["#f7dcc7", "#f3d0b4", "#eec2a4", "#e5b18d", "#d9a377", "#c48e63", "#a97a52", "#916544", "#75513a", "#5c3f2c"];

const HAIR_COLORS = ["#17110d", "#221711", "#2e1e14", "#3a2618", "#4a2f1d", "#5a3a22", "#6b4527", "#7d522c", "#8e5f31", "#a06d35", "#b07c3f", "#c08a45", "#d3a25c", "#e0b36b"];
const GRAY_HAIR = ["#8b857e", "#a49e97", "#bfb8b0", "#d6cfc7"];

const EYE_COLORS = ["#3a2412", "#4a2e17", "#5b3a1e", "#6d4a24", "#7a5a2e", "#4f6b45", "#3f5c40", "#4a6b8a", "#3d5a72", "#6e7b83", "#54626c"];

const CLOTH_COLORS = ["#2e3a4a", "#3a4a3c", "#513f36", "#5a3540", "#3f4750", "#6b5a3e", "#2b3140", "#46403a", "#31424a"];

// [top, bottom, glow] — muted studio backdrops, kept dark so the face reads.
const BG_FAMILIES: readonly [string, string, string][] = [
  ["#3a4149", "#23282e", "#4d5761"],
  ["#453f38", "#282420", "#575047"],
  ["#334245", "#1f2a2d", "#445457"],
  ["#443742", "#291f27", "#54414e"],
  ["#3b3a45", "#24232c", "#4c4b58"],
];

type EmotionLook = {
  browLift: number;
  browInnerY: number;
  eyeOpen: number;
  mouthCurve: number;
  mouthOpen: number;
  mouthWide: number;
  blush: number;
  furrow: boolean;
};

const EMOTION_TABLE: Record<Emotion, EmotionLook> = {
  neutral: { browLift: 0, browInnerY: 0, eyeOpen: 1.0, mouthCurve: 4, mouthOpen: 0, mouthWide: 1, blush: 0.35, furrow: false },
  happy: { browLift: 1, browInnerY: -2, eyeOpen: 0.62, mouthCurve: 20, mouthOpen: 0.55, mouthWide: 1.05, blush: 1, furrow: false },
  sad: { browLift: 0, browInnerY: -9, eyeOpen: 0.92, mouthCurve: -16, mouthOpen: 0, mouthWide: 0.95, blush: 0.15, furrow: false },
  surprised: { browLift: -18, browInnerY: 0, eyeOpen: 1.4, mouthCurve: 2, mouthOpen: 0.75, mouthWide: 0.72, blush: 0.2, furrow: false },
  angry: { browLift: -4, browInnerY: 12, eyeOpen: 0.8, mouthCurve: -7, mouthOpen: 0.1, mouthWide: 0.98, blush: 0.3, furrow: true },
};

type HairStyle = "crop" | "sidepart" | "buzz" | "curly" | "long" | "bob" | "bun" | "ponytail" | "receding" | "bald";

/** Hair pools by gender and age band: under 35, 35–58, 59+. */
function hairStylesFor(gender: Gender, age: number): readonly HairStyle[] {
  const young = age < 35;
  const old = age > 58;
  if (gender === "female") {
    if (old) return ["bob", "bun", "curly", "long"];
    if (young) return ["long", "long", "bob", "bun", "curly", "ponytail"];
    return ["long", "bob", "bun", "curly", "ponytail"];
  }
  if (old) return ["receding", "bald", "crop", "sidepart"];
  if (young) return ["crop", "crop", "sidepart", "curly", "buzz"];
  return ["crop", "sidepart", "receding", "buzz", "curly"];
}

type BeardStyle = "none" | "stubble" | "mustache" | "beard";

// ---- main entry points ----

/** Renders the portrait to a PNG data URL, 256x256. Deterministic. */
export function renderFace(params: FaceParams): FaceResult {
  const work = document.createElement("canvas");
  work.width = FACE_WIDTH * RENDER_SCALE;
  work.height = FACE_HEIGHT * RENDER_SCALE;
  const ctx = work.getContext("2d");
  if (!ctx) throw new Error("canvas-unavailable");
  drawFace(ctx, params, work.width);

  const out = document.createElement("canvas");
  out.width = FACE_WIDTH;
  out.height = FACE_HEIGHT;
  const outCtx = out.getContext("2d");
  if (!outCtx) throw new Error("canvas-unavailable");
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  if (params.crop === "circle") {
    // The avatar crop is drawn into the PNG itself: a circle centred on the
    // face with transparent corners, so the download is the avatar a visitor saw.
    outCtx.save();
    outCtx.beginPath();
    outCtx.arc(FACE_WIDTH / 2, FACE_HEIGHT / 2, FACE_WIDTH / 2, 0, Math.PI * 2);
    outCtx.clip();
    outCtx.drawImage(work, 0, 0, FACE_WIDTH, FACE_HEIGHT);
    outCtx.restore();
  } else if (params.crop === "profile") {
    // The profile crop zooms to the head so the face fills the square.
    const source = FACE_WIDTH * RENDER_SCALE;
    const side = Math.round(source * 0.74);
    const sx = Math.round((source - side) / 2);
    const sy = Math.max(0, Math.round(222 - side / 2));
    outCtx.drawImage(work, sx, sy, side, side, 0, 0, FACE_WIDTH, FACE_HEIGHT);
  } else {
    outCtx.drawImage(work, 0, 0, FACE_WIDTH, FACE_HEIGHT);
  }
  return { dataUrl: out.toDataURL("image/png"), seed: params.seed, width: FACE_WIDTH, height: FACE_HEIGHT, params };
}

/** Draws straight into a display canvas (backing store 512x512). */
export function drawFaceInto(canvas: HTMLCanvasElement, params: FaceParams): void {
  const size = FACE_WIDTH * RENDER_SCALE;
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== size) canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  drawFace(ctx, params, size);
}

// ---- the renderer (all coordinates in a 512x512 space) ----

export function drawFace(ctx: CanvasRenderingContext2D, params: FaceParams, size: number): void {
  const rng = mulberry32(hashParams(params.seed, params.gender, params.age, params.emotion));
  const female = params.gender === "female";
  const young = params.age < 35;
  const old = params.age > 58;
  const child = params.age < 13;
  const emo = EMOTION_TABLE[params.emotion];

  const skin = pick(rng, SKIN_TONES);
  const grayHair = old && chance(rng, params.gender === "male" ? 0.72 : 0.85);
  const hairColor = grayHair ? pick(rng, GRAY_HAIR) : pick(rng, HAIR_COLORS);
  const hairStyle = pick(rng, hairStylesFor(params.gender, params.age));
  const eyeColor = pick(rng, EYE_COLORS);
  const clothColor = pick(rng, CLOTH_COLORS);
  const bg = pick(rng, BG_FAMILIES);
  const glasses = chance(rng, 0.14);
  const earrings = female && chance(rng, 0.4);
  const freckles = young && chance(rng, 0.3);
  const beard: BeardStyle = female || params.age < 18
    ? "none"
    : old
      ? (chance(rng, 0.34) ? "beard" : chance(rng, 0.3) ? "stubble" : chance(rng, 0.5) ? "mustache" : "none")
      : (chance(rng, 0.18) ? "beard" : chance(rng, 0.3) ? "stubble" : chance(rng, 0.12) ? "mustache" : "none");

  // skeleton (512 space)
  const cx = 256;
  const headCy = 222 + (child ? 8 : 0) - (old ? 4 : 0);
  const headRx = (female ? 104 : 113) * (child ? 0.92 : 1);
  const headRy = (136 + (young ? 6 : 0)) * (child ? 0.9 : 1) - (old ? 4 : 0);
  const jawWidth = headRx * (female ? 0.82 : 0.94) * (child ? 0.94 : 1);
  const chinW = headRx * (female ? 0.44 : 0.58);
  const chinY = headCy + headRy * 0.88;
  const eyeY = headCy - 4;
  const eyeDx = headRx * (child ? 0.44 : 0.42);
  const eyeRx = headRx * (child ? 0.3 : 0.27);
  const eyeRy = (child ? 17 : 14) * emo.eyeOpen;
  const browY = eyeY - eyeRy - (child ? 14 : 18) + emo.browLift;
  const noseBaseY = eyeY + (child ? 34 : 46);
  const mouthY = noseBaseY + (child ? 32 : 38);
  const earY = headCy + 8;
  const hairTop = headCy - headRy;

  ctx.save();
  ctx.scale(size / 512, size / 512);

  // ---- backdrop ----
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 512);
  bgGrad.addColorStop(0, bg[0]);
  bgGrad.addColorStop(1, bg[1]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 512);
  const glow = ctx.createRadialGradient(cx, headCy - 30, 40, cx, headCy, 300);
  glow.addColorStop(0, rgba(bg[2], 0.5));
  glow.addColorStop(1, rgba(bg[2], 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  // ---- torso and clothing ----
  drawTorso(ctx, rng, cx, chinY, skin, clothColor, female, old);

  // ---- ears ----
  const earX = headRx - 4;
  for (const side of [-1, 1]) {
    ctx.fillStyle = shade(skin, -0.08);
    ctx.beginPath();
    ctx.ellipse(cx + side * earX, earY, 15, 26, side * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(skin, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + side * (earX - 3), earY, 8, side > 0 ? Math.PI * 1.2 : Math.PI * 1.8, side > 0 ? Math.PI * 1.9 : Math.PI * 2.5);
    ctx.stroke();
  }
  if (earrings) {
    ctx.fillStyle = "#d9b45c";
    for (const side of [-1, 1]) {
      if (chance(rng, 0.85)) {
        ctx.beginPath();
        ctx.arc(cx + side * earX, earY + 24, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ---- hair behind the head (long styles) ----
  const backHair = hairStyle === "long" || hairStyle === "bob" || hairStyle === "curly" || hairStyle === "ponytail";
  if (backHair) {
    const drop = hairStyle === "long" ? chinY + 92 : hairStyle === "curly" ? chinY + 60 : chinY - 4;
    ctx.fillStyle = shade(hairColor, -0.16);
    ctx.beginPath();
    ctx.moveTo(cx - headRx - 16, headCy - 40);
    ctx.bezierCurveTo(cx - headRx - 30, headCy + 40, cx - headRx - 8, drop, cx - headRx * 0.2, drop);
    ctx.lineTo(cx + headRx * 0.2, drop);
    ctx.bezierCurveTo(cx + headRx + 8, drop, cx + headRx + 30, headCy + 40, cx + headRx + 16, headCy - 40);
    ctx.bezierCurveTo(cx + headRx + 16, headCy - 90, cx - headRx - 16, headCy - 90, cx - headRx - 16, headCy - 40);
    ctx.closePath();
    ctx.fill();
    if (hairStyle === "ponytail") {
      ctx.beginPath();
      ctx.ellipse(cx + headRx + 22, headCy - 10, 26, 46, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- head ----
  headPath(ctx, cx, headCy, headRx, headRy, jawWidth, chinW, chinY);
  ctx.fillStyle = skin;
  ctx.fill();

  // soft skin modelling
  paintSoft(ctx, cx, headCy - headRy * 0.42, 130, 90, shade(skin, 0.18), 0.5); // forehead light
  paintSoft(ctx, cx - eyeDx, headCy + 30, 42, 34, shade(skin, 0.14), 0.45); // cheekbones
  paintSoft(ctx, cx + eyeDx, headCy + 30, 42, 34, shade(skin, 0.14), 0.45);
  paintSoft(ctx, cx - headRx * 0.9, headCy - 10, 34, 66, shade(skin, -0.2), 0.35); // temples
  paintSoft(ctx, cx + headRx * 0.9, headCy - 10, 34, 66, shade(skin, -0.2), 0.35);
  paintSoft(ctx, cx, chinY - 6, 40, 22, shade(skin, 0.12), 0.4); // chin light
  if (old) {
    paintSoft(ctx, cx - eyeDx - 6, headCy + 64, 30, 30, shade(skin, -0.16), 0.5); // sunken cheeks
    paintSoft(ctx, cx + eyeDx + 6, headCy + 64, 30, 30, shade(skin, -0.16), 0.5);
  }
  if (emo.blush > 0) {
    paintSoft(ctx, cx - eyeDx, mouthY - 26, 30, 22, "#c96a5a", 0.16 * emo.blush + (female ? 0.05 : 0));
    paintSoft(ctx, cx + eyeDx, mouthY - 26, 30, 22, "#c96a5a", 0.16 * emo.blush + (female ? 0.05 : 0));
  }

  // ---- eyes ----
  const gazeX = range(rng, -4, 4);
  for (const side of [-1, 1]) {
    drawEye(ctx, cx + side * eyeDx, eyeY, eyeRx, eyeRy, eyeColor, side, female, old, emo, gazeX, hairColor);
  }

  // ---- brows ----
  const browThick = female ? 7 : 10 + (old ? -1 : 0);
  for (const side of [-1, 1]) {
    const innerX = cx + side * (eyeDx - eyeRx * 0.9);
    const outerX = cx + side * (eyeDx + eyeRx * 1.25);
    const innerY = browY + (side < 0 ? emo.browInnerY : emo.browInnerY) * (side < 0 ? 1 : 1);
    ctx.strokeStyle = shade(hairColor, grayHair ? 0.12 : -0.1);
    ctx.lineWidth = browThick;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(innerX, innerY + (side === -1 ? 0 : 0));
    ctx.quadraticCurveTo(cx + side * eyeDx, browY - 6, outerX, browY + 3);
    ctx.stroke();
    // brow hair strokes
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const bx = innerX + (outerX - innerX) * t;
      const by = innerY + (browY + 3 - innerY) * t - 4;
      ctx.beginPath();
      ctx.moveTo(bx, by + browThick * 0.5);
      ctx.lineTo(bx + side * 3, by - browThick * 0.4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (emo.furrow) {
    ctx.strokeStyle = rgba(skin, 0.35);
    ctx.lineWidth = 2.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 12, browY + 6);
      ctx.quadraticCurveTo(cx + side * 10, browY + 16, cx + side * 13, browY + 24);
      ctx.stroke();
    }
  }

  // ---- nose ----
  const lightSide = chance(rng, 0.5) ? 1 : -1;
  paintSoft(ctx, cx - lightSide * 16, eyeY + 28, 12, 26, shade(skin, -0.14), 0.28);
  paintSoft(ctx, cx + lightSide * 5, eyeY + 16, 7, 30, shade(skin, 0.2), 0.4);
  paintSoft(ctx, cx, noseBaseY - 8, 9, 7, shade(skin, 0.16), 0.45);
  paintSoft(ctx, cx, noseBaseY + 6, 26, 8, shade(skin, -0.12), 0.22);
  const flare = params.emotion === "angry" ? 1.35 : 1;
  ctx.fillStyle = shade(skin, -0.34);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 13 * flare, noseBaseY, 5.5, 3.6, side * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- mouth ----
  drawMouth(ctx, cx, mouthY, headRx, skin, female, old, emo);

  // ---- age lines ----
  ctx.strokeStyle = rgba(shade(skin, -0.45), 0.16);
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  if (old) {
    for (const [y, w, a] of [[browY - 22, 64, 0.16], [browY - 32, 52, 0.12]] as const) {
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, y);
      ctx.quadraticCurveTo(cx, y - 7, cx + w / 2, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const side of [-1, 1]) {
      // crow's feet
      ctx.globalAlpha = 0.16;
      for (let i = 0; i < 3; i++) {
        const sy = eyeY - 8 + i * 7;
        ctx.beginPath();
        ctx.moveTo(cx + side * (eyeDx + eyeRx + 4), sy);
        ctx.lineTo(cx + side * (eyeDx + eyeRx + 20), sy + (i - 1) * 6);
        ctx.stroke();
      }
      // under-eye
      ctx.beginPath();
      ctx.moveTo(cx + side * (eyeDx - eyeRx * 0.5), eyeY + eyeRy + 10);
      ctx.quadraticCurveTo(cx + side * eyeDx, eyeY + eyeRy + 18, cx + side * (eyeDx + eyeRx * 0.6), eyeY + eyeRy + 12);
      ctx.stroke();
      // nasolabial
      ctx.globalAlpha = 0.15;
      ctx.beginPath();
      ctx.moveTo(cx + side * 20, noseBaseY + 2);
      ctx.quadraticCurveTo(cx + side * 34, mouthY - 12, cx + side * (headRx * 0.5), mouthY + 14);
      ctx.stroke();
      // neck
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.moveTo(cx - 26, chinY + 34);
      ctx.quadraticCurveTo(cx, chinY + 42, cx + 26, chinY + 34);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (!young) {
    ctx.globalAlpha = 0.08;
    ctx.beginPath();
    ctx.moveTo(cx - 30, browY - 24);
    ctx.quadraticCurveTo(cx, browY - 30, cx + 30, browY - 24);
    ctx.stroke();
    ctx.globalAlpha = 0.1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 22, noseBaseY + 4);
      ctx.quadraticCurveTo(cx + side * 32, mouthY - 10, cx + side * (headRx * 0.48), mouthY + 12);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---- beard ----
  if (beard !== "none") drawBeard(ctx, rng, cx, chinY, jawWidth, headRx, hairColor, grayHair, beard, skin, mouthY, noseBaseY);

  // ---- freckles and a stray mole ----
  if (freckles) {
    ctx.fillStyle = rgba(shade(skin, -0.3), 0.35);
    for (let i = 0; i < 14; i++) {
      const fx = cx + range(rng, -eyeDx - 14, eyeDx + 14);
      const fy = noseBaseY - 16 + range(rng, -10, 22);
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (chance(rng, 0.18)) {
    ctx.fillStyle = rgba(shade(skin, -0.45), 0.5);
    ctx.beginPath();
    ctx.arc(cx + range(rng, -60, 60), headCy + range(rng, -40, 90), 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- hair in front ----
  drawHair(ctx, rng, hairStyle, cx, headCy, headRx, headRy, hairColor, hairTop, browY, female, old, grayHair);

  // ---- glasses ----
  if (glasses) drawGlasses(ctx, cx, eyeY, eyeDx, eyeRx, eyeRy, earX);

  // ---- finishing light ----
  paintSoft(ctx, cx, hairTop - 20, 200, 90, "#ffffff", 0.06);
  const vignette = ctx.createRadialGradient(cx, 240, 180, cx, 256, 400);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(8,5,3,0.32)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = "rgba(255,255,255,0.02)";
  for (let i = 0; i < 700; i++) {
    ctx.fillRect(rng() * 512, rng() * 512, 1.2, 1.2);
  }
  ctx.fillStyle = "rgba(0,0,0,0.025)";
  for (let i = 0; i < 500; i++) {
    ctx.fillRect(rng() * 512, rng() * 512, 1.2, 1.2);
  }

  ctx.restore();
}

// ---- parts ----

function headPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, jaw: number, chinW: number, chinY: number): void {
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.bezierCurveTo(cx - rx, cy - ry * 0.92, cx - rx * 0.56, cy - ry, cx, cy - ry);
  ctx.bezierCurveTo(cx + rx * 0.56, cy - ry, cx + rx, cy - ry * 0.92, cx + rx, cy);
  ctx.bezierCurveTo(cx + rx, cy + ry * 0.5, cx + jaw, cy + ry * 0.74, cx + chinW, chinY);
  ctx.bezierCurveTo(cx + chinW * 0.55, chinY + 12, cx - chinW * 0.55, chinY + 12, cx - chinW, chinY);
  ctx.bezierCurveTo(cx - jaw, cy + ry * 0.74, cx - rx, cy + ry * 0.5, cx - rx, cy);
  ctx.closePath();
}

function paintSoft(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, alpha: number): void {
  const grad = ctx.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
  grad.addColorStop(0, rgba(color, alpha));
  grad.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.translate(x, y);
  ctx.scale(1, ry / Math.max(rx, 1));
  ctx.translate(-x, -y);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTorso(ctx: CanvasRenderingContext2D, rng: Rng, cx: number, chinY: number, skin: string, cloth: string, female: boolean, old: boolean): void {
  const neckTop = chinY - 14;
  const shoulderY = chinY + 62;
  // neck
  ctx.fillStyle = shade(skin, -0.14);
  ctx.beginPath();
  ctx.moveTo(cx - 32, neckTop);
  ctx.bezierCurveTo(cx - 30, neckTop + 30, cx - 36, shoulderY + 8, cx - 44, shoulderY + 26);
  ctx.lineTo(cx + 44, shoulderY + 26);
  ctx.bezierCurveTo(cx + 36, shoulderY + 8, cx + 30, neckTop + 30, cx + 32, neckTop);
  ctx.closePath();
  ctx.fill();
  // under-chin shadow
  paintSoft(ctx, cx, chinY + 10, 40, 18, shade(skin, -0.4), 0.4);
  // shoulders
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(cx - 150, 512);
  ctx.bezierCurveTo(cx - 138, 448, cx - 84, shoulderY + 6, cx - 40, shoulderY + 2);
  ctx.lineTo(cx + 40, shoulderY + 2);
  ctx.bezierCurveTo(cx + 84, shoulderY + 6, cx + 138, 448, cx + 150, 512);
  ctx.closePath();
  ctx.fill();
  // collar
  ctx.strokeStyle = shade(cloth, -0.3);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 34, shoulderY + 2);
  ctx.quadraticCurveTo(cx, shoulderY + 24, cx + 34, shoulderY + 2);
  ctx.stroke();
  if (old) {
    // shirt collar flaps
    ctx.fillStyle = shade(cloth, 0.22);
    ctx.beginPath();
    ctx.moveTo(cx - 34, shoulderY + 2);
    ctx.lineTo(cx - 58, shoulderY + 30);
    ctx.lineTo(cx - 26, shoulderY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 34, shoulderY + 2);
    ctx.lineTo(cx + 58, shoulderY + 30);
    ctx.lineTo(cx + 26, shoulderY + 20);
    ctx.closePath();
    ctx.fill();
  }
  // cloth folds
  ctx.strokeStyle = shade(cloth, -0.25);
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const fx = cx + (i - 1.5) * 52 + range(rng, -10, 10);
    ctx.beginPath();
    ctx.moveTo(fx, shoulderY + 18);
    ctx.quadraticCurveTo(fx + (i % 2 === 0 ? 12 : -12), shoulderY + 44, fx + (i % 2 === 0 ? 6 : -6), 512);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  paintSoft(ctx, cx, shoulderY + 40, 120, 60, shade(cloth, 0.18), 0.25);
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  rx: number,
  ry: number,
  eyeColor: string,
  side: number,
  female: boolean,
  old: boolean,
  emo: EmotionLook,
  gazeX: number,
  hairColor: string,
): void {
  // almond
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex - rx, ey);
  ctx.quadraticCurveTo(ex, ey - ry * 1.45, ex + rx, ey);
  ctx.quadraticCurveTo(ex, ey + ry * 1.3, ex - rx, ey);
  ctx.closePath();
  ctx.fillStyle = "#f1ece3";
  ctx.fill();
  ctx.clip();
  // sclera corner shading
  paintSoft(ctx, ex - side * rx * 0.8, ey, 14, 10, "#c9b8a6", 0.5);
  // iris
  const irisR = ry * 1.25;
  const ix = ex + gazeX * 0.6;
  const iy = ey + ry * 0.05;
  const iris = ctx.createRadialGradient(ix, iy, irisR * 0.2, ix, iy, irisR);
  iris.addColorStop(0, shade(eyeColor, 0.35));
  iris.addColorStop(0.75, eyeColor);
  iris.addColorStop(1, shade(eyeColor, -0.45));
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(shade(eyeColor, -0.5), 0.8);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // pupil
  ctx.fillStyle = "#120b08";
  ctx.beginPath();
  ctx.arc(ix, iy, irisR * 0.42, 0, Math.PI * 2);
  ctx.fill();
  // highlights
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc(ix - irisR * 0.35, iy - irisR * 0.42, irisR * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.arc(ix + irisR * 0.32, iy + irisR * 0.38, irisR * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // upper lash line
  ctx.strokeStyle = rgba(hairColor, 0.9);
  ctx.lineWidth = female ? 4.4 : 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(ex - rx, ey);
  ctx.quadraticCurveTo(ex, ey - ry * 1.5, ex + rx, ey);
  ctx.stroke();
  if (female) {
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const t = 0.55 + i * 0.16;
      const lx = ex - rx + 2 * rx * t;
      const ly = ey - ry * 1.35 * Math.sin(Math.PI * t) * 0.9;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + side * 7, ly - 6);
      ctx.stroke();
    }
  }
  // lower lid
  ctx.strokeStyle = rgba(shade("#f1ece3", -0.4), 0.5);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(ex - rx * 0.8, ey + ry * 0.85);
  ctx.quadraticCurveTo(ex, ey + ry * 1.35, ex + rx * 0.85, ey + ry * 0.8);
  ctx.stroke();
  if (old) {
    ctx.strokeStyle = rgba("#c9b8a6", 0.4);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex - rx * 0.6, ey + ry + 8);
    ctx.quadraticCurveTo(ex, ey + ry + 14, ex + rx * 0.7, ey + ry + 8);
    ctx.stroke();
  }
}

function drawMouth(ctx: CanvasRenderingContext2D, cx: number, my: number, headRx: number, skin: string, female: boolean, old: boolean, emo: EmotionLook): void {
  const w = headRx * (female ? 0.5 : 0.55) * emo.mouthWide;
  const lipColor = female ? shade(skin, -0.42) : shade(skin, -0.34);
  if (female) {
    // lipstick tint
    ctx.fillStyle = rgba("#a14d44", 0.55);
  } else {
    ctx.fillStyle = lipColor;
  }
  const c = emo.mouthCurve;
  if (emo.mouthOpen > 0.02) {
    const openH = 7 + emo.mouthOpen * (params0(emo) ? 16 : 22);
    // opening
    ctx.fillStyle = "#4b2320";
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, my + c * 0.35);
    ctx.quadraticCurveTo(cx, my - 4, cx + w / 2, my + c * 0.35);
    ctx.quadraticCurveTo(cx + w * 0.32, my + openH + c * 0.4, cx, my + openH);
    ctx.quadraticCurveTo(cx - w * 0.32, my + openH + c * 0.4, cx - w / 2, my + c * 0.35);
    ctx.closePath();
    ctx.fill();
    // upper teeth
    ctx.fillStyle = "#f2ebe1";
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.36, my + c * 0.35);
    ctx.quadraticCurveTo(cx, my - 2, cx + w * 0.36, my + c * 0.35);
    ctx.lineTo(cx + w * 0.34, my + openH * 0.42);
    ctx.quadraticCurveTo(cx, my + openH * 0.52, cx - w * 0.34, my + openH * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(90,60,50,0.35)";
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * w * 0.18, my + c * 0.35);
      ctx.lineTo(cx + i * w * 0.18, my + openH * 0.45);
      ctx.stroke();
    }
    // lower lip
    ctx.fillStyle = female ? rgba("#a14d44", 0.7) : lipColor;
    ctx.beginPath();
    ctx.ellipse(cx, my + openH + 7, w * 0.42, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // lips slit
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, my + c);
    ctx.quadraticCurveTo(cx - w * 0.16, my - 2.5, cx, my - 1.5);
    ctx.quadraticCurveTo(cx + w * 0.16, my - 2.5, cx + w / 2, my + c);
    ctx.quadraticCurveTo(cx + w * 0.18, my + 4.5 + c * 0.4, cx, my + 3.5 + c * 0.55);
    ctx.quadraticCurveTo(cx - w * 0.18, my + 4.5 + c * 0.4, cx - w / 2, my + c);
    ctx.closePath();
    ctx.fill();
    // lower lip light
    paintSoft(ctx, cx, my + 10 + c * 0.5, w * 0.36, 5, shade(skin, 0.12), 0.35);
  }
  if (old) {
    ctx.strokeStyle = rgba(shade(skin, -0.4), 0.25);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.5, my + 6);
    ctx.lineTo(cx + w * 0.5, my + 6);
    ctx.stroke();
  }
}

function params0(emo: EmotionLook): boolean {
  return emo.mouthOpen < 0.6; // surprised keeps its mouth smaller
}

function drawBeard(
  ctx: CanvasRenderingContext2D,
  rng: Rng,
  cx: number,
  chinY: number,
  jaw: number,
  headRx: number,
  hairColor: string,
  gray: boolean,
  style: BeardStyle,
  skin: string,
  mouthY: number,
  noseBaseY: number,
): void {
  const color = gray ? shade(hairColor, 0.1) : hairColor;
  if (style === "stubble") {
    ctx.save();
    headPath(ctx, cx, chinY - headRx * 0.0, jaw * 1.12, headRx, jaw, chinWOf(headRx), chinY + 6);
    ctx.clip();
    ctx.fillStyle = rgba(color, 0.28);
    for (let i = 0; i < 420; i++) {
      const bx = cx + range(rng, -jaw - 6, jaw + 6);
      const by = noseBaseY + 18 + rng() * (chinY + 30 - noseBaseY);
      ctx.fillRect(bx, by, 1.6, 1.6);
    }
    ctx.restore();
    return;
  }
  if (style === "mustache" || style === "beard") {
    ctx.fillStyle = rgba(color, 0.92);
    if (style === "beard") {
      ctx.beginPath();
      ctx.moveTo(cx - jaw * 0.92, mouthY - 22);
      ctx.quadraticCurveTo(cx - jaw, chinY + 8, cx - chinWOf(headRx) * 0.7, chinY + 16);
      ctx.quadraticCurveTo(cx, chinY + 34, cx + chinWOf(headRx) * 0.7, chinY + 16);
      ctx.quadraticCurveTo(cx + jaw, chinY + 8, cx + jaw * 0.92, mouthY - 22);
      ctx.quadraticCurveTo(cx + jaw * 0.5, mouthY + 30, cx, mouthY + 30);
      ctx.quadraticCurveTo(cx - jaw * 0.5, mouthY + 30, cx - jaw * 0.92, mouthY - 22);
      ctx.closePath();
      ctx.fill();
    }
    // mustache
    ctx.beginPath();
    ctx.moveTo(cx - jaw * 0.5, mouthY - 12);
    ctx.quadraticCurveTo(cx - jaw * 0.2, mouthY - 20, cx, mouthY - 16);
    ctx.quadraticCurveTo(cx + jaw * 0.2, mouthY - 20, cx + jaw * 0.5, mouthY - 12);
    ctx.quadraticCurveTo(cx + jaw * 0.2, mouthY - 6, cx, mouthY - 8);
    ctx.quadraticCurveTo(cx - jaw * 0.2, mouthY - 6, cx - jaw * 0.5, mouthY - 12);
    ctx.closePath();
    ctx.fill();
    // texture
    ctx.strokeStyle = rgba(shade(color, -0.25), 0.5);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 40; i++) {
      const bx = cx + range(rng, -jaw * 0.9, jaw * 0.9);
      const by = mouthY - 14 + rng() * (chinY + 20 - mouthY);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + range(rng, -3, 3), by + 6);
      ctx.stroke();
    }
  }
}

function chinWOf(headRx: number): number {
  return headRx * 0.55;
}

function drawHair(
  ctx: CanvasRenderingContext2D,
  rng: Rng,
  style: HairStyle,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  hairTop: number,
  browY: number,
  female: boolean,
  old: boolean,
  gray: boolean,
): void {
  if (style === "bald") {
    paintSoft(ctx, cx, cy - ry * 0.7, rx * 0.7, ry * 0.4, shade(color, 0.2), 0.1);
    // side fringe
    ctx.strokeStyle = rgba(color, 0.5);
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * rx * 0.94, cy - ry * 0.15, rx * 0.35, Math.PI * (side < 0 ? 0.9 : 1.6), Math.PI * (side < 0 ? 1.35 : 2.05));
      ctx.stroke();
    }
    return;
  }

  const hairlineY = style === "buzz" ? cy - ry * 0.52 : style === "receding" ? cy - ry * 0.42 : style === "crop" ? cy - ry * 0.58 : cy - ry * 0.64;

  if (style === "curly") {
    ctx.fillStyle = color;
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const hx = cx - rx - 6 + (2 * rx + 12) * t;
      const hy = hairTop - 10 - Math.sin(Math.PI * t) * 16 + range(rng, -8, 8);
      ctx.beginPath();
      ctx.arc(hx, hy + ry * 0.24, range(rng, 18, 26), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(cx, cy - ry * 0.55, rx * 0.98, ry * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // top cap
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - rx - 6, cy - ry * 0.12);
    ctx.bezierCurveTo(cx - rx - 8, hairTop - 26, cx + rx + 8, hairTop - 26, cx + rx + 6, cy - ry * 0.12);
    if (style === "receding") {
      ctx.quadraticCurveTo(cx + rx * 0.55, hairlineY + 6, cx + rx * 0.4, hairlineY + 2);
      ctx.quadraticCurveTo(cx, hairlineY + 16, cx - rx * 0.4, hairlineY + 2);
      ctx.quadraticCurveTo(cx - rx * 0.55, hairlineY + 6, cx - rx - 6, cy - ry * 0.12);
    } else if (style === "sidepart") {
      const partX = cx - rx * 0.3;
      ctx.quadraticCurveTo(cx + rx * 0.5, hairlineY + 4, partX + rx * 0.15, hairlineY - 2);
      ctx.quadraticCurveTo(partX - rx * 0.25, hairlineY + 26, cx - rx * 0.62, hairlineY + 6);
      ctx.quadraticCurveTo(cx - rx * 0.8, hairlineY - 6, cx - rx - 6, cy - ry * 0.12);
    } else if (style === "long" || style === "bob" || style === "ponytail") {
      const fringe = style === "bob" ? hairlineY + 26 : hairlineY - 6;
      ctx.quadraticCurveTo(cx + rx * 0.35, fringe + 14, cx + (rng() < 0.5 ? rx * 0.12 : -rx * 0.12), fringe + 4);
      ctx.quadraticCurveTo(cx - rx * 0.5, fringe + 10, cx - rx - 6, cy - ry * 0.12);
    } else {
      ctx.quadraticCurveTo(cx + rx * 0.3, hairlineY + 8, cx, hairlineY + 2);
      ctx.quadraticCurveTo(cx - rx * 0.3, hairlineY + 8, cx - rx - 6, cy - ry * 0.12);
    }
    ctx.closePath();
    ctx.fill();
    if (style === "buzz") {
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx - rx - 4, cy - ry * 0.1);
      ctx.bezierCurveTo(cx - rx - 6, hairTop - 22, cx + rx + 6, hairTop - 22, cx + rx + 4, cy - ry * 0.1);
      ctx.quadraticCurveTo(cx, hairlineY + 6, cx - rx - 4, cy - ry * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      // scalp stipple at the hairline
      ctx.fillStyle = rgba(shade(color, -0.2), 0.35);
      for (let i = 0; i < 140; i++) {
        ctx.fillRect(cx + range(rng, -rx * 0.95, rx * 0.95), hairlineY + range(rng, 0, 26), 1.4, 1.4);
      }
    }
  }

  if (style === "bun") {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + range(rng, -14, 14), hairTop - 30, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(shade(color, -0.3), 0.6);
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(cx, hairTop - 30, 8 + i * 4.5, range(rng, 0, 1), range(rng, 2, 4));
      ctx.stroke();
    }
  }

  // strand texture
  ctx.strokeStyle = rgba(shade(color, -0.22), 0.35);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const sx = cx - rx * 0.9 + rx * 1.8 * t;
    ctx.beginPath();
    ctx.moveTo(sx + range(rng, -6, 6), hairlineY - range(rng, 0, 10));
    ctx.quadraticCurveTo(sx + range(rng, -10, 10), hairTop + ry * 0.25, sx + range(rng, -14, 14), hairTop - 8 + range(rng, -6, 6));
    ctx.stroke();
  }
  // sheen
  paintSoft(ctx, cx - rx * 0.3, hairTop + ry * 0.3, 60, 26, shade(color, gray ? 0.25 : 0.35), 0.22);
  // hairline shadow onto the forehead
  paintSoft(ctx, cx, hairlineY + 10, rx * 0.8, 22, shade(color, -0.3), 0.16);
}

function drawGlasses(ctx: CanvasRenderingContext2D, cx: number, eyeY: number, eyeDx: number, eyeRx: number, eyeRy: number, earX: number): void {
  ctx.save();
  ctx.strokeStyle = "rgba(24,18,14,0.9)";
  ctx.lineWidth = 5;
  ctx.fillStyle = "rgba(200,220,230,0.10)";
  for (const side of [-1, 1]) {
    const gx = cx + side * eyeDx;
    const w = eyeRx * 2 + 26;
    const h = eyeRy * 2 + 30;
    roundRect(ctx, gx - w / 2, eyeY - h / 2, w, h, 14);
    ctx.fill();
    ctx.stroke();
    // glare
    ctx.save();
    roundRect(ctx, gx - w / 2, eyeY - h / 2, w, h, 14);
    ctx.clip();
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(gx - w / 2, eyeY + h / 2);
    ctx.lineTo(gx + w * 0.1, eyeY - h / 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(cx - eyeDx + (eyeRx + 13), eyeY - 6);
  ctx.quadraticCurveTo(cx, eyeY - 16, cx + eyeDx - (eyeRx + 13), eyeY - 6);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * (eyeDx + eyeRx + 13), eyeY - 6);
    ctx.lineTo(cx + side * (earX - 2), eyeY - 14);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
