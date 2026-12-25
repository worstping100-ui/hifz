# Hifz learning evidence and implementation report

**Research snapshot:** 2026-12-16 · **Doc updated:** 2026-12-23
**Target:** solo developer using plain HTML, CSS and JavaScript, with one Node server and a JSON file store.
**Product scope:** Hifz no longer collects student confidence or writes it to new reviews. Existing legacy rows remain unchanged. Confidence research below is generic background only. Hifz now runs FSRS-6 at 0.90 desired retention, grades true/false, multiple choice and match on the server, supports typed and list answers with self-grading, and keeps an append-only review log.

This report is the evidence base, not the product spec. The spec is `DESIGN.md` and `PRODUCT.md`; the running behavior is `learning.js`, `server.js` and `app.js`. Where the report says "Hifz default", read it as a recommendation, unless the section says it ships today.

## 1. Ranked recommendations

Difficulty uses **1 = trivial** to **5 = research-grade**. Expected retention impact describes durable learning under appropriate use. It is directional, not a promised percentage. Standardized effects from different studies are not directly comparable.

| Rank | Technique | Evidence strength | Implementation difficulty | Expected retention impact |
|---:|---|---|---:|---|
| 1 | Retrieval before answer, followed by corrective feedback | **A — Strong** | 2 | **High.** Classroom testing meta-analysis: `g = 0.499`; transfer meta-analysis: `d = 0.40`; feedback meta-analysis: `d = 0.48`. |
| 2 | Expanding retrieval across days | **A — Strong** | 2 | **High.** Spacing and retrieval improve delayed retention. Longer desired retention requires longer gaps. Same-day repetition is mainly failure repair, not long-term progress. |
| 3 | Interleaving with generative retrieval and feedback | **A/B — Strong to moderate** | 3 | **Moderate–high.** Authentic classrooms: `g = 0.40`; broader meta-analysis: about `g = 0.42`, but domain limits exist. |
| 4 | Self-explanation and elaborative interrogation | **A — Strong** | 2 | **Moderate–high.** Pooled self-explanation effect: `g = 0.55`. Best after retrieval, with a specific prompt. |
| 5 | Mnemonics for arbitrary terms, lists, or locations | **B — Moderate, content-specific** | 2 | **Moderate for target material.** Useful during encoding, not a replacement for later recall. Method-of-loci estimate `d = 0.88`, but evidence quality was low to very low. |
| 6 | Pretesting or generation before studying | **B — Moderate** | 2 | **Moderate.** Failed guesses help only when followed by correction. Generating an answer before seeing it can improve later memory. |
| 7 | Desirable difficulty | **B — Moderate** | 2 | **Moderate, conditional.** Effort helps when retrieval succeeds and feedback follows. Extreme difficulty can reduce learning. |
| 8 | Sleep support | **A for memory mechanism; B for exact duration** | 1 | **Moderate, indirect.** Sleep benefit for episodic memory: `g = 0.44` before publication-bias adjustment, `g = 0.28` after adjustment. |
| 9 | Confidence and metacognitive calibration (generic research only) | **B — Moderate** | 2 | **Moderate, indirect.** Helps detect ambiguous cards and overconfidence in systems that collect it. It does not replace correctness. |
| 10 | Stable cues, forgiving goals, and habit support | **B for behavior; C for direct learning effect** | 2 | **Low–moderate, indirect.** Helps sessions happen. Evidence is not flashcard-specific. |
| 11 | Gamification, streaks, and rewards | **B for short-term engagement; C for durable learning** | 2–3 | **Low direct impact.** Use as optional support, never as the learning engine. |
| 12 | Learning-style matching | **Refuted** | 1 | **No expected benefit.** Matching instruction to “visual,” “auditory,” or “kinesthetic” preference lacks credible support. |

### Practical conclusion

The evidence supports three behaviors above everything else:

1. Force retrieval, then show the answer and explanation.
2. Schedule successful retrieval across days.
3. Mix related problem types after learners can recognize each type.

Hifz already does the first two: attempted retrieval with corrective feedback, and FSRS-6 scheduling across days. Interleaving by `conceptId` exists in the card model, but a category-balanced mixed-practice queue is still a heuristic to improve. Do not claim that FSRS produces universally better learning than SM-2; comparative learning-outcome evidence remains weak even though FSRS predicts recall better.

### What ships today (2026-12-23)

| Evidence-backed technique | Hifz implementation | Status |
| --- | --- | --- |
| Retrieval before answer | Typed attempt or **I don't know**, then reveal. True/false and MCQ graded on the server. | Shipped |
| Corrective feedback | Answer, `why` explanation, list item marks after committing. | Shipped |
| Spaced scheduling across days | FSRS-6 at 0.90 retention, per-account progress in `db.progress`, append-only events in `db.reviews`. | Shipped |
| Expanding intervals | Next interval shown on every rating button. | Shipped |
| Four-grade semantics | Again, Hard, Good, Easy. Auto-graded wrong maps to Again, correct to Good. | Shipped |
| Same-day repair is not mastery | Missed cards return a few cards later in the session. | Shipped |
| Queue limits | Due and lapsed first, then scheduled, then up to 10 new. 50 due cards stops new. | Shipped |
| Focus block | 40 minutes suggests a 5-10 minute break, never a lockout. | Shipped |
| Atomic cards and metadata | `conceptId`, `retrieval`, `promptKind`, difficulty 1-5, list items, alternatives, images. | Shipped |
| Category-balanced interleaving | `conceptId` exists, but the queue is due/scheduled/new, not balanced by concept. | Partial |
| Generation and self-explanation | Typed answers plus self-grade for basic cards. No rubric or model-answer field. | Partial |
| Mnemonics | Optional image upload. No mnemonic field or encoding step. | Partial |
| Streak with grace | Six stages, one freeze per 7-day run (cap 3), stage cools on an unprotected miss. | Shipped |
| Learning metrics | First-attempt recall, retrieval latency, lapse data in the summary. Transfer to exam-style items is not measured. | Shipped |

## 2. How evidence was judged

### Labels

- **A — Strong:** multiple meta-analyses or large, convergent classroom evidence with reasonably consistent direction.
- **B — Moderate:** controlled evidence, but material, population, duration, or implementation limits narrow the conclusion.
- **C — Low or heuristic:** indirect evidence, practitioner guidance, or no direct comparison.
- **Refuted:** credible evidence contradicts the claim.

### Important distinction

**Predictive accuracy is not learning outcome.**

FSRS can predict review success better than SM-2 without strong evidence that it produces better exam retention. Benchmarks use retrospective review logs. They do not randomize learners or prove durable learning.

### Effect-size guide

- `d` and `g` are standardized mean differences.
- `0.20` is often described as small.
- `0.50` is often described as moderate.
- `0.80` is often described as large.
- These are not percentage-point score gains.
- A positive effect does not guarantee success for every learner or material.

## 3. Retrieval and card design

### 3.1 Retrieval is the core mechanism

Testing repeatedly outperforms restudy, rereading, and highlighting. Benefits last longer when retrieval succeeds, feedback follows, and review returns after a delay.

Key findings:

- Classroom meta-analysis: `g = 0.499` across 222 studies and 48,478 students.
- Applied classroom review: 57% of 50 retrieval experiments produced medium or large benefits.
- Transfer meta-analysis: `d = 0.40`, 95% CI `[0.31, 0.50]`, across 122 experiments and 10,382 participants.
- Feedback meta-analysis: `d = 0.48`, 435 studies, 994 effects, and more than 61,000 participants.
- Authentic classroom meta-analysis: retrieval `g = 0.37`, spacing `g = 0.20`, and interleaving `g = 0.40` across 53 studies, 233 effects, and 7,303 participants.

**Implication:** require an attempt before revealing an answer. Treat reading the answer as study, not review success.

### 3.2 Recall, generation, and recognition are different

| Mode | Learner action | Best use | Risk |
|---|---|---|---|
| Recall | Produces a known answer from memory | Facts, vocabulary, formulas, calculations | Typing friction if matching is poor |
| Generation | Produces an example, derivation, explanation, or counterexample | Deep understanding and transfer | Expensive grading; needs a rubric |
| Recognition | Selects from visible options | Diagnosis, discrimination, misconception checks | Can create an illusion of recall |

Free recall usually produces larger testing benefits than recognition. Recognition remains useful for diagnosing misconceptions or distinguishing similar concepts. A multiple-choice score should not be treated as proof of free-recall competence.

### 3.3 Recommended card rules

| Design choice | Evidence status | Hifz default | Why |
|---|---|---|---|
| One retrievable target | Heuristic | One question or calculation per card | Makes failure diagnosis and feedback precise. Keep necessary context. |
| Typed answer | Moderate, conditional | Default for exact facts and calculations | Requires production. Accept aliases, equivalent numbers, and common notation. |
| Self-grade | Moderate, conditional | Default for explanations and derivations | Avoid pretending string matching can judge reasoning. |
| Multiple choice | Moderate, conditional | Optional diagnostic mode | Use plausible distractors and require an explanation when misconception diagnosis matters. |
| Cloze | Heuristic | One precise missing span | Good for vocabulary, symbols, and one causal step. Avoid several dependent deletions. |
| Image occlusion | Heuristic | Use for labeled or spatial content | Mask one region or label. Require a typed answer to reduce recognition shortcuts. |
| Generative prompt | Moderate | Use for derivations, explanations, examples, and transfer | Hide the model answer. Grade against a short rubric. |
| Corrective explanation | Strong | Always show after an attempt | Marking a wrong answer is not enough. Explain why the correct answer is right. |
| Mnemonic | Moderate for target content | Optional encoding aid | Pair mnemonic with later productive recall. |
| Interleaving | Strong to moderate | Enable after initial type mastery | Mix related types. Do not mix before learners can recognize them. |

### 3.4 Atomicity without over-minimization

Use the **smallest coherent card that tests one retrievable target**. “Shortest possible” is not always best because missing context can turn a card into guesswork.

Good split:

- “What hybridization does carbon use in `CH₃⁺`?”
- “Why is `CH₃⁺` planar?”

Bad combined card:

- “What hybridization does carbon use in `CH₃⁺`, why is it planar, and what geometry follows?”

Create separate cards when both directions matter:

- “State the Henderson–Hasselbalch equation.”
- “Given pH 7.4 and `pKₐ` 6.1, calculate the ratio.”

### 3.5 Feedback design

A useful explanation contains:

1. Canonical answer.
2. Reason it is correct.
3. Relevant error diagnosis.
4. Source or reference when appropriate.

Immediate feedback is the practical app default. It prevents repeated mistakes while the card is active. Delayed feedback can be useful later, but one experiment favoring delayed feedback should not dictate every review.

### 3.6 Answer matching

Support:

- Case and whitespace normalization.
- Accepted aliases.
- Numeric tolerance.
- Multiple equivalent forms.
- Symbolic equivalence where reliable.
- Self-grading fallback.

Do not silently accept incomplete answers through substring matching. Require key features.

### 3.7 Grading buttons

Recommended four-button semantics:

- **Again:** did not recall, gave a wrong answer, or answer was substantially incomplete.
- **Hard:** recalled correctly with substantial difficulty or only partial credit.
- **Good:** recalled correctly with reasonable effort.
- **Easy:** recalled immediately, fluently, and unambiguously.

`Hard` must not mean “forgot.” Forgetting belongs in `Again`.

A two-button interface can work:

- Wrong
- Correct

Two buttons reduce judgment burden but discard effort and fluency information. No peer-reviewed trial establishes that four buttons produce better learning than two. Choose based on scheduler quality, usage patterns, and usability.

## 4. Spacing, interleaving, generation, and mnemonics

### 4.1 Spacing

Distributed practice is one of the most reliable learning findings. The useful gap depends on how long the learner must remember the material. A card needed in one week should not be reviewed only for one day.

Best practice:

- Schedule successful retrieval across days.
- Increase intervals as retention horizon grows.
- Use same-day reattempt to repair a failure.
- Do not count repeated same-day success as durable mastery.
- Preserve the original first-attempt outcome in review history.

Cram can improve immediate performance. It usually produces weaker durability than distributed practice, especially when it replaces sleep.

### 4.2 Interleaving

Interleaving means mixing related problem types rather than blocking identical exercises together.

Evidence:

- Science classroom study: interleaved retrieval versus blocked retrieval, `d = 0.35`.
- Undergraduate physics study: improved memory and problem solving.
- Randomized mathematics study: mixed practice improved delayed learning.
- Broader meta-analysis: about `g = 0.42` overall, with much smaller benefit for mathematics (`g = 0.34`) and a negative estimate for word learning (`g = -0.39`).

Boundary conditions matter:

- Use blocked practice for initial instruction and type identification.
- Use interleaving for discrimination, problem selection, and transfer.
- Interleave **related** items, not unrelated trivia.
- Provide feedback. Interleaving without correction can reinforce errors.
- A mixed session often feels harder. Immediate performance can look worse while delayed learning improves.

### 4.3 Generation and pretesting

Generation helps when learner produces content before seeing it.

Useful prompts:

- “Derive the result from these premises.”
- “Write a one-sentence explanation.”
- “Construct a counterexample.”
- “Give a real-world example.”
- “Solve the problem without notes.”

Pretesting means attempting before instruction. Five experiments found that unsuccessful retrieval attempts before studying an essay improved later learning relative to extended study, including for items initially missed. This helps only if the later instruction resolves the error.

Bad implementation:

- “What do you think?” with no checkable target.
- A failed guess that is never corrected.
- A prompt claiming to request generation while displaying a prepared answer.

### 4.4 Self-explanation and elaborative interrogation

Self-explanation prompts should target one relation:

- “Why is this result true?”
- “Which principle supports this?”
- “Why would the alternative be wrong?”
- “What changes if this condition changes?”
- “What evidence would falsify this?”

Pooled evidence for induced self-explanation is `g = 0.55` across 64 reports and 69 effects. For novices, use scaffolded prompts. Unrestricted explanation can overload beginners.

Elaborative interrogation asks “why” or “how does this relate to what I know?” It works best for factual meaning, causal links, and meaningful connections. It is less useful when the answer is only an arbitrary label.

### 4.5 Mnemonics

Use a mnemonic when the target is arbitrary, unfamiliar, or difficult to organize.

- **Keyword method:** sound-alike keyword plus vivid image. Strong fit for unfamiliar foreign vocabulary.
- **Acronym:** useful for ordered lists. It can create list-order dependence.
- **Method of loci:** place items at familiar locations. Strong immediate-recall estimate, but recent systematic review rated evidence low to very low quality.
- **Dual coding:** combine words and meaningful images. Decorative images can add distraction.
- **Elaboration:** connect new material to existing knowledge. Often more useful than arbitrary imagery for conceptual material.

Best workflow:

1. Encode with mnemonic or elaboration.
2. Retrieve the target without relying on the cue.
3. Later test spelling, application, or productive use.
4. Remove the mnemonic once it adds retrieval burden.

## 5. Motivation, habits, sleep, and environment

### 5.1 Gamification and streaks

Educational gamification meta-analysis found:

- Cognitive outcomes: `g = 0.49`, 19 studies, `N = 1,686`.
- Motivational outcomes: `g = 0.36`, 16 studies, `N = 2,246`.
- Behavioral outcomes: `g = 0.25`, 9 studies, `N = 951`.

Effects varied widely across interventions. Evidence does not isolate points, badges, streaks, competition, or progress bars. Long-term persistence remains uncertain.

A large randomized study of 60,000 students found streak messages increased platform use and improved math achievement in a tested subset. Streak messages did not significantly outperform other active reminders. Learning outcome was secondary and measured in a small subset.

Extrinsic reward meta-analysis found that controlling rewards reduced free-choice intrinsic motivation, roughly `d = -0.28` to `-0.40`, while positive feedback increased free-choice behavior by about `d = 0.33`.

**Hifz today:** the streak is optional, with freezes (one per 7-day run, cap 3) and a dated seven-day roll. It states that one unprotected miss cools one stage and never claims that a missed day erases learning. Keep rewards tied to return visits, not card count or speed.

### 5.2 Daily goals and habits

Goal-setting meta-analysis across 141 papers found a small positive effect beyond other behavior-change techniques: `d = 0.34`, 95% CI `[0.28, 0.41]`.

Habit-intervention meta-analysis found improved habit strength: `SMD = 0.31`, 95% CI `[0.14, 0.48]`, with substantial heterogeneity. Effects weakened after 12 weeks.

The often-cited “66 days” study had only 96 participants over 12 weeks. Median time was 66 days, range 18–254. Missing one opportunity did not materially derail habit formation.

**Hifz default:**

- Use a specific process goal: “Retrieve 15 due cards with feedback.”
- Provide a tiny minimum floor for busy days.
- Use a stable cue, such as after lunch or before dinner.
- Review lapses without punishment.
- Expect habit formation to vary.

### 5.3 Sleep

Sleep supports active memory consolidation.

- Sleep benefit in episodic memory: `g = 0.44`; after publication-bias adjustment, `g = 0.28`.
- Short-term sleep deprivation affects attention, working memory, processing speed, and reasoning. Effects vary from small to large.
- Adult consensus guidance recommends at least seven hours; individual needs vary.

**Hifz default:** protect roughly **7–9 hours** of sleep opportunity. Do not trade sleep for extra reviews. End demanding study before normal bedtime when possible. Avoid claims that exactly eight hours produces perfect consolidation.

### 5.4 Exercise, stress, noise, and multitasking

- Acute exercise meta-review: cognition `SMD = 0.33`; memory smaller, `SMD = 0.23`. Effects were largest soon after exercise.
- Acute stress often impairs encoding and retrieval. Post-encoding stress can help, except when context changes.
- Noise harms some learners and tasks more than others; one child/adolescent meta-analysis estimated `d = -0.46`, with high heterogeneity.
- Media multitasking has partly observational evidence for worse cognitive control.

**Hifz default:** optional 10–20 minute walk before study, quiet space, notifications off, single-task sessions. Treat instrumental music as preference, not universal prescription.

## 6. Scheduling algorithms

### 6.1 Comparison

| Scheduler | State per card | Build burden | Main strength | Main limitation | Evidence standing |
|---|---|---:|---|---|---|
| Leitner | Box, due date | 1 | Transparent, deterministic | No individualized forgetting | Predictive evidence limited |
| Original SM-2 | Repetitions, interval, ease, due date | 1–2 | Simple, explainable | Coarse memory model | Strong mechanism evidence; weak direct algorithm comparison |
| Modern Anki SM-2 | Phase, step, interval, ease, lapses, due date | 2–3 | Mature practical semantics | No explicit retention target | Mostly predictive and practical evidence |
| HLR | Features, weights, half-life, history | 3 | Personalized half-life | Feature design and training | Predictive evidence |
| FSRS-5 | Difficulty, stability, last review | 3 | Explicit forgetting curve | Legacy parameterization | Predictive evidence |
| FSRS-6 | Difficulty, stability, last review | 3 inference; 5 optimization | Retention target and strong modeling | Numerical complexity; optimizer separate | Best current practical candidate |
| FSRS-7 | Long/short stability, difficulty, last review | 4 | Two-timescale retrieval | New state, parameters, and migration path | Best benchmark result, but newer ecosystem |
| MEMORIZE | Memory belief, history, policy | 5 | Explicit uncertainty and cost control | Too heavy for small local app | Some outcome evidence, no FSRS-versus-SM-2 proof |

### 6.2 Leitner

Common five-box variant:

```text
box:      0       1       2       3       4
interval: 1 day   2 days  4 days  8 days  16 days
```

Transitions:

```text
correct: box = min(box + 1, 4)
wrong:   box = 0
dueAt = now + interval[box]
```

No canonical universal box schedule exists. Product variants differ. Leitner is transparent and cheap, but cannot estimate individual memory strength or desired retention.

### 6.3 Original SM-2

State:

```text
repetitions
interval
easeFactor
dueAt
```

Default:

```text
easeFactor = 2.5
```

Quality response `q` ranges from 0 to 5:

- `q < 3`: failure.
- `q = 3`: correct with serious difficulty.
- `q = 4`: correct with difficulty.
- `q = 5`: perfect response.

Ease update:

```text
EF' = EF + [0.1 - (5 - q)(0.08 + (5 - q) × 0.02)]
EF' = max(EF', 1.3)
```

Intervals:

```text
I₁ = 1 day
I₂ = 6 days
Iₙ = Iₙ₋₁ × EF for n ≥ 3
```

Failure resets repetitions and interval. Published descriptions differ on failure handling, so pin any compatibility target and test it.

### 6.4 Modern Anki SM-2-style scheduler

Modern Anki is not canonical SM-2. It adds learning steps, relearning steps, four grades, late-review branches, lapse handling, multipliers, fuzz, and configurable modifiers.

Current practical defaults:

| Setting | Default |
|---|---:|
| Learning steps | `1m`, `10m` |
| Relearning step | `10m` |
| Graduating interval, Good | `1d` |
| Graduating interval, Easy | `4d` |
| Initial ease | `2.5` |
| Minimum ease | `1.3` |
| Again ease delta | `-0.20` |
| Hard ease delta | `-0.15` |
| Easy ease delta | `+0.15` |
| Hard multiplier | `1.2` |
| Easy multiplier | `1.3` |
| Lapse multiplier | `0` |
| Minimum lapse interval | `1d` |
| New cards/day | `20` |
| Reviews/day | `200` |
| Maximum interval | `36500d` |
| Leech threshold | `8` lapses |
| FSRS desired retention | `0.90` |

Long-term review formulas:

```text
I = max(scheduledDays, 1)
L = max(elapsedDays - scheduledDays, 0)

Hard = I × 1.2
Good = (I + L / 2) × easeFactor
Easy = (I + L) × easeFactor × 1.3
```

Failure:

```text
lapses = lapses + 1
easeFactor = max(easeFactor - 0.20, 1.3)
baseInterval = max(I × lapseMultiplier, minimumLapseInterval)
```

Default failure interval becomes one day, followed by relearning.

Early review:

```text
Hard = max(elapsed × 1.2, scheduled × 1.2 / 2)
Good = max(elapsed × easeFactor, scheduled)
Easy = max(elapsed × easeFactor, scheduled) × 1.15
```

Exact Anki behavior includes additional constraints, rounding, fuzz, and phase-specific transitions. If Anki compatibility matters, use official source and fixture tests rather than treating these formulas as complete.

### 6.5 FSRS-6

FSRS models:

- `D`: difficulty.
- `S`: stability.
- `R`: predicted probability of successful recall.

Ratings are `1 = Again`, `2 = Hard`, `3 = Good`, `4 = Easy`.

#### Forgetting curve and interval

```text
c = w20
decay = -c
f = 0.9^(1 / decay) - 1 = 0.9^(-1 / c) - 1

R(t, S) = (1 + f × t/S)^decay = (1 + f × t/S)^(-c)

I(S, r) = S/f × (r^(1 / decay) - 1)
        = S/f × (r^(-1 / c) - 1)
```

`r` is desired retention. Current `fsrs-rs` rounds elapsed days for this calculation.

#### Initialization

```text
S0(G) = w[G - 1]
D0(G) = w4 - exp(w5 × (G - 1)) + 1
```

Difficulty is clamped to `1..10`.

#### Difficulty update

```text
deltaD = -w6 × (G - 3)
D1 = D + ((10 - D) / 9) × deltaD
D2 = w7 × D0(4) + (1 - w7) × D1
```

#### Successful long-term review

```text
hardPenalty = w15 if G = 2, otherwise 1
easyBonus = w16 if G = 4, otherwise 1

Ssuccess = S × [
  1
  + exp(w8)
    × (11 - D)
    × S^(-w9)
    × (exp((1 - R) × w10) - 1)
    × hardPenalty
    × easyBonus
]
```

#### Failed long-term review

```text
Sfailure = w11
           × D^(-w12)
           × ((S + 1)^w13 - 1)
           × exp((1 - R) × w14)

Snew = min(
  Sfailure,
  S × exp(-(w17 + w18))
)
```

#### Same-day review

For `t = 0`:

```text
Snew = S × exp(w17 × (G - 3 + w18)) × S^(-w19)
```

For `G >= 2`, current implementation clamps the growth factor to at least one.

#### Official default parameter vector

```js
const FSRS6_DEFAULT_PARAMETERS = [
  0.212, 1.2931, 2.3065, 8.2956,
  6.4133, 0.8334, 3.0194, 0.001,
  1.8722, 0.1666, 0.796, 1.4835,
  0.0614, 0.2629, 1.6483, 0.6014,
  1.8729, 0.5425, 0.0912, 0.0658,
  0.1542
];
```

Use official defaults initially. Parameters are population averages, not universal optima. Optimize offline from complete review history, then import the vector with version and provenance metadata.

### 6.6 FSRS-7

FSRS-7 adds a fast and slow stability trace:

```text
S_long
S_short
D
```

Initialization:

```text
S_long(G) = w[G - 1]
S_short(G) = 0.8 × S_long(G)
D0(G) = w4 - exp(w5 × (G - 1)) + 1
```

Two-component forgetting curve:

```text
m1 = clamp(w23 × S_short^(w33 - 0.3), 0.01, 0.95)
d1 = -m1
f1 = exp(min(ln(w25) / d1, 60)) - 1
R1(t) = (1 + f1 × t / S_short)^d1

m2 = clamp(w24, 0.01, 0.95)
d2 = -m2
f2 = w26^(1 / d2) - 1
TD = exp((D - 5) × (w32 - 0.3))
R2(t) = (1 + f2 × TD × t / S_long)^d2

u1 = w27 × S_short^(-w29)
u2 = w28 × S_long^w30 × exp((D - 5) × (w31 - 0.5))
R(t) = (u1 × R1 + u2 × R2) / (u1 + u2)
```

Stability updates use two parameter blocks. For each trace, with block base `b`:

```text
Ffailure = w[b+3]
           × ((S0 + 1)^(w[b+4]) - 1)
           × exp((1 - Rb) × w[b+5])

P = min(S0, Ffailure)

hardPenalty = w[b+6] if G = 2, otherwise 1
easyBonus = w[b+7] if G = 4, otherwise 1

M = exp(w[b] - 1.5)
    × (11 - D)
    × S0^(-w[b+1])
    × (exp((1 - Rb) × w[b+2]) - 1)
    × hardPenalty
    × easyBonus
    + 1

Snew = max(P, S0 × M) if G > 1, otherwise P
```

The slow trace uses overall retrievability. The fast trace uses fast-component recall. Failed fast stability is capped at `0.8 ×` failed slow stability.

Difficulty update:

```text
deltaD = -w6 × (G - 3)
if G = 1:
  deltaD = deltaD × (R + 0.1)
Dtemp = D + ((10 - D) / 9) × deltaD
Dnew = 0.01 × D0(4) + 0.99 × Dtemp
```

FSRS-7 has no simple closed-form inverse for the mixed curve. It solves `R(t) = desiredRetention` using iteration with bisection fallback, supports fractional intervals, and supports fractional same-day review.

Official `fsrs-rs` v7.0.0 vector:

```js
const FSRS7_DEFAULT_PARAMETERS = [
  0.1104, 2.2395, 3.9221, 11.7841,
  6.1686, 0.6457, 3.6807, 1.9795,
  0.0, 1.3826, 0.7024, 0.5999,
  0.8146, 0.6398, 1.0, 1.3207,
  0.6707, 3.8668, 0.4416, 0.0934,
  1.8631, 0.6162, 1.0869, 0.1567,
  0.0801, 0.2421, 0.9464, 0.1433,
  0.7145, 0.0, 0.5667, 0.3734,
  0.5333, 0.3048
];
```

FSRS-7 was newer at the research snapshot. Current Anki `main` still used `fsrs 6.6.2`, so production Anki remained on FSRS-6. Do not reinterpret FSRS-6 fields by index when migrating. Use a fresh FSRS-7 state or official conversion routine.

### 6.7 HLR

Half-Life Regression estimates an item-specific half-life:

```text
p = 2^(-delta / h)
hHat = 2^(theta · x)
pHat = 2^(-delta / hHat)
```

Training objective:

```text
(p - pHat)^2
+ alpha × (h - hHat)^2
+ lambda × ||theta||^2
```

Original defaults:

```text
lambda = 0.1
alpha = 0.01
learningRate = 0.001
halfLife clipping: 15 minutes to 274 days
```

Original HLR results reported half-life MAE `0.128`, versus `0.235` for Leitner. HLR AUC was `0.538`, slightly below Leitner's `0.542`. Better half-life estimation did not mean better discrimination.

HLR needs reliable feature engineering. It is a credible research alternative, but not the smallest Hifz implementation.

### 6.8 MEMORIZE and newer optimal-control models

MEMORIZE treats scheduling as stochastic optimal control. It maintains a belief about memory, predicts recall probability, chooses review times under a cost constraint, and updates after outcomes.

Potential approaches include:

- Stochastic shortest-path scheduling.
- Memory-dynamics optimal control.
- Bayesian or reinforcement-learning policies.

These approaches are research-grade. They do not fit Hifz's small client-side scheduler unless the policy runs offline and imports learned parameters.

### 6.9 Predictive benchmark

Current `srs-benchmark` snapshot covered 9,999 collections and 349,923,850 non-same-day evaluation reviews. Lower log loss is better.

| Model | Non-same-day log loss | Same-day log loss |
|---|---:|---:|
| FSRS-7, recency-weighted, 100 epochs | `0.3363` | — |
| FSRS-7, recency-weighted | `0.3370` | — |
| FSRS-7 | `0.3401` | `0.3206` |
| FSRS-6 | `0.3460` | `0.3842` |
| FSRS-5 | `0.3561` | `0.4565` |
| FSRS-7 defaults | `0.3620` | `0.3399` |
| HLR | `0.4694` | `0.705` |

Interpret carefully:

- FSRS-7 leads this predictive benchmark.
- FSRS-6 outperforms FSRS-5 here.
- Optimized parameters can matter more than model version alone.
- Logs are retrospective.
- Log loss does not measure later learning.
- Log loss does not directly measure reviews required in a real app.
- The old “20–30% fewer reviews than SM-2” claim comes from simulation and should not be presented as settled current evidence.

## 7. Build-order roadmap

Status on 2026-12-23, against the shipped app:

| Milestone | Status |
| --- | --- |
| 0 Content and data foundations | Done in part |
| 1 Learning-grade MVP | Done, on FSRS-6 rather than SM-2 |
| 2 Sustainable sessions | Done in part |
| 3 FSRS-6 | Done. Parameter optimization and import are not built |
| 4 Interleaving and generation | Partial |
| 5 Motivation and environment | Partial |

The milestones below stay as the reference order and acceptance tests, not as a claim that all of it is new work.

### Milestone 0 — Content and data foundations

Build:

- Deck, card, review, session, and settings schema.
- Subject, concept, exam, and prerequisite tags.
- Typed-answer, self-grade, cloze, image-occlusion, and generation modes.
- Canonical answer, aliases, explanation, and optional rubric.
- Import and export of full data as JSON.
- Scheduler version and parameter provenance fields.

Acceptance test:

- Export can reconstruct every card state and review.
- Import does not lose first-attempt correctness or scheduler version.
- LocalStorage export warns before data replacement.

### Milestone 1 — Learning-grade MVP

Build:

1. Prompt with hidden answer.
2. Required attempt or explicit skip.
3. Answer reveal and explanatory feedback.
4. Four grade buttons.
5. Simplified modern-Anki-style SM-2.
6. Learning and relearning steps.
7. Due queue and daily limits.
8. Complete review log.

Acceptance test:

- Answer cannot be revealed accidentally before an attempt.
- Wrong answer is marked `Again` unless user overrides.
- Failed card returns soon and next day.
- Same-day repetitions do not inflate “mastery.”
- Review state survives reload and export.

### Milestone 2 — Sustainable sessions

Build:

- Due reviews before new cards.
- New-card cap of 10/day initially.
- 20/day only after workload stays stable.
- 35–45 minute focus blocks with 5–10 minute breaks.
- Backlog mode that caps catch-up work.
- Exam dates and target-retention settings.
- Optional minimum daily floor and grace handling.

Acceptance test:

- A large backlog does not produce an unbounded session.
- New cards never displace overdue review cards.
- Session can be stopped and resumed.
- Queue size and projected workload are visible before starting.

### Milestone 3 — FSRS-6

Build:

- Scheduler adapter with one interface.
- FSRS-6 inference behind adapter.
- Desired-retention control.
- Parameter import/export with model version.
- Offline parameter optimization workflow, outside app.
- Migration from stored SM-2 state.

Acceptance test:

- Same review history produces deterministic state.
- Same-day, failure, minimum-stability, and maximum-interval cases pass fixtures.
- Switching algorithms cannot silently reinterpret state.

### Milestone 4 — Interleaving and generation

Build:

- `conceptId` grouping.
- Mixed-practice queue.
- Category-balanced selection without consecutive same-concept items.
- Generation cards with rubric and model answer.
- “Too ambiguous” feedback for bad prompts.

Acceptance test:

- New concept gets blocked instruction first.
- Mixed session alternates related types.
- Feedback appears after every failed attempt.
- No category is hidden when labels are needed for correction; optionally hide before answer.

### Milestone 5 — Motivation and learning environment

Build:

- Optional streaks with grace days.
- Weekly consistency view.
- Specific process goals.
- Quiet-session and notification-free reminders.
- Sleep opportunity prompt, not sleep tracking.
- Sparse closed-book retrieval prompts outside app.

Acceptance test:

- Missing a day does not erase history or create punishment UI.
- Mastery and delayed recall appear beside activity metrics.
- Notifications can be disabled and use sparse, relevant content.

## 8. Top-three implementation specs

### 8.1 Unified data model

```json
{
  "schemaVersion": 1,
  "decks": [
    {
      "id": "deck-1",
      "name": "Chemistry",
      "newPerDay": 10,
      "reviewPerDay": 200,
      "desiredRetention": 0.9,
      "examDate": null
    }
  ],
  "cards": [
    {
      "id": "card-1",
      "deckId": "deck-1",
      "type": "typed",
      "conceptId": "chem-carbon-cations",
      "prompt": "What hybridization does carbon use in CH3+?",
      "answer": "sp2",
      "answerAliases": ["sp²", "sp2 hybridized"],
      "explanation": "Three sigma bonds and an empty p orbital give trigonal-planar geometry.",
      "rubric": null,
      "tags": ["chemistry", "exam-1"],
      "prerequisites": ["atomic-structure"],
      "image": null,
      "occlusionMask": null,
      "state": {
        "model": "sm2",
        "phase": "review",
        "dueAt": 0,
        "intervalDays": 0,
        "ease": 2.5,
        "repetitions": 0,
        "lapses": 0,
        "stability": null,
        "difficulty": null,
        "lastReview": null
      }
    }
  ],
  "reviews": [
    {
      "id": "review-1",
      "cardId": "card-1",
      "reviewedAt": 0,
      "rating": "good",
      "firstAttemptCorrect": true,
      "firstAttemptLatencyMs": 4200,
      "elapsedDays": 0,
      "scheduledDays": 1,
      "easeBefore": 2.5,
      "easeAfter": 2.5
    }
  ],
  "sessions": []
}
```

Keep review events append-only. Card state is a cache derived from those events. This permits recalculation and scheduler migration.

### 8.2 Technique 1 — Retrieval-first atomic cards

#### Required fields

```text
prompt
answer
answerAliases
explanation
type
firstAttemptCorrect
firstAttemptLatencyMs
```

#### Review flow

```js
async function submitAttempt(card, response, now = Date.now()) {
  const normalized = normalizeAnswer(response);
  const correctness = evaluateAnswer(card, normalized);

  // Show canonical answer and explanation before grading.
  renderFeedback(card, correctness, response);

  return {
    cardId: card.id,
    reviewedAt: now,
    firstAttemptCorrect: correctness.correct,
    firstAttemptLatencyMs: now - sessionStartedAt,
    response: normalized,
    matcher: correctness.matcher
  };
}
```

#### Grade semantics

```js
function chooseRating(attempt, userRating) {
  if (!attempt.firstAttemptCorrect) return "again";
  return ["hard", "good", "easy"].includes(userRating) ? userRating : "good";
}
```

#### UI

- One prompt per screen.
- Text area for typed answers.
- “Show answer” action records a failed or skipped attempt.
- Feedback shows answer, explanation, and answer difference.
- Four buttons appear after feedback.
- Each button shows its next interval.
- Do not auto-advance after `Again`.
- Keep keyboard shortcuts, but do not map a key to “correct” without an attempt.

### 8.3 Technique 2 — Spaced scheduling

#### Scheduler interface

```js
function scheduleReview(card, review, now) {
  if (card.state.model === "fsrs-6") {
    return scheduleFsrs6(card, review, now);
  }
  return scheduleSm2(card, review, now);
}
```

#### Simplified modern-Anki-style SM-2 core

```js
function scheduleSm2(card, review, now = Date.now()) {
  const state = { ...card.state };
  const elapsedDays = Math.max(0, (now - state.dueAt) / 86400000);
  const lateDays = Math.max(0, elapsedDays - state.intervalDays);

  if (review.rating === "again") {
    state.repetitions = 0;
    state.intervalDays = 1;
    state.ease = Math.max(1.3, state.ease - 0.2);
  } else {
    state.repetitions += 1;

    if (state.repetitions === 1) {
      state.intervalDays = 1;
    } else if (state.repetitions === 2) {
      state.intervalDays = 6;
    } else {
      let base;
      if (review.rating === "hard") {
        base = state.intervalDays * 1.2;
      } else if (review.rating === "easy") {
        base = (state.intervalDays + lateDays) * state.ease * 1.3;
      } else {
        base = (state.intervalDays + lateDays / 2) * state.ease;
      }
      state.intervalDays = Math.max(1, Math.round(base));
    }

    if (review.rating === "hard") {
      state.ease = Math.max(1.3, state.ease - 0.15);
    } else if (review.rating === "easy") {
      state.ease += 0.15;
    }
  }

  state.dueAt = now + state.intervalDays * 86400000;
  return state;
}
```

This simplified core omits Anki learning-step transitions, fuzz, and all edge-case constraints. Add them only when needed. Keep a scheduler adapter so FSRS-6 can replace it.

#### FSRS-6 inference core

```js
const FSRS6_DEFAULT_PARAMETERS = [
  0.212, 1.2931, 2.3065, 8.2956,
  6.4133, 0.8334, 3.0194, 0.001,
  1.8722, 0.1666, 0.796, 1.4835,
  0.0614, 0.2629, 1.6483, 0.6014,
  1.8729, 0.5425, 0.0912, 0.0658,
  0.1542
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function fsrs6Next(previous, rating, reviewedAt, desiredRetention = 0.9) {
  const w = FSRS6_DEFAULT_PARAMETERS;
  const grade = clamp(Math.round(rating), 1, 4);
  const decay = -w[20];
  const factor = Math.pow(0.9, 1 / decay) - 1;

  const initialDifficulty = (g) =>
    clamp(w[4] - Math.exp(w[5] * (g - 1)) + 1, 1, 10);

  let stability;
  let difficulty;

  if (!previous) {
    stability = w[grade - 1];
    difficulty = initialDifficulty(grade);
  } else {
    const elapsedDays = Math.max(
      0,
      Math.round((reviewedAt - previous.lastReview) / 86400000)
    );

    const retrievability = Math.pow(
      1 + (factor * elapsedDays) / previous.stability,
      decay
    );

    const deltaDifficulty = -w[6] * (grade - 3);
    const updatedDifficulty =
      previous.difficulty +
      ((10 - previous.difficulty) / 9) * deltaDifficulty;
    difficulty = clamp(
      w[7] * initialDifficulty(4) + (1 - w[7]) * updatedDifficulty,
      1,
      10
    );

    if (elapsedDays === 0) {
      const growth = Math.exp(w[17] * (grade - 3 + w[18])) *
        Math.pow(previous.stability, -w[19]);
      stability = previous.stability * (grade >= 2 ? Math.max(1, growth) : growth);
    } else if (grade === 1) {
      const failure =
        w[11] *
        Math.pow(previous.difficulty, -w[12]) *
        (Math.pow(previous.stability + 1, w[13]) - 1) *
        Math.exp((1 - retrievability) * w[14]);
      stability = Math.min(
        failure,
        previous.stability * Math.exp(-(w[17] + w[18]))
      );
    } else {
      const hardPenalty = grade === 2 ? w[15] : 1;
      const easyBonus = grade === 4 ? w[16] : 1;
      stability =
        previous.stability *
        (1 +
          Math.exp(w[8]) *
            (11 - previous.difficulty) *
            Math.pow(previous.stability, -w[9]) *
            (Math.exp((1 - retrievability) * w[10]) - 1) *
            hardPenalty *
            easyBonus);
    }
  }

  stability = clamp(stability, 0.0001, 36500);
  const intervalDays = Math.max(
    0,
    (stability / factor) *
      (Math.pow(desiredRetention, 1 / decay) - 1)
  );

  return {
    stability,
    difficulty,
    lastReview: reviewedAt,
    intervalDays
  };
}
```

Pin `fsrs-rs` version and parameter provenance. If exact Anki compatibility is required, use official source and fixture tests instead of this condensed implementation.

#### Queue policy

```js
function buildReviewQueue(cards, now, newLimit = 10) {
  const due = cards
    .filter(card =>
      card.state.phase !== "new" &&
      card.state.dueAt <= now &&
      !card.suspended
    )
    .sort((a, b) => a.state.dueAt - b.state.dueAt);

  const newCards = cards
    .filter(card => card.state.phase === "new" && !card.suspended)
    .slice(0, newLimit);

  return { due, newCards };
}
```

Review due cards first. In backlog mode, set new limit to zero.

#### UI

- Show next interval on every grade button.
- Show desired-retention setting in deck settings, not during every card.
- Explain “Again,” “Hard,” “Good,” and “Easy” once.
- Show overdue count and expected workload.
- Offer “why this interval?” with formula-based explanation.
- Do not make streak or review count the main mastery metric.

### 8.4 Technique 3 — Interleaving and generative retrieval

#### Required fields

```text
conceptId
type: recall | cloze | generation | discrimination
rubric
prerequisites
```

#### Selection algorithm

```js
function chooseMixedPractice(cards, count, random = Math.random) {
  const remaining = cards.slice();
  const selected = [];
  let previousConcept = null;

  while (selected.length < count && remaining.length > 0) {
    let index = remaining.findIndex(
      card => card.conceptId !== previousConcept
    );

    if (index === -1) index = 0;

    const [card] = remaining.splice(index, 1);
    selected.push(card);
    previousConcept = card.conceptId;
  }

  return selected;
}
```

Production version should weight by retrievability, overdue status, exam relevance, and prerequisite readiness. Pure random order wastes time on very weak or not-yet-learned cards.

#### Generation grading

```js
function gradeGeneratedAnswer(response, rubric) {
  const text = response.toLowerCase();
  const missing = rubric.requiredFeatures.filter(
    feature => !text.includes(feature.toLowerCase())
  );

  return {
    complete: missing.length === 0,
    missing,
    requiresHumanCheck: true
  };
}
```

Do not pretend keyword checks measure reasoning. Use this only to flag missing features, then ask learner or teacher to judge the rest.

#### UI

- Label session “Mixed practice.”
- Optionally hide concept category before answer to force discrimination.
- Show category and full explanation after answer.
- Mix only after type mastery.
- Mark a prompt “too ambiguous” and route it to card repair.
- Include one or two generative prompts per mixed set, not a fixed percentage for every learner.

## 9. Session policy and defaults

These are product defaults, not scientific constants.

| Decision | Hifz default | Evidence certainty |
|---|---|---|
| Focus session length | `35–45` minutes, then `5–10` minute break | Heuristic; exact optimum unproven |
| New cards/day | Start at `10`; raise toward `20` only after stable workload | Heuristic |
| Review-to-new time | Due reviews first; roughly `70%` review / `30%` new as starting budget | Heuristic; due-first rule matters more |
| Backlog | Zero new cards; cap catch-up at `20–30` minutes; suspend poor low-value cards | Product safeguard |
| Queue order | Overdue and lapsed first; then learning/relearning; then new | Practical heuristic |
| Grading | Four buttons by default; optional two-button mode | No direct optimum |
| Missed day | No punishment; tiny floor; grace periods | Adherence safeguard |
| Streak | Optional and recoverable | Engagement feature, not mastery |
| Sleep | Protect roughly `7–9` hours of opportunity | Consensus plus memory evidence |
| Outside-app retrieval | One sparse closed-book prompt; check answer later | Low direct transfer evidence |

### Backlog recovery

1. Preserve all history. Do not reset cards to make queues look clean.
2. Pause new cards.
3. Prioritize due, lapsed, exam-relevant, and prerequisite cards.
4. Cap catch-up work at `20–30` minutes.
5. Suspend persistently ambiguous or low-value cards.
6. Keep one mastery review type visible across sessions.

### Fixed exam dates

Set exam date per deck. Use it to tune workload, not to justify cramming.

Starting points:

| Time to exam | Suggested product behavior |
|---|---|
| More than 90 days | Maintain `0.90` desired retention and steady new-card flow. |
| 30–90 days | Consider `0.92–0.95` desired retention where workload permits. Increase exam-relevant reviews. |
| Less than 30 days | Reduce new content. Keep spaced retrieval. Do not mass-cram or sacrifice sleep. |

These retention and timing choices are heuristics. Higher desired retention creates more reviews, not guaranteed better exam scores.

### Retrieval outside Hifz

Send one closed-book prompt at a useful time:

- Write or explain the answer.
- Identify an example.
- Choose an application.
- Predict what happens next.
- Explain a distinction.

Check the answer later. Evidence for literal app-to-life transfer is thinner than evidence for retrieval itself.

## 10. Subject-specific card examples

| Subject | Prompt | Canonical answer | Feedback after attempt | Type |
|---|---|---|---|---|
| Chemistry | Which reagent oxidizes a primary alcohol to an aldehyde without overoxidation? | PCC (pyridinium chlorochromate), commonly in `CH₂Cl₂`; DMP or Swern also qualify | Oxidation stops at aldehyde under anhydrous conditions; aqueous strong oxidants usually reach carboxylic acid. | Typed discrimination |
| Physics | A `2 kg` mass has net force `6 N`. What is its acceleration, including units? | `3 m/s²` | Use `F = ma`; divide force by mass. | Typed calculation |
| Mathematics | Let `f(x) = x³ - 3x`. Solve `f′(x) = 0`. | `x = -1, 1` | `f′(x) = 3x² - 3`; set equal to zero and solve. | Typed calculation |
| Arabic | Give the fully vocalized definite genitive form of `كِتَاب`. | `ٱلْكِتَابِ` (`al-kitābi`) | Definite article plus genitive case ending; accept `الكتابِ` without full diacritics. | Typed morphology |
| Biology | Where does oxidative phosphorylation occur in a eukaryotic cell? | Inner mitochondrial membrane | Electron transport pumps protons across this membrane; ATP synthase uses the gradient. | Typed recall |

Additional examples:

- Chemistry: “Why is `CH₃⁺` planar?” Answer: positive carbon has three `sp²` sigma bonds and an empty p orbital, giving trigonal-planar geometry.
- Physics: “At fixed launch speed over level ground, ignoring air resistance, which launch angle maximizes range?” Answer: `45°`.
- Mathematics: “What is the derivative of `sin x`?” Answer: `cos x`.
- Arabic: “Give the definite nominative form of `كِتَاب`.” Answer: `ٱلْكِتَابُ` (`al-kitābu`).
- Biology: “What is the loop of Henle's main function?” Answer: establish a medullary osmotic gradient that supports urine concentration.

## 11. Common mistakes and myths

| Mistake or myth | Better rule |
|---|---|
| “Showing the answer counts as reviewing.” | Require an attempt. Grade first-attempt correctness separately. |
| “Shortest cards always work best.” | Use smallest coherent card with one target and enough context. |
| “Multiple choice is always bad.” | Use it for diagnosis and discrimination; do not mistake it for free recall. |
| “Cloze is always better than short answer.” | Match format to target. Both are heuristics when no direct comparison exists. |
| “Decorative images help memory.” | Use images only when visual or spatial content matters. |
| “Interleaving always beats blocking.” | Block for initial type mastery; interleave for discrimination and transfer. |
| “Interleave from day one.” | Learners must first recognize problem types and prerequisites. |
| “A failed guess is useful by itself.” | Failed retrieval needs correction. Otherwise it can reinforce errors. |
| “Same-day repetitions mean mastery.” | Treat them as failure repair. Durable memory depends on delayed successful retrieval. |
| “More new cards means faster progress.” | New material competes with overdue reviews and raises future workload. |
| “A bigger review backlog should be cleared in one marathon.” | Cap catch-up. Preserve history. Suspend poor cards. |
| “Cramming never works.” | It can improve immediate performance. Durability is usually weaker. |
| “FSRS is proven to produce better learning than SM-2.” | FSRS often predicts recall better. Comparative learning-outcome evidence remains weak. |
| “Desired retention is an accuracy guarantee.” | It is a scheduler target under a model, not a promise of exam performance. |
| “Difficulty is always desirable.” | Effort helps when retrieval succeeds and feedback follows. Extreme failure adds little. |
| “Confidence should drive scheduling.” | In systems that collect it, confidence can reveal calibration problems. Correctness still drives scheduling. |
| “Streaks improve learning.” | Evidence is stronger for engagement than durable learning. |
| “Badges cause intrinsic motivation loss.” | Controlling rewards can; evidence does not isolate ordinary badges. |
| “Some learners are visual or auditory.” | Preference is real; learning-style matching lacks credible support. |
| “Exactly eight hours produces perfect consolidation.” | No memory-specific magic duration exists. |
| “Quiet is required for everyone.” | Noise effects vary. Provide preference and accessibility controls. |
| “Cards completed means learning.” | Track delayed recall, lapse rate, and transfer instead. |

## 12. Metrics that matter

Track:

- First-attempt accuracy.
- Delayed-retention accuracy by interval.
- Lapse rate.
- Response latency.
- Transfer to exam-style questions.
- Performance by card type and concept.
- Recall after mixed practice.
- Workload: reviews completed per active day.
- Time to repair a failed card.

Do not use these as learning outcomes:

- Cards opened.
- Reviews completed.
- Same-day repetitions.
- Time spent.
- Streak length.
- Progress-bar percentage.

## 13. Implementation risks and open questions

1. **Scheduler superiority remains unresolved.** FSRS predicts recall better; no strong controlled trial proves universal long-term learning superiority over SM-2.
2. **FSRS-7 is new.** Ecosystem, parameter provenance, and migration paths remain less settled than FSRS-6.
3. **Exact session settings are heuristics.** `35–45` minutes, `10` new cards, and `70/30` workload split are starting points.
4. **Button count lacks direct evidence.** Four buttons fit FSRS-style rating better; two buttons may reduce friction.
5. **Atomicity lacks a known optimum.** Use one retrievable target, not arbitrary minimum length.
6. **Interleaving has domain limits.** It helps many categories and can hurt some word-learning tasks.
7. **Streak and reward effects are indirect.** Engagement is not durable learning.
8. **Learning styles are refuted.** Let users choose text, image, or audio for access and preference, not diagnosed learning type.
9. **Browser storage is fragile.** Guest progress lives in localStorage. Provide full JSON export, versioned schema, and recovery import.
10. **Upstream changes quickly.** Pin scheduler source version, parameter vector, and tests.

## 14. Bibliography

### Retrieval, spacing, interleaving, and feedback

1. Yang, C., Luo, L., Vadillo, M. A., Yu, R., & Shanks, D. R. (2021). “Testing (quizzing) boosts classroom learning.” *Psychological Bulletin*. https://doi.org/10.1037/bul0000309
2. Adesope, T., Trevisan, T., & Sundararajan, P. (2017). “Rethinking the use of tests: A meta-analysis of practice testing.” *Review of Educational Research*. https://doi.org/10.3102/0034654316689306
3. Rowland, K. H. (2014). “The effect of testing versus restudy on retention.” *Psychological Bulletin*. https://doi.org/10.1037/a0037559
4. Agarwal, P. K., Nunes, L. D., & Blunt, J. R. (2021). “Retrieval practice consistently benefits student learning.” *Educational Psychology Review*. https://doi.org/10.1007/s10648-021-09595-9
5. Ruitenburg, S. K., Goos, M., Lambert, G., Kirschner, P. A., Jarodzka, H., & Camp, G. (2026). “A meta-analysis of retrieval, distributed, and interleaved practice in authentic school classrooms.” *Educational Psychology Review*. https://doi.org/10.1007/s10648-026-10225-5
6. Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). “Distributed practice in verbal recall tasks.” *Psychological Bulletin*. https://doi.org/10.1037/0033-2909.132.3.354
7. Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). “Improving students' learning with effective learning techniques.” *Psychological Science in the Public Interest*. https://doi.org/10.1177/1529100612453266
8. Carpenter, S. K., Cepeda, N. J., Rohrer, D., Kang, S. H. K., & Pashler, H. (2012). “Using spacing to enhance diverse forms of learning.” *Educational Psychology Review*. https://doi.org/10.1007/s10648-012-9205-z
9. Latimier, A., Peyre, H., & Ramus, F. (2020). “A meta-analytic review of the benefit of spacing out retrieval practice episodes.” *Educational Psychology Review*. https://doi.org/10.1007/s10648-020-09572-8
10. Brunmair, M., & Richter, T. (2019). “Similarity matters: A meta-analysis of interleaved learning and its moderators.” *Psychological Bulletin*. https://doi.org/10.1037/bul0000209
11. Sana, F., & Yan, V. X. (2022). “Interleaving retrieval practice promotes science learning.” *Psychological Science*. https://doi.org/10.1177/09567976211057507
12. Samani, M., & Pan, S. C. (2021). “Interleaved practice enhances memory and problem-solving ability in undergraduate physics.” *npj Science of Learning*. https://doi.org/10.1038/s41539-021-00110-x
13. Rohrer, D., Dedrick, R. F., Hartwig, M. K., & Cheung, C. N. (2020). “A randomized controlled trial of interleaved mathematics practice.” *Journal of Educational Psychology*. https://doi.org/10.1037/edu0000367
14. Wisniewski, B., Zierer, K., & Hattie, J. (2020). “The power of feedback revisited.” *Frontiers in Psychology*. https://doi.org/10.3389/fpsyg.2019.03087
15. Pan, S. C., & Rickard, T. B. (2018). “Transfer of test-enhanced learning.” *Psychological Bulletin*. https://doi.org/10.1037/bul0000151
16. Bisra, K., Liu, Q., Nesbit, J. C., Salimi, F., & Winne, P. H. (2018). “Inducing self-explanation: A meta-analysis.” *Educational Psychology Review*. https://doi.org/10.1007/s10648-018-9434-x
17. Roediger, H. L., III, & Karpicke, J. D. (2006). “Test-enhanced learning.” *Psychological Science*. https://doi.org/10.1111/j.1467-9280.2006.01693.x
18. Karpicke, J. D., & Roediger, H. L., III (2008). “The critical importance of retrieval for learning.” *Science*. https://doi.org/10.1126/science.1152408
19. Karpicke, J. D., & Blunt, J. R. (2011). “Retrieval practice produces more learning than elaborative studying with concept mapping.” *Science*. https://doi.org/10.1126/science.1199327
20. Karpicke, J. D., & Zaromb, F. M. (2010). “Retrieval mode distinguishes the testing effect from the generation effect.” *Journal of Memory and Language*. https://doi.org/10.1016/j.jml.2009.11.010
21. Richland, L. E., Kornell, N., & Kao, L. S. (2009). “The pretesting effect.” *Journal of Experimental Psychology: Learning, Memory, and Cognition*. https://doi.org/10.1037/a0016496
22. Fritz, C. O., Morris, P. E., Acton, M., Voelkel, A., & Etkind, R. (2007). “Comparing and combining retrieval practice and the keyword mnemonic for foreign vocabulary learning.” *Applied Cognitive Psychology*. https://doi.org/10.1002/acp.1287
23. Miyatsu, T., & McDaniel, M. A. (2019). “Adding the keyword mnemonic to retrieval practice.” *Memory & Cognition*. https://doi.org/10.3758/s13421-019-00936-2
24. Ondřej, J. (2025). “The method of loci in the context of psychological research.” *British Journal of Psychology*. https://doi.org/10.1111/bjop.12799

### Motivation, habits, sleep, and environment

25. Sailer, M., & Homner, L. (2020). “The gamification of learning: A meta-analysis.” *Educational Psychology Review*. https://doi.org/10.1007/s10648-019-09498-w
26. Aulagnon, R., Cristia, J., Cueto, S., & Malamud, O. (2025). “Streaks to success.” *Economics of Education Review*. https://doi.org/10.1016/j.econedurev.2025.102721
27. Silverman, J., & Barasch, A. (2022). “On or off track: How (broken) streaks affect consumer decisions.” *Journal of Consumer Research*. https://doi.org/10.1093/jcr/ucac029
28. Deci, E. L., Koestner, R., & Ryan, R. M. (1999). “Effects of extrinsic rewards on intrinsic motivation.” *Psychological Bulletin*. https://doi.org/10.1037/0033-2909.125.6.627
29. Epton, T., Currie, S., & Armitage, C. J. (2017). “Unique effects of setting goals on behavior change.” *Clinical Psychological Science*. https://doi.org/10.1037/ccp0000260
30. Ma, H., Wang, A., Pei, R., & Piao, M. (2023). “Effects of habit formation interventions on physical activity habit strength.” *BMC Public Health*. https://doi.org/10.1186/s12966-023-01493-3
31. Lally, P., van Jaarsveld, C. H. M., Potts, H. W. W., & Wardle, J. (2010). “How are habits formed.” *European Journal of Social Psychology*. https://doi.org/10.1002/ejsp.674
32. Shakoor, S., & Erdfelder, E. (2022). “The sleep benefit in episodic memory: An integrative review and a meta-analysis.” https://doi.org/10.31234/osf.io/r2an6
33. Rasch, B., & Born, J. (2013). “About sleep's role in memory.” *Physiological Reviews*. https://doi.org/10.1152/physrev.00032.2012
34. Lim, J., & Dinges, D. F. (2010). “A meta-analysis of the impact of short-term sleep deprivation on cognitive variables.” *Psychological Bulletin*. https://doi.org/10.1037/a0018883
35. Watson, N. F., et al. (2015). “Recommended amount of sleep for a healthy adult.” *Journal of Clinical Sleep Medicine*. https://doi.org/10.5664/jcsm.4758
36. Chang, Y.-K., Ren, F.-F., Li, R.-H., Ai, J.-Y., Kao, S.-C., & Etnier, J. L. (2025). “Effects of acute exercise on cognitive function.” *Psychological Bulletin*. https://doi.org/10.1037/bul0000460
37. Shields, G. S., Sazma, M. A., McCullough, A. M., & Yonelinas, A. P. (2017). “The effects of acute stress on episodic memory.” *Psychological Bulletin*. https://doi.org/10.1037/bul0000100
38. Pashler, H., McDaniel, M., Rohrer, D., & Bjork, R. (2008). “Learning styles.” *Psychological Science in the Public Interest*. https://doi.org/10.1111/j.1539-6053.2009.01038.x
39. Fretes, G., & Palau, R. (2025). “The impact of noise on learning in children and adolescents.” *Applied Sciences*. https://doi.org/10.3390/app15084128
40. Szalma, J. L., & Hancock, P. A. (2011). “Noise effects on human performance.” *Psychological Bulletin*. https://doi.org/10.1037/a0023987

### Scheduling algorithms and official sources

41. Woźniak, P. W., & Gorzelańczyk, P. M. (1994). “Optimization of repetition spacing in the practice of learning.” https://doi.org/10.55782/ane-1994-1003
42. Pavlik, P. I., & Anderson, J. R. (2008). “Using a model to compute the optimal schedule of practice.” *Psychonomic Bulletin & Review*. https://doi.org/10.1037/1076-898X.14.2.101
43. Settles, P., & Meeder, D. (2016). “A trainable model for personalized learning.” *ACL*. https://doi.org/10.18653/v1/P16-1174
44. Reddy, S., Labutov, I., Banerjee, S., & Joachims, T. (2016). “Unbounded human learning: Optimal scheduling for spaced repetition.” https://doi.org/10.1145/2939672.2939850
45. Ye, J., Su, J.-Y., & Cao, Y. (2022). “A stochastic shortest path algorithm for optimizing spaced repetition scheduling.” https://doi.org/10.1145/3534678.3539081
46. Su, J.-Y., Ye, J., Nie, L.-Q., Cao, Y., & Chen, Y.-Y. (2023). “Optimizing spaced repetition schedule by capturing the dynamics of memory.” *IEEE TKDE*. https://doi.org/10.1109/TKDE.2023.3251721
47. Tabibian, M., et al. (2019). “Optimizing spaced repetition learning in a large-scale learning platform.” *PNAS*. https://doi.org/10.1073/pnas.1815156116
48. Upadhyay, K., et al. (2021). “Leveraging machine learning to learn from human feedback: Intelligent item sequencing.” *Nature Human Behaviour*. https://doi.org/10.1038/s41539-021-00105-8
49. Anki manual and scheduler source. https://docs.ankiweb.net/deck-options.html and https://github.com/ankitects/anki/tree/main/rslib/src/scheduler
50. `fsrs-rs` source, including FSRS-6 and FSRS-7. https://github.com/open-spaced-repetition/fsrs-rs
51. Awesome FSRS algorithm reference. https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
52. SRS benchmark. https://github.com/open-spaced-repetition/srs-benchmark
53. HLR reference implementation. https://github.com/duolingo/halflife-regression

## 15. Final recommendation

For Hifz as it stands:

1. Keep atomic, retrieval-first cards with typed answers or self-grading.
2. Keep revealing the answer and explanatory feedback only after an attempt.
3. Keep the four grades and FSRS-6 at 0.90 target retention. Expose retention as a setting before tuning it per student.
4. Keep 10 new cards a day and due reviews first. Raise the new limit only after the workload stays stable.
5. Keep the append-only review history so a scheduler migration never loses the first-attempt record.
6. Fix the failing checks before adding learning features: 10 failing tests on 2026-12-23, and the learning-card audit is not idempotent.
7. Add category-balanced interleaving only after learners can recognize each problem type.
8. Treat streaks, goals and sleep reminders as support, not as the learning engine. The streak already ships as a quiet record.
9. Keep exporting data. The JSON store is one file, and a backup is the difference between an incident and a loss.

This order keeps the evidence-backed core and spends new effort on the parts that are still weak.
