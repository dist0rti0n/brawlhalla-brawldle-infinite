# Brawldle ∞

A home-made, **infinite** version of [Brawldle](https://www.brawlhalla.com/brawldle) — the official
Brawlhalla legend-guessing mini-game — as a single static HTML file.

Guess the hidden legend from its **strength, dexterity, defense, speed, weapons and release year**.
Unlike the original, which serves one legend per day, this version picks a **new random legend every game**,
so you can play as long as you like.

## Play

**[Open `index.html`](index.html)** — that's the whole game. One file, no build step, no dependencies,
no network requests (legend artwork is embedded).

- **Locally:** open `index.html` in any browser (works over `file://`).
- **On a server:** drop it on any static host.

```bash
python3 -m http.server 8000     # then visit http://localhost:8000/
# or
npx serve .
```

Works on GitHub Pages, Netlify, Vercel, Cloudflare Pages, nginx, Apache — it's just a static page.

## Languages

English is the default. The page picks its language the way sites usually do:

1. a language you chose with the switcher (`🇬🇧 English` / `🇷🇺 Русский`) is remembered in `localStorage`;
2. otherwise it follows the browser locale (`navigator.languages`) — Russian, Belarusian and Ukrainian
   get Russian, everything else gets English;
3. `<html lang>` and the page title are kept in sync, including after switching.

The switcher lives in the **How to play** dialog.

## How to play

1. Type the start of a name in the search box — matching legends appear with their avatars.
   Use `↑`/`↓`, `Enter` to guess, `Tab` to fill in, `Esc` to close.
2. Each guess is compared with the hidden legend:

| Colour | Strength / Dexterity / Defense / Speed | Weapons | Release year |
|---|---|---|---|
| 🟩 green | exact value | both weapons match | same year |
| 🟨 amber | off by 1 or 2 | exactly one matches | off by 1 or 2 years |
| 🟥 red | off by 3 or more | none match | off by more |

3. You get **6 tries** by default (presets: Hardcore — 5, Streak — 3).

### Deliberately strict, like the original

- **No direction hints.** Amber and red cells tell you the size of the gap, never whether the answer is
  higher or lower.
- **No tooltips on stats or the year**, so nothing leaks on hover.
- **No weapon reveal.** When exactly one weapon matches (amber), the game does not show *which* one.
- **No direction** on amber or red cells.

## What's nicer than the original

- **Infinite play** — “🎲 New game” (`N`), or automatic next legend after a win.
- **Hint with a price** — “💡 Weapon” reveals one of the answer's weapons; it costs **2 tries**.
- **Chronicle mode** — compares exact release dates instead of just years.
- **Difficulty presets**, **stats** (games, wins, win rate, streak, best, average tries, distribution),
  **resume after reload**, **share as emoji grid**, **keyboard shortcuts**.
- **Built for phones**: each guess is its own card (name on top, five compact cells below), a compact
  status strip, touch-sized buttons (≥36 px), a sticky search bar that stays reachable while you scroll,
  short weapon labels so nothing overflows, and a bottom-sheet layout for dialogs.
- Legend **avatars** in the search suggestions, guess rows and the reveal panel.
- No full character list — only prefix suggestions (name + avatar), as in the original.
  The dropdown shows **no year and no weapons**: those are clues.

## Legend data

All **71 legends**, including Rupture (Jan 2026), Aurus (Jun 2026), Qinghua & Baobao (Aug 2026) and
Morgwyn (Nov 2026): stats, weapon pairs and release dates.

Sources: [Brawlhalla Wiki](https://brawlhalla.wiki.gg/wiki/Legends) (per-legend infoboxes) and the
[official Brawldle](https://www.brawlhalla.com/brawldle). Feedback rules follow the
[Ubisoft article on Brawldle](https://news.ubisoft.com/en-gb/article/7qxf8gExyi0UOOMnLg4H8r/play-brawlhallas-new-daily-minigame-brawldle-today).

To add a legend, append a row to `LEGENDS_RAW` in `index.html`:

```js
{"n":"Name","s":str,"d":dex,"f":def,"p":spd,"w":["Weapon1","Weapon2"],"r":"YYYY-MM-DD"}
```

## Tests

```bash
node --test tests/*.test.mjs
```

Covers the data and its reference values, the feedback rules (0 / 1–2 / 3+ boundaries, weapons, years,
Chronicle mode), prefix search with typos, stray-match prevention, answer randomness, language detection,
and that both dictionaries stay complete and second-language-free.

## Credits

Brawlhalla and Brawldle are © Blue Mammoth Games / Ubisoft. Legend artwork is from the community
[Brawlhalla Wiki](https://brawlhalla.wiki.gg) and is used under Ubisoft's fan-content policy.
This is an unofficial fan project with no affiliation to Ubisoft.
