# AFTERIMAGE

**See it. Remember it. Rebuild it.**

---

## What AFTERIMAGE is

**AFTERIMAGE** is a daily visual memory and spatial reasoning puzzle built natively for Reddit as a Devvit Interactive Post. Every day, players around the community receive the same 5×5 geometric pattern to memorize in a few seconds and reconstruct from memory, turning individual attempts into a shared daily artwork.

---

## How to play

1. Open the AFTERIMAGE Interactive Post on Reddit and tap **PLAY DAILY PUZZLE** (or **START CHALLENGE**).
2. Focus during the short **3 – 2 – 1** countdown.
3. **Observe**: A geometric pattern illuminates on the 5×5 grid for a few seconds—memorize the highlighted cell positions.
4. **Recall**: Once the pattern disappears, click or tap the cells you remember (or use the arrow keys and Enter/Space). You can toggle cells, track how many you have selected against the expected count, or clear your selection.
5. Tap **SUBMIT ANSWER** to lock in your official daily score, view a side-by-side **Original vs. Yours** comparison, and copy a spoiler-free summary to share in the comments.

---

## Daily challenge mechanics

- **Shared daily puzzle**: Every player receives the exact same puzzle for a given UTC calendar date, generated deterministically from a date-seeded PRNG (`FNV-1a` hash + `mulberry32`).
- **Non-trivial patterns**: Generated patterns contain 5 to 11 unique cells distributed across at least 3 rows and 3 columns, automatically rejecting full lines and symmetric layouts.
- **Controlled difficulty cycle**: Challenges rotate through a fixed 7-day difficulty progression:
  - **Easy**: 5–6 active cells, **5 seconds** observation
  - **Medium**: 7–8 active cells, **4 seconds** observation
  - **Hard**: 9–11 active cells, **3 seconds** observation
- **One official attempt per day**: Signed-in Reddit players get one official submission per UTC date, enforced atomically on the server. Streaks increment on consecutive UTC days and reset if a day is missed.

---

## Scoring system

Your reconstruction is evaluated server-side against today's pattern using:

- **C** = Correctly selected cells
- **W** = Incorrectly selected cells
- **M** = Missed active cells

$$\text{Accuracy} = \frac{C}{C + W + M} \times 100 \qquad \text{Score} = \operatorname{round}(\text{Accuracy})$$

- A perfect score of **100/100** requires selecting every active cell with zero wrong selections and zero missed cells.
- Extra guesses are penalized so random clicking cannot inflate scores.
- **Performance tiers**:
  - **100%**: `Perfect Recall!`
  - **85–99%**: `Incredible Memory!`
  - **65–84%**: `Great Observation!`
  - **40–64%**: `Keep Practicing!`
  - **Below 40%**: `Tomorrow Is Another Chance!`

---

## Collective Afterimage

*One pattern. Hundreds of memories. One collective creation.*

- Every completed official submission contributes once to **THE COLLECTIVE AFTERIMAGE**—a shared 5×5 mosaic visualizing how the Reddit community recalled each tile of today's puzzle.
- **Privacy & spoiler protection**:
  - Only players who have completed today's official challenge can view the detailed community stats and mosaic.
  - At least **5 unique player submissions** are required before the collective mosaic unlocks.
  - Individual scores, submissions, and Reddit usernames are never exposed through community endpoints.
- **Mosaic intensity**: Each tile's color reflects community recall activity (`(correct + wrong selections) / eligible submissions`):
  - **Dark violet** (`< 20%`): Low community recall activity
  - **Medium violet** (`20% – 44%`): Moderate recall activity
  - **Bright violet** (`45% – 74%`): High recall activity
  - **Lavender glow** (`>= 75%`): Strong community agreement

---

## Technology stack

- **Platform**: Reddit Devvit Web (`@devvit/web`, `@devvit/start`)
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite
- **Backend**: Node.js serverless runtime, Hono
- **Persistence**: Devvit Redis (atomic `hSetNX` daily claims, `watch`/`multi`/`exec` idempotent aggregate reconciliation, player streaks, and community counters)
- **Testing & Quality**: Node native test runner (`node --test`), TypeScript project references, ESLint

---

## How the daily challenge resets

- Challenges are keyed by **UTC calendar date** (`YYYY-MM-DD`), determined authoritatively by the server.
- A new daily challenge (`#001`, `#002`, …) unlocks automatically every day at **00:00 UTC**.
- The Results screen displays a live countdown to the next UTC reset. Submitting against a stale date after midnight UTC is rejected cleanly and prompts a reload for the new day's puzzle.
