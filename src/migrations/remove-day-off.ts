import { type App, parseYaml } from 'obsidian';
import { activeActivities, type Activity } from '../activities';
import { DailyNotes } from '../daily-notes';
import type { Change, Migration } from './migration';

const DAY_OFF = 'day-off';
const FREE = 'activities-off';

/**
 * Removes the `day-off` property of earlier versions from daily notes. With
 * exactly one activity, a day off becomes a free mark of that activity.
 */
export function removeDayOff(
	app: App,
	activities: () => readonly Activity[],
): Migration {
	const notes = new DailyNotes(app);

	const onlyActivity = () => {
		const [first, ...others] = activeActivities(activities());
		return others.length === 0 ? first : undefined;
	};

	/** What the note says, or `null` if it has no `day-off`. */
	const read = (text: string) => {
		const block = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
		if (!block) {
			return null;
		}
		let properties: Record<string, unknown> | null;
		try {
			properties = parseYaml(block) as Record<string, unknown> | null;
		} catch {
			// it may hold the property, so it has to be reported
			return /^day-off\s*:/m.test(block) ? 'unreadable' : null;
		}
		return properties && DAY_OFF in properties ? properties : null;
	};

	return {
		id: 'remove-day-off',
		name: 'Remove the day-off property',
		description:
			'Removes day-off from daily notes. With exactly one activity, each day off becomes a free day of it.',

		async plan() {
			const activity = onlyActivity();
			const changes: Change[] = [];
			const files = (await notes.all()).sort((a, b) =>
				a.path.localeCompare(b.path),
			);
			for (const file of files) {
				const properties = read(await app.vault.cachedRead(file));
				if (properties === null) {
					continue;
				}
				let summary = 'Remove day-off';
				if (properties === 'unreadable') {
					summary = 'Cannot be read';
				} else if (activity && properties[DAY_OFF] === true) {
					summary = `Remove day-off and mark ${activity.name} free`;
				}
				changes.push({ path: file.path, summary });
			}
			return changes;
		},

		async write({ path }: Change) {
			const file = app.vault.getFileByPath(path);
			if (!file) {
				throw new Error('The note is gone.');
			}
			const activity = onlyActivity();
			await app.fileManager.processFrontMatter(
				file,
				(frontmatter: Record<string, unknown>) => {
					if (activity && frontmatter[DAY_OFF] === true) {
						const value = frontmatter[FREE] ?? [];
						if (!Array.isArray(value)) {
							throw new Error(`${FREE} is not a list.`);
						}
						const list = value as unknown[];
						frontmatter[FREE] = list.includes(activity.id)
							? list
							: [...list, activity.id];
					}
					delete frontmatter[DAY_OFF];
				},
			);
		},
	};
}
