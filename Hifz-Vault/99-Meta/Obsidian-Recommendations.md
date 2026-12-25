---
title: "Obsidian Recommendations"
status: documented
tags: [meta, obsidian, tooling]
created: 2026-11-29
updated: 2026-12-23
---
Recommended plugins and settings for reading and maintaining this vault.
The Dataview queries in [[Home]], [[Notes-by-Status]], [[TODOs]] and [[Recent-Changes]] need the Dataview plugin installed and enabled.

## Required

| Plugin | Why this vault uses it | Where it matters |
| --- | --- | --- |
| Dataview | Renders the dashboard tables and TODO lists from note frontmatter | [[Home]], [[Notes-by-Status]], [[TODOs]], [[Recent-Changes]] |
| Templater | Fills `created` / `updated` dates from the skeletons | [[Templates]] |

## Strongly useful

| Plugin | Why this vault uses it | Where it matters |
| --- | --- | --- |
| Excalidraw | Sketch the star-stage ladder and study flow by hand next to the Mermaid diagrams | [[Streak-System]], [[SRS-Algorithm]] |
| Kanban | Track documentation backlog and release work by status | [[Roadmap]], [[Release-Checklist]] |

## Setup notes

1. Open the folder you want as the vault. The queries assume the repository root is the vault, so they address the `Hifz-Vault/` folder. If you open `Hifz-Vault/` itself, change `FROM "Hifz-Vault"` to `FROM ""`.
2. Install **Dataview** first; without it the dashboards show raw query blocks.
3. Install **Templater**, point its template folder at `99-Meta`, and map the skeletons in [[Templates]].
4. Excalidraw and Kanban are optional; every diagram in the vault is already Mermaid, so nothing breaks without them.
5. Delete or rename the three empty `Untitled` notes at the vault root before they collect stray content.

> [!note] No vault-specific plugin settings are shipped
> This documentation set is Markdown only. No `.obsidian` configuration files are generated in the vault, so plugin installation is manual.

## Related
- [[Home]]
- [[Templates]]
- [[Contributing-to-this-Vault]]
