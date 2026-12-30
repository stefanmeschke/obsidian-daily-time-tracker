# Contributing

Changes to this plugin are planned with [OpenSpec](https://openspec.dev/) before they are implemented. All content in this repository, including OpenSpec artifacts, is written in English.

Coding and release conventions are described in [AGENTS.md](AGENTS.md).

## Setup

[mise](https://mise.jdx.dev/) installs Node.js, npm, and the OpenSpec CLI in the versions defined in [`mise.toml`](mise.toml). [Install mise](https://mise.jdx.dev/getting-started.html) and activate it in your shell, then run the following in the repository root:

```bash
mise trust
mise install   # tools
mise deps      # npm dependencies
```

`mise deps` runs `npm ci`, so it fails instead of changing `package-lock.json` when that doesn't match `package.json`. To add or update a dependency, use `npm install <package>`.

`mise run` and `mise exec` also install the dependencies automatically when `package.json` or `package-lock.json` changed. `mise deps` is experimental, which `mise.toml` enables for this repository.

Start your AI coding agent from a shell with mise activated, so that it finds `openspec`.

Without mise, install Node.js 24, run `npm install`, and run `npm install -g @fission-ai/openspec@2.5.0`.

When you change the OpenSpec version in `mise.toml`, run `openspec update` and commit the regenerated skills.

The OpenSpec skills for AI coding agents are committed in `.agents/skills/`. You do not need to run `openspec init`.

## Layout

| Path | Content |
| --- | --- |
| `adr/` | Architecture decision records, kept after a change is archived |
| `openspec/schemas/` | Workflow schema: proposal, specs, design, ADR, tasks |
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

CI runs both, plus `openspec validate --all --strict`, on every pull request and on every push to `main`. A branch without a pull request is not checked.
