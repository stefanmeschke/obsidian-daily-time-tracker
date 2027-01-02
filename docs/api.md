# Plugin API

Scripts and other plugins can read tracked time and control tracking through the API of the plugin. It is available while **Daily Time Tracker** is enabled:

```js
const api = app.plugins.plugins['daily-time-tracker'].api;
```

Everything the API returns is a new plain object, so changing it changes nothing in the plugin or in your notes. Times are local time with the UTC offset as text (`2026-06-15T09:00+02:00`, to the minute), durations are minutes as numbers and dates are `YYYY-MM-DD`. The API checks its arguments and fails with a message that names the problem.

The API is stable: `version` increases only when a change breaks existing callers. New members and fields can appear without a new version, so ignore fields you do not know.

## Reading

| Member | Returns |
| --- | --- |
| `version` | `1` |
| `getActivities()` | An array of `{ id, name, removed, weekly }`, in the order of the settings. `removed` is `true` for a removed activity, which old entries still refer to. `weekly` is `null` or `{ minutes, kind, spread, weekdays }`: `kind` is `target` or `limit`, `spread` is `week` or `distributed`, and `weekdays` (Monday is 1) is empty unless distributed. |
| `getDays(from, to)` | A promise of one `Day` per date from `from` to `to`, both included, in order. At most 366 days. It fails if a date is not a real `YYYY-MM-DD` date, if `to` is before `from` or if the range is longer. It never creates or changes a note. |
| `getRunning()` | A promise of the running `Entry`, or `null`. |
| `getBalance()` | A promise of one `{ activityId, activityName, minutes }` per activity with a target that is not removed, in whole minutes as the panel shows it. See the README for what it counts. |

A `Day` is `{ date, entries, workedMinutes, shares, unreadable }`:

- `entries` are the entries that start on the day, in order of their start.
- `workedMinutes` counts finished entries only.
- `shares` has one `{ activityId, minutes, free }` per distributed activity that is not removed. `minutes` is the share of the day: 0 if the activity is free or the weekday is not selected. It can have a fraction.
- `unreadable` is the number of items in the note's `time-entries` that could not be read. They are in neither `entries` nor `workedMinutes`, so a day with `unreadable` above 0 may show too little.
- A day without a note has no entries and no free activities.

An `Entry` is `{ activityId, activityName, start, end, minutes }`:

- `activityName` is `"Unknown activity"` if the id is not in the activity list.
- `end` is `null` and `minutes` is 0 while the entry runs.

## Controlling

| Member | Does |
| --- | --- |
| `start(idOrName)` | Starts the activity with this id or, if no id matches, this name (case is ignored), like the panel: it ends the running entry. Nothing changes if that activity is already running. It fails for an activity that does not exist or was removed. |
| `stop()` | Ends the running entry. Nothing changes if none runs. |
| `setFree(date, idOrName, free)` | Marks a distributed activity as free on one of its weekdays (`true`), which creates the daily note if it is missing, or removes the mark (`false`). It fails for other activities and weekdays. |

There is no way to create, change or delete single entries. Use the panel for that.

## Examples

Both examples need the Dataview plugin with JavaScript queries enabled, and draw the diagram with Mermaid. They take the date from the name of the note, so they assume that your daily notes are named `YYYY-MM-DD` and your weekly notes `YYYY-Www`, for example `2026-W25`. The week example needs a Mermaid with `xychart-beta`, which Obsidian 1.16.2 has. The API is missing (`undefined`) until the plugin has loaded, so the examples check for it. Dataview does not redraw when your tracking changes: reopen the note to update the diagram.

### Day

Put this in a daily note. It draws the finished entries of the day as a timeline.

````markdown
```dataviewjs
const api = app.plugins.plugins['daily-time-tracker']?.api;
if (!api) {
	return dv.paragraph('Daily Time Tracker is not enabled.');
}
const date = dv.current().file.name;
const [day] = await api.getDays(date, date);
const tasks = day.entries
	.filter((entry) => entry.end !== null)
	.map((entry) => {
		const name = entry.activityName.replace(/[:#;,%]/g, ' ').trim() || 'Activity';
		const start = entry.start.slice(0, 16).replace('T', ' ');
		const end = entry.end.slice(0, 16).replace('T', ' ');
		return `\t${name} :${start}, ${end}`;
	});
if (tasks.length === 0) {
	dv.paragraph('No finished entries.');
} else {
	dv.paragraph(
		[
			'```mermaid',
			'gantt',
			`\ttitle ${date}`,
			'\tdateFormat YYYY-MM-DD HH:mm',
			'\taxisFormat %H:%M',
			...tasks,
			'```',
		].join('\n'),
	);
}
```
````

### Week

Put this in a weekly note. It draws the hours worked on each day as bars.

````markdown
```dataviewjs
const api = app.plugins.plugins['daily-time-tracker']?.api;
if (!api) {
	return dv.paragraph('Daily Time Tracker is not enabled.');
}
const name = dv.current().file.name;
const match = name.match(/^(\d{4})-W(\d\d)$/);
if (!match) {
	return dv.paragraph('The note name must look like 2026-W25.');
}
const [year, week] = match.slice(1).map(Number);
const dayMs = 24 * 60 * 60 * 1000;
const january4 = new Date(Date.UTC(year, 0, 4));
const monday = new Date(
	january4.getTime() + ((week - 1) * 7 - ((january4.getUTCDay() + 6) % 7)) * dayMs,
);
const isoDate = (time) => new Date(time).toISOString().slice(0, 10);
const days = await api.getDays(
	isoDate(monday.getTime()),
	isoDate(monday.getTime() + 6 * dayMs),
);
const hours = (minutes) => (minutes / 60).toFixed(1);
const worked = days.map((day) => hours(day.workedMinutes));
const top = Math.max(1, Math.ceil(Math.max(...worked)));
dv.paragraph(
	[
		'```mermaid',
		'xychart-beta',
		`\ttitle "${name}"`,
		'\tx-axis [Mon, Tue, Wed, Thu, Fri, Sat, Sun]',
		`\ty-axis "Hours" 0 --> ${top}`,
		`\tbar [${worked.join(', ')}]`,
		'```',
	].join('\n'),
);
```
````
