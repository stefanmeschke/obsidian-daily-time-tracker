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

Without mise, install Node.js 24 (and, on Linux, Obsidian as `obsidian` on your `PATH`), run `npm install`, and run `npm install -g @fission-ai/openspec@2.5.0`. The tasks below still need mise; without it, run the commands listed in `mise.toml` with `node_modules/.bin` on your `PATH`.

When you change the OpenSpec version in `mise.toml`, run `openspec update` and commit the regenerated skills.

The OpenSpec skills for AI coding agents are committed in `.agents/skills/`. You do not need to run `openspec init`.

## Tasks

[`mise.toml`](mise.toml) is the only place that defines how to run things, locally and in CI. `mise tasks` lists them all. Add a task there instead of an npm script; the `version` script in `package.json` stays because `npm version` calls it.

| Task | What it does |
| --- | --- |
| `mise run dev` | Rebuild `main.js` on change |
| `mise run build` | Type check and build |
| `mise run lint` | Lint; warnings fail too |
| `mise run lint:selftest` | Check that the linters still report known violations |
| `mise run test`, `test:unit`, `test:integration` | Tests |
| `mise run check` | Everything CI runs |
| `mise run release:local` | Install into your vault |
| `mise run release:check` | Check versions and release files |
| `mise run release:tag patch` | Bump, commit and tag a version |

## Try it in your vault

1. `cp .env.example .env` and set `OBSIDIAN_VAULT_PATH` to the folder that contains `.obsidian`. Git ignores `.env`.
2. `mise run release:local` builds and copies `main.js`, `manifest.json` and `styles.css` to `.obsidian/plugins/daily-time-tracker/`. The plugin's `data.json` stays as it is.
3. The first time, enable **Daily Time Tracker** in **Settings → Community plugins**. After later installs, disable and enable it again, or restart Obsidian.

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

`mise run lint` runs [Oxlint](https://oxc.rs/docs/guide/usage/linter) on `src/`, with the rules of `eslint-plugin-obsidianmd` that need no type information. ESLint checks only `manifest.json` and `LICENSE`, which Oxlint cannot parse. Oxlint's JS plugins are alpha, so `oxlint` and `eslint-plugin-obsidianmd` are pinned to exact versions.

These checks do not run, so violations may only surface in Obsidian's plugin review:

- Rules that need type information: `obsidianmd/no-await-chainable`, `no-misused-promises`, `no-plugin-as-component`, `no-unsupported-api`, `no-view-references-in-plugin`, `prefer-create-el`, `prefer-file-manager-trash-file` and `prefer-instanceof`.
- The other rules of the plugin's ESLint `recommended` config, such as the type-checked `typescript-eslint`, `no-unsanitized`, `@microsoft/sdl`, restricted globals and imports, and the `package.json` dependency check.

## Tests

`mise run test` builds the plugin and runs [Vitest](https://vitest.dev/):

| Files | Content |
| --- | --- |
| `*.test.ts` | Unit tests, only for algorithms and business logic. The modules they test must not import `obsidian` at runtime. |
| `tests/*.integration.test.ts` | Integration and end-to-end tests in a real Obsidian, with [`obsidian-integration-testing`](https://mnaoumov.dev/obsidian-integration-testing/) |

Every spec scenario about plugin behavior has an automated test. Tooling and CI scenarios are verified by the build and CI.

The integration tests run against `minAppVersion` from `manifest.json` only, neither older nor newer versions. On Linux, mise installs that Obsidian; on macOS the tests download it on the first run. To move to a new Obsidian, change the version in both `mise.toml` and `manifest.json`, and add it to `versions.json`.

The tests use an isolated, hidden Obsidian with a temporary vault, so your Obsidian and vaults stay untouched.

### When a test fails

`dist/integration-test-failures/` holds a screenshot, the DOM, console messages, errors, notices and the plugin's state of each failed test. CI uploads it as the `test-failures-<attempt>` artifact of the run: `gh run download <run-id>`.

Obsidian writes its list of enabled plugins up to a second late. Restart the app with `restartApp()` from `tests/plugin.ts`, which saves the list first.

A callback passed to `evalInObsidian` runs inside Obsidian: it must be self-contained, and its input and result must be JSON-serializable. End-to-end tests drive the UI with the package's input helpers.

```bash
mise run test               # everything
mise run test:unit          # unit tests only
mise run test:integration
```

## Pull requests and CI

Only collaborators can open pull requests. `main` changes only through a pull request whose `ci` check passed. Run the same checks first:

```bash
mise run check
```

The **Continuous integration** workflow (`ci.yml`) runs them on every pull request and on every push to `main`, and the release workflow reuses it.

Dependabot pull requests, major updates included, merge automatically once `ci` passes; red ones stay open. Versions are proposed 7 days after their release. `obsidian` and `@types/node` majors are not proposed: raise them together with `minAppVersion` and the Node.js version. Merges by the auto-merge do not run CI on `main`.
