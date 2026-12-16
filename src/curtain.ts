/**
 * A closed stage curtain, drawn in a fragment shader: two velvet panels whose edges
 * meet at the centre, hems resting on the boards. The folds are irregular and drift a
 * little as they fall, like real heavy velvet; sheen sits on the fold flanks and the
 * valleys go nearly black. One followspot, fixed on centre stage, lights it. `tech`
 * blends it to the Technicolor print: emerald satin, a gelled spot with halation, dye
 * grain, frame flicker and a denser grade. `lala` opens it: the panels draw back to the
 * wings, turned midnight-blue, and behind them hangs a painted magic-hour backdrop, a
 * studio sky over the city, as in La La Land.
 */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec4 uSpot1; // centre x, y (px, top-left origin), radius (px), intensity
uniform vec4 uSpot2;
uniform float uDim;
uniform float uTech; // 0 = red velvet, 1 = Technicolor
uniform float uLala; // 0 = closed, 1 = open on the magic-hour backdrop
uniform float uBlue; // the curtain's colour: 0 = red velvet, 1 = La La Land's midnight blue
uniform vec2 uHush; // px from the top: where the description's lines start and end
uniform float uFoot; // the footlights turned up, over their usual faint glow: 0 = as usual
uniform float uFootN; // how many footlights stand along the stage edge
uniform sampler2D uSign; // HOLLYWOOD, white on clear, drawn once by the Curtain class

const float TAU = 6.2831853;
const float HEM = 0.93; // where the curtains meet the stage floor

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash1(float x) { return fract(sin(x * 91.3458) * 47453.5453); }
float noise1(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash1(i), hash1(i + 1.0), f);
}
// Grain needs a hash without sin(): sin's precision runs out at large coordinates and
// the "random" values fall into a visible cross-hatch.
float hashG(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noiseG(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashG(i), hashG(i + vec2(1.0, 0.0)), f.x),
             mix(hashG(i + vec2(0.0, 1.0)), hashG(i + vec2(1.0, 1.0)), f.x), f.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Cloth depth at u fold-widths from a panel's leading edge. The spacing is irregular,
// the folds lean and drift a little toward the hem, and the edge rolls forward.
float folds(float u, float y, float t, float seed) {
  float lean = (noise1(u * 0.4 + seed) - 0.5) * 0.7 * y;
  float sway = (0.02 * sin(t * 0.33 + y * 1.6 + seed) + 0.01 * sin(t * 0.21 + y * 3.0 + seed * 2.0)) * (0.2 + y);
  float v = u + lean + sway;
  float ph = 3.2 * noise1(v * 0.45 + seed * 3.0);
  float h = sin(v * TAU + ph);
  h = sign(h) * pow(abs(h), 0.7);            // broad crests, narrower valleys
  h *= 0.55 + 0.6 * noise1(v * 0.37 + seed * 5.0); // some folds deep, some shallow
  h += 0.3 * sin(v * 2.3 * TAU + 1.7 + ph * 1.3);
  h += 0.05 * sin(v * 5.1 * TAU + seed);
  return mix(1.0, h, smoothstep(0.0, 0.22, u));
}

// A followspot pool: soft edge, gentle hot core, a breath of haze around it.
float spot(vec2 q, vec4 s) {
  if (s.w <= 0.0) return 0.0;
  float d = length((q - s.xy) / vec2(s.z * 1.06, s.z));
  return s.w * (smoothstep(1.0, 0.7, d) * 0.85 + exp(-d * d * 2.2) * 0.4 + smoothstep(1.9, 0.9, d) * 0.06);
}

// The backdrop behind the curtain: a painted cyclorama at magic hour. Indigo overhead
// running down through violet and rose to an amber horizon, a few streaks of lit cloud,
// stars coming out, a low ridge, and the city's lights spread across the valley below.
vec3 backdrop(vec2 p, float W, float H, float t, float px) {
  float x = p.x / W;
  float horizon = H * 0.75;
  // Far hills rising toward the wings, low in the middle where the city opens out.
  float ridge = horizon - H * (0.005 + 0.05 * pow(abs(x - 0.5) * 2.0, 1.3) + 0.05 * noise1(x * 3.3 + 2.0) + 0.02 * noise1(x * 9.0 + 7.0) + 0.006 * noise1(x * 31.0));
  float g = clamp(p.y / horizon, 0.0, 1.0);
  vec3 c = mix(vec3(0.035, 0.04, 0.15), vec3(0.16, 0.11, 0.36), smoothstep(0.0, 0.5, g));
  c = mix(c, vec3(0.55, 0.27, 0.5), smoothstep(0.42, 0.82, g));
  c = mix(c, vec3(0.98, 0.56, 0.42), smoothstep(0.76, 1.0, g));

  // Long thin clouds, lit pink from below by the sun that's just gone.
  float cl = noise(vec2(p.x / (260.0 * px), p.y / (26.0 * px))) * 0.65 + noise(vec2(p.x / (90.0 * px), p.y / (11.0 * px))) * 0.35;
  float band = smoothstep(0.38, 0.6, g) * (1.0 - smoothstep(0.82, 0.95, g));
  c = mix(c, vec3(0.95, 0.5, 0.58), smoothstep(0.55, 0.8, cl) * band * 0.55);

  // Stars, thick overhead and gone by the warm band. A few brighter ones, all twinkling.
  float fade = 1.0 - smoothstep(0.25, 0.62, g);
  for (int k = 0; k < 2; k++) {
    float size = k == 0 ? 13.0 : 47.0;
    vec2 cell = floor(p / (size * px));
    float r = hash(cell + float(k) * 17.0);
    float keep = k == 0 ? 0.972 : 0.93;
    if (r > keep) {
      vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell + 1.3), hash(cell + 7.1))) * size * px;
      float dd = length(p - at) / px;
      float tw = 0.55 + 0.45 * sin(t * (0.8 + 2.6 * r) + r * 60.0);
      float b = k == 0 ? exp(-dd * dd * 0.9) * 0.8 : exp(-dd * dd * 0.35) + exp(-dd * 0.35) * 0.18;
      c += vec3(0.95, 0.93, 1.0) * b * tw * fade;
    }
  }

  // Now and then a shooting star drops across the upper sky.
  float per = 11.0;
  float n = floor(t / per);
  float ph = (t - n * per) / 0.85;
  if (ph < 1.0) {
    vec2 a = vec2(W * (0.25 + 0.5 * hash1(n)), H * (0.06 + 0.14 * hash1(n + 2.0)));
    vec2 dir = normalize(vec2(hash1(n + 5.0) > 0.5 ? 1.0 : -1.0, 0.42));
    vec2 head = a + dir * W * 0.22 * ph;
    float tail = W * 0.09;
    vec2 rel = p - head;
    float along = clamp(-dot(rel, dir), 0.0, tail);
    float dist = length(rel + dir * along) / px;
    c += vec3(1.0, 0.95, 0.9) * exp(-dist * dist * 0.6) * (1.0 - along / tail) * sin(3.14159 * ph) * 1.4;
  }

  // A low ridge, hazed violet by the distance.
  vec3 hill = mix(vec3(0.13, 0.08, 0.2), vec3(0.32, 0.17, 0.3), smoothstep(ridge, horizon + 8.0 * px, p.y) * 0.5);
  c = mix(c, hill, smoothstep(ridge - 0.8 * px, ridge + 0.8 * px, p.y)); // a soft edge, not stair-steps
  // Far off on the hills to the right, the sign. It sits just under the crest and follows
  // the slope, so its letters step along the hillside; pale in the last light, hazed by
  // the distance.
  float sh = H * 0.0105;
  vec2 sign0 = vec2(W * 0.73 - sh * 3.9, 0.0);
  float sx = (p.x - sign0.x) / (sh * 7.8);
  if (sx > 0.0 && sx < 1.0 && p.y > ridge) {
    float xs = (sign0.x + sx * sh * 7.8) / W;
    float crest = horizon - H * (0.005 + 0.05 * pow(abs(xs - 0.5) * 2.0, 1.3) + 0.05 * noise1(xs * 3.3 + 2.0));
    float sy = (p.y - crest - H * 0.004) / sh;
    if (sy > 0.0 && sy < 1.0) {
      float a = texture2D(uSign, vec2(sx, sy)).a;
      c = mix(c, vec3(0.8, 0.7, 0.76), a * 0.72);
    }
  }
  // The city: dusk-blue ground and its lights, laid out on a flat plain seen in
  // perspective, so they pack tight toward the horizon and line up along the streets of
  // a grid running away from us. Each light is placed on the plain, then drawn as a round
  // point on screen.
  if (p.y > horizon) {
    float deep = H * HEM - horizon;
    float u = (p.y - horizon) / deep;
    c = mix(vec3(0.2, 0.1, 0.2), vec3(0.06, 0.04, 0.12), smoothstep(0.0, 0.7, u));
    const float K0 = 0.07;
    const vec2 GRID = vec2(150.0, 26.0);
    vec2 g = vec2((p.x - W * 0.5) / W / (u + K0), 1.0 / (u + K0)) * GRID;
    vec2 cell = floor(g);
    // Streets: every fifth column runs off to the horizon, every fourth row crosses it.
    bool street = mod(cell.x, 5.0) < 1.0 || mod(cell.y, 4.0) < 1.0;
    // Neighbourhoods: some blocks thick with lights, others (parks, hills) nearly dark.
    float hood = smoothstep(0.25, 0.7, noise(cell / vec2(17.0, 9.0) + 4.0));
    float r = hash(cell + 3.0);
    if (r > mix(0.97, street ? 0.35 : 0.88, hood)) {
      vec2 gc = cell + 0.5 + (street ? 0.0 : 0.6) * (vec2(hash(cell + 9.0), hash(cell + 2.0)) - 0.5);
      float uc = GRID.y / gc.y - K0;
      vec2 at = vec2(W * 0.5 + gc.x / GRID.x * W * (uc + K0), horizon + uc * deep);
      float dd = length(p - at) / (px * (0.55 + 1.1 * u));
      vec3 lamp = mix(vec3(1.0, 0.7, 0.38), vec3(1.0, 0.9, 0.75), hash(cell + 5.0));
      lamp = mix(lamp, vec3(0.75, 0.85, 1.0), step(0.92, hash(cell + 11.0)));
      float haze = smoothstep(0.0, 0.12, u) * 0.6 + 0.4;
      c += lamp * exp(-dd * dd * 0.8) * (0.8 + 0.2 * sin(t * (1.0 + 2.0 * r) + r * 40.0)) * haze * 0.85;
    }
    c += vec3(0.55, 0.28, 0.2) * exp(-u * 5.0) * 0.3; // the glow over the lights
    // A low band of evening mist lies across the city where the description sits, right
    // across the backdrop, thickening gently toward the words and thinning away again.
    // The lights go soft and dim inside it, so the words have quiet behind them.
    if (uHush.y > uHush.x) {
      float mist = smoothstep(uHush.x - 60.0 * px, uHush.x + 6.0 * px, p.y)
                 * (1.0 - smoothstep(uHush.y - 6.0 * px, uHush.y + 60.0 * px, p.y));
      c = mix(c, vec3(0.12, 0.07, 0.19), mist * 0.72);
    }
  }
  return c;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float W = uRes.x, H = uRes.y;
  float N = (W * 0.55 + H * 0.45) / 12.0; // px per fold
  float y = p.y / H;
  float t = uTime;
  float px = H / 900.0;
  vec3 warm = mix(vec3(1.0, 0.88, 0.76), vec3(1.0, 0.9, 0.82), uTech);
  vec3 col;

  // Two panels meet at the centre; the right one sits a touch in front. The seam hangs
  // still: if it swayed, the hard edge between the panels shimmered as it moved.
  float seam = W * 0.5 + W * 0.002 * sin(y * 2.5);
  // Opening, the panels travel out to the wings and their folds bunch up as they gather.
  float open = uLala;
  float gap = W * 0.5 * 0.78 * open;
  float edge = abs(p.x - seam) - gap; // into the panel from its leading edge
  float s = (p.x - seam) / N;
  bool right = s >= 0.0;
  float d = max(edge, 0.0) / (N * (1.0 - 0.45 * open));
  float seed = right ? 3.7 : 0.0;
  float h = folds(d, y, t, seed);
  float e = 0.004;
  float dh = (folds(d + e, y, t, seed) - h) / e;
  float slope = (right ? dh : -dh) / N * H * 0.07; // steepness on screen
  vec3 n = normalize(vec3(-slope, 0.0, 1.0));
  bool sky = edge < 0.0;
  float hemY = sky ? H * HEM : H * HEM + h * 4.0 * px;

  // Light lands shifted by the fold depth, so the pool's edge ripples over the cloth.
  vec2 q = p + vec2(h * 6.0, h * 10.0) * px;
  float L = spot(q, uSpot1) + spot(q, uSpot2);
  // In Technicolor the spot is gelled: its red and blue spread a little wider than its
  // green, so the pool wears a magenta fringe, like colour records slightly out of register.
  vec4 wide = uSpot1;
  wide.z *= 1.0 + 0.06 * uTech;
  float Lw = mix(L, spot(q, wide) + spot(q, uSpot2), uTech);
  vec3 Lc = vec3(Lw, L, mix(L, Lw, 0.4));
  float foot = 0.35 * exp(-(hemY - p.y) / (H * 0.08));
  // Turned up, each footlight throws its own fan up the cloth, spreading as it rises.
  if (uFoot > 0.0) {
    float pitch = W / uFootN;
    float up = max(hemY - p.y, 0.0);
    float off = (fract(p.x / pitch) - 0.5) * pitch;
    float fan = exp(-pow(off / (14.0 * px + up * 0.35), 2.0));
    foot += uFoot * exp(-up / (H * 0.2)) * (0.45 + 0.9 * fan * exp(-up / (H * 0.12)));
  }
  vec3 footCol = mix(vec3(1.0, 0.7, 0.5), vec3(1.0, 0.72, 0.3), uTech);

  if (p.y < hemY && sky) {
    // The backdrop is lit by its own lamps from above and below, not the followspot;
    // the open curtains throw a soft shadow onto it at either side.
    col = backdrop(p, W, H, t, px) * 1.15;
    col += Lc * vec3(0.5, 0.4, 0.55) * 0.06;
    col *= mix(0.45, 1.0, smoothstep(0.0, 70.0 * px, -edge));
  } else if (p.y < hemY) {
    float diffuse = max(dot(n, normalize(vec3(-0.25, -0.2, 1.0))), 0.0);
    float rim = pow(1.0 - n.z, 1.6);
    float ao = mix(0.12, 1.0, smoothstep(-1.2, 0.75, h));
    // Velvet pile: soft, even mottling rather than stripes.
    float pile = 0.9 + 0.12 * noise(p / (26.0 * px)) + 0.06 * noise(p / (7.0 * px));
    // Technicolor swaps the velvet for emerald satin, like the old "Color by" title cards:
    // less pile, and hard yellow-green highlights running down the fold crests.
    pile = mix(pile, 0.96 + 0.05 * noise(p / (40.0 * px)), uTech);
    vec3 velvet = mix(vec3(0.44, 0.045, 0.055), vec3(0.04, 0.27, 0.09), uTech);
    vec3 sheen = mix(vec3(0.9, 0.28, 0.25), vec3(0.55, 0.8, 0.2), uTech);
    // La La Land: midnight-blue velvet with a lavender sheen.
    velvet = mix(velvet, vec3(0.07, 0.06, 0.3), uBlue);
    sheen = mix(sheen, vec3(0.55, 0.5, 1.0), uBlue);
    vec3 light = vec3(0.05) + Lc * warm + foot * footCol;
    // Opened, the folds nearest the stage catch the sky's violet light.
    light += vec3(0.55, 0.45, 0.85) * 0.55 * open * exp(-edge / (90.0 * px));
    col = velvet * (0.2 + 0.95 * diffuse) * ao * pile * light * 2.1;
    col += sheen * rim * ao * (0.02 + Lc * 0.8 + foot * 0.5);
    float satin = pow(max(dot(n, normalize(vec3(0.35, 0.0, 1.0))), 0.0), 14.0) + pow(max(dot(n, normalize(vec3(-0.5, 0.0, 1.0))), 0.0), 22.0) * 0.5;
    col += vec3(0.85, 1.0, 0.45) * satin * ao * (0.03 + Lc * 0.9 + foot * 0.4) * uTech * 0.6;
    col += warm * pow(L, 3.0) * rim * 0.12;
    // The right panel's edge casts a soft shadow onto the left one, and its own edge
    // turns away from the light over a couple of pixels, so the seam reads as cloth, not a cut.
    // Drawn apart, there's no overlap: each leading edge just turns away over a few pixels.
    float turn = smoothstep(0.0, 2.5 * px, edge);
    if (!right) col *= mix(0.55, 1.0, mix(smoothstep(0.0, 0.3, d), turn, smoothstep(0.0, 0.03, open)));
    else col *= mix(0.55, 1.0, turn);
  } else {
    // Stage floor: dark boards, the curtain's red reflected in the varnish.
    float fy = (p.y - hemY) / max(H - hemY, 1.0);
    float vanish = H * HEM - H * 1.4;
    float plank = fract((p.x - W * 0.5) / (p.y - vanish) * 22.0);
    float boards = 0.75 + 0.25 * smoothstep(0.0, 0.04, plank) * smoothstep(1.0, 0.96, plank);
    float spill = 0.2 + 0.8 * exp(-pow((p.x - W * 0.5) / (W * 0.3), 2.0));
    col = mix(vec3(0.16, 0.08, 0.05), vec3(0.13, 0.08, 0.04), uTech) * boards * spill * (0.3 + uSpot1.w * 0.4);
    col += mix(vec3(0.2, 0.02, 0.03), vec3(0.02, 0.14, 0.05), uTech) * (1.0 - fy) * spill * 0.5 * (0.3 + uSpot1.w * 0.7);
    // With the curtains open, the varnish catches the sky instead: violet, rose at the lip.
    vec3 glow = mix(vec3(0.16, 0.08, 0.24), vec3(0.4, 0.18, 0.3), exp(-fy * 4.0));
    col = mix(col, col * vec3(0.5, 0.55, 1.1) + glow * (1.0 - fy) * spill * 0.7, max(open, uBlue));
    // Footlights turned up warm the boards just in front of them.
    col += footCol * uFoot * 0.12 * exp(-fy * 7.0) * (1.0 - open);
    col *= smoothstep(0.0, 10.0 * px, p.y - hemY) * 0.7 + 0.3;
    col *= 0.85 + 0.3 * noise(vec2(p.x * 0.02, p.y * 0.6));
  }

  // Halation: bright light bleeds a red-orange glow into the emulsion around it. The
  // velvet print gets it too, gentler and warmer, as old stock did round every highlight.
  vec4 halo = uSpot1;
  halo.z *= 1.22;
  col += mix(vec3(0.42, 0.13, 0.05) * 0.1, vec3(0.5, 0.1, 0.03) * 0.16, uTech) * spot(q, halo) * (1.0 - 0.7 * open);

  vec2 v = (p / uRes - 0.5) * vec2(1.05, 1.0);
  float vig = 1.0 - 0.55 * pow(length(v) * 1.3, 2.4);
  float vigT = 1.0 - 0.75 * pow(length(v * vec2(1.0, 1.15)) * 1.25, 2.0);
  col *= mix(vig, vigT, uTech);
  col *= uDim;

  // Film: the frame advances 24 times a second; each frame flickers a touch. On the velvet
  // print the flicker is the lamp's: a slow, uneven breathing with only a little frame jitter.
  float fr = floor(t * 24.0);
  float lamp = (noise1(t * 1.7) - 0.5) * 0.05 + (hash1(fr) - 0.5) * 0.018;
  col *= 1.0 + mix(lamp, (hash1(fr) - 0.5) * 0.09, uTech);
  col = col / (1.0 + col) * 1.2;
  // Dye-transfer print: dense blacks, saturated mids, highlights pushed a little warm.
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 graded = mix(vec3(lum), col, 1.35) * (0.86 + 0.3 * smoothstep(0.02, 0.5, lum));
  graded += vec3(0.03, 0.015, -0.01) * smoothstep(0.3, 0.8, lum);
  graded = max(graded - 0.012, 0.0);
  col = mix(col, graded, uTech);
  // The velvet print has aged instead: a little faded, its blacks lifted to a warm brown
  // and its highlights mellowed toward ivory.
  vec3 aged = mix(vec3(lum), col, 0.86) * vec3(1.03, 0.96, 0.84) + vec3(0.022, 0.012, 0.006);
  // La La Land is a modern print: full colour, only a touch of the softness kept.
  vec3 fresh = mix(vec3(lum), col, 1.12) + vec3(0.012, 0.006, 0.018);
  aged = mix(aged, fresh, open);
  col = mix(aged, col, uTech);

  // Grain, in the picture itself, new every frame and strongest in the mid-tones, the way
  // it sits in a print: dense blacks and bright highlights hold almost none.
  vec2 gp = p / (1.8 * px) + vec2(hash1(fr + 3.1), hash1(fr + 5.9)) * 613.0;
  float mid = 0.35 + smoothstep(0.0, 0.25, lum) * (1.0 - smoothstep(0.6, 1.0, lum));
  // Technicolor: chunky dye clouds, a separate pattern in each colour layer.
  vec3 dye = vec3(noise(gp), noise(gp + 41.7), noise(gp + 83.1)) - 0.5;
  dye += 0.5 * (vec3(hash(floor(gp * 1.7)), hash(floor(gp * 1.7) + 9.1), hash(floor(gp * 1.7) + 4.3)) - 0.5);
  col += dye * 0.08 * mid * uTech;
  // Velvet: silver grain, one pattern for all three channels, clumped at two sizes and
  // multiplying the image rather than sitting on top of it, so it lives in the tones.
  // Each frame lands at a fresh random spot in the noise; the finer layer is turned off
  // the grid so the two never line up into a pattern.
  vec2 sp = p / (1.25 * px) + vec2(hash1(fr), hash1(fr + 7.3)) * 977.0;
  vec2 sp2 = mat2(0.8, -0.6, 0.6, 0.8) * sp * 2.07 + 31.0;
  float silver = (noiseG(sp) - 0.5) + 0.7 * (noiseG(sp2) - 0.5) + 0.35 * (hashG(floor(p) + fract(fr * 0.618) * 419.0) - 0.5);
  float tone = smoothstep(0.03, 0.2, lum) * (1.0 - 0.7 * smoothstep(0.55, 0.95, lum));
  col *= 1.0 + silver * 0.22 * tone * (1.0 - uTech) * (1.0 - 0.45 * open);
  col += (hash(p + fract(t * 7.3) * 91.0) - 0.5) * 0.008; // dither, against banding in the dark
  gl_FragColor = vec4(col, 1.0);
}
`;

export interface Spot {
  x: number;
  y: number;
  r: number;
  intensity: number;
}

export class Curtain {
  private gl: WebGLRenderingContext;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private scale = 1;
  spot1: Spot = { x: 0, y: 0, r: 300, intensity: 1 };
  spot2: Spot = { x: 0, y: 0, r: 400, intensity: 0 };
  dim = 1;
  tech = 0;
  lala = 0;
  /** The curtain's colour, apart from its opening: out of black and white it's set at once,
   * under the grey, while the panels still draw back (main.ts). */
  blue = 0;
  /** The description's top and bottom, in CSS px: La La Land lays a band of mist there. */
  hush: [number, number] = [0, 0];
  /** The footlights turned up (0 = their usual faint glow), and how many stand in the row. */
  foot = 0;
  footN = 20;

  static create(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    return gl ? new Curtain(canvas, gl) : null;
  }

  private constructor(private canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.gl = gl;
    const prog = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const k of ["uRes", "uTime", "uSpot1", "uSpot2", "uDim", "uTech", "uLala", "uBlue", "uHush", "uFoot", "uFootN"]) this.u[k] = gl.getUniformLocation(prog, k);
    this.upload(0, this.paintSign());
    gl.uniform1i(gl.getUniformLocation(prog, "uSign"), 0);
  }

  private upload(unit: number, source: HTMLCanvasElement) {
    const { gl } = this;
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /**
   * The Hollywood sign for the La La Land backdrop: nine plain block letters with gaps
   * between them, each a little off true, as the real ones stand on their posts. Drawn
   * once into a small texture with mipmaps, so it stays clean however small the shader
   * sets it.
   */
  private paintSign() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.font = '700 80px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.textBaseline = "alphabetic";
    const cell = (c.width - 16) / 9; // a clear margin all round, so nothing bleeds at the edges
    const lean = [-0.03, 0.02, -0.01, 0.03, -0.02, 0.01, -0.03, 0.02, 0];
    const drop = [1, 0, 2, 0, 1, 2, 0, 1, 0];
    [..."HOLLYWOOD"].forEach((ch, i) => {
      const w = g.measureText(ch).width;
      g.save();
      g.translate(8 + cell * (i + 0.5), 61 - drop[i]);
      g.rotate(lean[i]);
      g.scale((cell * 0.68) / w, 0.92); // tall, narrow letters with clear gaps
      g.fillText(ch, -w / 2, 0);
      g.restore();
    });
    return c;
  }

  resize() {
    // Soft cloth and grain need no more than this; on a phone, whose screen has two or three
    // pixels to every one here, it's drawn at one to one and scaled up, less than half the
    // work for every frame of it, and no softer to the eye.
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 640 ? 1 : 1.5);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    this.scale = dpr;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  draw(time: number) {
    const { gl, u, scale: s } = this;
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uTime, time);
    const a = this.spot1;
    const b = this.spot2;
    gl.uniform4f(u.uSpot1, a.x * s, a.y * s, a.r * s, a.intensity);
    gl.uniform4f(u.uSpot2, b.x * s, b.y * s, b.r * s, b.intensity);
    gl.uniform1f(u.uDim, this.dim);
    gl.uniform1f(u.uTech, this.tech);
    gl.uniform1f(u.uLala, this.lala);
    gl.uniform1f(u.uBlue, this.blue);
    gl.uniform2f(u.uHush, this.hush[0] * s, this.hush[1] * s);
    gl.uniform1f(u.uFoot, this.foot);
    gl.uniform1f(u.uFootN, this.footN);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
