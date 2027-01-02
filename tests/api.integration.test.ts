import { readFile } from 'node:fs/promises';
import { evalInObsidian } from 'obsidian-integration-testing';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { type Entry, formatTimestamp } from '../src/entries';
import type { ApiDay, ApiEntry } from '../src/api';
import {
	callApi,
	fortyHours,
	freezeClock,
	frozenNow,
	frozenToday,
	noteEntries,
	noteProperties,
	readDay,
	restoreClock,
	runningDay,
	seedActivities as seedActivityIds,
	seedDay,
	vaultFiles,
	writeNote,
} from './notes';
import { type InternalApp, pluginId, resetPlugin, vaultPath } from './plugin';

beforeEach(async () => {
	await restoreClock();
	await resetPlugin();
	await freezeClock(frozenNow);
});

afterEach(restoreClock);

const HOUR = 3_600_000;

/** Seeds the activities and returns their ids, for the names used in these tests. */
async function seedActivities(
	...activities: ({ name: string; archived?: true } | string)[]
) {
	return (await seedActivityIds(...activities)) as Record<
		'Work' | 'Support' | 'Old',
		string
	>;
}
const at = (time: string) => Date.parse(`${time}:00+02:00`);
const stamp = (time: string) => formatTimestamp(at(time));

/** The value of an API call that must not fail. */
async function value<T>(method: string, ...args: unknown[]) {
	const result = await callApi<T>(method, ...args);
	if ('error' in result) {
		throw new Error(result.error);
	}
	return result.value;
}

/** The message of an API call that must fail. */
async function failure(method: string, ...args: unknown[]) {
	const result = await callApi(method, ...args);
	if (!('error' in result)) {
		throw new Error(`${method} did not fail`);
	}
	return result.error;
}

const days = (from: string, to: string) => value<ApiDay[]>('getDays', from, to);

/** Seeds a day and waits until Obsidian has indexed it. */
async function seedIndexed(
	day: string,
	entries: readonly Entry[],
	options?: { free?: readonly string[] },
) {
	await seedDay(day, entries, options);
	await expect
		.poll(async () => (await days(day, day))[0]?.entries.length)
		.toBe(entries.length);
	if (options?.free) {
		await expect.poll(async () => (await readDay(day)).free).toEqual(options.free);
	}
}

describe('expose a versioned API', () => {
	test('is at the plugin and has version 1', async () => {
		const version = await evalInObsidian({
			input: { pluginId },
			callback: ({ app, pluginId }) =>
				(
					app as unknown as {
						plugins: { plugins: Record<string, { api: { version: number } }> };
					}
				).plugins.plugins[pluginId]?.api.version,
			vaultPath: vaultPath(),
		});

		expect(version).toBe(1);
	});

	test('works when its methods are taken apart', async () => {
		await seedActivities('Work');

		const names = await evalInObsidian({
			input: { pluginId },
			callback: ({ app, pluginId }) => {
				const { getActivities } = (
					app as unknown as {
						plugins: {
							plugins: Record<
								string,
								{ api: { getActivities(): { name: string }[] } }
							>;
						};
					}
				).plugins.plugins[pluginId]!.api;
				return getActivities().map(({ name }) => name);
			},
			vaultPath: vaultPath(),
		});

		expect(names).toEqual(['Work']);
	});

	test('returns the original data after a script changed a result', async () => {
		const { Work: work } = await seedActivities('Work');
		await seedIndexed(frozenToday, [
			{ activity: work, start: at('2026-06-15T09:00'), end: at('2026-06-15T10:00') },
		]);
		const noteBefore = await noteEntries(`${frozenToday}.md`);

		const result = await evalInObsidian({
			input: { pluginId, day: frozenToday },
			callback: async ({ app, pluginId, day }) => {
				const { api } = (
					app as unknown as {
						plugins: {
							plugins: Record<
								string,
								{
									api: {
										getActivities(): { name: string }[];
										getDays(
											from: string,
											to: string,
										): Promise<
											{ workedMinutes: number; entries: { activityName: string }[] }[]
										>;
									};
								}
							>;
						};
					}
				).plugins.plugins[pluginId]!;
				const activities = api.getActivities();
				const read = await api.getDays(day, day);
				activities[0]!.name = 'Changed';
				activities.pop();
				read[0]!.workedMinutes = 0;
				read[0]!.entries[0]!.activityName = 'Changed';
				read[0]!.entries.pop();
				return {
					activities: api.getActivities(),
					days: await api.getDays(day, day),
				};
			},
			vaultPath: vaultPath(),
		});

		expect(result.activities).toEqual([
			{ id: work, name: 'Work', removed: false, weekly: null },
		]);
		expect(result.days[0]).toMatchObject({
			workedMinutes: 60,
			entries: [{ activityName: 'Work' }],
		});
		expect(await noteEntries(`${frozenToday}.md`)).toEqual(noteBefore);
	});
});

describe('read activities', () => {
	test('returns a removed activity as removed', async () => {
		const ids = await seedActivities('Work', { name: 'Support', archived: true });

		expect(await value('getActivities')).toEqual([
			{ id: ids.Work, name: 'Work', removed: false, weekly: null },
			{ id: ids.Support, name: 'Support', removed: true, weekly: null },
		]);
	});

	test('returns the weekly time', async () => {
		const ids = await seedActivities({
			name: 'Work',
			weekly: { hours: 10, kind: 'target', spread: 'distributed', weekdays: [1, 2] },
		});

		expect(await value('getActivities')).toEqual([
			{
				id: ids.Work,
				name: 'Work',
				removed: false,
				weekly: {
					minutes: 600,
					kind: 'target',
					spread: 'distributed',
					weekdays: [1, 2],
				},
			},
		]);
	});
});

describe('read days', () => {
	test('returns each day of a week in order and creates no note', async () => {
		const { Work: work } = await seedActivities('Work');
		await seedIndexed('2026-06-15', [
			{ activity: work, start: at('2026-06-15T09:00'), end: at('2026-06-15T12:30') },
		]);

		const week = await days('2026-06-15', '2026-06-21');

		expect(week.map(({ date }) => date)).toEqual([
			'2026-06-15',
			'2026-06-16',
			'2026-06-17',
			'2026-06-18',
			'2026-06-19',
			'2026-06-20',
			'2026-06-21',
		]);
		expect(week.map(({ entries }) => entries.length)).toEqual([1, 0, 0, 0, 0, 0, 0]);
		expect(await vaultFiles()).toEqual(['2026-06-15.md']);
	});

	test('returns entries, worked time and shares of a day', async () => {
		const { Work: work, Support: support } = await seedActivities(
			{ name: 'Work', weekly: fortyHours },
			'Support',
		);
		await seedIndexed(
			'2026-06-15',
			[
				{ activity: work!, start: at('2026-06-15T09:00'), end: at('2026-06-15T10:30') },
				{ activity: support!, start: at('2026-06-15T11:00') },
			],
			{ free: [work!] },
		);

		const [free, working, weekend] = [
			...(await days('2026-06-15', '2026-06-16')),
			...(await days('2026-06-20', '2026-06-20')),
		];

		expect(free).toEqual({
			date: '2026-06-15',
			entries: [
				{
					activityId: work,
					activityName: 'Work',
					start: stamp('2026-06-15T09:00'),
					end: stamp('2026-06-15T10:30'),
					minutes: 90,
				},
				{
					activityId: support,
					activityName: 'Support',
					start: stamp('2026-06-15T11:00'),
					end: null,
					minutes: 0,
				},
			],
			workedMinutes: 90,
			shares: [{ activityId: work, minutes: 0, free: true }],
			unreadable: 0,
		});
		expect(working?.shares).toEqual([{ activityId: work, minutes: 480, free: false }]);
		expect(weekend?.shares).toEqual([{ activityId: work, minutes: 0, free: false }]);
	});

	test('counts the items of a note that cannot be read', async () => {
		await seedActivities('Work');
		await writeNote(
			'2026-06-15.md',
			'---\ntime-entries:\n  - activity: x\n    start: nonsense\n---\n',
		);
		await expect
			.poll(async () => (await days('2026-06-15', '2026-06-15'))[0]?.unreadable)
			.toBe(1);
	});

	test('names an unknown activity', async () => {
		await seedActivities('Work');
		await seedIndexed('2026-06-15', [
			{ activity: 'gone', start: at('2026-06-15T09:00'), end: at('2026-06-15T10:00') },
		]);

		expect((await days('2026-06-15', '2026-06-15'))[0]?.entries[0]).toMatchObject({
			activityId: 'gone',
			activityName: 'Unknown activity',
		});
	});

	test('fails with a message for an invalid range', async () => {
		expect(await failure('getDays', '15.06.2026', '2026-06-16')).toBe(
			'The start date must be a real date written as YYYY-MM-DD.',
		);
		expect(await failure('getDays', '2026-06-15', '2026-02-30')).toBe(
			'The end date must be a real date written as YYYY-MM-DD.',
		);
		expect(await failure('getDays', 20260615, '2026-06-16')).toBe(
			'The start date must be a real date written as YYYY-MM-DD.',
		);
		expect(await failure('getDays', undefined, undefined)).toBe(
			'The start date must be a real date written as YYYY-MM-DD.',
		);
		expect(await failure('getDays', '2026-06-16', '2026-06-15')).toBe(
			'The end date is before the start date.',
		);
		expect(await failure('getDays', '2026-01-01', '2027-01-02')).toBe(
			'The range is longer than 366 days.',
		);
		expect(await value('getDays', '2026-01-01', '2027-01-01')).toHaveLength(366);
		expect(await vaultFiles()).toEqual([]);
	});
});

describe('read status', () => {
	test('returns the running entry with its start and no end', async () => {
		const { Work: work } = await seedActivities('Work');
		await seedIndexed(frozenToday, [{ activity: work, start: at('2026-06-15T09:00') }]);
		await evalInObsidian({
			input: { pluginId, day: frozenToday },
			callback: async ({ app, pluginId, day }) => {
				const plugin = (
					app as unknown as {
						plugins: {
							plugins: Record<
								string,
								{ settings: object; saveData(data: unknown): Promise<void> }
							>;
						};
					}
				).plugins.plugins[pluginId]!;
				plugin.settings = { ...plugin.settings, running: { date: day } };
				await plugin.saveData(plugin.settings);
			},
			vaultPath: vaultPath(),
		});

		expect(await value<ApiEntry>('getRunning')).toEqual({
			activityId: work,
			activityName: 'Work',
			start: stamp('2026-06-15T09:00'),
			end: null,
			minutes: 0,
		});
	});

	test('returns nothing when no entry runs', async () => {
		await seedActivities('Work');

		expect(await value('getRunning')).toBeNull();
	});

	test('returns the balance that the panel shows', async () => {
		const { Work: work = '' } = await seedActivities({
			name: 'Work',
			weekly: fortyHours,
		});
		for (const [day, hours] of [
			['2026-06-10', 9],
			['2026-06-11', 6],
			['2026-06-12', 8],
		] as const) {
			const start = at(`${day}T08:00`);
			await seedIndexed(day, [{ activity: work, start, end: start + hours * HOUR }]);
		}

		await evalInObsidian({
			callback: ({ app }) => {
				(app as unknown as InternalApp).commands.executeCommandById(
					'daily-time-tracker:open-panel',
				);
			},
			vaultPath: vaultPath(),
		});
		await expect
			.poll(() =>
				evalInObsidian({
					callback: () =>
						document.querySelector('.daily-time-tracker-balance-value')
							?.textContent ?? null,
					vaultPath: vaultPath(),
				}),
			)
			.toBe('Balance of 5 weeks: -1 h');
		expect(await value('getBalance')).toEqual([
			{ activityId: work, activityName: 'Work', minutes: -60 },
		]);
	});
});

describe('balance rounding', () => {
	test('returns 0, not -0, for a deficit below half a minute', async () => {
		const { Work: work = '' } = await seedActivities({
			name: 'Work',
			weekly: { ...fortyHours, hours: 0.001, weekdays: [5, 6, 7] },
		});
		await seedIndexed('2026-06-12', [], { free: [work] });

		await expect
			.poll(async () => {
				const [balance] = await value<{ minutes: number }[]>('getBalance');
				return Object.is(balance?.minutes, 0);
			})
			.toBe(true);
	});
});

describe('control tracking', () => {
	test('starts an activity by name and by id and stops it', async () => {
		const { Work: work, Support: support } = await seedActivities('Work', 'Support');

		await value('start', ' work ');
		expect(await runningDay()).toBe(frozenToday);
		await freezeClock(at('2026-06-15T14:30'));
		await value('stop');

		expect(await noteEntries(`${frozenToday}.md`)).toEqual([
			{ activity: work, start: stamp('2026-06-15T12:00'), end: stamp('2026-06-15T14:30') },
		]);
		expect(await runningDay()).toBeNull();

		await freezeClock(at('2026-06-15T15:00'));
		await value('start', support);
		expect((await noteEntries(`${frozenToday}.md`))[1]).toEqual({
			activity: support,
			start: stamp('2026-06-15T15:00'),
		});
	});

	test('starts the same activity once when calls come at the same time', async () => {
		const { Work: work } = await seedActivities('Work');

		await evalInObsidian({
			input: { pluginId },
			callback: async ({ app, pluginId }) => {
				const { api } = (
					app as unknown as {
						plugins: {
							plugins: Record<
								string,
								{ api: { start(name: string): Promise<void> } }
							>;
						};
					}
				).plugins.plugins[pluginId]!;
				await Promise.all([api.start('Work'), api.start('Work'), api.start('work')]);
			},
			vaultPath: vaultPath(),
		});

		expect(await noteEntries(`${frozenToday}.md`)).toEqual([
			{ activity: work, start: stamp('2026-06-15T12:00') },
		]);
	});

	test('ends the running entry when another activity starts', async () => {
		const { Work: work, Support: support } = await seedActivities('Work', 'Support');
		await value('start', 'Work');
		await freezeClock(at('2026-06-15T13:00'));

		await value('start', 'Support');

		expect(await noteEntries(`${frozenToday}.md`)).toEqual([
			{ activity: work, start: stamp('2026-06-15T12:00'), end: stamp('2026-06-15T13:00') },
			{ activity: support, start: stamp('2026-06-15T13:00') },
		]);
	});

	test('changes nothing when the running activity starts again or nothing runs on stop', async () => {
		await seedActivities('Work');
		await value('stop');
		expect(await vaultFiles()).toEqual([]);

		await value('start', 'Work');
		const before = await noteEntries(`${frozenToday}.md`);
		await freezeClock(at('2026-06-15T13:00'));
		await value('start', 'Work');

		expect(await noteEntries(`${frozenToday}.md`)).toEqual(before);
		expect(before).toHaveLength(1);
	});

	test('fails for an unknown or removed activity and changes nothing', async () => {
		await seedActivities('Work', { name: 'Old', archived: true });

		expect(await failure('start', 'Missing')).toBe('This activity does not exist.');
		expect(await failure('start', 'Old')).toBe('This activity does not exist.');
		expect(await failure('start', 42)).toBe('The activity must be an id or a name.');
		expect(await failure('start', undefined)).toBe('The activity must be an id or a name.');
		expect(await vaultFiles()).toEqual([]);
		expect(await runningDay()).toBeNull();
	});

	test('marks and unmarks a free day', async () => {
		const { Work: work } = await seedActivities({ name: 'Work', weekly: fortyHours });
		const note = '2026-06-16.md';

		await value('setFree', '2026-06-16', 'work', true);
		expect((await noteProperties(note))?.['activities-off']).toEqual([work]);

		await value('setFree', '2026-06-16', work, false);
		expect((await noteProperties(note))?.['activities-off']).toBeUndefined();
	});

	test('creates no note when unmarking a day that has no note', async () => {
		await seedActivities({ name: 'Work', weekly: fortyHours });

		await value('setFree', '2026-06-16', 'Work', false);

		expect(await vaultFiles()).toEqual([]);
	});

	test('fails for a request that cannot be done and changes nothing', async () => {
		await seedActivities({ name: 'Work', weekly: fortyHours }, 'Plain');

		expect(await failure('setFree', '16.06.2026', 'Work', true)).toBe(
			'The day must be a real date written as YYYY-MM-DD.',
		);
		expect(await failure('setFree', '2026-06-16', 'Work', 'yes')).toBe(
			'The free setting must be true or false.',
		);
		expect(await failure('setFree', '2026-06-16', 'Plain', true)).toBe(
			'Only an activity with a distributed weekly time can be marked free.',
		);
		expect(await vaultFiles()).toEqual([]);
	});
});

describe('document the API', () => {
	const documentation = readFile('docs/api.md', 'utf8');

	/** The `dataviewjs` blocks of the documentation, with the heading above each. */
	async function examples() {
		const blocks = [
			...(await documentation).matchAll(
				/^### (.+)\n[\s\S]*?```dataviewjs\n([\s\S]*?)\n```\n````/gm,
			),
		];
		return blocks.map(([, title, code]) => ({ title: title!, code: code! }));
	}

	/** Runs the example as Dataview would and parses the Mermaid diagram it draws. */
	function runExample(code: string, note: string) {
		return evalInObsidian({
			input: { code, note },
			callback: async ({ app, code, note, obsidianModule }) => {
				const output: string[] = [];
				const dv = {
					current: () => ({ file: { name: note } }),
					paragraph: (text: string) => void output.push(text),
				};
				const AsyncFunction = Object.getPrototypeOf(async () => undefined)
					.constructor as new (...args: string[]) => (
					...args: unknown[]
				) => Promise<void>;
				await new AsyncFunction('dv', 'app', code)(dv, app);

				const diagram = /^```mermaid\n([\s\S]*)\n```$/.exec(output[0] ?? '')?.[1];
				if (diagram === undefined) {
					return { output, parsed: false };
				}
				const mermaid = await obsidianModule.loadMermaid();
				await mermaid.parse(diagram);
				return { output, parsed: true, diagram };
			},
			vaultPath: vaultPath(),
		}) as Promise<{ output: string[]; parsed: boolean; diagram?: string }>;
	}

	test('documents a day and a week example', async () => {
		expect((await examples()).map(({ title }) => title)).toEqual(['Day', 'Week']);
	});

	test('draws a diagram of the day that Mermaid parses', async () => {
		const { Work: work, Support: support } = await seedActivities('Work', 'Support');
		await seedIndexed(frozenToday, [
			{ activity: work, start: at('2026-06-15T09:00'), end: at('2026-06-15T12:30') },
			{ activity: support, start: at('2026-06-15T13:00'), end: at('2026-06-15T14:00') },
			{ activity: work, start: at('2026-06-15T15:00') },
		]);
		const [day] = await examples();

		const result = await runExample(day!.code, frozenToday);

		expect(result.parsed).toBe(true);
		expect(result.diagram).toContain('gantt');
		expect(result.diagram).toContain(`Work :2026-06-15 09:00, 2026-06-15 12:30`);
		expect(result.diagram).toContain(`Support :2026-06-15 13:00, 2026-06-15 14:00`);
		expect(result.diagram?.match(/Work :/g)).toHaveLength(1);
	});

	test('says so instead of drawing a day without finished entries', async () => {
		await seedActivities('Work');
		const [day] = await examples();

		const result = await runExample(day!.code, frozenToday);

		expect(result).toEqual({ output: ['No finished entries.'], parsed: false });
	});

	test('says so instead of failing when the week note has another name', async () => {
		const [, week] = await examples();

		expect(await runExample(week!.code, 'Weekly')).toEqual({
			output: ['The note name must look like 2026-W25.'],
			parsed: false,
		});
	});

	test('draws a diagram of the week that Mermaid parses', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await seedIndexed('2026-06-15', [
			{ activity: work, start: at('2026-06-15T09:00'), end: at('2026-06-15T17:30') },
		]);
		await seedIndexed('2026-06-17', [
			{ activity: work, start: at('2026-06-17T09:00'), end: at('2026-06-17T12:00') },
		]);
		const [, week] = await examples();

		const result = await runExample(week!.code, '2026-W25');

		expect(result.parsed).toBe(true);
		expect(result.diagram).toContain('bar [8.5, 0.0, 3.0, 0.0, 0.0, 0.0, 0.0]');
	});
});
