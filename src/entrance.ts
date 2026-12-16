/**
 * PROTOTYPES of the dark opening screen, before the visitor takes their seat. Pick one in
 * the address bar: ?enter=torch (the default), ?enter=seats or ?enter=footlights (or foot); ?enter=none is
 * the screen as it was. Once one is chosen, the others come out.
 *
 * torch  An usher's torch: a small pool of light on the curtain that follows the pointer
 *        (drifts on its own on a phone). The torch clicks off when you take your seat, a beat of dark, then the stage lights.
 * seats  The house lights at a glow, rows of seats silhouetted in front of the curtain.
 *        Taking your seat, the view sinks between the rows and the house goes dark.
 * foot   The footlights on along the stage edge, flickering faintly. Taking your seat,
 *        they swell, then fade as the spotlight takes over.
 */
import type { Curtain } from "./curtain";

export type Kind = "torch" | "seats" | "foot" | "none";

const NS = "http://www.w3.org/2000/svg";
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export class Entrance {
  readonly kind: Kind;
  /** ms of darkness between the click and the stage light striking */
  readonly strike: number;
  private overlay: HTMLElement | null = null;
  private struck: number | null = null;
  // the torch: where it points, where the pointer is, when it last moved
  private at = { x: innerWidth / 2, y: innerHeight * 0.5 };
  private aim: { x: number; y: number; t: number } | null = null;
  private last = 0;

  constructor(private root: HTMLElement, private reduced: MediaQueryList, canvas: HTMLElement) {
    let asked = new URLSearchParams(location.search).get("enter");
    if (asked === "footlights") asked = "foot";
    this.kind = asked === "seats" || asked === "foot" || asked === "none" ? asked : "torch";
    this.strike = { torch: 600, seats: 1150, foot: 450, none: 250 }[this.kind];
    root.classList.add(`enter-${this.kind}`);
    if (this.kind === "none") return;
    this.overlay = document.createElement("div");
    this.overlay.className = `entrance ${this.kind}`;
    this.overlay.setAttribute("aria-hidden", "true");
    canvas.after(this.overlay);
    this.draw();
    addEventListener("resize", () => this.draw());
    if (this.kind === "torch") {
      addEventListener("pointermove", (e) => (this.aim = { x: e.clientX, y: e.clientY, t: performance.now() }), { passive: true });
    }
  }

  /** Called with the click that takes the seat. */
  enter(now: number) {
    this.struck = now;
    this.root.classList.add("seated");
  }

  /** The house lights' share of the stage light, 0–1: the seats' glow before you sit. */
  house(now: number) {
    if (this.kind !== "seats") return 0;
    if (this.struck === null) return 0.36 * (1 + (this.reduced.matches ? 0 : 0.03 * Math.sin(now / 1700)));
    return 0.36 * (1 - ease(clamp((now - this.struck) / 750)));
  }

  /** Whether the curtain has to be drawn every frame for this. */
  moving(now: number) {
    if (this.kind === "none") return false;
    if (this.struck === null) return true; // the torch drifts, the house breathes, the lamps flicker
    return now - this.struck < this.strike + 1600;
  }

  /** Sets the curtain's extra lights for this moment. Call after its own spot and dim. */
  light(c: Curtain, now: number) {
    const dim = c.dim;
    c.spot2 = { x: 0, y: 0, r: 0, intensity: 0 };
    c.foot = 0;
    const t = now / 1000;
    const still = this.reduced.matches;
    // In La La Land the curtains are already open on the backdrop, which shows dimly in the
    // dark: there's nothing for a torch to find, so the usher doesn't use one.
    if (this.kind === "torch" && this.struck === null && !this.root.classList.contains("lalaland")) {
      const vw = innerWidth;
      const vh = innerHeight;
      const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
      this.last = now;
      // Follow the pointer while it's moving; left alone for a few seconds, wander.
      let goal = { x: vw / 2, y: vh * 0.5 };
      if (this.aim && (now - this.aim.t < 3500 || matchMedia("(pointer: fine)").matches)) goal = this.aim;
      else if (!still) goal = { x: vw / 2 + vw * 0.2 * Math.sin(t * 0.21), y: vh * (0.5 + 0.08 * Math.sin(t * 0.33 + 1)) };
      const k = still ? 1 : 1 - Math.exp(-dt * 5);
      this.at.x += (goal.x - this.at.x) * k;
      this.at.y += (goal.y - this.at.y) * k;
      const shake = still ? 0 : 1.2;
      c.spot2 = {
        x: this.at.x + shake * Math.sin(t * 6.1),
        y: this.at.y + shake * Math.sin(t * 7.7 + 2),
        r: Math.max(110, Math.min(vw, vh) * 0.2),
        intensity: 0.3 / dim,
      };
    }
    if (this.kind === "foot") {
      const flicker = still ? 0 : 0.05 * Math.sin(t * 13) * Math.sin(t * 7.3 + 1) + 0.03 * Math.sin(t * 29);
      let level = 1 + flicker;
      if (this.struck !== null) {
        const s = now - this.struck;
        level = s < 300 ? 1 + 0.6 * ease(s / 300) : 1.6 * (1 - ease(clamp((s - 300) / (this.strike + 900))));
      }
      c.foot = level / dim;
      c.footN = Math.max(4, Math.round(innerWidth / 64));
      this.overlay?.style.setProperty("--glow", String(clamp(level / 1.6)));
    }
  }

  /** The things drawn in front of the curtain: seats or lamps (the torch is all light). */
  private draw() {
    const o = this.overlay!;
    const W = innerWidth;
    const H = innerHeight;
    if (this.kind === "torch") return;
    let s = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
    if (this.kind === "seats") {
      s += `<defs><linearGradient id="seat-rim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="rgba(255,150,120,.5)"/><stop offset=".035" stop-color="rgba(255,110,80,.12)"/><stop offset=".12" stop-color="rgba(0,0,0,0)"/>
      </linearGradient></defs>`;
      // Three rows, the nearest biggest and cut off by the bottom of the screen.
      const rows = [
        { top: 0.735, w: Math.max(W * 0.064, 46), fill: "#1a0507", off: 0 },
        { top: 0.8, w: Math.max(W * 0.082, 60), fill: "#110304", off: 0.5 },
        { top: 0.885, w: Math.max(W * 0.11, 82), fill: "#070102", off: 0.15 },
      ];
      for (const r of rows) {
        const top = H * r.top;
        const h = r.w * 1.55;
        const step = r.w * 1.08;
        for (let x = -step * (1 - r.off); x < W + step; x += step) {
          const rad = r.w * 0.3;
          const ins = r.w * 0.03;
          const d = `M${x + ins},${top + h} L${x},${top + rad} Q${x},${top} ${x + rad},${top} H${x + r.w - rad} Q${x + r.w},${top} ${x + r.w},${top + rad} L${x + r.w - ins},${top + h} Z`;
          s += `<path d="${d}" fill="${r.fill}"/><path d="${d}" fill="url(#seat-rim)"/>`;
        }
      }
    }
    if (this.kind === "foot") {
      // Hooded brass lamps on the stage edge, one for each fan of light the shader throws.
      const edge = H * 0.93;
      const n = Math.max(4, Math.round(W / 64));
      s += `<defs>
        <linearGradient id="hood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6440"/><stop offset=".35" stop-color="#3b2716"/><stop offset="1" stop-color="#120a05"/></linearGradient>
        <radialGradient id="bulb"><stop offset="0" stop-color="rgba(255,240,205,1)"/><stop offset=".4" stop-color="rgba(255,200,120,.5)"/><stop offset="1" stop-color="rgba(255,170,90,0)"/></radialGradient>
      </defs>`;
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) * W) / n;
        s += `<ellipse class="bulb" cx="${x}" cy="${edge - 2}" rx="20" ry="9" fill="url(#bulb)"/>
          <path d="M${x - 17},${edge + 8} C${x - 17},${edge - 2} ${x - 12},${edge - 9} ${x},${edge - 9} C${x + 12},${edge - 9} ${x + 17},${edge - 2} ${x + 17},${edge + 8} Z" fill="url(#hood)"/>
          <path d="M${x - 13},${edge - 3} Q${x},${edge - 8} ${x + 13},${edge - 3}" fill="none" stroke="rgba(255,220,170,.35)" stroke-width="1"/>`;
      }
    }
    o.innerHTML = s + `</svg>`;
  }
}
