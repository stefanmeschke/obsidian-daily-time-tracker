/** Helpers for the integration tests that work with daily notes and the tracker. */
import { evalInObsidian } from 'obsidian-integration-testing';
import type { WeeklyTime } from '../src/balance';
import { type Entry, formatTimestamp } from '../src/entries';
import type DailyTimeTrackerPlugin from '../src/main';
import { pluginId, vaultPath } from './plugin';

/** The plugin instance, as far as the tests use it. */
type Plugin = Pick<DailyTimeTrackerPlugin, 'settings' | 'tracker' | 'saveActivities'> & {
	saveData(data: unknown): Promise<void>;
};

type AppWithPlugins = { plugins: { plugins: Record<string, unknown> } };

export interface DailyNotesConfig {
	folder?: string;
	format?: string;
	template?: string;
}

/** Writes the settings of the core Daily notes plugin. */
export function configureDailyNotes(config: DailyNotesConfig) {
	return evalInObsidian({
		input: { config },
		callback: async ({ app, config }) => {
			await app.vault.adapter.write(
				`${app.vault.configDir}/daily-notes.json`,
				JSON.stringify(config),
			);
		},
		vaultPath: vaultPath(),
	});
}

/** Creates or replaces a note, with its folders. */
export function writeNote(path: string, content: string) {
	return evalInObsidian({
		input: { path, content },
		callback: async ({ app, path, content }) => {
			const folders = path.split('/').slice(0, -1);
			for (let depth = 1; depth <= folders.length; depth++) {
				const folder = folders.slice(0, depth).join('/');
				if (!app.vault.getFolderByPath(folder)) {
					await app.vault.createFolder(folder);
				}
			}
			const file = app.vault.getFileByPath(path);
			if (file) {
				await app.vault.modify(file, content);
			} else {
				await app.vault.create(path, content);
			}
		},
		vaultPath: vaultPath(),
	});
}

/** The text of the note, or `null` if there is none. */
export function readNote(path: string) {
	return evalInObsidian({
		input: { path },
		callback: async ({ app, path }) =>
			(await app.vault.adapter.exists(path))
				? await app.vault.adapter.read(path)
				: null,
		vaultPath: vaultPath(),
	});
}

export function deleteNote(path: string) {
	return evalInObsidian({
		input: { path },
		callback: async ({ app, path }) => {
			const file = app.vault.getFileByPath(path);
			if (file) {
				await app.vault.delete(file);
			}
		},
		vaultPath: vaultPath(),
	});
}

export function vaultFiles() {
	return evalInObsidian({
		callback: ({ app }) => app.vault.getFiles().map((file) => file.path),
		vaultPath: vaultPath(),
	});
}

/** The frontmatter as saved in the note, not as indexed, or `null`. */
export function noteProperties(path: string) {
	return evalInObsidian({
		input: { path },
		callback: async ({ app, path, obsidianModule }) => {
			if (!(await app.vault.adapter.exists(path))) {
				return null;
			}
			const text = await app.vault.adapter.read(path);
			const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1];
			return block
				? (obsidianModule.parseYaml(block) as Record<string, unknown>)
				: {};
		},
		vaultPath: vaultPath(),
	}) as Promise<Record<string, unknown> | null>;
}

/** The `time-entries` of the note as saved. */
export async function noteEntries(path: string) {
	return ((await noteProperties(path))?.['time-entries'] ?? []) as {
		activity?: string;
		start?: string;
		end?: string;
	}[];
}

/** Formats the day like moment does in the app. */
export function formatDay(day: string, format: string) {
	return evalInObsidian({
		input: { day, format },
		callback: ({ day, format }) => {
			const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
			return (
				window as unknown as {
					moment(time: Date): { format(format: string): string };
				}
			)
				.moment(new Date(year, month - 1, date))
				.format(format);
		},
		vaultPath: vaultPath(),
	});
}

/** 8 h on each day from Monday to Friday. */
export const fortyHours: WeeklyTime = {
	hours: 40,
	kind: 'target',
	spread: 'distributed',
	weekdays: [1, 2, 3, 4, 5],
};

/** Replaces the activities and returns their ids by name. */
export function seedActivities(
	...activities: (
		| { name: string; archived?: true; weekly?: WeeklyTime }
		| string
	)[]
) {
	return evalInObsidian({
		input: { pluginId, activities },
		callback: async ({ app, pluginId, activities }) => {
			const plugin = (app as unknown as AppWithPlugins).plugins.plugins[
				pluginId
			] as Plugin;
			const list = activities.map((activity) => ({
				id: window.crypto.randomUUID(),
				...(typeof activity === 'string' ? { name: activity } : activity),
			}));
			await plugin.saveActivities(list);
			return Object.fromEntries(list.map(({ id, name }) => [name, id]));
		},
		vaultPath: vaultPath(),
	}) as Promise<Record<string, string>>;
}

/** Sets where the plugin believes the running entry is. */
export function seedRunningDay(day: string | undefined) {
	return evalInObsidian({
		input: { pluginId, day: day ?? null },
		callback: async ({ app, pluginId, day }) => {
			const plugin = (app as unknown as AppWithPlugins).plugins.plugins[
				pluginId
			] as Plugin;
			const { running: _, ...rest } = plugin.settings;
			plugin.settings = day ? { ...rest, running: { date: day } } : rest;
			await plugin.saveData(plugin.settings);
		},
		vaultPath: vaultPath(),
	});
}

/** The day the plugin believes the running entry is on, from its settings. */
export function runningDay() {
	return evalInObsidian({
		input: { pluginId },
		callback: ({ app, pluginId }) =>
			(
				(app as unknown as AppWithPlugins).plugins.plugins[
					pluginId
				] as Plugin
			).settings.running?.date ?? null,
		vaultPath: vaultPath(),
	});
}

/** The figures that the tracker reads from the notes for today. */
export function readWeekly() {
	return evalInObsidian({
		input: { pluginId },
		callback: ({ app, pluginId }) => {
			const { tracker } = (app as unknown as AppWithPlugins).plugins
				.plugins[pluginId] as Plugin;
			return tracker.readWeekly();
		},
		vaultPath: vaultPath(),
	});
}

export type Outcome<T> = { value: T } | { error: string };

/** Calls a method of the tracker and returns its result or its error message. */
export function track<T = unknown>(
	method:
		| 'start'
		| 'stop'
		| 'locateRunning'
		| 'addEntry'
		| 'updateEntry'
		| 'deleteEntry'
		| 'setFree'
		| 'setFreePeriod',
	...args: unknown[]
) {
	return evalInObsidian({
		input: { pluginId, method, args },
		callback: async ({ app, pluginId, method, args }) => {
			const { tracker } = (app as unknown as AppWithPlugins).plugins
				.plugins[pluginId] as Plugin;
			try {
				const call = tracker[method] as (...args: unknown[]) => unknown;
				return { value: (await call.apply(tracker, args)) ?? null };
			} catch (error) {
				return {
					error: error instanceof Error ? error.message : String(error),
				};
			}
		},
		vaultPath: vaultPath(),
	}) as Promise<Outcome<T>>;
}

/** What the tracker reads for the day, from the index of Obsidian. */
export function readDay(day: string) {
	return evalInObsidian({
		input: { pluginId, day },
		callback: async ({ app, pluginId, day }) => {
			const { tracker } = (app as unknown as AppWithPlugins).plugins
				.plugins[pluginId] as Plugin;
			const { file, entries, unreadable, free } = await tracker.readDay(day);
			return { hasNote: file !== null, entries, unreadable, free };
		},
		vaultPath: vaultPath(),
	});
}

/** Writes the daily note of the day with these entries and free marks, and no other content. */
export function seedDay(
	day: string,
	entries: readonly Entry[],
	{ free = [] }: { free?: readonly string[] } = {},
) {
	const lines = entries.flatMap(({ activity, start, end }) => [
		`  - activity: ${activity}`,
		`    start: ${formatTimestamp(start)}`,
		...(end === undefined ? [] : [`    end: ${formatTimestamp(end)}`]),
	]);
	const off = free.length
		? `activities-off:\n${free.map((id) => `  - ${id}\n`).join('')}`
		: '';
	return writeNote(
		`${day}.md`,
		`---\n${off}time-entries:\n${lines.join('\n')}\n---\n`,
	);
}

/** The clock of the app in the tests that depend on today's date. */
export const frozenNow = Date.parse('2026-06-15T12:00:30+02:00');
export const frozenToday = '2026-06-15';

type FakeableDate = DateConstructor & { realNow?: () => number };

/**
 * Makes `Date.now()` of the app return the time. The plugin reads the time
 * only that way, so today's date cannot change under a running test.
 */
export function freezeClock(time: number) {
	return evalInObsidian({
		input: { time },
		callback: ({ time }) => {
			const date = Date as FakeableDate;
			date.realNow ??= Date.now;
			Date.now = () => time;
		},
		vaultPath: vaultPath(),
	});
}

export function restoreClock() {
	return evalInObsidian({
		callback: () => {
			const date = Date as FakeableDate;
			if (date.realNow) {
				Date.now = date.realNow;
			}
		},
		vaultPath: vaultPath(),
	});
}

/** Calls a member of the plugin's API and returns its result or its error message. */
export function callApi<T = unknown>(method: string, ...args: unknown[]) {
	return evalInObsidian({
		input: { pluginId, method, args },
		callback: async ({ app, pluginId, method, args }) => {
			const { api } = (app as unknown as AppWithPlugins).plugins.plugins[
				pluginId
			] as { api: Record<string, (...args: unknown[]) => unknown> };
			try {
				return { value: (await api[method]?.(...args)) ?? null };
			} catch (error) {
				return {
					error: error instanceof Error ? error.message : String(error),
				};
			}
		},
		vaultPath: vaultPath(),
	}) as Promise<Outcome<T>>;
}
