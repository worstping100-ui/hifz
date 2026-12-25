---
title: "Recent Changes"
status: documented
tags: [dashboard, dataview]
created: 2026-11-29
updated: 2026-12-23
---
Chronological view of vault notes by their `updated` frontmatter field.
This tracks documentation edits, not application releases; see [[Changelog]] for product history.

## Last 25 updated notes

```dataview
TABLE file.folder AS "Area", status AS "Status", updated AS "Updated"
FROM "Hifz-Vault"
WHERE updated
SORT updated DESC
LIMIT 25
```

## Notes updated today

```dataview
LIST
FROM "Hifz-Vault"
WHERE updated = date(today)
SORT file.name ASC
```

## Recently changed by area

```dataview
TABLE max(updated) AS "Last update", length(rows) AS "Notes"
FROM "Hifz-Vault"
WHERE updated
GROUP BY file.folder
SORT max(updated) DESC
```

> [!note] Date source
> Dates come from YAML frontmatter, not filesystem timestamps. Bump `updated` whenever you change a note.

## Related
- [[Notes-by-Status]]
- [[Home]]
- [[Changelog]]
