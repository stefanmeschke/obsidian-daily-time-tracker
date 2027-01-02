# Daily Time Tracker

An [Obsidian](https://obsidian.md) plugin to track work time in the daily note. It needs Obsidian 1.16.2 or later.

## Features

- **Activities:** add, rename and remove the activities to book time on in **Settings → Daily Time Tracker**. Removing an activity only hides it: entries keep its name, and adding the name again restores it.
- **Panel:** select the clock icon in the ribbon, or run the **Daily Time Tracker: Open panel** command, to open the panel in the right sidebar.
    - Select an activity to start it. Only one entry runs at a time, so starting another activity ends the running one. Select **Stop** to end it. An entry that would start and end in the same minute is discarded.
    - The panel shows today's entries and their total. Use the day picker to look at another day.
    - Add, change and delete the entries of the shown day. An end of 00:00 means the end of the day. The panel rejects an end before the start, an overlap with another entry (the running one included) and a running entry that starts in the future.
- **Weekly time:** give an activity a weekly time in **Settings → Daily Time Tracker** with the target icon in its row. It is a rough personal indicator, not an accounting record, and there is no overall target across activities.
    - The kind is a **target** to reach or a **limit** not to exceed.
    - The spread is **summed up per week**, or **distributed over weekdays**, which splits the hours into equal shares of the chosen days. Empty hours remove the weekly time. A change applies to past weeks too.
    - The panel shows for each such activity the week of the shown day, for a distributed time also that day, and marks a limit as exceeded.
    - A distributed activity can be marked free on one of its weekdays with **Mark free**. Its share of that day is dropped, not moved to other days. **Set free period** marks or unmarks all distributed activities for up to 366 days. Week-only times cannot be reduced.
    - Targets have a balance of finished time minus target. A distributed one counts from Monday four weeks ago up to yesterday, a week-only one the last 4 completed weeks. Days or weeks before the first one with an entry or a free mark do not count. Limits have no balance. If a note of the period cannot be read, the panel says so.
- **Commands:** run them from the command palette, bind hotkeys or add them to the mobile toolbar. They are always listed and show a notice when there is nothing to do.
    - **Daily Time Tracker: Start tracking** starts the only activity, or lets you pick one if there are several. Starting the running activity changes nothing. Starting another one ends the running entry, as in the panel.
    - **Daily Time Tracker: Stop tracking** ends the running entry.
    - **Daily Time Tracker: Toggle free day** asks for a distributed activity and a date, today at first, and marks it free or removes the mark.
    - **Daily Time Tracker: Set free period** marks or unmarks all distributed activities for a period.
- **API:** scripts and other plugins can read tracked time and control tracking, for example to draw Mermaid diagrams in a daily or weekly note with Dataview. See [docs/api.md](docs/api.md).
- **No background work:** the panel has no ticking timer. It only shows the start of the running entry and redraws when entries or activities change, or when you return to it on a new day.

## Daily notes

Entries are stored in the `time-entries` property of the daily note of the day they start on:

```yaml
time-entries:
  - activity: 3f2a9c1e-5b7d-4c1a-9a53-0d6f1b2c8e44
    start: 2026-12-30T09:00+01:00
    end: 2026-12-30T17:00+01:00
```

- `activity` is the id of the activity, so renaming an activity does not touch old notes. The ids are in the plugin's `data.json`. The running entry has no `end`.
- Times are local, to the minute, with the UTC offset, so durations are right across daylight saving changes.
- A running entry that you stop on a later day is split at midnight into one entry per day.
- Items the plugin cannot read are left as they are and not counted.
- The plugin saves the note's properties through Obsidian, which writes them again: values stay the same, but comments and quoting in the frontmatter are lost, and the text below it is unchanged.
- The Properties view does not support lists of objects: change entries in the panel or in source mode.

The plugin finds daily notes by the folder and date format of the core **Daily notes** plugin (its defaults if unset). If a note is missing when the plugin has to write to it, it creates the note, and its folders, from the configured template. The template can use `{{title}}`, `{{date}}` and `{{time}}`, each with an optional format such as `{{date:DD.MM.YYYY}}`. Templater syntax is not processed. Viewing a day without a note never creates one.

Free activities are stored as a list of activity ids in the `activities-off` property of the day's daily note, next to the entries. A `day-off` property of earlier versions is ignored.

## Migrations

**Settings → Daily Time Tracker → Migrations** updates data of earlier versions. Nothing changes on its own: select **Dry run** to see the affected notes, then **Apply**. Back up your vault first, as there is no undo. A migration can be applied successfully only once.

- **Remove the day-off property:** removes `day-off` from daily notes. With exactly one activity, each day off becomes a free day of it; otherwise it is dropped.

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
