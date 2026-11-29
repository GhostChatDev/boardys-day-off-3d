# AGENTS.md

Shared engineering and design rules for **Crate Clash: Sector 7** (working title), a KOF-style 3v3 browser fighting game.

## Core Scope & Constraints
- **Format:** 3v3 team fighting game (3 fighters per side, one team each). First side to lose all 3 fighters loses the match. Nothing outside this scope.
- **Moveset:** Every fighter has exactly 3 attacks — **Light**, **Heavy**, and **Special** — at **4 frames per move**. All frame timing, damage, knockback, hitboxes, and hurtboxes live in a dedicated data file (`src/data/moves.js`).
- **Combat Feel (in code, not art):**
  - 4 frames of hitstop on any landed hit.
  - Trauma-squared screen shake on Heavy and Special hits (disabled when `prefers-reduced-motion` is active).
  - 1 smear frame on Heavy hits.
  - Procedural contact-point hit spark rendered directly at the collision point.
- **Original IP & Art Budget:**
  - Original box-head characters only. No Boardy IP, no third-party characters, no borrowed sprites.
  - Reference fight screen lives in `design/reference.png` and is documented in `DESIGN.md`.
  - Sprites are drawn on flat magenta (`#FF00FF`) and chroma-keyed to alpha transparency in code via canvas `getImageData`.
  - Strict cap of **36 sprites total** across the project. Never exceed 36.
  - Title screen and Character Select must visibly state: **"Fan-made, not an official game."**

## Engine & Simulation Rules
- **Renderer:** Raw **WebGL2** with a fixed 3/4 camera. No physics library. No post-processing.
- **Loop:** Fixed `1/60s` simulation step with accumulator (max 5 catch-up steps per frame; pause when tab is hidden). Pure simulation logic separated from rendering.
- **Test Hook:** `window.__game` exposes deterministic match state and control methods so automated checks can inspect and drive every match invariant.
- **Controls & Responsiveness:** Keyboard and touch controls (touch targets >= 48px, `touch-action: none` on arena). Works cleanly at 390px, 820px, and 1280px widths with zero horizontal overflow.

## Workflow & Stop Rules
- Read `AGENTS.md` and `DESIGN.md` before changing code.
- Build strictly in stage order and report after each stage:
  1. Fight screen and movement
  2. Light, Heavy, and Special with hitboxes in a data file
  3. Hitstop, shake, smear, and hit spark
  4. Knockdown and KO
  5. Team switch (3v3)
  6. Character select (and title screen with fan-made notice)
  7. Restart
- Write the 5 core checks in `tests/game-checks.mjs` before game code and prove each can fail. Never weaken, skip, or delete checks.
- Stop immediately if any check fails twice with the same error after a code change, or if session spend hits `$3.00`.
