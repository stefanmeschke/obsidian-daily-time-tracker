# Daily Time Tracker

An [Obsidian](https://obsidian.md) plugin to track work time in the daily note. It needs Obsidian 1.16.2 or later, and time tracking itself is not available yet.

## Features

- **Activities:** add, rename and remove the activities to book time on in **Settings → Daily Time Tracker**.
- **Panel:** select the clock icon in the ribbon, or run the **Daily Time Tracker: Open panel** command, to open the panel in the right sidebar. It only shows a placeholder for now.

## Development

1. Install the tools as described in [CONTRIBUTING.md](CONTRIBUTING.md#setup), then run `mise deps`.
2. Run `npm run dev` to rebuild `main.js` when a source file changes.
3. Reload Obsidian and enable the plugin in **Settings → Community plugins**.

`npm run build` type checks and builds for production, `npm run lint` lints, and `npm test` runs the tests in a real Obsidian.

## Manual installation

Copy `main.js`, `manifest.json` and `styles.css` to `<Vault>/.obsidian/plugins/daily-time-tracker/`.

## Releasing new releases

This repository includes a GitHub Actions workflow, [`.github/workflows/release.yml`](.github/workflows/release.yml), that builds your plugin and drafts a release whenever you push a tag.

- If your new release needs a newer version of Obsidian, update `minAppVersion` in `manifest.json` first.
- Run `npm version patch`, `npm version minor` or `npm version major`. This bumps the version in `package.json` and `manifest.json`, and adds the new version to `versions.json` so older versions of Obsidian can download a compatible older version of your plugin.
- `npm version` also commits these changes and tags the commit with the new version, such as `1.0.1`, so you don't need to create the tag yourself. The tag has no `v` prefix, because `.npmrc` sets `tag-version-prefix=""`.
- Push the commit and the tag, for example `git push` and then `git push origin 1.0.1`.
- The workflow then builds `main.js`, creates a [build provenance attestation](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations/using-artifact-attestations-to-establish-provenance-for-builds) for `main.js` and `styles.css` (if present), and creates a draft GitHub release with `manifest.json`, `main.js` and `styles.css` attached.
- Open the draft on your repo's Releases page, add release notes, and publish it.

Users can check that a release file was built by your workflow from your repository with `gh attestation verify main.js --repo <owner>/<repo>`. Artifact attestations are available for public repositories.

If you do not use GitHub Actions, you can release by hand instead:

- Update the version in `manifest.json` and add it to `versions.json` (or run `npm version` as above).
- Run `npm run build`.
- Create a new GitHub release using your new version number as the "Tag version". Use the exact version number, don't include a prefix `v`.
- Upload the files `manifest.json`, `main.js`, `styles.css` as binary attachments. Note: The manifest.json file must be in two places, first the root path of your repository and also in the release.
- Publish the release.

## Spec-driven development with OpenSpec

This project uses [OpenSpec](https://openspec.dev/) to agree on changes before they are implemented. See [CONTRIBUTING.md](CONTRIBUTING.md) for the setup and workflow.
