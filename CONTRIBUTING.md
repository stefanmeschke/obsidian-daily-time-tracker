# Contributing

Changes to this plugin are planned with [OpenSpec](https://openspec.dev/) before they are implemented. All content in this repository, including OpenSpec artifacts, is written in English.

Coding and release conventions are described in [AGENTS.md](AGENTS.md).

## Setup

You need Node.js 22.20.0 or later.

```bash
npm install
npm install -g @fission-ai/openspec@latest
```

The OpenSpec skills for AI coding agents are committed in `.agents/skills/`, which [opencode](https://opencode.ai/) and pi both read. You do not need to run `openspec init`.

## Layout

| Path | Content |
| --- | --- |
| `openspec/config.yaml` | Project context given to the agent when it writes artifacts |
| `openspec/specs/` | Specifications of the current behavior |
| `openspec/changes/<name>/` | Proposed changes: `proposal.md`, `specs/`, `design.md`, `tasks.md` |
| `openspec/changes/archive/` | Completed changes |

## Workflow

Ask your agent to use the matching skill:

1. **Explore** (optional, `openspec-explore`): think through an idea or problem.
2. **Propose** (`openspec-propose`): create the change and its artifacts. Review them before any code is written.
3. **Apply** (`openspec-apply-change`): implement the tasks.
4. **Archive** (`openspec-archive-change`): archive the finished change and update the specs.

Use `openspec-update-change` to revise the artifacts of a change, and `openspec-sync-specs` to update the specs without archiving.

Useful commands:

```bash
openspec list                # active changes
openspec show <name>         # details of a change or spec
openspec validate --all      # check changes and specs
```

## Before you open a pull request

```bash
npm run build
npm run lint
```
