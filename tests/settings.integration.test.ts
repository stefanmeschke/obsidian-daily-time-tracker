import { evalInObsidian } from 'obsidian-integration-testing';
import { beforeEach, describe, expect, test } from 'vitest';
import { dayTargets } from './notes';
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

const HOUR = 3_600_000;
/** Monday to Sunday of one week. */
const week = [15, 16, 17, 18, 19, 20, 21].map((date) => `2026-06-${date}`);

async function targetsInHours() {
	return (await dayTargets(week)).map((target) => target / HOUR);
}

function storedTarget() {
	return evalInObsidian({
		input: { pluginId },
		callback: ({ app, pluginId }) => {
			const { weeklyHours, workingDays } = (
				app as unknown as {
					plugins: {
						plugins: Record<
							string,
							{
								settings: {
									weeklyHours: number;
									workingDays: number[];
								};
							}
						>;
					};
				}
			).plugins.plugins[pluginId]?.settings ?? {
				weeklyHours: 0,
				workingDays: [],
			};
			return { weeklyHours, workingDays };
		},
		vaultPath: vaultPath(),
	});
}

/** Types the text into the weekly hours field, without leaving it. */
async function enterWeeklyHours(text: string) {
	await evalInObsidian({
		input: { text },
		callback: ({ text }) => {
			const input = Array.from(
				document.querySelectorAll('.mod-settings .setting-item'),
			)
				.find(
					(row) =>
						row.querySelector('.setting-item-name')?.textContent ===
						'Weekly hours',
				)
				?.querySelector('input');
			if (!input) {
				throw new Error('No weekly hours field');
			}
			input.focus();
			input.select();
			// insertText with no text does nothing
			document.execCommand(text ? 'insertText' : 'delete', false, text);
		},
		vaultPath: vaultPath(),
	});
}

/** Leaves the weekly hours field and returns what it shows then. */
function leaveWeeklyHours() {
	return evalInObsidian({
		callback: () => {
			const input = document.querySelector<HTMLInputElement>(
				'.mod-settings .setting-item input[type="text"]',
			);
			input?.blur();
			return input?.value ?? null;
		},
		vaultPath: vaultPath(),
	});
}

async function toggleDay(name: string) {
	await evalInObsidian({
		input: { name },
		callback: async ({ lib, name }) => {
			const element = Array.from(
				document.querySelectorAll('.mod-settings .setting-item'),
			)
				.find(
					(row) =>
						row.querySelector('.setting-item-name')?.textContent ===
						name,
				)
				?.querySelector<HTMLElement>('.checkbox-container');
			if (!element) {
				throw new Error(`No toggle for ${name}`);
			}
			await lib.clickElement({ element });
		},
		vaultPath: vaultPath(),
	});
}

describe('set the target', () => {
	test('has a target of 8 h from Monday to Friday by default', async () => {
		expect(await storedTarget()).toEqual({
			weeklyHours: 40,
			workingDays: [1, 2, 3, 4, 5],
		});
		expect(await targetsInHours()).toEqual([8, 8, 8, 8, 8, 0, 0]);
	});

	test('spreads part time hours over the chosen days', async () => {
		await enterWeeklyHours('24');
		await leaveWeeklyHours();
		await toggleDay('Thursday');
		await toggleDay('Friday');

		await expect
			.poll(storedTarget)
			.toEqual({ weeklyHours: 24, workingDays: [1, 2, 3] });
		expect(await targetsInHours()).toEqual([8, 8, 8, 0, 0, 0, 0]);
	});

	test('saves the hours when the field is left, not while typing', async () => {
		await enterWeeklyHours('2');
		expect(await storedTarget()).toMatchObject({ weeklyHours: 40 });

		await enterWeeklyHours('24');
		expect(await storedTarget()).toMatchObject({ weeklyHours: 40 });
		await leaveWeeklyHours();

		await expect.poll(storedTarget).toMatchObject({ weeklyHours: 24 });
	});

	test('uses the default target when the stored one is invalid', async () => {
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
					weeklyHours: '40',
					workingDays: null,
					activities: [],
				});
				await plugin?.onExternalSettingsChange();
			},
			vaultPath: vaultPath(),
		});

		expect(await storedTarget()).toEqual({
			weeklyHours: 40,
			workingDays: [1, 2, 3, 4, 5],
		});
		expect(await targetsInHours()).toEqual([8, 8, 8, 8, 8, 0, 0]);
	});

	test('shows a change from another device in the open tab', async () => {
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
					weeklyHours: 20,
					workingDays: [1, 2],
					activities: [],
				});
				await plugin?.onExternalSettingsChange();
			},
			vaultPath: vaultPath(),
		});

		await expect
			.poll(() =>
				evalInObsidian({
					callback: () =>
						Array.from(
							activeDocument.querySelectorAll<HTMLInputElement>(
								'.modal input[type="text"]',
							),
							(input) => input.value,
						),
					vaultPath: vaultPath(),
				}),
			)
			.toContain('20');
	});

	test('adds a working day in order', async () => {
		await toggleDay('Saturday');

		await expect
			.poll(storedTarget)
			.toEqual({ weeklyHours: 40, workingDays: [1, 2, 3, 4, 5, 6] });
	});

	test.each(['-5', 'abc', '', '200'])(
		'keeps the previous hours when "%s" is entered',
		async (text) => {
			await enterWeeklyHours('30');
			await leaveWeeklyHours();
			await expect.poll(storedTarget).toMatchObject({ weeklyHours: 30 });

			await enterWeeklyHours(text);

			expect(await storedTarget()).toMatchObject({ weeklyHours: 30 });
			expect(await leaveWeeklyHours()).toBe('30');
		},
	);

	test('keeps the last working day', { timeout: 20_000 }, async () => {
		for (const name of ['Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
			await toggleDay(name);
		}
		await expect
			.poll(storedTarget)
			.toMatchObject({ workingDays: [1] });

		await toggleDay('Monday');

		expect(await storedTarget()).toMatchObject({ workingDays: [1] });
		expect(await targetsInHours()).toEqual([40, 0, 0, 0, 0, 0, 0]);
	});

	test('keeps the target after Obsidian restarts', { timeout: 30_000 }, async () => {
		await enterWeeklyHours('24');
		await leaveWeeklyHours();
		await expect.poll(storedTarget).toMatchObject({ weeklyHours: 24 });

		await restartApp();

		expect(await storedTarget()).toMatchObject({ weeklyHours: 24 });
	});
});
