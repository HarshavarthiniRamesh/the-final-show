# The Final Show

Every film I watched this year, as a pile of old cinema tickets in front of a velvet curtain.

```sh
npm install && npm run dev
```

## Your films

`src/films.json` holds the films, pulled from Letterboxd. To refresh it:

```sh
npm run fetch -- harshajayram 2026
```

This reads the profile's public RSS feed for watch dates and ratings, then each film's Letterboxd page for director, genres, primary language and running time. Anything already in `src/films.json` is kept. The feed only holds the 50 most recent diary entries; if a year ever goes back further than that, use the CSV export instead (Settings → Data → Export your data, then `npm run import -- path/to/diary.csv 2026`).

Each film looks like this:

```json
{ "title": "Past Lives", "year": 2023, "director": "Celine Song", "watched": "2026-01-11",
  "genres": ["Drama", "Romance"], "language": "English", "rating": 4.5, "runtime": 106, "letterboxd": "https://boxd.it/…" }
```

## Details

- The stage is a WebGL shader (`src/curtain.ts`): two velvet panels with irregular folds, hems on the boards, and one followspot fixed on centre stage. The page opens dark and the spot strikes on before the title fades up. It falls back to a CSS gradient if WebGL isn't available.
- Tickets are aged ivory card printed in oxblood, with a faint paper tint per month. The stub shows the date, the film's language and its number in the year's order.
- The pile works like [concerts.lynnandtonic.com](https://concerts.lynnandtonic.com/): every ticket is `position: sticky` at the same height, each tilted a little differently.
- Fonts: Mrs Saint Delafield (title, The End, ticket house name) and Gambetta from Fontshare (everything else).
- Music: Mia & Sebastian's Theme, a piano cover by uzxir on SoundCloud, credited and linked in the corner as SoundCloud's terms ask. SoundCloud's player streams it from a hidden frame and the little record is the control (`src/main.ts`). The page opens dark; the visitor's click (or tap, or key press) strikes the spotlight and starts the music, fading in. Turning it off is remembered.
- Technicolor: the switch in the top-left corner (bottom-left on phones) runs a second print of the show. Its tickets are printed like an old studio screening ticket: a black border with scalloped ends, card panels with rounded-in corners and ruled frames, the title in Lexend Exa, the stub's type running sideways, and a different card colour each month (`CARDS` in `src/main.ts`). Each film has both tickets in the page; the mode shows one. The stage turns to emerald satin with a gelled spot, halation and a lightly grained grade (`uTech` in `src/curtain.ts`), with a faint grain and the odd speck of dust over the page (`src/film.ts`). The choice is remembered.
