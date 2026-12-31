import { evalInObsidian } from 'obsidian-integration-testing';
import { beforeEach, describe, expect, test } from 'vitest';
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
