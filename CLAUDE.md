# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Gedanken Lab is a web app where users experience famous thought experiments themselves: ethics experiments (choose, then compare your choice with other people's) and physics experiments (interact to understand the principle). `docs/PLAN.md` is the source of truth for scope, screen flow, per-experiment content, design tokens, and development stages. Read it before starting a new experiment or stage. User-facing text and the docs are in Korean.

Current state: nine experiments (#01 trolley, #02 Schrödinger's cat, #03 Maxwell's demon, #04 twin paradox, #05 imitation game, #06 Chinese room, #07 Ship of Theseus, #08 surprise exam, #09 Zeno) are built and the site is live on GitHub Pages. Fields are 윤리 (`--a`), 물리 (`--b`), 컴퓨터 (`--ink`), 철학 (`--c`), 수학 (`--d`). Stage 5 polish is ongoing. Per-feature design specs and plans live in `docs/superpowers/specs/` and `docs/superpowers/plans/`.

## Running

No build step and no dependencies. `package.json` exists only for `"type": "module"` (so Node treats `.js` as ESM) and two scripts:

- `npm start` (`npx serve .`) — serve the repo root. Pages use `type="module"`, so `file://` won't work.
- `npm test` (`node --test "tests/*.test.mjs"`) — unit tests for pure logic. Run one file with `node --test tests/verdict.test.mjs`.

Only DOM-free, Firebase-free modules (like `experiments/trolley/verdict.js`) are unit-tested. UI and Firestore behavior are checked in a real browser.

## Architecture

- Plain HTML, CSS, and vanilla JS ES modules. Don't introduce frameworks or bundlers.
- `css/base.css` holds the shared design tokens (CSS variables) and components (`.site-bar`, `.card`, `.choice`, `.btn`, `.progress`, `.label`, `.exp` experiment cards). Page-specific styles go in a `<style>` block in that page.
- Every page starts with the static `<header class="site-bar">` markup (logo → main; experiment pages also get `← 메인`). It is copied into each HTML on purpose so it renders without JS.
- Glossary popovers: mark a term in static HTML as `<button type="button" class="term" data-term="key">…</button>` and add the key to `js/glossary.js` (`{ term, text }`, plain Korean, ≤120 chars). Each experiment page loads `js/terms.js`, which handles every `.term` via event delegation (one shared `#term-pop`, opens above the term or below if there is no room, closes on outside tap/Esc/second tap). `tests/glossary.test.mjs` fails if a page uses an unknown key or a glossary entry is unused. Annotate only text that exists in the HTML (the first occurrence per page), not strings rendered by JS.
- `js/experiments.js` is the experiment registry (`num`, `slug`, `title`, `fields`, `blurb`, `ready`; `fields` is an array whose first entry is the main field, and every field needs a color in `FIELD_COLOR` in `js/other-experiments.js`). `js/other-experiments.js` renders the "다른 실험 해보기" cards on result screens from it. When adding an experiment, add it there and flip `ready`; the main page cards in `index.html` are hand-written (each has its own illustration) and must be updated separately.
- Each experiment lives in `experiments/<name>/` as one `index.html` whose steps are `<section data-step="…">` elements; the experiment's JS shows one at a time. Keep scoring/verdict logic in a separate pure module so it can be tested in Node.
- Deep-dive scenes ("한 단계 더", spec `docs/superpowers/specs/2026-11-25-deep-dive-design.md`): extra `data-step="deep-…"` sections in the same page, entered from a dashed `.deep-entry` card above "다른 실험 해보기" on the basic result. Its title/teaser come from the registry's optional `deep: { title, teaser }` via `js/deep-entry.js`; `other-experiments.js` adds a `심화` tag from the same field, and the hand-written main cards carry the tag in `index.html`. The deep result ends with `← 기본 결과로` and its own other-experiments list. Currently trolley and twin.
- Every experiment shows a `.vote-notice` line (anonymous-count notice + "자세히" glossary popover, key `vote-notice`) on the screen *before* its first vote is sent: under the first choices, or in the intro for the imitation game, which votes per round. If what gets stored ever changes (e.g. per-user data), update that glossary text.
- `js/firebase.js` is the only place that touches Firestore (SDK 13.2.0 from the gstatic CDN). It exports `vote(id, choice)` (skips if `localStorage` key `gedanken:vote:<id>` exists) and `getCounts(ids)`. Experiments load it with a dynamic `import()` so a Firebase/CDN failure only breaks the stats card, not the rest of the result.
- Firestore: collection `votes`, one doc per question (`trolley_1`..`trolley_3`, `maxwell` with `A`/`B`; `twin`, `chinese_room` with `A`..`C`; `imitation_1`..`3` with `A` = judged correctly / `B` = wrong, voted when each round is revealed; `imitation_turing` with `A`/`B`; `schrodinger` with `A`..`D`; `theseus_line` with `P1`..`P10`/`KEEP` (the plank where the player first said "different ship"); `theseus_rebuilt` with `A`..`C`; `surprise_game` with `A` = surprised / `B` = predicted, voted when the exam is revealed; `surprise_exam` with `A`..`C`; `zeno_stop` with `A`..`D` (how many times the player followed: 5-9, 10-19, 20-39, 40), `zeno_nines` and `zeno_solved` with `A`..`C`, all three voted on the result screen; deep-dive scenes: `trolley_deep_1` with `AA`/`AB`/`BA`/`BB` and `trolley_deep_2` with `AA`..`BC` (first letter = scene 1 answer, second = deep answer, so the result can compare without per-user data; pure logic in `experiments/trolley/deep.js`), `twin_deep` with `A`..`C`). `getCounts(ids, keys)` takes the key list (default `['A', 'B']`). `js/percentages.js` turns a tally into percentages that sum to 100; use it for any stats bar with more than two choices. `js/tally-bar.js` (`renderTally`) draws the whole stats card body (bar, legend, total, error text) and is used by the surprise exam and Zeno.
- Zeno: `race.js` is pure; `track.js` draws the SVG. The chase screen secretly zooms 2x per step, so it uses fixed screen coordinates and only the ruler label changes; `gap`/`left` are computed directly (never by subtraction) to stay exact at step 40. `?test=1` reads tallies without voting.
- Surprise exam: `?exam=0`..`4` (Mon..Fri) fixes the exam day for testing, and nothing is voted in that mode (`surprise-exam.js`).

## Firestore rules

`firestore.rules` is a copy of the rules published in the Firebase console (project `thought-lab-f6471`); editing the file does not deploy it, so the user must paste it into the console. The rules whitelist doc IDs (the `doc in [...]` list) and per-doc keys (`keysFor()`), and `isOneVote()` only allows exactly one key to change while the sum of all keys (`total()`) goes up by exactly 1. Rules `Set`s have no `toList()`, so the changed key cannot be read by name; that is why `total()` lists every possible key. A new question needs its doc ID added there, plus a `keysFor` entry if it uses keys other than `A`/`B`, and any brand-new key name must also be added to `total()`; until the console is updated its votes fail with `permission-denied` (the stats card shows an error, the rest of the result still renders).

## Design conventions

Lab-notebook look: grid-paper background, monospace `EXPERIMENT #01`-style labels. Fonts are IBM Plex Mono (labels) and Noto Sans KR (body). IBM Plex Mono has no Hangul, so any font stack that uses it must list `Noto Sans KR` right after it (`--mono` does; SVG `font-family` attributes use `IBM Plex Mono, Noto Sans KR, monospace`), otherwise Korean falls back to a random system monospace font. SVG charts are drawn in a fixed viewBox, so cap their CSS width (e.g. `max-width: 480px`) or their text grows with the screen. Colors: choice A orange `#B4470F`, choice B blue `#1F4E9C`, ink `#1B1F2A`, paper `#F7F6F0`. Layouts must work at 390px width with no horizontal scroll. Design mockup: https://claude.ai/artifact/HFKGWhCJsFTkhrdGtofZay

## Notes

- When an experiment's status or a development stage changes, update the experiment table in `README.md` and the checklist in `docs/PLAN.md`.
- The repo is public. Keep the Firebase config only in `js/firebase.js`; don't copy it into docs or specs. The web API key is restricted in Google Cloud (HTTP referrers + Cloud Firestore API only), so a new deploy domain must be added to the key's allowed referrers or Firestore calls will fail.
- Maxwell's demon: `experiments/maxwell/sim.js` (particle physics in fixed 800×400 logical units, particles only bounce off walls so speeds never change) and `entropy.js` (room entropy + erase ledger) are pure and unit-tested; `maxwell.js` only draws and wires input. The entropy bars are a concept diagram: erasing always releases ≥ the entropy reduced since the last erase, so room + heat never drops below the start. The win threshold (`WIN_DIFF`) was tuned by simulating an ideal demon in Node; re-check playability if you change particle speeds, counts, or the door size. The green dashed "demon's eye" ring comes from `worthOpening()` in `sim.js` (particles that would cross the right way within 0.5 s, measured to the wall center so the ring stays until they are through); an eye-following demon wins in about 15 s median whatever its reaction lag, so keep that horizon in mind when retuning.
