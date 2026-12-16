#!/usr/bin/env node
/**
 * Pull a year of diary entries from a public Letterboxd profile into src/films.json.
 *
 *   npm run fetch -- <username> [year]
 *
 * Reads the profile's RSS feed (watch date, rating, film), then each film's page for
 * director, genres, language and running time. The feed only holds the 50 most recent entries;
 * if the year goes back further than that, use the CSV export with `npm run import`.
 * Anything already filled in src/films.json is kept.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [user, yearArg] = process.argv.slice(2);
if (!user) {
  console.error("Usage: npm run fetch -- <letterboxd-username> [year]");
  process.exit(1);
}
const year = yearArg ?? String(new Date().getFullYear());
const OUT = new URL("../src/films.json", import.meta.url);
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.text();
}

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`));
  return m ? m[1].trim() : "";
};
const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&#039;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

const rss = await get(`https://letterboxd.com/${user}/rss/`);
const items = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
const entries = items
  .map((x) => ({
    watched: tag(x, "letterboxd:watchedDate"),
    title: decode(tag(x, "letterboxd:filmTitle")),
    year: Number(tag(x, "letterboxd:filmYear")) || null,
    rating: tag(x, "letterboxd:memberRating") ? Number(tag(x, "letterboxd:memberRating")) : null,
    rewatch: tag(x, "letterboxd:rewatch") === "Yes",
    link: tag(x, "link"),
  }))
  .filter((e) => e.watched);

const oldest = entries.map((e) => e.watched).sort()[0];
if (oldest && oldest >= `${year}-01-01`) {
  console.warn(`Note: the feed only reaches back to ${oldest}, so earlier ${year} entries may be missing. Use the CSV export for the full year.`);
}

const existing = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
const key = (f) => `${f.title}|${f.watched}`;
const known = new Map(existing.map((f) => [key(f), f]));

const films = [];
for (const e of entries.filter((e) => e.watched.startsWith(year))) {
  // https://letterboxd.com/<user>/film/<slug>/[n/]  →  https://letterboxd.com/film/<slug>/
  const slug = e.link.match(/\/film\/([^/]+)\//)?.[1];
  const filmUrl = slug ? `https://letterboxd.com/film/${slug}/` : e.link;
  const f = { title: e.title, year: e.year, director: "", watched: e.watched, genres: [], language: "", rating: e.rating, rewatch: e.rewatch, runtime: null, letterboxd: filmUrl };
  const prev = known.get(key(f));
  if (prev?.director && prev.runtime && prev.language) {
    films.push({ ...f, director: prev.director, genres: prev.genres, language: prev.language, runtime: prev.runtime });
    continue;
  }
  try {
    const html = await get(filmUrl);
    const ld = html.match(/<script type="application\/ld\+json">\s*(?:\/\*\s*<!\[CDATA\[\s*\*\/)?([\s\S]*?)(?:\/\*\s*\]\]>\s*\*\/)?\s*<\/script>/);
    if (ld) {
      const data = JSON.parse(ld[1]);
      f.director = (data.director ?? []).map((d) => decode(d.name)).join(" & ");
      f.genres = data.genre ?? [];
    }
    // The details tab lists the primary language first, then any others spoken.
    const lang = html.match(/href="\/films\/language\/[^"]+"[^>]*>([^<]+)/);
    if (lang) f.language = decode(lang[1].trim());
    const mins = html.match(/(\d+)&nbsp;mins/);
    if (mins) f.runtime = Number(mins[1]);
  } catch (err) {
    console.warn(`\n  couldn't read ${filmUrl}: ${err.message}`);
  }
  films.push(f);
  process.stdout.write(".");
  await sleep(1000);
}

films.sort((a, b) => a.watched.localeCompare(b.watched));
writeFileSync(OUT, JSON.stringify(films, null, 2) + "\n");
const blank = films.filter((f) => !f.director || !f.runtime);
console.log(`\nWrote ${films.length} films from ${year} to src/films.json.`);
if (blank.length) console.log(`Missing details for: ${blank.map((f) => f.title).join(", ")}`);
