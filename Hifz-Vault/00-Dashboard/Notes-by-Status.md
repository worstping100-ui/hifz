---
title: "Notes by Status"
status: documented
tags: [dashboard, dataview]
created: 2026-11-29
updated: 2026-12-23
---
Dataview tables that group every vault note by its verification status.
`documented` means the claims were read in source; `partial` means a marked gap remains, recorded in [[Open-Questions]].

## Status counts

```dataview
TABLE length(rows) AS "Notes"
FROM "Hifz-Vault"
WHERE status
GROUP BY status
SORT status ASC
```

## Documented

```dataview
TABLE file.folder AS "Area", tags AS "Tags", updated AS "Updated"
FROM "Hifz-Vault"
WHERE status = "documented"
SORT file.folder ASC, file.name ASC
```

## Not fully documented

Covers `partial` and any older note that still carries a placeholder status.

```dataview
TABLE status AS "Status", file.folder AS "Area", updated AS "Updated"
FROM "Hifz-Vault"
WHERE status AND status != "documented"
SORT file.folder ASC, file.name ASC
```

> [!note] Dataview plugin required
> If these render as code blocks, install Dataview. See [[Obsidian-Recommendations]].

## Related
- [[Home]]
- [[TODOs]]
- [[Recent-Changes]]
- [[Open-Questions]]
