# Library Command — approved design

## Intent

Replace the current home hierarchy with the approved **Library Command** concept: the deck library leads on desktop, while the next study session stays visible in a right panel. Phone navigation uses four direct tabs: **Today, Decks, Streak, Settings**. Settings leads with theme and language controls.

## Approved approach

- Keep Hifz's established night-sky identity, navy surfaces, gold live states, four-point star, existing typefaces, and ruled rows.
- Desktop uses a slim icon sidebar for Today, Decks, Streak, and Settings.
- The signed-in home has a visible library header, a due/streak summary strip, a dense deck register, and a right next-session panel.
- Mobile keeps the fixed bottom tab bar. The fourth tab opens Settings directly instead of the More sheet.
- Settings uses selectable theme rows with visual swatches, then language controls. Account actions move into Settings so removing More does not strand account access.
- The mockup's Import button is omitted: the current root app has no import handler, and this redesign adds no new feature.

## Constraints

- Change only root `index.html`, `app.js`, `styles.css`, plus the new UI test and design/plan documents.
- No API, database, grading, scheduling, sharing, answer-gating, deck-format, or streak-rule changes.
- Preserve English/Arabic localization, RTL behavior, all three themes, keyboard access, visible focus, and guest sign-up/sign-in paths.
- No dependencies.

## Alternatives considered

- **Daily Hub:** balanced study brief first; rejected by the user.
- **Focus Flow:** one task per screen; rejected by the user.
- **Library Command:** chosen by the user with “not a do b.”

## Verification

Check desktop, phone, RTL, guest, signed-in, zero-due, deck, study, and settings states. Run the existing demo and XSS suites plus a focused static UI test. The app is not considered complete until the rendered desktop and phone results have been inspected.
