# DESIGN.md — Crate Clash: Sector 7

Visual specification mapped from the 4 reference photos and our reference fight screen (`design/reference.png`). All characters are original box-head fighters (no Boardy IP).

## 1. Colour Tokens (CSS Custom Properties)
```css
:root {
  /* Arena & Surfaces */
  --bg-warehouse: #0E151D;
  --bg-arcade: #0D1024;
  --surface-steel: #1B2836;
  --surface-shelf: #1B3B4B;
  --surface-floor: #2A323B;
  --border-metal: #8E9EAE;
  --border-dark: #11161D;

  /* Text */
  --text-primary: #F4F7FA;
  --text-muted: #A6B4C4;

  /* HUD & Combat Accents */
  --hp-green: #34D33E;
  --hp-yellow: #E8D43B;
  --hp-damage: #9E1D22;
  --timer-gold: #F5A623;
  --neon-cyan: #24E6FF;
  --spark-fire: #FF7A18;
  --spark-gold: #FFD84D;
  --spark-electric: #47C9FF;
  --select-highlight: #FFE14D;
  --danger-red: #E53935;
}
```

## 2. Typography & Spacing Scale
- **Font stack:** `'Impact', 'Arial Narrow', 'Segoe UI', system-ui, sans-serif` for arcade headers, fighter names, `TIME`, `KO`, and callouts; `'Segoe UI', system-ui, sans-serif` for clean UI controls and notices.
- **Type scale:** 14px body/labels, 16px controls, 20px fighter names (bold italic uppercase), 28px section headers, 48px centered `TIME` counter and `KO` callout. All scores, timers, and HP values use `font-variant-numeric: tabular-nums`.
- **Spacing scale:** `4px, 8px, 12px, 16px, 24px, 32px`.
- **Radii:** Sharp arcade bevels (`2px` / `clip-path` angled polygons) on bars and portrait frames; `8px` on touch controls.

## 3. Screen-by-Screen Reference Mapping

### A. Fight Screen (Photo 1 & `design/reference.png`)
- **Camera:** Fixed 3/4 perspective WebGL2 camera viewing a flat fighting lane in front of an industrial shipping warehouse (`SHIPPING WAREHOUSE // SECTOR 7`).
- **Environment:** Dark teal steel shelving (`#1B3B4B`), stacked kraft boxes and wooden crates (`#8C6239`), left-side conveyor unit, glowing cyan neon warehouse signage (`#24E6FF`), painted lane lines on concrete floor (`#2A323B`).
- **Top HUD:**
  - Outer corners: angled metallic fighter portrait badges (P1 left, P2 right).
  - Inner mirrored bevelled metallic health bars: green fill (`#34D33E`) blending toward yellow (`#E8D43B`) with red delayed damage trail (`#9E1D22`).
  - Above P1 bar: `SCORE: 000000` (tabular numerals).
  - Center: `TIME:` label above large amber-gold countdown (`#F5A623`, starts at `99`).
  - Directly beneath bars: bold italic uppercase active fighter names + 3 team pip circles per side showing alive vs. KO'd team members.
- **Bottom HUD:**
  - Bottom-left and bottom-right mirrored `SUPER GAUGE` bevelled bars with glowing gold/white fill.
  - On narrow/touch screens (`<= 900px`), compact 48px+ touch pads sit cleanly below or along outer edges without covering fighters.

### B. Character Select & Title Screen (Photo 2)
- **Backdrop:** Deep neon arcade navy (`#0D1024`) with subtle cyan/magenta arcade glow and scanline-safe contrast.
- **Top Arcade Bar:** `P1 START`, `SCORE`, `LIFE`, centered `TIME`, and arcade badge on left; `CREDIT 01` bottom-right.
- **Center Stage:** Bold `SELECT YOUR FIGHTER` header above an illuminated hexagonal/trapezoid pedestal displaying the currently highlighted fighter large in the center.
- **Roster Grid:** Two-row portrait grid along the lower stage with crisp yellow highlight border (`#FFE14D`) for active pick and team slot badges (`P1-1`, `P1-2`, `P1-3` / `P2-1`, `P2-2`, `P2-3`).
- **Mandatory Notice:** Both the Title Screen and Character Select visibly display **"Fan-made, not an official game."**

### C. Fighter Silhouettes & Combat Readability (Photos 3 & 4)
- **Style:** Cel-shaded dark ink outlines, distinct box-head silhouettes, clear 4-frame attack arcs (windup, active strike, smear/peak, recovery).
- **Combat Feel (in code):**
  - **Hitstop:** 4 frames frozen on any hit.
  - **Screen Shake:** Trauma-squared camera offset on Heavy and Special hits (0 under `prefers-reduced-motion`).
  - **Heavy Smear:** 1-frame horizontal/diagonal stretch smear silhouette on Heavy active hit.
  - **Hit Spark:** Procedural fiery orange (`#FF7A18` / `#FFD84D`) + jagged electric cyan (`#47C9FF`) radial burst spawned at the exact hitbox contact coordinates.
  - **Knockdown & KO:** Knockdown arc with grounded state and bold `KO` + move callout banner (`RAPID KICK!`, `PARCEL BLAST!`, `CRATE CRUSH!`) inspired by Photo 4.

## 4. Original Box-Head Roster & 36-Sprite Budget Ledger
All 6 playable slots draw from **3 original box-head fighter archetypes** (3 archetypes × 3 moves × 4 frames = **36 sprites total**, never exceeded), with distinct palette/team color shaders in WebGL2 so all 6 fighters look distinct while strictly obeying the 36-sprite budget:
1. **Archetype A — Suit Box (`KRAFT` / `LEDGER`):** Navy tailored suit (`#1A2238`), crimson tie, kraft cardboard box head with ink smile. Moves: Jab (`LIGHT`), Electric Uppercut (`HEAVY`), Parcel Surge (`SPECIAL`). — **12 sprites** (3 moves × 4 frames).
2. **Archetype B — Courier Box (`MAI-BOX` / `SPRINT`):** Red cropped courier jacket (`#C92A2A`), dark cargo gear, angled parcel visor box head. Moves: Snap Kick (`LIGHT`), Rapid Kick (`HEAVY`), Tape Whip (`SPECIAL`). — **12 sprites** (3 moves × 4 frames).
3. **Archetype C — Cargo Crate (`VOLT-CRATE` / `HEAVY-7`):** Industrial charcoal vest (`#262C36`), reinforced steel-crate box head with caution stripes. Moves: Elbow Check (`LIGHT`), Crate Slam (`HEAVY`), Arc Burst (`SPECIAL`). — **12 sprites** (3 moves × 4 frames).

**Total sprites:** `12 + 12 + 12 = 36 / 36` (magenta `#FF00FF` background cut to transparency in code via `getImageData`). Neutral idle/walk/knockdown reuse frame 0 / pose transforms in WebGL2 without exceeding 36 sprites.
