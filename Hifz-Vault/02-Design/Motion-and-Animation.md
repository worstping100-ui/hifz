---
title: "Motion and Animation"
status: documented
tags: [design, accessibility]
created: 2026-11-29
updated: 2026-12-23
---
Motion is restrained: short colour and border transitions, one card flip, a toast entry, a star pulse and one theme reveal.
There is no parallax, no entrance choreography and no confetti. `DESIGN.md` sets the rule and CSS implements it.

## Motion tokens

`styles.css` defines one scale:

| Token | Value |
| --- | --- |
| `--dur-1` | 90ms |
| `--dur-2` | 160ms |
| `--dur-3` | 220ms |
| `--dur-4` | 300ms |
| `--dur-5` | 420ms |
| `--ease-out` | `cubic-bezier(.22, .61, .36, 1)` |
| `--ease-settle` | `cubic-bezier(.16, 1, .3, 1)` |

## Transitions

| Element | Transition | Source |
| --- | --- | --- |
| `.btn` | background, border-color, color, opacity at 120ms | `styles.css` |
| `.choice-option` | border and background 120ms, transform 60ms | `styles.css` |
| Card flip | transform 300ms, height 220ms | `.flip-inner`, `styles.css` |
| Progress and mastery bars | width 220ms or 300ms | `styles.css`, `apple.css` |
| Folder chevron | transform 160ms | `styles.css` |
| Picker dock | transform 320ms, opacity 100ms | `styles.css` |
| Account chevron | transform 160ms | `styles.css` |

Hover tints the surface and brightens the gold border. Press states use a small scale on the home call to action, the tab buttons and the picker rows.

## Keyframes

- `tw`: ambient star twinkle, 5s ease-in-out infinite.
- `comet`: 10s linear loop. JavaScript re-aims the comet on each iteration.
- `mark-pulse`: the streak pill pulses twice on a stage change.
- `ink-settle`: a correct answer settles from a fresh ink tint.
- `toast-in`: the toast enters from 6px below with opacity 0.
- `toast-confirm`, `toast-check-pop`: one confirm pulse for saved actions.
- `landing-reveal`, `landing-lit`: the in-app landing hero and its star track.
- `dock-bump`, `combo-pop`, `star-pop`, `star-breathe`, `dealDown`: picker and study feedback.

## The theme reveal

`cycleTheme()` is the one authored moment. It clones the page, the sky field and the comet into an overlay, then animates `clip-path: circle()` from the pressed button outward for 750ms with a cubic ease before committing the new theme.
The public page runs the same radial idea in `index.html`: a JavaScript clip-path animation over 750ms on a cloned overlay, with a matching view-transition rule for the root.

## Reduced motion

`@media (prefers-reduced-motion: reduce)` blocks appear in `styles.css`, `apple.css` and `feedback.css`. They disable:
the landing reveal, card flip, progress and mastery bars, study star and rating animations, picker dock movement, toast, view transitions, deck-row and tab transitions, and the CSS transition on the theme overlay.

Gaps verified in code:
- The app theme reveal is driven by `requestAnimationFrame` in `cycleTheme()` and has no motion check, so it still animates under the preference.
- `mark-pulse`, the ambient `tw` twinkle and the comet have no reduced-motion override in `styles.css`.

## Sound and haptics

`feedback.js` and `sounds.js` add optional sound and haptics. Both are device preferences, stored locally, and both are enhancements only. The feedback layer reads the motion preference itself. See [[Accessibility]].

> [!note] No animation library
> All app motion is CSS transitions and keyframes, with JavaScript only for the theme reveal, comet aiming and dock velocity. No Framer Motion, GSAP or Web Animations API wrapper is present. See [[Tech-Stack]].

## Direction

The Night Observatory idea asks for calm mechanics: slow orbital motion, interruptible, and off when the learner asks. The current motion is short feedback, not orbital motion. A slower ambient treatment would be a new direction, not a description of today.

## Related
- [[Home]]
- [[Design-System]]
- [[Accessibility]]
- [[Study-Screen]]
- [[Streak-System]]
