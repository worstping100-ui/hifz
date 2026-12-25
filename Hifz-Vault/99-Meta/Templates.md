---
title: "Templates"
status: documented
tags: [meta, templates]
created: 2026-11-29
updated: 2026-12-23
---
Ready-to-copy skeletons for the five note types used in this vault.
Copy one, keep the frontmatter shape, and replace every bracketed field with facts observed in the source. Set `status: documented` only after every claim is verified.

## Feature template

```markdown
---
title: "<Feature name>"
status: partial
tags: [<area>]
created: YYYY-MM-DD
updated: YYYY-MM-DD
---

<One sentence: what the feature does for the learner.>
<One sentence: where in the app it lives (screen/file).>

## User-facing behaviour
- ...

## Implementation
- Code path: `path/to/file.js` (`symbolName`)
- Data touched: ...

## Edge cases
- ...

## Evidence and gaps
- Verified in: `file.js`, `app.html`
- TODO: not implemented / unknown - ...

## Related
- [[Home]]
```

## ADR template

```markdown
---
title: "ADR-00NN: <Decision title>"
status: documented
tags: [decision, architecture]
created: YYYY-MM-DD
updated: YYYY-MM-DD
---

<The decision, stated in one line.>
<The context that forced the decision, in one line.>

## Context
- ...

## Decision
- ...

## Consequences
- Positive: ...
- Negative: ...

## Alternatives considered
- ... (mark `TODO: not implemented / unknown` if not evidenced)

## Related
- [[ADR-0001-Vanilla-Frontend-and-No-Build-Step]]
- [[Home]]
```

## Bug template

```markdown
---
title: "BUG-NNN: <Short title>"
status: partial
tags: [bug, quality]
created: YYYY-MM-DD
updated: YYYY-MM-DD
---

<Observed behaviour, in one line.>
<Expected behaviour, in one line.>

## Reproduction
1. ...

## Evidence
- Code path: `path/to/file.js` (`symbolName`)
- Console or network detail: ...

## Impact
- ...

## Related
- [[Known-Bugs]]
```

## Table (database collection) template

````markdown
---
title: "<Collection name>"
status: documented
tags: [database]
created: YYYY-MM-DD
updated: YYYY-MM-DD
---

<What one row represents, in one line.>
<Where the collection is read and written, in one line.>

## Fields
| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |

## Indexes and lookups
- ...

## Relations
- ...

## Example row
```json
{}
```

## Related
- [[Schema-Overview]]
- [[ERD]]
````

## Screen template

```markdown
---
title: "<Screen name>"
status: partial
tags: [design]
created: YYYY-MM-DD
updated: YYYY-MM-DD
---

<What the learner sees, in one line.>
<What the learner can do there, in one line.>

## Layout
- ...

## Elements and labels
| Element | Label | Action |
| --- | --- | --- |

## States
- Empty: ...
- Loading: ...
- Error: ...

## Accessibility and RTL
- ...

## Related
- [[Home]]
```

> [!tip] Templater
> These are plain Markdown skeletons. If you want automatic frontmatter dates, store them as Templater templates. See [[Obsidian-Recommendations]].

## Related
- [[Contributing-to-this-Vault]]
- [[Naming-Conventions]]
- [[Home]]
