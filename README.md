# Daily Time Tracker

An [Obsidian](https://obsidian.md) plugin to track work time in the daily note. It needs Obsidian 1.16.2 or later, and time tracking itself is not available yet.

## Features

- **Activities:** add, rename and remove the activities to book time on in **Settings → Daily Time Tracker**.
- **Panel:** select the clock icon in the ribbon, or run the **Daily Time Tracker: Open panel** command, to open the panel in the right sidebar. It only shows a placeholder for now.

## Development

1. Install the tools as described in [CONTRIBUTING.md](CONTRIBUTING.md#setup), then run `mise deps`.
2. Run `mise run dev` to rebuild `main.js` when a source file changes.
3. Reload Obsidian and enable the plugin in **Settings → Community plugins**.

Every command is a mise task: `mise tasks` lists them. To try the plugin in your own vault, run `mise run release:local` (see [CONTRIBUTING.md](CONTRIBUTING.md#try-it-in-your-vault)).

## Manual installation

Copy `main.js`, `manifest.json` and `styles.css` to `<Vault>/.obsidian/plugins/daily-time-tracker/`.

## Releasing new releases

This repository includes a GitHub Actions workflow, [`.github/workflows/release.yml`](.github/workflows/release.yml), that runs the full CI, builds your plugin and drafts a release whenever you push a tag.

- If your new release needs a newer version of Obsidian, update `minAppVersion` in `manifest.json` first.
- On a new branch, run `mise run release:tag patch` (or `minor`, `major`). This bumps the version in `package.json` and `manifest.json`, and adds the new version to `versions.json` so older versions of Obsidian can download a compatible older version of your plugin.
- It also commits these changes and tags the commit with the new version, such as `1.0.1`, so you don't need to create the tag yourself. The tag has no `v` prefix, because `.npmrc` sets `tag-version-prefix=""`.
- `main` only accepts pull requests: push the commit on a branch, merge it with a merge commit, then push the tag, for example `git push origin 1.0.1`.
- The workflow then builds `main.js`, creates a [build provenance attestation](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations/using-artifact-attestations-to-establish-provenance-for-builds) for `main.js` and `styles.css` (if present), and creates a draft GitHub release with `manifest.json`, `main.js` and `styles.css` attached.
- Open the draft on your repo's Releases page, add release notes, and publish it.

Users can check that a release file was built by your workflow from your repository with `gh attestation verify main.js --repo <owner>/<repo>`. Artifact attestations are available for public repositories.

If you do not use GitHub Actions, you can release by hand instead:

- Update the version in `manifest.json` and add it to `versions.json` (or run `mise run release:tag` as above).
- Run `mise run build`.
- Create a new GitHub release using your new version number as the "Tag version". Use the exact version number, don't include a prefix `v`.
- Upload the files `manifest.json`, `main.js`, `styles.css` as binary attachments. Note: The manifest.json file must be in two places, first the root path of your repository and also in the release.
- Publish the release.

## Spec-driven development with OpenSpec

This project uses [OpenSpec](https://openspec.dev/) to agree on changes before they are implemented. See [CONTRIBUTING.md](CONTRIBUTING.md) for the setup and workflow.
