import { Curtain } from "./curtain";
import { Film as FilmPrint } from "./film";
import { bakeWear, wearKey } from "./wear";
import { Entrance } from "./entrance";
import data from "./films.json";

interface Film {
  title: string;
  year: number;
  director: string;
  watched: string; // YYYY-MM-DD
  genres: string[];
  language?: string; // primary language, from Letterboxd
  rating: number | null; // 0.5 – 5
  rewatch?: boolean; // marked as a rewatch in the Letterboxd diary
  runtime: number | null; // minutes
  letterboxd: string;
}

const films = (data as Film[]).slice().sort((a, b) => a.watched.localeCompare(b.watched));
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ── tickets ─────────────────────────────────────────────────────────────

/**
 * Tickets are printed like an old screening ticket, in every colour mode: scalloped ends,
 * ruled frames with rounded-in corners, ruled boxes, the stub's type running sideways.
 * The card stock changes colour each month.
 */
const CARDS = ["#e3c272", "#e7aaa4", "#b9d2b0", "#a9c4d8", "#eed98a", "#cbb6d8", "#eaa787", "#c6d09c", "#efc08f", "#ecb2c5", "#b4cee0", "#e3c272"];
/** The pile looks thrown, not stacked: a tilt and a nudge per ticket. */
const TILTS = [-2.2, 1.6, -0.7, 2.5, -1.6, 0.9, -2.8, 1.9, -1.1, 2.2, -0.4, 1.3];
const NUDGES = [-6, 8, -2, 5, -9, 3, 7, -4, 2, -7, 6, -3];
/** How far each ticket's red pass landed off the black, in hundredths of the ticket's width. */
const REG = ["0.12cqi -0.08cqi", "-0.1cqi 0.06cqi", "0.05cqi 0.12cqi", "-0.14cqi -0.04cqi", "0.09cqi 0.1cqi", "-0.06cqi -0.11cqi", "0.15cqi 0.02cqi"];
/** Wear differs ticket to ticket: some were folded once, short side to short side (no one
 *  folds a ticket along its length), most weren't. */
const CREASES = ["", "--crease:41%", "", "--crease:54%", "", "", "--crease:63%", "", "--crease:47%", ""];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function runtime(min: number | null) {
  if (!min) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} hr ${m} min` : `${m} min`;
}

function stars(r: number | null) {
  if (r == null) return `<span class="unrated">Unrated</span>`;
  const full = Math.floor(r);
  const half = r - full >= 0.5;
  return `<span class="stars" role="img" aria-label="${r} out of 5">${"★".repeat(full)}${half ? "½" : ""}</span>`;
}

function ticket(f: Film, i: number) {
  const [y, mo, d] = f.watched.split("-").map(Number);
  const date = new Date(y, mo - 1, d);
  const num = String(i + 1).padStart(3, "0");
  const link = f.letterboxd || `https://letterboxd.com/search/films/${encodeURIComponent(f.title)}/`;
  // Each pair of particulars is two spans: stacked on the wide ticket, run together on one
  // line on a phone's upright one (style.css).
  const genres = f.genres.slice(0, 2).map((g) => `<span>${esc(g)}</span>`).join("") || "—";
  const lang = esc(f.language || "");
  const director = esc(f.director || "—");
  const title = esc(f.title);
  const pad = (n: number) => String(n).padStart(2, "0");
  const style = `--card:${CARDS[(mo - 1) % 12]};--tilt:${TILTS[i % TILTS.length]}deg;--nudge:${NUDGES[i % NUDGES.length]}px;--len:${Math.max(f.title.length, 9)};--fox-x:${(i * 173) % 700}px;--fox-y:${(i * 311) % 700}px;--reg:${REG[i % REG.length]};${CREASES[i % CREASES.length]}`;
  const lb = `<a class="lb" href="${esc(link)}" target="_blank" rel="noopener">Letterboxd<span class="sr"> page for ${title}</span></a>`;
  return `
<li class="slot" style="${style}">
  <article class="ticket tc" aria-labelledby="tc-film-${i}">
    <div class="tc-face">
      <p class="tc-rule"><span>${f.rewatch ? `<b class="tc-re">A rewatch of</b>` : "A screening of"}</span></p>
      <h2 class="tc-film" id="tc-film-${i}">${title} <span class="tc-yr">(${f.year})</span></h2>
      <p class="tc-by"><span>Directed by ${director}</span></p>
      <p class="tc-rate"><span class="sr">My rating: </span>${stars(f.rating)}</p>
      <div class="tc-foot">
        <p><time datetime="${f.watched}"><span>${DAYS[date.getDay()]}</span><span>${MONTH_NAMES[mo - 1]} ${d}</span></time></p>
        <p>${genres}</p>
        <p>${[lang, runtime(f.runtime)].filter(Boolean).map((s) => `<span>${s}</span>`).join("")}</p>
      </div>
      <i class="tc-orn" aria-hidden="true"></i>
    </div>
    <div class="tc-stub">
      <p class="tc-date" aria-hidden="true">${pad(d)}.${pad(mo)}.${y}</p>
      <div class="tc-mid">
        <p class="tc-name" aria-hidden="true">${title} (${f.year})</p>
        <p class="tc-admit" aria-hidden="true"><span>Admit</span> <span>One</span></p>
        <p class="tc-link">${lb}</p>
      </div>
      <p class="tc-no" aria-hidden="true">No. <b>${num}</b></p>
      <i class="tc-orn" aria-hidden="true"></i>
    </div>
  </article>
</li>`;
}

$("stack").innerHTML = films.map(ticket).join("");

const minutes = films.reduce((s, f) => s + (f.runtime ?? 0), 0);
const hours = Math.round(minutes / 60);
const genres = new Set(films.flatMap((f) => f.genres)).size;
const rewatches = films.filter((f) => f.rewatch).length;
const again = rewatches ? `, ${rewatches} ${rewatches === 1 ? "rewatch" : "rewatches"}` : "";
// The programme has the screen to itself before the tickets come up.
$("programme").innerHTML = films.length
  ? `<span>${films.length} films${again}, ${genres} genres, and ${hours} hours spent immersed in good stories.</span>`
  : "<span>No films yet.</span>";
new IntersectionObserver(
  ([e]) => $("programme").classList.toggle("shown", e.isIntersecting),
  { rootMargin: "-30% 0px -30% 0px" },
).observe($("programme"));

// ── title → logo, spotlights ────────────────────────────────────────────

const title = $("title");
const tagline = $("tagline");
const kicker = $("kicker");
const cue = $("cue");
const fly = document.querySelector<HTMLElement>(".fly")!;
const canvas = $<HTMLCanvasElement>("curtain");
const curtain = Curtain.create(canvas);
if (!curtain) document.documentElement.classList.add("no-webgl");

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
// PROTOTYPE: the opening screen, three ways (entrance.ts).
const entrance = new Entrance(document.documentElement, reduced, canvas);

// The screen's size, as the page is laid out for it. Not read live: on a phone the browser's
// toolbar slides away as the page scrolls and back as it turns, changing the height by a few
// dozen pixels each time, and laying everything out again for that (every title refitted,
// every ticket moved to the new middle, the curtain's canvas made anew) stuttered the
// scroll and nudged the tickets. Only a real change of size (turning the phone, a resized
// window) lays the page out again; the toolbar's coming and going is let be.
let viewW = window.innerWidth;
let viewH = window.innerHeight;

// Measured once per resize, so the scroll handler only writes styles and never waits on layout.
let natH = 0;
/** What the title, description and nudge were last set for: past the opening they stay put,
 * and setting them again on every scroll (the --p most of all) had the browser restyle and
 * re-layer the whole page each frame, the bulk of its work while the tickets went by. */
let introAt = "";
let kickerH = 0;
let taglineH = 0;
function measure() {
  title.style.transform = "none";
  const r = title.getBoundingClientRect();
  natH = r.height;
  kickerH = kicker.offsetHeight;
  taglineH = tagline.offsetHeight;
  curtain?.resize();
  stageDirty = true;
  fits.clear();
  fitTitles();
  stickTickets();
  // Where the closing words sit on the page, The End down to the music's credit, and where the
  // page starts to bring them on (see spotY). The spot takes them in as one block.
  const end = document.querySelector<HTMLElement>(".the-end")!.getBoundingClientRect();
  const credit = document.querySelector<HTMLElement>(".music-credit")!.getBoundingClientRect();
  endMid = (end.top + credit.bottom) / 2 + window.scrollY;
  endFrom = document.querySelector<HTMLElement>(".fin")!.getBoundingClientRect().top + window.scrollY - viewH;
  pageH = document.documentElement.scrollHeight;
  introAt = "";
  layout();
  clearTimeout(wearSoon);
  wearSoon = window.setTimeout(wear, 250);
}

/** Gives every ticket its baked worn edge, for its size (wear.ts). */
let wearSoon = 0;
let wornFor = "";
async function wear() {
  const slots = [...document.querySelectorAll<HTMLElement>(".slot")];
  const cuts = slots.map((slot) => {
    const css = getComputedStyle(slot.querySelector(".ticket")!);
    const w = slot.offsetWidth;
    const cqi = w / 100;
    return {
      w,
      h: slot.offsetHeight,
      cut: parseFloat(css.getPropertyValue("--cut")) / 100,
      cx: (parseFloat(css.getPropertyValue("--cx")) || 0) * cqi,
      cy: (parseFloat(css.getPropertyValue("--cy")) || 0) * cqi,
      notch: parseFloat(css.getPropertyValue("--notch")) * cqi,
      die: parseFloat(css.getPropertyValue("--die")) || 1,
    };
  });
  // Only when the tickets' size has changed: new pictures repaint every ticket.
  const key = JSON.stringify([cuts, window.devicePixelRatio]);
  if (key === wornFor) return;
  wornFor = key;
  const baked = await bakeWear(cuts, window.devicePixelRatio || 1);
  if (!baked) return;
  slots.forEach((slot, i) => {
    const c = cuts[i];
    const b = baked.get(wearKey(c))!;
    slot.style.setProperty("--wear-mask", `url(${b.mask})`);
    slot.style.setProperty("--wear-grime", `url(${b.grime})`);
    slot.style.setProperty("--wear-pad", `${b.pad}px`);
    slot.style.setProperty("--wear-shadow", `url(${b.shadow})`);
    slot.style.setProperty("--shadow-pad", `${b.shadowPad}px`);
  });
  $("stack").classList.add("baked");
}

/** Every ticket is the same size, so a long title is set smaller until the face holds it. */
/** Each print's fits, once found, for the width they were found at (measure clears it):
 * the titles' sizes, and the widths their makers' plates are drawn in to. */
const fits = new Map<string, { fit: string; plate: string }[]>();
function fitTitles() {
  const tickets = [...document.querySelectorAll<HTMLElement>(".ticket")];
  const plates = tickets.map((t) => t.querySelector<HTMLElement>(".tc-by > span")!);
  // La La Land sets the titles differently; the other prints alike.
  const key = root.classList.contains("lalaland") ? "lala" : "plain";
  const known = fits.get(key);
  if (known) {
    tickets.forEach((t, i) => {
      t.style.setProperty("--fit", known[i].fit);
      plates[i].style.width = known[i].plate;
    });
    return;
  }
  // All set, then all measured, a pass at a time (one at a time, each reading after a
  // writing laid the whole page out again, thirty times over). A title that overflows is
  // set straight to about the size that fits, worked out from how far over it runs, then
  // stepped down if it's still over: a step at a time from full size took ten passes, each
  // a layout of the whole page, and stalled a change of print for a fifth of a second.
  const faces = tickets.map((t) => ({ t, face: t.querySelector<HTMLElement>(".tc-face")!, film: t.querySelector<HTMLElement>(".tc-film")!, fit: 1 }));
  for (const f of faces) f.t.style.setProperty("--fit", "1");
  for (const p of plates) p.style.width = "";
  let over = faces.filter((f) => f.face.scrollHeight > f.face.clientHeight + 1);
  for (const f of over) {
    const by = f.face.scrollHeight - f.face.clientHeight;
    f.fit = clamp(Math.floor(((f.film.offsetHeight - by) / f.film.offsetHeight) * 20) / 20, 0.5, 0.95);
    f.t.style.setProperty("--fit", f.fit.toFixed(2));
  }
  while (over.length) {
    over = over.filter((f) => f.face.scrollHeight > f.face.clientHeight + 1 && f.fit > 0.5);
    for (const f of over) {
      f.fit -= 0.05;
      f.t.style.setProperty("--fit", f.fit.toFixed(2));
    }
  }
  // A maker's name that runs to two lines leaves its words as wide as the plate, and the
  // plate's diamonds stranded out at its ends: drawn in to its longest line, they sit by it.
  const widths = plates.map((p) => {
    const range = document.createRange();
    range.selectNodeContents(p);
    const lines = [...range.getClientRects()];
    return lines.length > 1 ? `${Math.ceil(Math.max(...lines.map((r) => r.width))) + 1}px` : "";
  });
  plates.forEach((p, i) => (p.style.width = widths[i]));
  fits.set(key, faces.map((f, i) => ({ fit: f.fit.toFixed(2), plate: widths[i] })));
}

/** Each ticket pins in the middle of the screen, never up under the logo. */
function stickTickets() {
  const vh = viewH;
  const clear = viewW < 640 ? 124 : 120;
  // Nothing about a ticket's painting changes as the page scrolls: when it did (tickets
  // deep in the pile were left unpainted), the ones uncovered on the way back up showed up
  // blank for a frame or two before the browser caught up.
  // (Nor is any of the pile ever left undrawn: tilted and nudged, tickets far down it still
  // show at its edges, and taking them away flickered them off the pile.)
  for (const slot of document.querySelectorAll<HTMLElement>(".slot")) {
    slot.style.top = `${Math.max(clear, (vh - slot.offsetHeight) / 2)}px`;
  }
}

let progress = 0;

function layout() {
  // Bringing on The End, the spot is moving onto it (spotY).
  if (window.scrollY > endFrom) stageDirty = true;
  document.documentElement.classList.toggle("at-end", window.scrollY > endFrom);
  const vh = viewH;
  const vw = viewW;
  progress = clamp(window.scrollY / (vh * 0.6), 0, 1);
  const at = `${progress} ${vw} ${vh} ${natH}`;
  if (at === introAt) {
    if (reduced.matches) paintStage(performance.now());
    return;
  }
  introAt = at;
  const k = ease(progress);
  // Scrolled up, the title becomes a small logo centred on the same line as the print
  // picker and the music credit (top: 44px, 46px tall, so centred at 67px). On phones that
  // line is at the very top: the print menu left, the logo between, the record right.
  // (On a phone a little smaller, so the theme button, "Theme" and its ring, clears it.)
  const logoH = vw < 640 ? 38 : 72;
  const logoMid = vw < 640 ? 36 : 67;
  const s = lerp(1, logoH / natH, k);
  const top = lerp(vh * 0.46 - natH / 2, logoMid - logoH / 2, k);
  title.style.transform = `translate(-50%, ${top}px) scale(${s})`;
  // As in the Figma frame: "Presenting you" a little over a quarter of the way down, the
  // description near the foot, each kept clear of the title on short screens.
  const words = String(clamp(1 - progress * 2.4, 0, 1));
  const restTop = vh * 0.46 - natH / 2;
  const kickerY = Math.min(vh * 0.26, restTop + natH * 0.12 - kickerH);
  const taglineY = Math.min(Math.max(vh * 0.77, restTop + natH * 0.92), vh - taglineH - 56);
  kicker.style.opacity = words;
  kicker.style.transform = `translate(-50%, ${kickerY - progress * 30}px)`;
  tagline.style.opacity = words;
  tagline.style.transform = `translate(-50%, ${taglineY - progress * 30}px)`;
  // The scroll nudge hangs in the gap under the description, and is the first thing to go.
  const cueY = taglineY + taglineH + 10;
  cue.style.opacity = String(clamp(1 - progress * 6, 0, 1));
  cue.style.transform = `translateY(${cueY}px)`;
  const cueH = `${clamp(vh - cueY - 10, 30, 64)}px`;
  cue.style.height = cueH;
  cue.style.setProperty("--cue-h", cueH);
  // La La Land lays a band of evening mist over the city where the description rests.
  if (curtain && (curtain.hush[0] !== taglineY || curtain.hush[1] !== taglineY + taglineH)) {
    curtain.hush = [taglineY, taglineY + taglineH];
    stageDirty = true;
  }
  fly.style.opacity = String(k);
  title.style.setProperty("--p", String(progress));
  document.documentElement.classList.toggle("scrolled", progress > 0.98);

  if (reduced.matches) paintStage(performance.now());
}

// ── the stage light ─────────────────────────────────────────────────────

/**
 * The house is dark when the page opens. The visitor's first click, tap or key press
 * strikes the followspot (with a couple of flickers) and starts the music together;
 * browsers only allow sound after a gesture like that. The spot stays put but for settling
 * on The End (spotY).
 */
let struck: number | null = null;
const STRIKE = entrance.strike; // ms of darkness between the click and the light
function lightAt(ms: number) {
  if (struck === null) return 0;
  if (reduced.matches) return 1;
  const t = ms - struck - STRIKE;
  if (t < 0) return 0;
  if (t < 60) return 0.55;
  if (t < 150) return 0.08;
  if (t < 210) return 0.75;
  if (t < 280) return 0.3;
  return Math.min(1, 0.3 + ease(Math.min(1, (t - 280) / 450)) * 0.7);
}

/**
 * Where the spot is centred, down the screen. It hangs a little above the middle, where the
 * title rests, and as the last scroll brings on The End it settles on the words instead.
 * They come to rest against the foot of the page, and on a phone the foot is wherever the
 * browser's toolbar leaves it, in or out: so where they rest is worked out from the screen's
 * height as it is now, not as it was laid out.
 */
let endMid = 0;
let endFrom = 0;
let pageH = 0;
function spotY() {
  const top = window.scrollY;
  const last = pageH - window.innerHeight;
  const k = ease(clamp((top - endFrom) / Math.max(last - endFrom, 1), 0, 1));
  return lerp(viewH * 0.46, endMid - last, k);
}

function paintStage(now: number) {
  if (!curtain) return;
  const vw = viewW;
  const vh = viewH;
  const light = Math.max(lightAt(now), entrance.house(now));
  curtain.spot1 = { x: vw / 2, y: spotY(), r:Math.min(Math.max(vw * 0.38, 190), vh * 0.46), intensity: light };
  curtain.dim = lerp(0.2, 1, light);
  entrance.light(curtain, now);
  curtain.tech = tech.at(now);
  curtain.lala = lala.at(now);
  curtain.blue = blue.at(now);
  curtain.draw(now / 1000);
}

const root = document.documentElement;

// ── Technicolor ─────────────────────────────────────────────────────────

/**
 * Three prints of the show. Velvet is the default. Technicolor swaps in emerald satin,
 * a gelled spot and tickets on bright card: the curtain cross-fades in the shader, the
 * page's colours transition in CSS, and the title's colour layers slide into register.
 * Black and white is the velvet print run through a silver-only stock (CSS, .mono-print).
 * La La Land opens the curtains on a magic-hour backdrop, taking its time about it.
 * The choice is remembered.
 */
type Print = "velvet" | "technicolor" | "mono" | "lalaland";
// The prints on offer, in the picker's order. Technicolor is parked: everything for it
// stays (the type above, setPrint, the shader and the styles), but it isn't offered. To
// bring it back, put "technicolor" after "velvet" here and restore its button in
// index.html. Anyone who had chosen it is shown the velvet print instead.
const PRINTS: Print[] = ["velvet", "mono", "lalaland"];
const film = new FilmPrint($<HTMLCanvasElement>("print"));
const printBtns = [...document.querySelectorAll<HTMLButtonElement>("#prints [data-print]")];
const saved = localStorage.getItem("final-show-colour") as Print | null;
let print: Print = saved && PRINTS.includes(saved) ? saved : "velvet";

/** A 0–1 blend in the shader that eases toward on or off, picking up from wherever it is. */
class Blend {
  private from = 0;
  private to = 0;
  private t0 = -1e9;
  /** Set, but not yet drawn: it starts from the first frame drawn after the change, not the
   * moment of the click. Laying the page out in the new print takes a moment on a phone,
   * and counted from the click the curtain lurched forward by that much as it began. */
  private waiting = false;
  constructor(private ms: number) {}
  get on() { return this.to === 1; }
  /** Still on its way from one print to the other. */
  moving(now: number) { return !reduced.matches && (this.waiting || now - this.t0 < this.ms); }
  at(now: number) {
    if (reduced.matches) return this.to;
    if (this.waiting) { this.waiting = false; this.t0 = now; }
    return lerp(this.from, this.to, ease(clamp((now - this.t0) / this.ms, 0, 1)));
  }
  set(on: boolean, now: number, animate: boolean) {
    this.from = animate ? this.at(now) : on ? 1 : 0;
    this.to = on ? 1 : 0;
    this.t0 = now;
    this.waiting = animate && this.from !== this.to;
  }
}
const tech = new Blend(1100);
const lala = new Blend(2600);
const blue = new Blend(2600);

let washing = 0;
function setPrint(next: Print, animate: boolean) {
  const now = performance.now();
  const on = next === "technicolor";
  // Black and white is a grey wash over the stage (style.css, .mono-print, 1.1s to come on
  // or go), so the curtain's colour changes only where the wash hides it. Out of it, the
  // colour is set at once, for the wash to lift off; into it, the colour holds until the
  // wash is on, then blends under the grey. (Blended in the open, the curtain went through
  // red between the grey and La La Land's blue, either way.) The panels still draw back,
  // or close, in their own time.
  clearTimeout(washing);
  lala.set(next === "lalaland", now, animate);
  if (animate && next === "mono") {
    washing = window.setTimeout(() => {
      if (print !== "mono") return;
      const t = performance.now();
      tech.set(false, t, true);
      blue.set(false, t, true);
    }, 1150);
  } else {
    const instant = print === "mono";
    tech.set(on, now, animate && !instant);
    blue.set(next === "lalaland", now, animate && !instant);
  }
  print = next;
  root.classList.toggle("technicolor", on);
  root.classList.toggle("mono", next === "mono");
  const wasLala = root.classList.contains("lalaland");
  root.classList.toggle("lalaland", next === "lalaland");
  // La La Land's title is set heavier and wider, so a long one may need setting smaller.
  if (wasLala !== (next === "lalaland")) fitTitles();
  for (const b of printBtns) {
    const checked = b.dataset.print === next;
    b.setAttribute("aria-checked", String(checked));
    b.tabIndex = checked ? 0 : -1;
    if (checked) {
      $("prints-toggle").setAttribute("aria-label", `Theme: ${b.textContent!.trim()}`);
    }
  }
  if (animate && !reduced.matches) {
    root.classList.remove("reel");
    void root.offsetWidth; // restart the animation
    root.classList.add("reel");
  }
  if (reduced.matches) {
    paintStage(now);
    if (on) film.draw(now, true);
  }
}
/** What card the tickets are printed on: changing print only re-prints them if this changes. */
const stock = (p: Print) => (p === "lalaland" ? "deco" : p === "technicolor" ? "bright" : "aged");

/**
 * Re-print the tickets in view by cross-fading a picture of them in the old print to the
 * new one (style.css). Animating their colours directly would repaint every inked card on
 * every frame; this paints each once. Scrolling mid-fade cuts straight to the new print,
 * since the pictures would otherwise hang still while the page moved under them.
 */
let fading: ViewTransition | null = null;
function crossFade(from: Print, next: Print) {
  const vh = viewH;
  const slots = [...document.querySelectorAll<HTMLElement>(".slot")];
  // Only the tickets that can be seen: those on their way past and the top few of the pile.
  // The rest of the pile is in view too, pinned under them, but each ticket pictured is
  // another full picture for the browser to take, and with the whole pile it stalled the
  // page several times over; showing only at its edges, the pile underneath changes live.
  const inView = slots.filter((slot) => {
    const r = slot.getBoundingClientRect();
    return r.bottom > 0 && r.top < vh;
  }).slice(-6);
  // Naming a ticket for the fade repaints it, so names stay on after the fade and only
  // change for the tickets that have come into or gone out of view since the last one.
  slots.forEach((slot, i) => {
    const name = inView.includes(slot) ? `ticket-${i}` : "";
    if (slot.style.viewTransitionName !== name) slot.style.viewTransitionName = name;
  });
  if (!inView.length) return setPrint(next, true);
  root.classList.toggle("from-mono", from === "mono");
  root.classList.toggle("to-mono", next === "mono");
  // To or from La La Land the ticket's layout changes, so it refocuses rather than fading.
  root.classList.toggle("refocus", from === "lalaland" || next === "lalaland");
  const t = document.startViewTransition(() => setPrint(next, true));
  fading = t;
  const cut = () => t.skipTransition();
  window.addEventListener("scroll", cut, { once: true, passive: true });
  t.finished.finally(() => {
    window.removeEventListener("scroll", cut);
    if (fading !== t) return; // a newer change of print has taken over
    fading = null;
    root.classList.remove("from-mono", "to-mono", "refocus");
  });
}

function choose(next: Print) {
  if (next === print) return;
  if (stock(next) !== stock(print) && "startViewTransition" in document && !reduced.matches) crossFade(print, next);
  else setPrint(next, true);
  localStorage.setItem("final-show-colour", next);
}
for (const b of printBtns) b.addEventListener("click", () => { choose(b.dataset.print as Print); openPrints(false); });

// On a phone the whole stub is the way to the film's page, not only its small "Letterboxd":
// tapped anywhere, it opens as the link would.
const upright = window.matchMedia("(max-width: 640px)");
$("stack").addEventListener("click", (e) => {
  if (!upright.matches) return;
  const target = e.target as Element;
  const stub = target.closest(".tc-stub");
  if (!stub || target.closest("a")) return;
  const a = stub.querySelector<HTMLAnchorElement>("a.lb");
  if (a) window.open(a.href, "_blank", "noopener");
});
// On a phone the prints fold into a menu under the one showing (style.css). It closes on a
// choice, a tap anywhere else, or Escape.
const printsToggle = $<HTMLButtonElement>("prints-toggle");
function openPrints(open: boolean) {
  $("prints").classList.toggle("open", open);
  printsToggle.setAttribute("aria-expanded", String(open));
}
printsToggle.addEventListener("click", () => openPrints(printsToggle.getAttribute("aria-expanded") !== "true"));
document.addEventListener("pointerdown", (e) => { if (!$("prints").contains(e.target as Node)) openPrints(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") openPrints(false); });
// Radio-group keys: the arrows move the choice along the prints.
$("prints").addEventListener("keydown", (e) => {
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const next = PRINTS[(PRINTS.indexOf(print) + step + PRINTS.length) % PRINTS.length];
  choose(next);
  printBtns[PRINTS.indexOf(next)].focus();
});
document.querySelector(".title a")!.addEventListener("animationend", () => root.classList.remove("reel"));
setPrint(print, false);

function enter() {
  if (struck !== null) return;
  struck = performance.now();
  entrance.enter(struck);
  root.classList.add("entered");
  startMusic();
  if (reduced.matches || !curtain) {
    root.classList.add("lit");
    paintStage(performance.now());
  } else setTimeout(() => root.classList.add("lit"), STRIKE + 420);
}
for (const t of ["pointerdown", "keydown"]) window.addEventListener(t, enter, { once: true });

/**
 * The curtain is a full-screen shader, so it is only drawn when the picture changes: every
 * frame while something moves (the light striking, a change of print, the description's
 * mist following the scroll), otherwise once per film frame, 24 a second, which is all the
 * grain and flicker step at. The sway and the twinkling are too slow to tell the difference.
 */
let stageDirty = true;
let lastFilmFrame = -1;
let scrolledAt = -Infinity;
function frame(now: number) {
  const filmFrame = Math.floor((now / 1000) * 24);
  const striking = struck !== null && now - struck < STRIKE + 800;
  // While the page is scrolling the film frames wait: the flicker is too slight to miss for
  // a moment, and a phone's graphics are better spent moving the tickets. Not a shooting
  // star, though (La La Land's sky, curtain.ts: one every 11s, 0.85s crossing, and a
  // moment more for the frame it's gone from): held, it hung in the sky for as long as a
  // phone's scroll ran on, seconds at a time.
  const starFlying = curtain !== null && curtain.lala > 0 && (now / 1000) % 11 < 1;
  const nextFilmFrame = filmFrame !== lastFilmFrame && (now - scrolledAt > 250 || starFlying);
  if (stageDirty || striking || entrance.moving(now) || tech.moving(now) || lala.moving(now) || nextFilmFrame) {
    paintStage(now);
    lastFilmFrame = filmFrame;
    stageDirty = false;
  }
  if (tech.on || tech.at(now) > 0) film.draw(now);
  if (!reduced.matches) requestAnimationFrame(frame);
}

window.addEventListener("scroll", () => { scrolledAt = performance.now(); layout(); }, { passive: true });
window.addEventListener("resize", () => {
  // A phone's toolbar changes the height by well under this; a turned phone, a keyboard or
  // a resized window by more (see viewW).
  if (window.innerWidth === viewW && Math.abs(window.innerHeight - viewH) < 160) return;
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  measure();
  film.resize();
});
reduced.addEventListener("change", () => requestAnimationFrame(frame));
document.fonts.ready.then(measure);
// A print's face may only come in when it's first chosen: its titles are fitted again then.
document.fonts.addEventListener("loadingdone", () => { fits.clear(); fitTitles(); });
// La La Land's heavier type (Lexend Exa 600) is set nowhere else, so the browser would only
// fetch it at the moment that print is chosen, and the change stalled the page while it came
// in and the titles were fitted again. Fetched once the page has settled, it's there already.
window.addEventListener("load", () => {
  const fetchLala = () => document.fonts.load('600 16px "Lexend Exa"', "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789()&:'").catch(() => {});
  if ("requestIdleCallback" in window) requestIdleCallback(fetchLala, { timeout: 4000 });
  else setTimeout(fetchLala, 2000);
});
measure();
requestAnimationFrame(frame);

// ── music ───────────────────────────────────────────────────────────────

/**
 * Mia & Sebastian's Theme, a piano cover by uzxir on SoundCloud. SoundCloud's widget
 * streams it from a hidden frame; the record in the corner is the control. Browsers
 * only allow sound after a gesture, so it starts with the click that brings the lights
 * up, fading in. Turning it off is remembered for the next visit.
 */
interface SCWidget {
  bind(event: string, cb: () => void): void;
  play(): void;
  pause(): void;
  seekTo(ms: number): void;
  setVolume(v: number): void;
}
declare global {
  interface Window { SC?: { Widget: ((el: HTMLIFrameElement) => SCWidget) & { Events: Record<string, string> } } }
}

const music = $("music");
const soundBtn = $<HTMLButtonElement>("sound");
const VOLUME = 55;
let widget: SCWidget | null = null;
let ready = false;
let on = localStorage.getItem("final-show-sound") !== "off";
let fade = 0;

function show(playing: boolean) {
  music.classList.toggle("playing", playing);
  soundBtn.setAttribute("aria-pressed", String(playing));
  soundBtn.setAttribute("aria-label", playing ? "Turn the music off" : "Turn the music on");
}

function fadeTo(target: number, ms: number, done?: () => void) {
  cancelAnimationFrame(fade);
  const t0 = performance.now();
  const from = target > 0 ? 0 : VOLUME;
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / ms);
    widget?.setVolume(from + (target - from) * k);
    if (k < 1) fade = requestAnimationFrame(step);
    else done?.();
  };
  fade = requestAnimationFrame(step);
}

function startMusic() {
  if (!on || !widget || !ready) return;
  widget.setVolume(0);
  widget.play();
  fadeTo(VOLUME, 2500);
  show(true);
}

function stopMusic() {
  show(false);
  fadeTo(0, 600, () => widget?.pause());
}

soundBtn.addEventListener("click", () => {
  on = !music.classList.contains("playing");
  localStorage.setItem("final-show-sound", on ? "on" : "off");
  if (on) startMusic();
  else stopMusic();
});

function connect() {
  const SC = window.SC;
  if (!SC) return void setTimeout(connect, 200);
  widget = SC.Widget($<HTMLIFrameElement>("sc"));
  widget.bind(SC.Widget.Events.READY, () => {
    ready = true;
    if (struck !== null) startMusic(); // the visitor already clicked in
  });
  widget.bind(SC.Widget.Events.FINISH, () => { widget?.seekTo(0); widget?.play(); });
  widget.bind(SC.Widget.Events.ERROR, () => music.classList.add("unavailable"));
}
connect();
// If SoundCloud can't be reached (or the track is gone), the control quietly stays away.
setTimeout(() => { if (!ready) music.classList.add("unavailable"); }, 15000);


