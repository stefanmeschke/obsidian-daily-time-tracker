# Contributing

Changes to this plugin are planned with [OpenSpec](https://openspec.dev/) before they are implemented. All content in this repository, including OpenSpec artifacts, is written in English.

Coding and release conventions are described in [AGENTS.md](AGENTS.md).

## Setup

[mise](https://mise.jdx.dev/) installs Node.js, npm, and the OpenSpec CLI in the versions defined in [`mise.toml`](mise.toml), plus Obsidian on Linux. [Install mise](https://mise.jdx.dev/getting-started.html) and activate it in your shell, then run the following in the repository root:

```bash
mise trust
mise install   # tools
mise deps      # npm dependencies
```

`mise deps` runs `npm ci`, so it fails instead of changing `package-lock.json` when that doesn't match `package.json`. To add or update a dependency, use `npm install <package>`.

`mise run` and `mise exec` also install the dependencies automatically when `package.json` or `package-lock.json` changed. `mise deps` is experimental, which `mise.toml` enables for this repository.

Start your AI coding agent from a shell with mise activated, so that it finds `openspec`.

Without mise, install Node.js 24 (and, on Linux, Obsidian as `obsidian` on your `PATH`), run `npm install`, and run `npm install -g @fission-ai/openspec@2.5.0`.

When you change the OpenSpec version in `mise.toml`, run `openspec update` and commit the regenerated skills.

The OpenSpec skills for AI coding agents are committed in `.agents/skills/`. You do not need to run `openspec init`.

## Layout

| Path | Content |
| --- | --- |
| `docs/ADRs/` | Architecture decision records, written during implementation |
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

## Lint

`npm run lint` runs [Oxlint](https://oxc.rs/docs/guide/usage/linter) on `src/`, with the rules of `eslint-plugin-obsidianmd` that need no type information. ESLint checks only `manifest.json` and `LICENSE`, which Oxlint cannot parse. Oxlint's JS plugins are alpha, so `oxlint` and `eslint-plugin-obsidianmd` are pinned to exact versions.

These checks do not run, so violations may only surface in Obsidian's plugin review:

- Rules that need type information: `obsidianmd/no-await-chainable`, `no-misused-promises`, `no-plugin-as-component`, `no-unsupported-api`, `no-view-references-in-plugin`, `prefer-create-el`, `prefer-file-manager-trash-file` and `prefer-instanceof`.
- The other rules of the plugin's ESLint `recommended` config, such as the type-checked `typescript-eslint`, `no-unsanitized`, `@microsoft/sdl`, restricted globals and imports, and the `package.json` dependency check.

## Tests

`npm test` builds the plugin and runs [Vitest](https://vitest.dev/):

| Files | Content |
| --- | --- |
| `*.test.ts` | Unit tests, only for algorithms and business logic. The modules they test must not import `obsidian` at runtime. |
| `tests/*.integration.test.ts` | Integration and end-to-end tests in a real Obsidian, with [`obsidian-integration-testing`](https://mnaoumov.dev/obsidian-integration-testing/) |

Every spec scenario about plugin behavior has an automated test. Tooling and CI scenarios are verified by the build and CI.

The integration tests run against `minAppVersion` from `manifest.json` only, neither older nor newer versions. On Linux, mise installs that Obsidian; on macOS the tests download it on the first run. To move to a new Obsidian, change the version in both `mise.toml` and `manifest.json`, and add it to `versions.json`.

The tests use an isolated, hidden Obsidian with a temporary vault, so your Obsidian and vaults stay untouched.

A callback passed to `evalInObsidian` runs inside Obsidian: it must be self-contained, and its input and result must be JSON-serializable. End-to-end tests drive the UI with the package's input helpers.

```bash
npm test                                                   # everything
npm run build && npx vitest run --project unit             # unit tests only
npm run build && npx vitest run --project integration
```

## Before you open a pull request

```bash
npm run build
npm run lint
npm test
```

CI runs all three, plus `openspec validate --all --strict`, on every pull request and on every push to `main`. A branch without a pull request is not checked.
