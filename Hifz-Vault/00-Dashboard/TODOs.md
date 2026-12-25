---
title: "TODOs"
status: documented
tags: [dashboard, dataview, todo]
created: 2026-11-29
updated: 2026-12-23
---
Every unresolved marker in the vault, gathered in one place.
Use the exact string `TODO: not implemented / unknown` in note bodies so these queries can find it.

## Explicit TODO markers in note bodies

```dataview
LIST
FROM "Hifz-Vault"
WHERE contains(file.content, "TODO: not implemented / unknown")
SORT file.name ASC
```

## Notes with a placeholder status

```dataview
TABLE file.folder AS "Area", status AS "Status", updated AS "Updated"
FROM "Hifz-Vault"
WHERE status AND status != "documented" AND status != "partial"
SORT file.folder ASC, file.name ASC
```

## Open questions raised during documentation

The running list lives in [[Open-Questions]]. Resolve a row there; once the note no longer contains the marker, it drops out of the query above.

> [!warning] Missing facts are not guesses
> A TODO here means the source did not contain the thing, not that the feature is planned. Resolve it in source, then update the note and [[Open-Questions]].

## Related
- [[Open-Questions]]
- [[Notes-by-Status]]
- [[Home]]
