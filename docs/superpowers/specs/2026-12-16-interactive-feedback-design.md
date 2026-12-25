# Interactive feedback system — design

Date: 2026-12-16
App: Hifz (plain HTML/CSS/JS, no build step, four shipped copies)

## Intent and why

The user wants every action to feel acknowledged. They asked for the restrained
"tactile layer" approach over a game-like treatment and then, after the first
concept felt too quiet, asked for the feedback to be much more obvious while
staying professional for adult users.

Success is not "more animation for its own sake". Success is that a press, a
save, a delete and a failed request each read instantly, at phone-speaker volume
and arm's length, and then get out of the way. Celebration is a small, controlled
particle burst and a check, never full-screen confetti.

## Goals

- One delegated layer gives every current and future control the default press
  feedback, with no per-button wiring.
- Motion is obvious at arm's length: 0.9 press over 120ms, bouncy 360ms release.
- Async writes show a spinner, disable the trigger, and end in a success burst or
  an error shake.
- Sound is synthetic, short, pitch-varied, and clearly audible on a phone
  speaker at master volume 0.6, controlled by a persistent header toggle.
- Mobile gets a haptic pulse where the browser supports it, with its own toggle.
- Reduced-motion users keep state feedback but lose movement.
- Existing layout, colors, themes, RTL and mobile skin stay intact.

## Non-goals

- No full-screen confetti, cartoon mascots, or hover chirps.
- No redesign of buttons, rows, cards, dialogs or navigation.
- No sound on page load or before a user gesture.
- No framework, build step, or audio files.
- No changes to archived copies (`prev-live-*`, `.merge-backup`, `deploy`).
- No per-button event handlers; `data-sfx` and `data-fx` are optional overrides.

## Anti-goals

- Feedback that delays the action, blocks a second press, or changes layout.
- Effects so subtle the user cannot tell they happened.
- Sounds that are long or repetitive on hover.
- Motion that ignores `prefers-reduced-motion`.

## Approaches considered

- **A. Tactile layer (chosen).** Every control lifts, presses to 0.9, springs
  back and ripples from the pointer. Success adds a small particle burst, a
  floating check and a high chime; destructive presses shake, flash red and
  thud. Loud enough to feel, short enough for daily study.
- **B. Material/game treatment.** Full-screen confetti, large rebounds, hover
  ticks. Rejected: too noisy.
- **C. Motion only.** Smaller, but drops the sound and haptic request.

## Constraints

- Plain scripts loaded once per page; shared files copied to all shipped copies.
- Animate movement with `transform`, `scale`, `translate` and `opacity`. Hover
  shadow and color are paint-only transitions; no keyframe animates layout.
- The study card flip uses `transform` on `.flip-inner`; feedback targets never
  include `.flip-inner` or other transform-owned containers.
- RTL must mirror naturally; no physical left/right positioning.
- The app sets no CSP on HTML responses, so only the Node static whitelist needs
  the new filenames. The uploaded-SVG sandbox CSP is unrelated.

## Behaviour spec

### Targets and delegation

Default selector:

`button, a, [role="button"], [role="link"], [onclick], .btn, .card,
.deck-row, .choice-option, .pick-row, .folder-toggle, summary,
input[type="checkbox"], input[type="radio"], label[for], [data-action]`.

Nested targets resolve to the nearest match, and a checkbox/radio input resolves
to its wrapping or associated label, so the visible control gets the effect.

The layer listens at document level in the capture phase:

- `pointerdown` / `touchstart` fallback: unlock audio, play the press sound,
  vibrate, start the ripple and 0.9 press class.
- `pointerup` / `pointercancel` / `pointerleave`: release the press class and run
  the bouncy spring.
- `click`: classify the action for toggle/success/danger, and cover keyboard
  activation (`event.detail === 0`) with a centred ripple and a click sound.
- `focus-visible`: the existing component ring wins; `feedback.css` adds a
  low-specificity fallback ring for anything without one.

Elements added later need no registration.

### Motion

All compact controls (`button`, `.btn`, `.seg-btn`, `.choice-pick`, icon
buttons, links):

- Hover, fine pointers only: `translate: 0 -2px`, border brightens, soft shadow
  fades in over 140ms.
- Press: `scale: .9`, `filter: brightness(1.28)`, a gold inset flash, 120ms in.
- Release: spring to `1.05`, dip to `.98`, settle at `1` over 360ms with a
  bouncy cubic-bezier.

Large surfaces (`.deck-row`, `.pick-row`, `.choice-option`, `.card`, rows):
`scale(.97)`, `translateY(-1px)`, no hover shadow growth, ripple still visible.

The individual `scale` and `translate` properties are used so existing
`transform` rules (flips, checkmarks, chevrons) are never overwritten.

No effect runs on disabled controls.

### Ripple

One span is created at the pointer position, sized to the farthest corner,
expanded with `transform: scale()`, and faded with `opacity` over 600ms. Color is
`currentColor` at 30% opacity, clipped to the control. Maximum one active ripple
per control. This is the primary press proof at 0.9 scale.

### Success

Triggered by a successful write request, or by `data-fx="success"`, or by one of
these local commit actions:

`copy-share`, `copy-email`, `card-img-url`.

Dialog submit buttons (`type="submit"`) are success candidates; the network
outcome decides. Clicking a button that only opens a dialog or file picker
(`share`, `add-card`, `new-deck`, `new-folder`, `card-img-pick`) is not a
success.

Effect: a gold ring and glow pulse, nine small gold/white particles from the
control, and a floating check that rises 30px and fades over 700ms. Sound: high
two-note chime (A5 to E6) with a sparkle tail. Haptic: `[20, 40, 30]`.

### Destructive

Triggered by `.btn-danger`, `data-fx="danger"`, or exactly one of:

`delete-deck`, `delete-card`, `delete-folder`, `delete-exam-folder`,
`manage-bulk-delete`, `stop-sharing`, `sign-out`, `card-img-remove`.

Clearing selections and filters (`pick-clear`, `match-clear`,
`manage-clear-*`) is benign and gets the normal click.

Effect: a 280ms shake at ±4px and a red surface flash at 24% opacity. Sound:
short low thud. Haptic: `[60, 30, 60]`. It fires on press, before any native
`confirm`, so the warning reads even if the user cancels. A failed network write
adds the error state described below.


### Re-renders and delayed writes

`render()` replaces `#app`, and `touchDeck()` may schedule a `PUT` after the
dialog closes. The layer keeps a weak reference to the trigger and never blocks
the app's render.

- While the trigger is still connected, loading and outcome are visual.
- If the trigger is destroyed, the sound and haptic still play and no attempt is
  made to paint on a dead node. No fake spinner is shown.
- The last pressed control stays associated for 5 seconds so a delayed save
  attributes its outcome to the control that caused it.
- `submit` events also set the trigger from the form's submit button, covering
  Enter-key saves.

### Toggle classification

Toggle sounds apply to `[role="switch"]`, `[aria-pressed]`, `[aria-checked]`,
`input[type="checkbox"]`, `input[type="radio"]`, `.seg-btn`, `.folder-toggle`,
`summary[aria-expanded]`, and `[data-sfx="toggle"]`.

State is read one frame after the click, so app handlers have updated it.
Fallback order: `aria-pressed`, `aria-checked`, `input.checked`, `.on`,
`aria-expanded`. If the control was re-rendered before the read, it gets the
normal click instead. The sound and haptics toggles handle their own
confirmation tones.

### Async loading and outcome

`feedback.js` wraps `window.fetch` before `app.js` loads. Only non-GET requests
are tracked. The trigger is the control captured from the latest pointer/click.

- On start: add `aria-busy="true"`, `.fx-loading`, a 15px spinner at the inline
  end, 0.7 opacity on the label, and `disabled` on real buttons. The previous
  disabled state is restored on settle.
- On success: remove loading, run the success effect and chime.
- On failure (rejected fetch or non-2xx): remove loading, shake, red flash, low
  error tone. The app's existing toast/error copy is unchanged.
- Concurrent writes on one control are counted; the control settles only when
  the last one finishes.
- GET requests and background boot calls show no spinner.

### Sound manager (`sounds.js`)

Single module, one `AudioContext`, master gain at `0.6`, per-effect envelopes:

- click: two stacked layers — a 1300Hz triangle crack and a 190Hz body thump —
  55ms total, peak `0.35`, pitch jitter ±5%. Punchy on a phone speaker.
- success: A5 (880Hz) then E6 (1319Hz) sine notes, 140ms each, peak `0.4`,
  with a short 2637Hz sparkle tail.
- error: descending saw/sine 220Hz → 70Hz, 220ms, peak `0.38`.
- toggle on: 880Hz blip; toggle off: 523Hz blip, 80ms, peak `0.28`.
- hover: same tick at peak `0.05`, disabled by default.

Rules:

- Context is created and resumed on the first `pointerdown`/`touchstart`/
  `keydown` gesture; the console logs every create, resume and playback.
- iOS Safari and home-screen launches use the same gesture path; a suspended
  context is resumed before playback and the sound is scheduled after resume.
- Muted state short-circuits playback and keeps the context idle.
- Every sound is under 300ms.
- `window.FeedbackSounds` exposes `play(name)`, `setMuted(bool)`, `isMuted()`,
  `unlock()`, and `volume`.

### Sound and haptic controls

`feedback.js` injects two icon-only toggles into the page's top
`.topbar-actions`: `.fx-sound` (speaker) and `.fx-haptics` (vibration mark).
Each has `aria-pressed` (true = enabled) and a label from
`document.documentElement.lang` ("Sound" / "الصوت", "Haptics" / "الاهتزاز").
It observes `lang` changes.

A Feedback block is injected at the end of the Settings view, after every app
render, with:

- Sound toggle and Haptics toggle.
- **Test sound** button: plays the success chime.
- **Test haptics** button: runs `[20, 40, 30]`; disabled with "Not supported on
  this device" when `navigator.vibrate` is absent.
- A short note that preferences stay on this device.

The choice is stored under `hifz.feedback.sound` and `hifz.feedback.haptics`
(`1` on, `0` off). Earlier `hifz.feedback.muted` is migrated once. Defaults are
on, master volume 0.6. Turning sound off plays the toggle-off blip before the
mute applies. Turning haptics on vibrates once.

On screens up to 700px the app hides the topbar actions. `feedback.css` shows
that container again and hides every child except the two feedback toggles, so
they sit at the top inline-end without touching the four-item bottom nav.

### Haptics

`navigator.vibrate` when present, feature-detected as `'vibrate' in navigator`:
15ms normal press, `[20, 40, 30]` success, `[60, 30, 60]` error/delete, 10ms
toggle. Wrapped in try/catch; unsupported browsers do nothing and log one
"unsupported" line. The reduced-motion preference does not disable haptics
because they are not visual motion.

A haptics toggle in the header and Settings persists the choice. A **Test
haptics** button in Settings proves the hardware path.

### Reduced motion

`@media (prefers-reduced-motion: reduce)`:

- no lift, press scale, spring, shake, ripple, particles or floating check;
- hover changes color/border only;
- press keeps a brightness increase and a gold flash;
- success keeps a static gold ring; danger keeps a static red flash;
- the spinner stays as a static ring and does not rotate.

Sound and haptics are unchanged.

### Configuration

Before the scripts, a page can set:

```js
window.FEEDBACK_CONFIG = {
  volume: 0.6,
  clickPitchJitter: 0.05,
  hoverSound: false,
  haptics: true,
  soundStorageKey: 'hifz.feedback.sound',
  hapticsStorageKey: 'hifz.feedback.haptics',
  debug: true
};
```

`feedback.css` exposes:

```css
:root {
  --fx-accent: var(--gold, #ffc96b);
  --fx-danger: var(--bad, #ff7a59);
  --fx-lift: -2px;
  --fx-press: .9;
  --fx-press-duration: 120ms;
  --fx-spring-duration: 360ms;
  --fx-ripple-opacity: .3;
  --fx-ripple-duration: 600ms;
  --fx-shadow: 0 8px 24px rgb(0 0 0 / .28);
}
```

Theme overrides use the existing `[data-theme]` tokens, not new colors.

## Integration

- New files at the app root: `feedback.css`, `feedback.js`, `sounds.js`.
- `index.html` (four shipped copies): `feedback.css` after `styles.css`;
  `sounds.js` then `feedback.js` before `app.js`.
- Copied byte-identical to `publish/`, `puplish with out accounts/`,
  `netlify-static-demo/`.
- Add `/feedback.css`, `/feedback.js`, `/sounds.js` to `STATIC_FILES` in the
  three Node servers (root, `publish/`, `puplish with out accounts/`). Netlify
  serves static files directly.
- `app.js` is not edited. The fetch wrapper and delegation do the work.
- The server is restarted once on port 8123 using `node server.js`.

## Testing

- `node --check feedback.js sounds.js` in all four copies.
- New `feedback.test.js` pins: file presence and order in four pages, server
  whitelist entries, mute storage key consistency, reduced-motion block,
  transform/opacity-only keyframes, no per-button handlers.
- Desktop browser, Arabic and English: hover, press, release, ripple origin,
  focus ring, toggle pitch, mute persistence across reload, unmute confirmation.
- Network write: spinner visible, control disabled, success glow on success and
  shake on error (use an invalid request or a stopped server). A save whose
  trigger is re-rendered still plays its outcome sound without painting on a
  detached node.
- Destructive: press shake and red flash on a delete control, including the
  native-confirm path, and no danger effect on clear-selection controls.
- Mobile: 390px layout, the injected speaker remains visible in the topbar while
  the other topbar actions stay hidden, ripple at touch point, haptic calls
  recorded through a stubbed `navigator.vibrate`; an iframe is used for the
  narrow viewport because the browser tool has no viewport resize.
- Audio: muted and unmuted paths; no sound before first gesture; no console
  errors; `AudioContext` state checked after gesture.
- Reduced motion: CSS inspected and JS `matchMedia` branch exercised by a
  temporary override where possible; no movement keyframes applied.
- Final pass: no layout shift, no horizontal overflow, existing compare/share/
  study flows still work.

## Rollout

1. Build the three files once.
2. Wire and test the live root app.
3. Copy to the three distributed copies and edit their four pages and three
   servers.
4. Run syntax, assertion and browser checks.
5. Restart the one `node server.js` on 8123.
6. Record results in the progress ledger.

## Calls left to the builder

- Exact easing curves and ripple sizing maths, within the stated durations.
- Spinner markup and placement details that respect each control's layout.
- How to detect and skip controls that already own their transform.
- Test harness shape for the new assertion file.
