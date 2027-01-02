import { evalInObsidian } from 'obsidian-integration-testing';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
	configureDailyNotes,
	freezeClock,
	frozenNow,
	frozenToday,
	noteProperties,
	readNote,
	restoreClock,
	seedActivities,
	writeNote,
} from './notes';
import { openSettings, resetPlugin, restartApp, vaultPath } from './plugin';

beforeEach(async () => {
	await restoreClock();
	await resetPlugin();
	await freezeClock(frozenNow);
});

afterEach(restoreClock);

const note = '2026-06-10.md';
const content = '---\nday-off: true\ntags: [a]\n---\nText\n';

/** The description and the button of the migration in the open settings. */
function row() {
	return evalInObsidian({
		callback: () => {
			const item = Array.from(
				document.querySelectorAll('.mod-settings .setting-item'),
			).find(
				(each) =>
					each.querySelector('.setting-item-name')?.textContent ===
					'Remove the day-off property',
			);
			return {
				description:
					item?.querySelector('.setting-item-description')?.textContent ?? '',
				button: item?.querySelector('button')?.textContent ?? null,
			};
		},
		vaultPath: vaultPath(),
	});
}

/** The text of the dry run dialog, or `null` if it is closed. */
function dialog() {
	return evalInObsidian({
		callback: () => {
			const el = document.querySelector('.daily-time-tracker-migration');
			return el
				? {
						changes: Array.from(el.querySelectorAll('li'), (li) => li.textContent),
						error: el.querySelector('.daily-time-tracker-error')?.textContent ?? null,
						text: el.textContent ?? '',
					}
				: null;
		},
		vaultPath: vaultPath(),
	});
}

function clickButton(text: string) {
	return evalInObsidian({
		input: { text },
		callback: async ({ lib, text }) => {
			const element = Array.from(
				document.querySelectorAll<HTMLElement>('.modal button'),
			).find((button) => button.textContent === text);
			if (!element) {
				throw new Error(`No ${text} button`);
			}
			await lib.clickElement({ element });
		},
		vaultPath: vaultPath(),
	});
}

function pressEscape() {
	return evalInObsidian({
		callback: ({ lib }) => lib.pressKey({ key: 'Escape' }),
		vaultPath: vaultPath(),
	});
}

async function dryRun() {
	await openSettings();
	await clickButton('Dry run');
	await expect.poll(dialog).not.toBeNull();
}

async function apply() {
	await dryRun();
	await clickButton('Apply');
	await expect.poll(dialog).toBeNull();
}

describe('list migrations', () => {
	test('lists a pending migration with a dry run', async () => {
		await openSettings();

		await expect.poll(async () => (await row()).button).toBe('Dry run');
		expect((await row()).description).toContain('Pending.');
	});

	test('changes no note when the plugin loads', { timeout: 30_000 }, async () => {
		await writeNote(note, content);

		await restartApp();

		expect(await readNote(note)).toBe(content);
	});
});

describe('dry run before apply', () => {
	test('lists the changes and writes nothing', async () => {
		await seedActivities('Work');
		await writeNote(note, content);

		await dryRun();

		expect((await dialog())?.changes).toEqual([
			'2026-06-10.md: Remove day-off and mark Work free',
		]);
		expect((await dialog())?.text).toContain('Back up your vault first.');
		expect(await readNote(note)).toBe(content);
	});

	test('stays pending when the result is closed', async () => {
		await writeNote(note, content);
		await dryRun();

		await pressEscape();

		await expect.poll(dialog).toBeNull();
		expect((await row()).button).toBe('Dry run');
		expect(await readNote(note)).toBe(content);
	});

	test('writes nothing when the notes changed since the dry run', async () => {
		await writeNote(note, content);
		await dryRun();
		await writeNote('2026-06-11.md', content);

		await clickButton('Apply');

		await expect
			.poll(async () => (await dialog())?.error)
			.toBe('The notes changed since the dry run. Check them again.');
		expect((await dialog())?.changes).toHaveLength(2);
		expect(await readNote(note)).toBe(content);
		await pressEscape();
	});
});

describe('apply once', () => {
	test('stays applied after Obsidian restarts', { timeout: 30_000 }, async () => {
		await writeNote(note, content);
		await apply();

		await restartApp();
		await openSettings();

		await expect
			.poll(async () => (await row()).description)
			.toContain(`Applied on ${frozenToday}.`);
		expect((await row()).button).toBeNull();
	});

	test('is marked as applied when there is nothing to change', async () => {
		await dryRun();
		expect((await dialog())?.text).toContain('Nothing to change.');

		await clickButton('Apply');

		await expect
			.poll(async () => (await row()).description)
			.toContain('Applied on');
	});

	test('names a note that cannot be changed and stays pending', async () => {
		await writeNote(note, '---\nday-off: [\n---\n');
		await dryRun();

		await clickButton('Apply');

		await expect
			.poll(async () => (await dialog())?.error)
			.toBe('Could not change: 2026-06-10.md');
		await pressEscape();
		expect((await row()).button).toBe('Dry run');
	});
});

describe('remove the old day-off property', () => {
	test('turns a day off into a free day of the only activity', async () => {
		const { Work: work } = await seedActivities('Work', {
			name: 'Support',
			archived: true,
		});
		await writeNote(note, content);

		await apply();

		await expect
			.poll(() => noteProperties(note))
			.toEqual({ 'activities-off': [work], tags: ['a'] });
		expect(await readNote(note)).toContain('Text');
	});

	test.each([
		['several activities', ['Work', 'Study']],
		['no activity', []],
	])('only removes the property with %s', async (_, names) => {
		await seedActivities(...names);
		await writeNote(note, content);

		await apply();

		await expect.poll(() => noteProperties(note)).toEqual({ tags: ['a'] });
	});

	test('changes only daily notes, found by the Daily notes settings', async () => {
		await configureDailyNotes({ folder: 'Journal', format: 'YYYY/YYYY-MM-DD' });
		await writeNote('Journal/2026/2026-06-10.md', content);
		await writeNote('Journal/Holiday.md', content);
		await writeNote(note, content);

		await apply();

		await expect
			.poll(() => noteProperties('Journal/2026/2026-06-10.md'))
			.toEqual({ tags: ['a'] });
		expect(await readNote('Journal/Holiday.md')).toBe(content);
		expect(await readNote(note)).toBe(content);
	});
});
