import { evalInObsidian } from 'obsidian-integration-testing';
import { beforeEach, describe, expect, test } from 'vitest';
import { fortyHours, readNote, seedActivities, writeNote } from './notes';
import {
	addActivity,
	dialogError,
	listedNames,
	openSettings,
	pluginId,
	resetPlugin,
	restartApp,
	select,
	submitName,
	vaultPath,
} from './plugin';

beforeEach(async () => {
	await resetPlugin();
	await openSettings();
});

/** Adds the activities and waits until the settings tab lists them. */
async function given(...names: string[]) {
	for (const [index, name] of names.entries()) {
		await addActivity(name);
		await expect.poll(listedNames).toEqual(names.slice(0, index + 1));
	}
}

function storedActivities() {
	return evalInObsidian({
		input: { pluginId },
		callback: ({ app, pluginId }) =>
			(
				app as unknown as {
					plugins: {
						plugins: Record<
							string,
							{
								settings: {
									activities: {
										id: string;
										name: string;
										archived?: true;
									}[];
								};
							}
						>;
					};
				}
			).plugins.plugins[pluginId]?.settings.activities ?? [],
		vaultPath: vaultPath(),
	});
}

async function activityIds() {
	return (await storedActivities()).map(({ id }) => id);
}

function settingsText() {
	return evalInObsidian({
		callback: () => document.querySelector('.mod-settings')?.textContent,
		vaultPath: vaultPath(),
	});
}

describe('add an activity', () => {
	test('adds a new activity at the end of the list', async () => {
		await given('Meetings');

		await addActivity('Support');

		await expect.poll(listedNames).toEqual(['Meetings', 'Support']);
		expect(await dialogError()).toBeNull();
	});

	test('rejects a name that is only whitespace', async () => {
		await given('Meetings');

		await addActivity('   ');

		await expect.poll(dialogError).toBe('Enter a name.');
		expect(await listedNames()).toEqual(['Meetings']);
	});

	test('rejects a duplicate name and says so', async () => {
		await given('Support');

		await addActivity(' support ');

		await expect
			.poll(dialogError)
			.toBe('An activity with this name already exists.');
		expect(await listedNames()).toEqual(['Support']);
	});
});

describe('rename an activity', () => {
	test('shows the new name in the same position', async () => {
		await given('Meetings', 'Support', 'Review');

		await select('Rename', 'Support');
		await submitName('Customer support');

		await expect
			.poll(listedNames)
			.toEqual(['Meetings', 'Customer support', 'Review']);
	});

	test.each([
		['  ', 'Enter a name.'],
		['meetings', 'An activity with this name already exists.'],
	])(
		'keeps the previous name when renaming to "%s"',
		async (name, message) => {
			await given('Meetings', 'Support');

			await select('Rename', 'Support');
			await submitName(name);

			await expect.poll(dialogError).toBe(message);
			expect(await listedNames()).toEqual(['Meetings', 'Support']);
		},
	);
});

describe('remove an activity', () => {
	test('no longer lists the removed activity', async () => {
		await given('Meetings', 'Support', 'Review');

		await select('Delete', 'Support');

		await expect.poll(listedNames).toEqual(['Meetings', 'Review']);
	});

	test('lists a restored activity again under the new spelling', async () => {
		await given('Meetings', 'Support');
		await select('Delete', 'Support');
		await expect.poll(listedNames).toEqual(['Meetings']);

		await addActivity('support');

		await expect.poll(listedNames).toEqual(['Meetings', 'support']);
		expect(await dialogError()).toBeNull();
		expect(await activityIds()).toHaveLength(2);
	});

	test('keeps a removed activity in the plugin data', async () => {
		await given('Support');
		const [id] = await activityIds();

		await select('Delete', 'Support');

		await expect.poll(listedNames).toEqual([]);
		expect(await storedActivities()).toEqual([
			{ id, name: 'Support', archived: true },
		]);
	});
});

describe('persist activities', () => {
	test('lists no activities on first use', async () => {
		expect(await listedNames()).toEqual([]);
		expect(await settingsText()).toContain('No activities yet.');
	});

	test('still lists an activity after Obsidian restarts', { timeout: 30_000 }, async () => {
		await given('Support');

		await restartApp();
		await openSettings();

		await expect.poll(listedNames).toEqual(['Support']);
	});
});

function storedWeekly() {
	return evalInObsidian({
		input: { pluginId },
		callback: ({ app, pluginId }) =>
			(
				app as unknown as {
					plugins: {
						plugins: Record<
							string,
							{ settings: { activities: { weekly?: object }[] } }
						>;
					};
				}
			).plugins.plugins[pluginId]?.settings.activities[0]?.weekly ?? null,
		vaultPath: vaultPath(),
	});
}

function rowDescription() {
	return evalInObsidian({
		callback: () =>
			document.querySelector(
				'.mod-settings .setting-item:has([aria-label="Rename"]) .setting-item-description',
			)?.textContent ?? null,
		vaultPath: vaultPath(),
	});
}

interface Form {
	hours?: string;
	kind?: 'target' | 'limit';
	spread?: 'week' | 'distributed';
	/** Weekdays whose toggle is clicked. */
	toggle?: string[];
}

/** Opens the weekly time dialog of the activity, fills it and saves. */
async function setWeekly(name: string, form: Form) {
	await select('Weekly time', name);
	await evalInObsidian({
		input: {
			hours: form.hours ?? null,
			kind: form.kind ?? null,
			spread: form.spread ?? null,
			toggle: form.toggle ?? [],
		},
		callback: async ({ lib, hours, kind, spread, toggle }) => {
			const find = <T extends HTMLElement>(label: string) => {
				const element = document.querySelector<T>(
					`.modal [aria-label="${label}"]`,
				);
				if (!element) {
					throw new Error(`No ${label} field`);
				}
				return element;
			};
			if (hours !== null) {
				const input = find<HTMLInputElement>('Weekly hours');
				input.value = hours;
				input.dispatchEvent(new Event('input', { bubbles: true }));
			}
			for (const [label, value] of [
				['Kind', kind],
				['Spread', spread],
			] as const) {
				if (value !== null) {
					const dropdown = find<HTMLSelectElement>(label);
					dropdown.value = value;
					dropdown.dispatchEvent(new Event('change', { bubbles: true }));
				}
			}
			for (const day of toggle) {
				await lib.clickElement({ element: find(day) });
			}
			const save = Array.from(
				document.querySelectorAll<HTMLElement>('.modal button'),
			).find((button) => button.textContent === 'Save');
			if (!save) {
				throw new Error('No Save button');
			}
			await lib.clickElement({ element: save });
		},
		vaultPath: vaultPath(),
	});
}

describe('set a weekly time', () => {
	test('has no weekly time for a new activity', async () => {
		await given('Support');

		expect(await rowDescription()).toBe('No weekly time');
		expect(await storedWeekly()).toBeNull();
	});

	test('distributes a target over the chosen weekdays', async () => {
		await given('Work');

		await setWeekly('Work', {
			hours: '10',
			spread: 'distributed',
			toggle: ['Wednesday', 'Thursday', 'Friday'],
		});

		await expect.poll(storedWeekly).toEqual({
			hours: 10,
			kind: 'target',
			spread: 'distributed',
			weekdays: [1, 2],
		});
		await expect.poll(rowDescription).toBe('10 h target, Mon, Tue');
	});

	test('sums up a week-only target by default', async () => {
		await given('Sport');

		await setWeekly('Sport', { hours: '3' });

		await expect.poll(storedWeekly).toMatchObject({ hours: 3, spread: 'week' });
		await expect.poll(rowDescription).toBe('3 h target per week');
	});

	test('removes the weekly time and leaves entries alone', async () => {
		await given('Work');
		await setWeekly('Work', { hours: '3', kind: 'limit' });
		await expect.poll(rowDescription).toBe('3 h limit per week');
		const note = '---\ntime-entries: []\n---\n';
		await writeNote('2026-06-15.md', note);

		await setWeekly('Work', { hours: '' });

		await expect.poll(storedWeekly).toBeNull();
		expect(await readNote('2026-06-15.md')).toBe(note);
	});

	test.each(['0', '-5', 'abc', '200'])(
		'keeps the previous setting when "%s" hours are entered',
		async (hours) => {
			await given('Work');

			await setWeekly('Work', { hours });

			await expect
				.poll(dialogError)
				.toBe('Enter more than 0 and at most 168 hours.');
			expect(await storedWeekly()).toBeNull();
		},
	);

	test('needs a weekday for a distributed time', async () => {
		await given('Work');

		await setWeekly('Work', {
			hours: '5',
			spread: 'distributed',
			toggle: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
		});

		await expect.poll(dialogError).toBe('Select at least one weekday.');
		expect(await storedWeekly()).toBeNull();
	});

	test('keeps the weekly time after Obsidian restarts', { timeout: 30_000 }, async () => {
		await seedActivities({ name: 'Work', weekly: fortyHours });

		await restartApp();

		expect(await storedWeekly()).toEqual(fortyHours);
	});

	test('takes over a change from another device and drops an invalid time', async () => {
		await evalInObsidian({
			input: { pluginId },
			callback: async ({ app, pluginId }) => {
				const plugin = (
					app as unknown as {
						plugins: {
							plugins: Record<
								string,
								{
									saveData(data: unknown): Promise<void>;
									onExternalSettingsChange(): Promise<void>;
								}
							>;
						};
					}
				).plugins.plugins[pluginId];
				await plugin?.saveData({
					activities: [{ id: 'a', name: 'Remote', weekly: { hours: 'many' } }],
				});
				await plugin?.onExternalSettingsChange();
			},
			vaultPath: vaultPath(),
		});

		await expect.poll(listedNames).toContain('Remote');
		expect(await storedWeekly()).toBeNull();
	});
});
