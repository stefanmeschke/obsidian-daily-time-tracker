# Design

## Context

`book-time` and `work-balance` provide the data and operations. Obsidian has no formal plugin API registry; the convention is a property on the plugin instance.

## Goals / Non-Goals

**Goals:** a small facade over existing modules, no work until called. **Non-Goals:** entry editing, events, a global variable.

## Decisions

### Surface

```ts
version: 1
getActivities(): Activity[]
getDays(from: string, to: string): Promise<Day[]>
getRunning(): Promise<Entry | null>
getBalance(): Promise<number>
start(idOrName: string): Promise<void>
stop(): Promise<void>
setDayOff(date: string, off: boolean): Promise<void>
```

Plain objects with minutes as numbers and times as ISO strings, so scripts need no library. Reads are async so the implementation can change without breaking callers. `version` increases only on breaking changes.

### Note names

Examples take the date or week from `dv.current().file.name`. The API stays independent of how notes are named.

### Testing the examples

An integration test extracts the code blocks from `docs/api.md`, runs them with a minimal `dv` stub and parses the output with Obsidian's Mermaid. This avoids installing Dataview in tests.

## Risks / Trade-offs

- Any script or plugin in the vault can start and stop tracking → no worse than editing notes, which they can already do.
- Dataview does not refresh on a settings change → reopening the note updates the diagram.
- A long range reads many notes → only on request.
