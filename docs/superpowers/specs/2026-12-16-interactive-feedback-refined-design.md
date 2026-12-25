# Refined interactive feedback — action-specific motion and a calmer sound palette

Date: 2026-12-16
Status: implemented 2026-12-16; verified on the live app and in headless Brave

## Intent

The first feedback layer works, but it applies one recipe to every control:
the same 0.9 press, gold flash, ripple, chime and click. Repeating one effect
77 times makes the product feel templated and cheap.

This revision replaces the universal effect with a small motion system. Every
action gets a movement that matches what the action does, while sharing the
same timing, easing and restraint. Sound becomes warmer, quieter and shorter.

Success is not "more effects". Success is that a press feels native to the
control, the sound feels calm, and nothing looks like a generic animation pack.

## Goals

- Action-specific motion for every action and component family.
- One shared set of tokens so the effects still feel like one product.
- Remove the universal gold flash and ripple.
- Remove particles and floating checks from ordinary saves.
- Calmer sound: lower master volume, no high crack, no game chime.
- Keep RTL, light/dark themes, mobile skin, reduced motion, and demo mode intact.
- Keep delegation: no per-button handlers, no `app.js` edits.
- Copy identical assets to every shipped copy.

## Non-goals

- Literally one unique animation per DOM node.
- Full-screen confetti, mascots, cartoon bounce, or hover sounds.
- Layout animation of height or width.
- New dependencies, audio files, or a build step.
- Changes to archived copies.

## Anti-goals

- Motion that delays the action or blocks a second press.
- Effects that move text enough to hurt readability.
- Sounds that repeat annoyingly during rapid study.
- Different easing per button, which would feel inconsistent rather than bespoke.

## Approaches

- **A. Action-family recipes (chosen).** About 17 recipes keyed by action and
  component role, with shared tokens. Covers every control, stays consistent,
  and leaves room for `data-fx` overrides.
- **B. Literal per-button animations.** Rejected: dozens of one-offs create
  inconsistent timing and a larger maintenance surface, and would read as more
  random, not more premium.
- **C. CSS-only component styling.** Rejected: cannot distinguish Save from
  Delete or Copy from Share, which is the core request.

## Motion system

### Shared tokens

```css
--fx-fast: 90ms;
--fx-base: 160ms;
--fx-slow: 260ms;
--fx-ease: cubic-bezier(.22, .61, .36, 1);
--fx-press: .985;
--fx-nudge: 2px;
--fx-accent: var(--gold);
--fx-danger: var(--bad);
```

No spring overshoot above 1.02. No 0.9 press. Large surfaces use `scale(.995)`
or no scale at all.

### Recipes

| Recipe | Actions / controls | Motion |
|---|---|---|
| `tap` | fallback for any unclassified button, link, `[role=button]` | Border brightens, `scale(.985)` for 90ms, returns over 160ms. No flash, no ripple. |
| `surface` | `open-deck`, `open-manage`, `pick`, `pick-row`, `pick-path`, `pick-opt`, `manage-more`, `streak` | `scale(.995)`, hairline brightens, content nudges 1px in reading direction. |
| `expand` | `toggle-folder`, `manage-scope`, `summary`, `.folder-toggle` | Chevron rotates 180°, header compresses to .995, 160ms. Content visibility is the app's job. |
| `add` | `new-deck`, `new-folder`, `new-exam-folder`, `add-card` | Plus rotates 90°, border traces once around the control, 220ms. |
| `save` | submit buttons in dialogs/forms | Gold fill sweeps from inline-start to inline-end, 260ms; small check appears at inline-end on success. |
| `copy` | `copy-share`, `copy-email`, `card-img-url` | Icon shifts 2px and settles; a 14px check rises 10px and fades over 240ms. |
| `share` | `share` | Link icon nudges, border traces inline-end, 200ms. |
| `delete` | `delete-deck`, `delete-card`, `delete-folder`, `delete-exam-folder`, `manage-bulk-delete`, `stop-sharing`, `sign-out`, `card-img-remove` | Compress to .96, red edge draws at inline-start, 200ms; a 2px shake follows only after the click proceeds. |
| `nav` | `.mobile-nav button`, `.desktop-nav button`, rail buttons, `exit-study`, `manage-back` | Glyph glides 2px in the travel direction; active underline scales in; back moves opposite. No scale. |
| `toggle` | `set-theme`, `set-lang`, `toggle-shuffle`, `[role=switch]`, `[aria-pressed]`, `[aria-checked]`, checkbox, radio, `.seg-btn` | Indicator/thumb motion is left to the app; one 120ms icon pulse and label brighten. No scale. |
| `grade` | `grade`, `mcq-correct`, `tf-answer`, `match-check`, `match-left`, `match-right` | Correct: gold edge at top plus a check. Wrong: 2px horizontal nudge. No red alarm. |
| `next` | `next`, `retry-missed`, `restart-deck`, `study-all-due`, `pick-start`, `pick-select-all` | Arrow or play glyph glides 3px forward, border brightens, 160ms. |
| `edit` | `edit-card`, `edit-deck` | Pencil tilts -6° and settles; underline draws, 200ms. |
| `clear` | `pick-clear`, `match-clear`, `manage-clear-filters`, `manage-clear-sel` | Control fades to .9, reset icon rotates -20°, 160ms. |
| `auth` | `sign-in`, `sign-up` | Top hairline sweeps once; no celebration. |
| `reveal` | `reveal` | Card edge sheen travels down once; the existing flip owns the card transform. |
| `lock` | `demo-locked` | Lock nudges 2px, border brightens. Calm, not an error. |
| `close` | cancel actions, dialog close | 2px move back and fade to .96, 140ms. |
| `remove` | `match-remove-pair` | Small contract and neutral fade; not a destructive warning. |

`data-fx="<recipe>"` overrides the classifier. `data-fx="none"` disables motion
and sound for that control.

### Hover and focus

- Fine pointers: compact controls lift 1px and brighten the border over 120ms.
  Rows and cards do not lift; only the border and background change.
- Focus-visible keeps the existing component ring; the fallback ring stays.
- No hover sound.

### Success and async

- Remove the global gold ring, particle burst, and floating check.
- `save` and `copy` get the small inline check described above.
- Other actions settle with their own recipe; no extra overlay.
- Async spinner: 12px ring at inline-end, no opacity change; disabled state
  stays. Success runs the action's recipe; error draws a red edge and nudges 2px.
- Concurrent writes still settle once, after the last response.
- If the trigger is detached, sound and haptic still play; no visual paint.

### Reduced motion

- No scale, nudge, rotation, sweep, shake, or sheen.
- Keep static border/colour state marks for save, success, danger and toggle.
- Spinner becomes a static ring.
- Sound and haptics unchanged.

## Sound palette

Master gain `0.32`. All effects under 260ms. No noise crack, no saw lead.

- `tick` (press): 440Hz → 330Hz sine, 45ms, peak `0.14`, low-passed.
- `success`: C5 523Hz then G5 784Hz soft mallet (sine + quiet triangle),
  180ms each, peak `0.15`, low-pass 2400Hz.
- `error`: 160Hz → 110Hz sine, 180ms, peak `0.12`; muted thud, not a buzz.
- `toggle`: 620Hz on / 470Hz off, 60ms, peak `0.10`.
- Hover: none.
- Pitch jitter ±3%.
- Console logs remain for verification.

## Haptics

Lighter than v1: tap 8ms, success `[12, 24, 12]`, error `[24, 18, 24]`,
toggle 6ms. Same feature detection, toggles and persistence.

## Implementation shape

- `feedback.js`: replace the universal press/ripple/success functions with a
  `RECIPES` map and `recipeFor(src, el)`. Add one recipe class to the resolved
  target, remove it on animation end. Keep delegation, fetch hook, sound/haptic
  toggles, storage and settings block.
- `feedback.css`: replace `.fx-pressed`, `.fx-spring`, `.fx-ripple`,
  `.fx-particles`, `.fx-float-check` and `.fx-success` with recipe classes.
  Keep header controls, spinner, mobile visibility and reduced-motion rules.
- `sounds.js`: same API, new envelopes.
- `feedback.test.js`: rewrite static checks around the recipe table, absence of
  ripple/particles, volume 0.32, and coverage of every danger/success action.
- Copy the three assets to all four shipped pages and keep the server
  whitelists unchanged.

## Configuration

```js
window.FEEDBACK_CONFIG = {
  volume: 0.32,
  clickPitchJitter: 0.03,
  debug: true
};
```

CSS tokens above control timing, press depth and accent colours. Haptic
patterns stay inline in `feedback.js` next to the recipe calls.

## Verification

- Static: `node --check` all three scripts; recipe coverage test passes.
- Live: every action family press once on desktop and at 390px.
- Sound: console shows `tick`, `success`, `error`, `toggle`; muted load keeps
  AudioContext idle.
- Reduced motion: no transform animation; static marks remain.
- No console exceptions; only the expected guest `/api/me` 401.
- Screenshots of representative recipes: open, expand, save, copy, delete,
  grade, toggle, nav.

## Implementation record (2026-12-16)

- 19 recipes ship: `tap`, `surface`, `expand`, `add`, `save`, `copy`, `share`,
  `delete`, `nav`, `toggle`, `grade`, `next`, `edit`, `clear`, `auth`,
  `reveal`, `lock`, `close`, `remove`.
- `ACTION_RECIPES` covers every `data-action` in `app.js` and `index.html`.
  `close-*` resolves to `close`, `study-*` to `surface`, and nav-container
  buttons to `nav`. Checkboxes and radios win over their data action, so
  `data-action="pick-opt"` on a checkbox still uses `toggle`.
- A real pointer press moves immediately; touch sound and haptics wait for the
  click so scrolling a deck list never ticks. Label plus input clicks for the
  same checkbox are deduplicated inside 80ms.
- `save` uses a narrow white sheen across the button plus the completion ring
  and check; `copy` snaps inline and shows the check; `delete` compresses,
  flashes red, then shakes.
- Reduced motion removes every recipe animation but keeps the save ring, copy
  check, error ring and a static spinner.
- Master gain is `0.32`, jitter `±3%`, haptic patterns are tap `8`, success
  `[12, 24, 12]`, error/delete `[24, 18, 24]`, toggle `6`.
- `feedback.test.js` has 200 static checks. Live console proof:
  `play tick`, `play success`, `play error`, `play toggleOn`, `play toggleOff`,
  `haptic tap 8 fired`, `haptic success Array(3) fired`,
  `haptic delete Array(3) fired`.
- Headless Brave with reduced motion off: deck row `scale .99` and
  `brightness(1.07)` on `fx-surface`; save `fx-save`; copy `fx-copy` and a
  visible `.fx-check`; danger `fx-delete` at `scale .96`; RTL resolves
  `fx-copy-rtl` and `fx-next-rtl`; 390px keeps two header controls, four bottom
  nav items and no horizontal overflow.
- Cost: physical phone speaker and vibrator behaviour and iOS Safari were not
  hardware-tested.

## Arrival motion (2026-12-16 follow-up)

The study view and the deck picker replace their whole DOM on click, so the
pressed button is gone before its own animation can finish. Four visual-only
recipes play on the new node instead, driven by one capture-phase click tracker
and the existing `#app` MutationObserver. No sound and no haptics are added.

- **Next card** (`fx-arrive-next`): the new card fades in from 14px along the
  reading direction over 300ms, mirrored in RTL. The progress bar scales up
  from 0.9 (`fx-fill-step`). The same entrance plays when a study session opens.
- **Show answer** (`fx-arrive-reveal`): the answer face fades and rises 8px over
  520ms while the existing 550ms 3D flip runs, so the answer blooms as the card
  turns. Works for mouse, touch and the keyboard Enter path, which the tracker
  detects from the new back-face content.
- **Chapters / final exams** (`fx-swap-fwd` / `fx-swap-back`): the newly active
  tab gets a 360ms tinted wash in the direction of travel, and the new panel
  (`.pick-toolbar`, `.pick-list`, `.pick-empty`, `.demo-lock-list`) slides 12px
  from the reading direction over 320ms. `--fx-shift`, `--fx-wash-from` and
  `--fx-wash-to` carry the direction and flip in RTL.
- The tracker stores the old `.flip-scene` node and the old active path, so an
  unrelated mutation (spinner, timer tick) never fires the animation early.
  Pending state expires after 8s. Reduced motion skips every arrival animation.
- The observer pass uses `setTimeout(0)`, not `requestAnimationFrame`: rAF was
  throttled hard enough in the app browser to land the swap class ~500ms late.
  With the timeout the live Arabic browser shows `fx-swap-fwd` and
  `fx-swap-back` within 60ms of the click.
- Console proof: `[feedback] picker swap chapters -> exam`,
  `[feedback] picker swap exam -> chapters`, `[feedback] arrival next`,
  `[feedback] arrival reveal`.
- `feedback.test.js`: 208 checks, including "arrival motion must be
  visual-only" and "must respect reduced motion".
- Headless Brave, sound and haptics both off: next card `fx-arrive-next` at
  `translate 7.47px`, opacity 0.72 mid-flight, fill `fx-fill-step`; answer
  `fx-answer-in` at opacity 0.42; chapters->exam `fx-swap-fwd` with panel
  `fx-swap-in` at `translate 5.4px` and tab `fx-tab-wash`; reverse direction
  `fx-swap-back` at `-4.87px`; RTL forward `--fx-shift: -12px`. Settled scene
  returns to no class and opacity 1. Screenshots: `arrival-next.png`,
  `arrival-reveal.png`, `arrival-tab.png`.
- `app.js` untouched.
