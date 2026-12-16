/**
 * The Technicolor print's surface, laid over the whole page: dye-cloud grain that
 * changes every frame, dust and hairs that flash by for a frame or two, the odd running
 * scratch, and a little flicker. Drawn at 24 frames a second on a small canvas that's
 * blended over everything, so tickets and title wear it as much as the curtain does.
 */

const FPS = 24;
const TILE = 192;

function grainTile(seed: number) {
  const c = document.createElement("canvas");
  c.width = c.height = TILE;
  const g = c.getContext("2d")!;
  const img = g.createImageData(TILE, TILE);
  let x = seed * 9301 + 49297;
  const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  // Each dye layer gets its own grain, clumped a little so it reads as clouds, not pixels.
  const layer = () => {
    const a = new Float32Array(TILE * TILE).map(() => rand() + rand() + rand() - 1.5);
    const b = new Float32Array(TILE * TILE);
    for (let y = 0; y < TILE; y++)
      for (let i = 0; i < TILE; i++) {
        const k = y * TILE + i;
        const r = y * TILE + ((i + 1) % TILE);
        const d = ((y + 1) % TILE) * TILE + i;
        b[k] = a[k] * 0.6 + (a[r] + a[d]) * 0.2;
      }
    return b;
  };
  const [r, gr, bl] = [layer(), layer(), layer()];
  for (let k = 0; k < TILE * TILE; k++) {
    img.data[k * 4] = 128 + r[k] * 70;
    img.data[k * 4 + 1] = 128 + gr[k] * 70;
    img.data[k * 4 + 2] = 128 + bl[k] * 70;
    img.data[k * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

interface Scratch { x: number; until: number; bright: boolean; w: number }

export class Film {
  private ctx: CanvasRenderingContext2D;
  private tiles: CanvasPattern[];
  private last = 0;
  private scratches: Scratch[] = [];
  private w = 0;
  private h = 0;
  private scale = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.tiles = [1, 2, 3, 4].map((s) => this.ctx.createPattern(grainTile(s), "repeat")!);
    this.resize();
  }

  resize() {
    // Drawn at under half resolution: the browser's upscale softens the grain into clumps.
    this.scale = window.innerWidth < 640 ? 0.6 : 0.45;
    this.w = Math.ceil(window.innerWidth * this.scale);
    this.h = Math.ceil(window.innerHeight * this.scale);
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.last = 0;
  }

  /** Draws the next frame if one is due; `still` holds a single frame (reduced motion). */
  draw(now: number, still = false) {
    if (still ? this.last !== 0 : now - this.last < 1000 / FPS) return;
    this.last = now || 1;
    const { ctx, w, h } = this;
    const rnd = Math.random;

    ctx.save();
    ctx.translate(-rnd() * TILE, -rnd() * TILE);
    ctx.fillStyle = this.tiles[(rnd() * 4) | 0];
    ctx.fillRect(0, 0, w + TILE, h + TILE);
    ctx.restore();

    // Flicker: the whole frame breathes a shade lighter or darker.
    const f = rnd() - 0.5;
    ctx.fillStyle = f > 0 ? `rgba(255,255,255,${f * 0.07})` : `rgba(0,0,0,${-f * 0.09})`;
    ctx.fillRect(0, 0, w, h);
    if (still) return;

    // Dust: dark specks on the print, gone the next frame.
    const s = this.scale;
    for (let n = rnd() < 0.55 ? 1 + ((rnd() * 3) | 0) : 0; n > 0; n--) {
      ctx.fillStyle = rnd() < 0.8 ? "rgba(10,6,4,0.9)" : "rgba(255,250,235,0.8)";
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, (0.6 + rnd() * 2.6) * s * 2, (0.5 + rnd() * 1.6) * s * 2, rnd() * 3, 0, 7);
      ctx.fill();
    }
    // Now and then a hair across the frame.
    if (rnd() < 0.05) {
      const x = rnd() * w, y = rnd() * h, len = (20 + rnd() * 60) * s * 2;
      ctx.strokeStyle = "rgba(15,8,5,0.75)";
      ctx.lineWidth = Math.max(0.6, s * 1.4);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + len * (rnd() - 0.5), y + len * 0.4, x + len * (rnd() - 0.2), y + len * 0.7, x + len * (rnd() - 0.5), y + len);
      ctx.stroke();
    }

    // Scratches run down the film for a second or so, drifting a little sideways.
    if (rnd() < 0.008 && this.scratches.length < 1)
      this.scratches.push({ x: rnd() * w, until: now + 400 + rnd() * 1400, bright: rnd() < 0.6, w: (0.6 + rnd()) * s * 2 });
    this.scratches = this.scratches.filter((k) => k.until > now);
    for (const k of this.scratches) {
      k.x += (rnd() - 0.5) * 1.5 * s;
      ctx.fillStyle = k.bright ? "rgba(255,248,230,0.55)" : "rgba(10,6,4,0.6)";
      let y = 0;
      while (y < h) {
        const seg = (40 + rnd() * 200) * s;
        if (rnd() < 0.8) ctx.fillRect(k.x, y, k.w, seg);
        y += seg + rnd() * 30 * s;
      }
    }
  }
}
