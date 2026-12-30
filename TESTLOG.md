# Test log — Frostline

Headless Chromium (Playwright) against `game/` served statically,
1280×720, seed 7. The play-test script drives the real page: it starts
from the title with ENTER, delivers the first Ember stone with a real
mouse aim + hold-to-charge + release while sweeping with SHIFT, then
plays the remaining deliveries through the game's own `deliver()` with
the clock sped up, advancing ends with ENTER.

Result: a full 6-end match finished (final Ember 3 — 5 Glacier on the
test seed, end scores 0–1, 0–1, 1–0, 0–0, 2–0, 0–3), hammer changed
hands between ends, and restart, pause (P), mute (M), help (H) and CPU
difficulty (3 = Pro) all toggled correctly. Zero page errors and zero
console errors.

Bugs found by the test and fixed before hand-in:

- The title phase was overwritten by the first end's turn setup, so
  the game opened mid-turn instead of on the title screen.
- Curl was far too strong (a draw bent off the sheet); lateral
  acceleration was retuned so curl ×1 bends about a stone's width.
- Full-strength sweeping carried draws through the back of the house;
  swept friction and the AI's draw weight were retuned so swept stones
  can still stop in the house.
- A missing favicon caused a 404 in the console; an inline SVG
  favicon was added.

Screenshots were captured from the game's staged scenes
(`?shot=cover|aim|house|final`) at 1280×720 JPEG and checked visually:
the cover shows the top-down sheet and house, stones from both teams,
the broom mid-sweep with its blue brush trail, and END 3 OF 6 /
HAMMER: EMBER (YOU) / score 4–3 on screen. HUD text overlaps found
in the first captures (status line vs end strip, power markers vs curl
label) were fixed and re-captured.

`node main.ts` with `MAKEFUN_OUTPUT_DIR` set writes `dossier.json`
(815,036 bytes, under the 1.5 MiB cap) and two consecutive runs are
byte-identical.

Revision pass (30 Dec 2026): the aria-live status line previously only
updated on match start and mouse deliveries, leaving screen-reader
users with stale text. It now announces turns, deliveries (mouse and
SPACE), end scores, the final result, pause/help/mute, presets and
Glacier level changes. Losing window focus, hiding the tab or a
cancelled pointer mid-charge now cancels the charge and clears held
keys instead of leaving them stuck. Verified with a headless Chromium
check (full 6-end match, toggles, blur-cancel): zero page/console
errors.
