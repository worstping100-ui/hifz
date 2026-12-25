# Demo Mode — manual checklist

Run `node server.js` (not a static build) and open the app at `http://127.0.0.1:8123/app.html`. Use a fresh browser profile or a different device so no session cookie is present. Automated check: `node --test demo-mode.test.js`.

## Guest browse

- [ ] Home shows every deck, a slim banner with **Log in** / **Create account**, and no sign-in wall.
- [ ] Each row shows its real card count and how many folders are locked.
- [ ] Open a deck: the header reads `X of Y chapters · A of B exams unlocked` with honest counts from that deck.
- [ ] Locked chapters and exam years appear as rows with an icon, name, card count and "Locked in demo". Tapping one opens the lock sheet with a call to action.
- [ ] A deck with one chapter and no exams unlocks all of it and shows no locks.

## Study limits

- [ ] Only the first two chapters (in declared order) and the newest past exam (by leading four-digit year) can be started. Deck rows show `unlocked of total` cards. The banner's **Study due** button and the due/hard/shuffle/all-study actions contain only unlocked cards.
- [ ] Reordering chapters or adding a new exam changes the unlocked slice on the next read; no restart is needed.
- [ ] A deck with `demo: { chapters: 1, exams: 2 }` honors its own limits. A card with `demoFree: true` unlocks its whole chapter beyond the limit.
- [ ] Finishing a session shows the end-of-demo screen with the day count and a sign-up button.

## Server enforcement (DevTools Network or curl)

- [ ] No guest API response contains `a`, `why`, `correct`, `match`, `items`, `misses`, `due`, `interval`, `reps` or `streak` for a locked card.
- [ ] `POST /api/demo/decks/<id>/study/<locked-key>/reveal` returns 404.
- [ ] `POST /api/demo/.../answer` on an older exam returns 404; only the newest exam is gradeable.
- [ ] Signed-in user still sees full answers, due counts, streak, backup, import and progress exactly as before.

## Local progress and merge

- [ ] Grade a few guest cards, then reload. Miss and due counts survive.
- [ ] The streak note counts only days studied in this browser.
- [ ] **Backup** downloads a JSON file with the prompt-only decks a guest can see plus preferences. No answers. **Import** is disabled with an explanation. Guest progress stays in `flashcards.demo.v1`.
- [ ] Clear site data: the guest starts with a clean demo and no stale progress.
- [ ] Create an account from the demo. Local rows move into the account once, with no duplicates. A second login does not duplicate them.
- [ ] Account progress wins when it is more advanced; guest progress is kept when it is further along. A merge failure leaves local progress intact.
- [ ] Log out: the guest view reloads all decks and the saved demo state. Signed-in data is not exposed.

## Devices, language, accessibility

- [ ] iPhone over Wi-Fi: 44px targets, no horizontal scroll, folders and lock sheet readable, progress survives a reload.
- [ ] Offline: the locked-library message appears, not a study screen.
- [ ] Arabic: banner, lock rows, lock sheet, counts and end-of-demo screen are translated; RTL order is correct; the English fallback is readable.
- [ ] Keyboard focus is visible on banner buttons, lock rows and the sheet; screen-reader labels are present.

## Not enforceable here

- [ ] Static builds (`netlify-static-demo/`, `puplish with out accounts/`) ship full answers and have no server. They cannot be tested as Demo Mode.
