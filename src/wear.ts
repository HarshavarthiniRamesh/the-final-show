/**
 * The worn edge, baked once instead of filtered live.
 *
 * Each ticket's edge is frayed and grimed by the #worn SVG filter (index.html). Applied in
 * CSS, the browser has to run that filter over the whole ticket every time anything on it
 * is repainted, which made changing print stall while every ticket in view went back
 * through it. But the wear doesn't depend on the print: every ticket is the same die-cut
 * shape, and the filter's noise is laid out from each ticket's own corner, so each wears
 * the same. So it is worked out here, once per ticket size, on a canvas: the die-cut shape
 * drawn in black, run through the same filter (its numbers scaled to the screen's pixel
 * density, which gives the same noise), and kept as two pictures, the frayed outline,
 * which cuts the ticket as a mask, and the grime round its rim, laid over it (style.css).
 *
 * Where the canvas can't run an SVG filter (Safari), nothing is baked and the tickets
 * keep the live filter.
 */

const NS = "http://www.w3.org/2000/svg";
const PAD = 8; // room round the card for the edge to wander out into
const SHADOW_PAD = 44; // and for its shadow: 10px down, blurred 14px

/** The #worn filter's steps, with every length and frequency scaled by k: device pixels per
 *  pixel of a full-size (780px) ticket. */
function wornFilter(id: string, k: number, w: number, h: number, part: "edge" | "grime") {
  const f = document.createElementNS(NS, "filter");
  f.id = id;
  f.setAttribute("filterUnits", "userSpaceOnUse");
  f.setAttribute("primitiveUnits", "userSpaceOnUse");
  f.setAttribute("x", "0");
  f.setAttribute("y", "0");
  f.setAttribute("width", String(w));
  f.setAttribute("height", String(h));
  f.setAttribute("color-interpolation-filters", "sRGB");
  const edge = `
    <feTurbulence type="fractalNoise" baseFrequency="${0.035 / k}" numOctaves="2" seed="7" result="wobble" />
    <feTurbulence type="fractalNoise" baseFrequency="${0.6 / k}" numOctaves="2" seed="12" result="fray" />
    <feDisplacementMap in="SourceAlpha" in2="wobble" scale="${3 * k}" xChannelSelector="R" yChannelSelector="G" result="wandered" />
    <feDisplacementMap in="wandered" in2="fray" scale="${1.6 * k}" xChannelSelector="R" yChannelSelector="G" result="edge" />`;
  const grime = `
    <feMorphology in="edge" operator="erode" radius="${2 * k}" result="inner" />
    <feGaussianBlur in="inner" stdDeviation="${3 * k}" result="innerSoft" />
    <feComposite in="edge" in2="innerSoft" operator="out" result="rim" />
    <feTurbulence type="fractalNoise" baseFrequency="${0.05 / k}" numOctaves="3" seed="21" result="rub" />
    <feColorMatrix in="rub" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 0 0 0 -1.1" result="handled" />
    <feComposite in="rim" in2="handled" operator="in" result="grimeArea" />
    <feFlood flood-color="#5a3c22" flood-opacity="0.45" />
    <feComposite in2="grimeArea" operator="in" />`;
  f.innerHTML = part === "edge" ? edge : edge + grime;
  return f;
}

export interface Cut {
  w: number; // the ticket's size, CSS px
  h: number;
  cut: number; // where the stub tears off, 0–1 along the ticket
  cx: number; // the corner notches' centre, px in from the corner across and down
  cy: number;
  notch: number; // their radius, px
  die: number; // the bites' and scallops' size, as a multiple of the wide ticket's (style.css)
}

/**
 * The die cut, as style.css's .ticket.tc mask draws it, in black on a padded canvas. Like
 * the mask, it is measured in the card's own width (cqi), so it is the same at any size.
 */
function drawCut(c: Cut, k: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((c.w + PAD * 2) * k);
  canvas.height = Math.ceil((c.h + PAD * 2) * k);
  const g = canvas.getContext("2d")!;
  const cqi = c.w / 100;
  g.scale(k, k);
  g.translate(PAD, PAD);
  g.fillRect(0, 0, c.w, c.h);
  g.globalCompositeOperation = "destination-out";
  const hole = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  for (const x of [c.cx, c.w - c.cx]) for (const y of [c.cy, c.h - c.cy]) hole(x, y, c.notch * 0.99);
  const step = 2.44 * cqi * c.die;
  if (c.h > c.w) {
    // A phone's upright ticket: the stub tears off across it, its ends are top and bottom.
    hole(0, c.cut * c.h, 1.8 * cqi * c.die * 0.99);
    hole(c.w, c.cut * c.h, 1.8 * cqi * c.die * 0.99);
    for (let x = step / 2; x - 0.77 * cqi * c.die < c.w; x += step) {
      hole(x, 0, 0.77 * cqi * c.die * 0.96);
      hole(x, c.h, 0.77 * cqi * c.die * 0.96);
    }
    return canvas;
  }
  // The bites where the stub tears off.
  hole(c.cut * c.w, 0, 1.8 * cqi * c.die * 0.99);
  hole(c.cut * c.w, c.h, 1.8 * cqi * c.die * 0.99);
  // The scalloped ends: a bite in the middle of every 2.44cqi down each end.
  for (let y = step / 2; y - 0.77 * cqi * c.die < c.h; y += step) {
    hole(0, y, 0.77 * cqi * c.die * 0.96);
    hole(c.w, y, 0.77 * cqi * c.die * 0.96);
  }
  return canvas;
}

function filtered(shape: HTMLCanvasElement, filter: string) {
  const out = document.createElement("canvas");
  out.width = shape.width;
  out.height = shape.height;
  const g = out.getContext("2d")!;
  g.filter = filter;
  g.drawImage(shape, 0, 0);
  return out;
}

/**
 * The ticket's shadow on the curtain, from its frayed outline: the two soft drop-shadows the
 * slot used to throw with a CSS filter (style.css). Baked, because a live filter on the
 * slot kept Chrome from painting each ticket ahead of time, so tickets arriving from below
 * the screen were missing for a few frames and then appeared all at once.
 * Each shadow is cast by drawing the outline far off the canvas with its shadow offset
 * back in, so only the shadow lands. Canvas and CSS blur the same way (a radius twice the
 * spread), so the numbers are the CSS ones, scaled to device pixels.
 */
function castShadow(edge: HTMLCanvasElement, k: number) {
  const extra = Math.round((SHADOW_PAD - PAD) * k);
  const out = document.createElement("canvas");
  out.width = edge.width + extra * 2;
  out.height = edge.height + extra * 2;
  const g = out.getContext("2d")!;
  const far = out.width + 200;
  for (const [y, blur, alpha] of [[10, 14, 0.22], [1.5, 2, 0.3]]) {
    g.shadowColor = `rgba(0, 0, 0, ${alpha})`;
    g.shadowBlur = blur * k;
    g.shadowOffsetX = far;
    g.shadowOffsetY = y * k;
    g.drawImage(edge, extra - far, extra);
  }
  return out;
}

const toURL = (canvas: HTMLCanvasElement) =>
  new Promise<string>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("no blob"))), "image/png"),
  );

/** Whether this browser's canvas runs SVG filters (Chromium and Firefox do; Safari doesn't). */
function canFilter() {
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe || !("filter" in probe)) return false;
  probe.filter = "blur(1px)";
  return probe.filter === "blur(1px)";
}

let made: string[] = [];

export const wearKey = (c: Cut) => `${c.w}x${c.h}x${c.cut}x${c.die}`;

/** Bakes the wear for each size of ticket; resolves to the pictures, keyed by size. */
export async function bakeWear(cuts: Cut[], dpr: number) {
  if (!canFilter()) return null;
  const defs = document.querySelector("svg.defs")!;
  const k = Math.min(Math.max(dpr, 1), 3);
  const fresh: string[] = [];
  const result = new Map<string, { mask: string; grime: string; shadow: string; pad: number; shadowPad: number }>();
  for (const c of cuts) {
    const key = wearKey(c);
    if (result.has(key)) continue;
    const shape = drawCut(c, k);
    // The wear is worn to the card's scale too: at the full 780px the filter's own numbers,
    // on a phone's smaller card the same fray and grime, made smaller with it.
    const kw = k * Math.min(c.w / 780, 1);
    const edge = wornFilter("wear-edge", kw, shape.width, shape.height, "edge");
    const grime = wornFilter("wear-grime", kw, shape.width, shape.height, "grime");
    defs.append(edge, grime);
    const frayed = filtered(shape, "url(#wear-edge)");
    const grimed = filtered(shape, "url(#wear-grime)");
    edge.remove();
    grime.remove();
    const urls = await Promise.all([toURL(frayed), toURL(grimed), toURL(castShadow(frayed, k))]);
    fresh.push(...urls);
    result.set(key, { mask: urls[0], grime: urls[1], shadow: urls[2], pad: PAD, shadowPad: SHADOW_PAD });
  }
  // The last size's pictures, once the tickets have had time to take up the new ones.
  const old = made;
  made = fresh;
  setTimeout(() => old.forEach((u) => URL.revokeObjectURL(u)), 2000);
  return result;
}
