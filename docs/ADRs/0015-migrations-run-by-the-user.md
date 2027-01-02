# 0015. Migrations are run by the user

- Status: accepted
- Date: 2027-01-02
- Supersedes: none

## Context

Newer versions leave obsolete data in notes. Rewriting notes without consent is risky.

## Decision

A migration has a stable id, a step that plans the changes and a step that writes one. The settings tab offers a dry run, which only plans, and an apply from its result. Apply plans again and writes nothing if the plan differs. The applied ids and dates are stored in the plugin data once every change succeeded.

## Alternatives considered

- Running on plugin load: changes notes unasked.
- A separate script: not usable on mobile.

## Consequences

- Migrations must be safe to run again on partly migrated data.
- A note synced later can bring old data back.
- There is no undo.
