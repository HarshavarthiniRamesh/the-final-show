# The Final Show

Every film I watched this year, as a pile of old cinema tickets in front of a stage curtain.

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

## The show

- **Taking your seat.** The page opens dark. The visitor's click (or tap, or key press) takes their seat: the spotlight strikes, the title fades up and the music fades in.
- **The stage** is a WebGL shader (`src/curtain.ts`): two velvet panels with irregular folds that drift as they fall, hems on the boards, and one followspot on centre stage. It falls back to a CSS gradient if WebGL isn't available.
- **The tickets** are printed like an old screening ticket: scalloped ends, card panels with rounded-in corners and ruled frames, a burst in each corner, the film's title, director and rating on the face, and along the foot the day, genres, language and running time. The stub carries the date, ADMIT ONE running sideways between the film's name and its Letterboxd link, and the ticket's number in the year's order. The card changes colour each month (`CARDS` in `src/main.ts`). On a phone the ticket stands upright, the stub below the face, so its type can be set large enough to read.
- **Printed, then handled.** Everything on a ticket goes through the press (the `#ink` SVG filter in `index.html`): edges bitten by the card's fibres, ink bled in and taken unevenly, then multiplied into a paper scan so the card shows through. The red is a second pass that never lands quite on the black. Some tickets are folded in half, and every edge is frayed and grimed; the wear is baked once per ticket size on a canvas (`src/wear.ts`) so scrolling stays smooth.
- **The pile** works like [concerts.lynnandtonic.com](https://concerts.lynnandtonic.com/): every ticket is `position: sticky` at the same height, each tilted a little differently.

## Three prints

The switch in the top-left corner (a menu on phones) runs the show in one of three prints. The choice is remembered.

- **Velvet**, the default: red velvet under a warm spot.
- **Black & white**: the velvet print run through a silver-only stock, with a touch more contrast and a faint warmth in the greys.
- **La La Land**: the curtains draw back, turned midnight blue, onto a painted magic-hour backdrop of the hills and the HOLLYWOOD sign, and the title is lit in neon. The tickets change to an art deco design: blush card with a pink stub, the title and ADMIT ONE in bold, double rules, and a second frame inside the first, every corner concentric. Every line keeps its size and place, so switching prints, the words don't move.

Changing to or from La La Land, the tickets in view soften out of focus and back into the new print.

## Type and music

- Fonts: Parisienne for the title and The End, Josefin Sans for the words around it, and Lexend Exa for everything printed on the tickets.
- Music: Mia & Sebastian's Theme, a piano cover by uzxir on SoundCloud, credited and linked in the end credits. SoundCloud's player streams it from a hidden frame and the little record is the control. Turning it off is remembered.
- The paper texture is built from ambientCG's Paper006 scan (CC0); see `public/textures/SOURCE.txt`.
