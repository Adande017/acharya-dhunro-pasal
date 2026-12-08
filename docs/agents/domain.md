# Domain Docs

How the engineering skills should consume **Acharya Dhunro Pasal**'s domain documentation when exploring the codebase.

## Before exploring, read these

- **`GLOSSARY.md`** at the repository root — canonical terms for the shop, ordering lifecycle, inventory, arcade rewards, community, and Android auth.
- **`docs/adr/`** — architecture decision records covering security, database invariants, and platform choices.

## Layout

Single-context repository:

```
/
├── AGENTS.md
├── GLOSSARY.md
├── docs/
│   ├── adr/
│   │   └── 0001-server-authoritative-security-and-pkce.md
│   └── agents/
│       ├── domain.md
│       ├── issue-tracker.md
│       └── triage-labels.md
└── src/
```

## Use the glossary's vocabulary

When naming domain concepts in issues, specs, tickets, code, or tests, use the exact terms defined in `GLOSSARY.md`.

## Flag ADR conflicts

If a proposal contradicts an existing ADR in `docs/adr/`, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0001 (server-authoritative security and PKCE), but worth reopening because…_
