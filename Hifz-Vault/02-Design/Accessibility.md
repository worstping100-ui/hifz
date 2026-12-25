---
title: "Accessibility"
status: documented
tags: [design, accessibility]
created: 2026-11-29
updated: 2026-12-23
---
Keyboard access and a visible focus ring survive every view, and body text clears 4.5:1 in all three themes.
Arabic and RTL mirror the layout, while card text is tagged by its own script.

## Focus visibility

- Global rule: `:focus-visible { outline: 2px solid var(--rule-strong); outline-offset: 2px; }` in `styles.css`.
- Component overrides use gold or accent outlines: `.streak-pill`, `.btn`, `.deck-row` (inset `-2px`), `.folder-toggle`, `.choice-option`, `.match-phrase`, `.pick-toggle`, `.pick-start`, `.seg-btn`, `.choice-pick`.
- Inputs use a 2px accent outline with a 1px offset.

## Hidden controls

`[hidden] { display: none !important; }` is restated globally in `styles.css` with a comment explaining why: an author `display` rule would beat the user-agent rule and leave hidden elements focusable.
The account dropdown, dialogs and conditional study panels all rely on this.

## Contrast

Figures below come from `DESIGN.md`, measured against each theme's ground:

| Theme | Text | Muted |
| --- | --- | --- |
| Starlight (`gold`) | 16.36:1 | 7.51:1 |
| Dawn (`light`) | 13.51:1 | 5.55:1 |
| Night (`midnight`) | 17.11:1 | 6.88:1 |

Dawn gold is 3.30:1 on its ground, so it is reserved for large text and decoration there. All body text meets 4.5:1.

## Keyboard and semantics

- Study shortcuts: `1` to `4` rate a basic card after reveal, `1`/`2` pick true/false, `1` to `4` pick a multiple-choice slot, `Enter` reveals, `Ctrl` or `Cmd` + `Enter` checks a list, `Enter` advances a graded card, `Escape` exits. The card, deck, auth and account dialogs suppress the study shortcuts.
- Picker rows respond to `Enter` and `Space` when the row itself is focused.
- Language and theme controls are `role="radiogroup"` with `aria-checked`. Card type and difficulty use the same pattern.
- Stage art is an SVG with `role="img"` and an `aria-label`.
- `main#app` is an `aria-live="polite"` region, so route changes are announced.
- The account menu closes on `Escape` and returns focus.

## Touch and RTL

- On coarse pointers (`@media (pointer: coarse)`) buttons, fields, tabs and picker controls get a 44px minimum in `styles.css` and `apple.css`.
- `viewport-fit=cover` and `env(safe-area-inset-bottom)` keep the floating tab bar above the home indicator.
- The UI mirrors through `dir` on `<html>`, set by `applyLang()`. Card strings keep their own direction through `textDir()`. See [[Arabic-Typography-and-RTL]] and [[Mobile-and-iPhone-UX]].

## Reduced motion

Several blocks honour `@media (prefers-reduced-motion: reduce)`: the landing reveal, card flip, mastery and progress bars, study stars and rating tiles, picker dock, toast, view transitions, and the feedback layer.
Gaps verified in code: the theme change reveal is animated by JavaScript (`cycleTheme()`) and is not guarded by the motion preference; `@keyframes mark-pulse` on the streak pill, the ambient star twinkle and the comet have no reduced-motion override in `styles.css`.

> [!warning] No automated audit
> TODO: not implemented / unknown. No axe or Lighthouse audit, screen-reader test or keyboard walkthrough is recorded in the repository. The contrast figures come from `DESIGN.md`, not from a tool run today.

## Related
- [[Home]]
- [[Design-System]]
- [[Arabic-Typography-and-RTL]]
- [[Motion-and-Animation]]
- [[Known-Bugs]]
