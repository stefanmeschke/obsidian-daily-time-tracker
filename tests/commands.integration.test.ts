import { evalInObsidian } from 'obsidian-integration-testing';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
	dayTargets,
	freezeClock,
	frozenNow,
	frozenToday,
	noteEntries,
	noteProperties,
	restoreClock,
	runningDay,
	seedActivities,
	seedDay,
	track,
	vaultFiles,
} from './notes';
import { type InternalApp, resetPlugin, vaultPath } from './plugin';

beforeEach(async () => {
	await restoreClock();
	await resetPlugin();
	await freezeClock(frozenNow);
	await clearNotices();
});

/** Notices cover the settings of the tests that run after these. */
function clearNotices() {
	return evalInObsidian({
		callback: () => {
			for (const notice of document.querySelectorAll('.notice')) {
				notice.remove();
			}
		},
		vaultPath: vaultPath(),
	});
}

afterEach(async () => {
	await restoreClock();
	await clearNotices();
});

function runCommand(id: string) {
	return evalInObsidian({
		input: { id },
		callback: ({ app, id }) => {
			(app as unknown as InternalApp).commands.executeCommandById(
				`daily-time-tracker:${id}`,
			);
		},
		vaultPath: vaultPath(),
	});
}

function notices() {
	return evalInObsidian({
		callback: () =>
			Array.from(
				document.querySelectorAll('.notice'),
				(el) => el.textContent,
			),
		vaultPath: vaultPath(),
	});
}

/** The names offered by the activity list, or `null` if it is not open. */
function suggestions() {
	return evalInObsidian({
		callback: () =>
			document.querySelector('.prompt')
				? Array.from(
						document.querySelectorAll('.prompt .suggestion-item'),
						(el) => el.textContent,
					)
				: null,
		vaultPath: vaultPath(),
	});
}

function pickSuggestion(name: string) {
	return evalInObsidian({
		input: { name },
		callback: async ({ lib, name }) => {
			const element = Array.from(
				document.querySelectorAll<HTMLElement>('.prompt .suggestion-item'),
			).find((el) => el.textContent === name);
			if (!element) {
				throw new Error(`No "${name}" suggestion`);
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

const dateInput = '.modal:has(.daily-time-tracker-error) input[type="date"]';

/** The date in the dialog of the day-off command, or `null` if it is closed. */
function dialogDate() {
	return evalInObsidian({
		input: { dateInput },
		callback: ({ dateInput }) =>
			document.querySelector<HTMLInputElement>(dateInput)?.value ?? null,
		vaultPath: vaultPath(),
	});
}

/** Enters the date in the dialog, if given, and confirms. */
function confirmDate(day?: string) {
	return evalInObsidian({
		input: { dateInput, day: day ?? null },
		callback: async ({ lib, dateInput, day }) => {
			const input = document.querySelector<HTMLInputElement>(dateInput);
			if (!input) {
				throw new Error('The date dialog is not open');
			}
			if (day) {
				input.value = day;
				input.dispatchEvent(new Event('input', { bubbles: true }));
			}
			const element = Array.from(
				document.querySelectorAll<HTMLElement>('.modal button'),
			).find((button) => button.textContent === 'Confirm');
			if (!element) {
				throw new Error('No Confirm button');
			}
			await lib.clickElement({ element });
		},
		vaultPath: vaultPath(),
	});
}

describe('start command', () => {
	test('starts the only activity directly', async () => {
		const { Work: work } = await seedActivities('Work');

		await runCommand('start-tracking');

		await expect
			.poll(async () => (await noteEntries(`${frozenToday}.md`))[0]?.activity)
			.toBe(work);
		expect(await suggestions()).toBeNull();
		expect(await runningDay()).toBe(frozenToday);
	});

	test('lets the user pick one of several activities and skips removed ones', async () => {
		const { Support: support } = await seedActivities(
			'Work',
			{ name: 'Old', archived: true },
			'Support',
		);

		await runCommand('start-tracking');

		await expect.poll(suggestions).toEqual(['Work', 'Support']);
		await pickSuggestion('Support');
		await expect
			.poll(async () => (await noteEntries(`${frozenToday}.md`))[0]?.activity)
			.toBe(support);
		expect(await noteEntries(`${frozenToday}.md`)).toHaveLength(1);
		expect(await runningDay()).toBe(frozenToday);
	});

	test('changes nothing when the list is closed without a pick', async () => {
		await seedActivities('Work', 'Support');

		await runCommand('start-tracking');
		await expect.poll(suggestions).toEqual(['Work', 'Support']);
		await pressEscape();

		await expect.poll(suggestions).toBeNull();
		expect(await vaultFiles()).toEqual([]);
		expect(await runningDay()).toBeNull();
	});

	test('keeps the running entry and says so when its activity is started', async () => {
		const { Work: work } = await seedActivities('Work');
		const start = Date.parse('2026-06-15T09:00:00+02:00');
		await track('start', work, start);
		const before = await noteEntries(`${frozenToday}.md`);

		await runCommand('start-tracking');

		await expect.poll(notices).toEqual(['Work is already running.']);
		expect(await noteEntries(`${frozenToday}.md`)).toEqual(before);
		expect(before).toEqual([{ activity: work, start: '2026-06-15T09:00+02:00' }]);
	});

	test('tells the user to add an activity when there is none', async () => {
		await runCommand('start-tracking');

		await expect
			.poll(notices)
			.toEqual(['Add an activity in the settings first.']);
		expect(await vaultFiles()).toEqual([]);
	});
});

describe('stop command', () => {
	test('ends the running entry', async () => {
		const { Work: work } = await seedActivities('Work');
		await track('start', work, Date.parse('2026-06-15T09:00:00+02:00'));

		await runCommand('stop-tracking');

		await expect
			.poll(async () => (await noteEntries(`${frozenToday}.md`))[0]?.end)
			.toBe('2026-06-15T12:00+02:00');
		expect(await runningDay()).toBeNull();
	});

	test('changes no note and says so when nothing is running', async () => {
		await seedActivities('Work');

		await runCommand('stop-tracking');

		await expect.poll(notices).toEqual(['Nothing is running.']);
		expect(await vaultFiles()).toEqual([]);
	});
});

describe('toggle day off command', () => {
	test('marks the preselected day, today, as off', async () => {
		await runCommand('toggle-day-off');
		await expect.poll(dialogDate).toBe(frozenToday);

		await confirmDate();

		await expect
			.poll(async () => (await noteProperties(`${frozenToday}.md`))?.['day-off'])
			.toBe(true);
		await expect.poll(notices).toEqual([`${frozenToday} is marked as day off.`]);
		expect(await dialogDate()).toBeNull();
	});

	test('unmarks another day that is marked', async () => {
		const day = '2026-06-16';
		await seedDay(day, [], { dayOff: true });
		// wait until Obsidian has indexed the mark
		await expect.poll(() => dayTargets([day])).toEqual([0]);

		await runCommand('toggle-day-off');
		await expect.poll(dialogDate).toBe(frozenToday);
		await confirmDate(day);

		await expect
			.poll(async () => (await noteProperties(`${day}.md`))?.['day-off'])
			.toBeUndefined();
		await expect.poll(notices).toEqual([`${day} is no longer a day off.`]);
	});

	test('changes no note when the dialog is closed', async () => {
		await runCommand('toggle-day-off');
		await expect.poll(dialogDate).toBe(frozenToday);

		await pressEscape();

		await expect.poll(dialogDate).toBeNull();
		expect(await vaultFiles()).toEqual([]);
	});
});
