#!/usr/bin/env node
/**
 * Turn a Letterboxd export into src/films.json.
 *
 *   npm run import -- path/to/diary.csv [year]
 *
 * Letterboxd → Settings → Data → Export your data gives a zip; diary.csv is inside.
 * The diary has title, year, watch date, rating and link, but not director, genre or
 * running time. Set TMDB_TOKEN (a TMDB "API Read Access Token") to fill those in;
 * without it they're left blank for you to fill by hand. Anything you've already filled
 * in src/films.json is kept.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [file, yearArg] = process.argv.slice(2);
if (!file) {
  console.error("Usage: npm run import -- path/to/diary.csv [year]");
  process.exit(1);
}
const year = yearArg ?? String(new Date().getFullYear());
const OUT = new URL("../src/films.json", import.meta.url);

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

async function tmdb(path) {
  const res = await fetch(`https://api.themoviedb.org/3${path}`, {
    headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}`, accept: "application/json" },
  });
  if (!res.ok) throw new Error(`TMDB ${res.status} for ${path}`);
  return res.json();
}

async function details(title, filmYear) {
  if (!process.env.TMDB_TOKEN) return {};
  const q = new URLSearchParams({ query: title, ...(filmYear ? { year: filmYear } : {}) });
  const hit = (await tmdb(`/search/movie?${q}`)).results?.[0];
  if (!hit) return {};
  const m = await tmdb(`/movie/${hit.id}?append_to_response=credits`);
  return {
    director: m.credits?.crew?.filter((c) => c.job === "Director").map((c) => c.name).join(" & ") ?? "",
    genres: (m.genres ?? []).map((g) => g.name),
    runtime: m.runtime || null,
  };
}

const diary = parseCsv(readFileSync(file, "utf8")).filter((r) => (r["Watched Date"] || r.Date || "").startsWith(year));
const existing = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
const key = (f) => `${f.title}|${f.watched}`;
const known = new Map(existing.map((f) => [key(f), f]));

const films = [];
for (const r of diary) {
  const f = {
    title: r.Name,
    year: Number(r.Year) || null,
    director: "",
    watched: r["Watched Date"] || r.Date,
    genres: [],
    rating: r.Rating ? Number(r.Rating) : null,
    rewatch: r.Rewatch === "Yes",
    runtime: null,
    letterboxd: r["Letterboxd URI"] || "",
  };
  const prev = known.get(key(f));
  if (prev?.director && prev.genres?.length && prev.runtime) {
    films.push({ ...f, director: prev.director, genres: prev.genres, runtime: prev.runtime });
    continue;
  }
  try {
    Object.assign(f, await details(f.title, f.year));
  } catch (e) {
    console.warn(`  couldn't look up ${f.title}: ${e.message}`);
  }
  films.push(f);
  process.stdout.write(".");
}

films.sort((a, b) => a.watched.localeCompare(b.watched));
writeFileSync(OUT, JSON.stringify(films, null, 2) + "\n");
const blank = films.filter((f) => !f.director || !f.runtime).length;
console.log(`\nWrote ${films.length} films from ${year} to src/films.json.${blank ? ` ${blank} still need director/runtime filled in.` : ""}`);
