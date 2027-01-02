import { evalInObsidian } from 'obsidian-integration-testing';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { WeeklyTime } from '../src/balance';
import { addDays, timeOnDay } from '../src/entries';
import {
	freezeClock,
	frozenNow,
	frozenToday,
	fortyHours,
	noteEntries,
	noteProperties,
	readWeekly,
	track,
	readNote,
	restoreClock,
	runningDay,
	seedActivities,
	seedDay,
	seedRunningDay,
	vaultFiles,
	writeNote,
} from './notes';
import {
	type InternalApp,
	addActivity,
	openSettings,
	pluginId,
	resetPlugin,
	restartApp,
	select,
	vaultPath,
} from './plugin';

beforeEach(async () => {
	await restoreClock();
	await resetPlugin();
	await freezeClock(frozenNow);
	await evalInObsidian({
		callback: ({ app }) => app.workspace.rightSplit.collapse(),
		vaultPath: vaultPath(),
	});
});

afterEach(restoreClock);

function panels() {
	return evalInObsidian({
		callback: ({ app }) =>
			app.workspace
				.getLeavesOfType('daily-time-tracker-panel')
				.map((leaf) => ({
					inRightSidebar:
						leaf.getRoot() === app.workspace.rightSplit,
					visible:
						!app.workspace.rightSplit.collapsed &&
						leaf.view.containerEl.isShown(),
				})),
		vaultPath: vaultPath(),
	});
}

async function runOpenCommand() {
	await evalInObsidian({
		callback: ({ app }) => {
			(app as unknown as InternalApp).commands.executeCommandById(
				'daily-time-tracker:open-panel',
			);
		},
		vaultPath: vaultPath(),
	});
}

const openPanel = { inRightSidebar: true, visible: true };

describe('open the panel', () => {
	test('opens in the right sidebar by command', async () => {
		expect(await panels()).toEqual([]);

		await runOpenCommand();

		await expect.poll(panels).toMatchObject([openPanel]);
	});

	test('opens in the right sidebar by ribbon icon', async () => {
		await evalInObsidian({
			callback: async ({ lib }) => {
				const element = document.querySelector<HTMLElement>(
					'.side-dock-ribbon-action[aria-label="Open time tracker"]',
				);
				if (!element) {
					throw new Error('No ribbon icon');
				}
				await lib.clickElement({ element });
			},
			vaultPath: vaultPath(),
		});

		await expect.poll(panels).toMatchObject([openPanel]);
	});

	test('reveals the existing panel instead of adding one', async () => {
		await runOpenCommand();
		await expect.poll(panels).toMatchObject([openPanel]);
		await evalInObsidian({
			callback: ({ app }) => app.workspace.rightSplit.collapse(),
			vaultPath: vaultPath(),
		});

		await runOpenCommand();

		await expect.poll(panels).toMatchObject([openPanel]);
		expect(await panels()).toHaveLength(1);
	});

	test('adds only one panel when opened twice at once', async () => {
		await evalInObsidian({
			callback: ({ app }) => {
				const { commands } = app as unknown as InternalApp;
				commands.executeCommandById('daily-time-tracker:open-panel');
				commands.executeCommandById('daily-time-tracker:open-panel');
			},
			vaultPath: vaultPath(),
		});

		await expect.poll(panels).toMatchObject([openPanel]);
		expect(await panels()).toHaveLength(1);
	});
});

interface PanelState {
	running: string | null;
	starts: { text: string; disabled: boolean }[];
	day: string | null;
	/** Name, time and duration of each entry. */
	entries: string[][];
	total: string | null;
	/** The "Free" label of the first activity, if the day is marked. */
	free: string | null;
	freeButton: string | null;
	/** The lines of each activity with a weekly time. */
	activities: string[][];
	week: string | null;
	share: string | null;
	balance: string | null;
	balanceWarning: string | null;
	messages: string[];
}

/** What the panel shows, or `null` while it is not drawn yet. */
function panelState() {
	return evalInObsidian({
		callback: (): PanelState | null => {
			const root = document.querySelector('.daily-time-tracker-panel');
			if (!root?.querySelector('.daily-time-tracker-day')) {
				return null;
			}
			const text = (selector: string, scope: ParentNode = root) =>
				scope.querySelector(selector)?.textContent ?? null;
			return {
				running: text('.daily-time-tracker-running span'),
				starts: Array.from(
					root.querySelectorAll<HTMLButtonElement>(
						'.daily-time-tracker-start button',
					),
					(button) => ({
						text: button.textContent ?? '',
						disabled: button.disabled,
					}),
				),
				day: root.querySelector<HTMLInputElement>(
					'.daily-time-tracker-day input',
				)?.value ?? null,
				entries: Array.from(
					root.querySelectorAll('.daily-time-tracker-entries li'),
					(row) =>
						[
							'.daily-time-tracker-entry-name',
							'.daily-time-tracker-entry-time',
							'.daily-time-tracker-entry-duration',
						].map((selector) => text(selector, row) ?? ''),
				),
				total: text('.daily-time-tracker-total'),
				free: text('.daily-time-tracker-free'),
				freeButton: text('.daily-time-tracker-activity button'),
				activities: Array.from(
					root.querySelectorAll('.daily-time-tracker-activity'),
					(el) =>
						Array.from(
							el.querySelectorAll(':scope > div'),
							(line) => line.textContent ?? '',
						),
				),
				week: text('.daily-time-tracker-week'),
				share: text('.daily-time-tracker-share'),
				balance: text('.daily-time-tracker-balance-value'),
				balanceWarning: text('.daily-time-tracker-balance-warning'),
				messages: Array.from(
					root.querySelectorAll(':scope > p'),
					(el) => el.textContent ?? '',
				),
			};
		},
		vaultPath: vaultPath(),
	}) as Promise<PanelState | null>;
}

/** Opens the panel and waits until it is drawn. */
async function showPanel() {
	await runOpenCommand();
	await expect.poll(panelState).not.toBeNull();
}

/** Selects a button of the panel, in the entry row if given. */
async function clickPanel(target: { text?: string; label?: string; row?: string }) {
	await evalInObsidian({
		input: { target },
		callback: async ({ lib, target }) => {
			const root = document.querySelector('.daily-time-tracker-panel');
			const scope = target.row
				? Array.from(root?.querySelectorAll('li') ?? []).find((li) =>
						li.textContent?.includes(target.row ?? ''),
					)
				: root;
			const element = target.label
				? scope?.querySelector<HTMLElement>(
						`[aria-label="${target.label}"]`,
					)
				: Array.from(
						scope?.querySelectorAll<HTMLElement>('button') ?? [],
					).find((button) => button.textContent === target.text);
			if (!element) {
				throw new Error(`No button ${JSON.stringify(target)}`);
			}
			await lib.clickElement({ element });
		},
		vaultPath: vaultPath(),
	});
}

async function pickDay(day: string) {
	await evalInObsidian({
		input: { day },
		callback: ({ day }) => {
			const input = document.querySelector<HTMLInputElement>(
				'.daily-time-tracker-day input',
			);
			if (!input) {
				throw new Error('No day picker');
			}
			input.value = day;
			input.dispatchEvent(new Event('change'));
		},
		vaultPath: vaultPath(),
	});
	await expect.poll(async () => (await panelState())?.day).toBe(day);
}

interface FormValues {
	activity?: string;
	start?: string;
	end?: string;
}

/** Fills the entry form and selects Save. */
async function saveEntryForm(values: FormValues) {
	await evalInObsidian({
		input: { values },
		callback: async ({ lib, values }) => {
			const modal = document.querySelector('.modal');
			const [start, end] = Array.from(
				modal?.querySelectorAll<HTMLInputElement>('input[type="time"]') ??
					[],
			);
			const select = modal?.querySelector('select');
			const set = (
				element: HTMLInputElement | HTMLSelectElement | null | undefined,
				value: string | undefined,
				event: string,
			) => {
				if (value === undefined) {
					return;
				}
				if (!element) {
					throw new Error('The form has no such field');
				}
				element.value = value;
				element.dispatchEvent(new Event(event, { bubbles: true }));
			};
			if (values.activity !== undefined) {
				const option = Array.from(select?.options ?? []).find(
					(o) => o.textContent === values.activity,
				);
				set(select, option?.value, 'change');
			}
			set(start, values.start, 'input');
			set(end, values.end, 'input');
			const save = Array.from(
				modal?.querySelectorAll<HTMLElement>('button') ?? [],
			).find((button) => button.textContent === 'Save');
			if (!save) {
				throw new Error('The form is not open');
			}
			await lib.clickElement({ element: save });
		},
		vaultPath: vaultPath(),
	});
}

function formError() {
	return evalInObsidian({
		callback: () =>
			document.querySelector('.modal .daily-time-tracker-error')
				?.textContent ?? null,
		vaultPath: vaultPath(),
	});
}

function formOpen() {
	return evalInObsidian({
		callback: () => document.querySelector('.modal') !== null,
		vaultPath: vaultPath(),
	});
}

const today = () => frozenToday;
const yesterday = () => addDays(today(), -1);
const time = (day: string, text: string) => timeOnDay(day, text) ?? 0;
const march4 = '2026-03-04';

describe('start and stop from the panel', () => {
	test('shows the activity as running after selecting it, and an immediate stop leaves no entry', async () => {
		await seedActivities('Work', 'Support');
		await showPanel();

		await clickPanel({ text: 'Work' });

		await expect
			.poll(async () => (await panelState())?.running)
			.toMatch(/^Work since \d\d:\d\d$/);
		expect((await panelState())?.starts).toEqual([
			{ text: 'Work', disabled: true },
			{ text: 'Support', disabled: false },
		]);
		expect((await panelState())?.entries).toHaveLength(1);

		await clickPanel({ text: 'Stop' });

		await expect
			.poll(async () => (await panelState())?.running)
			.toBeNull();
		expect((await panelState())?.entries).toEqual([]);
		expect(await runningDay()).toBeNull();
	});

	test('shows a finished entry after stopping', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await seedDay(yesterday(), [
			{ activity: work, start: time(yesterday(), '22:00') },
		]);
		await seedRunningDay(yesterday());
		await showPanel();
		await pickDay(yesterday());
		await expect
			.poll(async () => (await panelState())?.running)
			.toBe(`Work since ${yesterday()} 22:00`);
		expect((await panelState())?.entries).toEqual([
			['Work', '22:00–running', ''],
		]);

		await clickPanel({ text: 'Stop' });

		await expect
			.poll(async () => (await panelState())?.running)
			.toBeNull();
		await expect
			.poll(async () => (await panelState())?.entries)
			.toEqual([['Work', '22:00–00:00', '2 h']]);
	});

	test('shows the running entry again after Obsidian restarts', { timeout: 40_000 }, async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await seedDay(yesterday(), [
			{ activity: work, start: time(yesterday(), '22:00') },
		]);
		await seedRunningDay(yesterday());
		await showPanel();
		await expect
			.poll(async () => (await panelState())?.running)
			.toContain('Work since');

		await restartApp();

		await expect
			.poll(async () => (await panelState())?.running, { timeout: 10_000 })
			.toBe(`Work since ${yesterday()} 22:00`);
	});

	test('switches the activity when another one is selected', async () => {
		const { Work: work = '' } = await seedActivities('Work', 'Support');
		await seedDay(yesterday(), [
			{ activity: work, start: time(yesterday(), '22:00') },
		]);
		await seedRunningDay(yesterday());
		await showPanel();

		await clickPanel({ text: 'Support' });

		await expect
			.poll(async () => (await panelState())?.running)
			.toMatch(/^Support since \d\d:\d\d$/);
		expect(await noteEntries(`${yesterday()}.md`)).toMatchObject([
			{ activity: work, end: expect.stringContaining('T00:00') },
		]);
	});

	test('says to add an activity when there are none', async () => {
		await showPanel();

		const state = await panelState();

		expect(state?.messages).toContain(
			'No activities yet. Add one in the settings.',
		);
		expect(state?.starts).toEqual([]);
	});
});

describe('show a day', () => {
	test('lists today’s entries in order of start with the total of the finished ones', async () => {
		const { Work: work = '', Support: support = '' } =
			await seedActivities('Work', 'Support');
		const day = today();
		await seedDay(day, [
			{ activity: support, start: time(day, '05:00'), end: time(day, '06:30') },
			{ activity: work, start: time(day, '06:30') },
			{ activity: work, start: time(day, '03:00'), end: time(day, '05:00') },
		]);
		await seedRunningDay(day);

		await showPanel();

		expect(await panelState()).toMatchObject({
			day,
			entries: [
				['Work', '03:00–05:00', '2 h'],
				['Support', '05:00–06:30', '1 h 30 min'],
				['Work', '06:30–running', ''],
			],
			total: 'Total: 3 h 30 min',
		});
	});

	test('shows the entries and total of a picked past day', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await seedDay(march4, [
			{ activity: work, start: time(march4, '09:00'), end: time(march4, '10:15') },
		]);
		await showPanel();
		expect((await panelState())?.entries).toEqual([]);

		await pickDay(march4);

		await expect.poll(panelState).toMatchObject({
			entries: [['Work', '09:00–10:15', '1 h 15 min']],
			total: 'Total: 1 h 15 min',
		});
	});

	test('shows another day with the day buttons and goes back to today', async () => {
		await seedActivities('Work');
		await showPanel();

		await clickPanel({ label: 'Previous day' });
		await expect.poll(async () => (await panelState())?.day).toBe(yesterday());
		await clickPanel({ label: 'Next day' });
		await expect.poll(async () => (await panelState())?.day).toBe(today());
		await clickPanel({ label: 'Previous day' });
		await expect.poll(async () => (await panelState())?.day).toBe(yesterday());
		await clickPanel({ text: 'Today' });
		await expect.poll(async () => (await panelState())?.day).toBe(today());
	});

	test('does not create a note for a day without one', async () => {
		await seedActivities('Work');
		await showPanel();

		await pickDay(march4);

		expect(await vaultFiles()).toEqual([]);
		expect((await panelState())?.total).toBe('Total: 0 min');
	});

	test('shows an entry of an unknown activity as such', async () => {
		await seedActivities('Work');
		await seedDay(march4, [
			{ activity: 'gone', start: time(march4, '09:00'), end: time(march4, '10:00') },
		]);
		await showPanel();

		await pickDay(march4);

		await expect.poll(panelState).toMatchObject({
			entries: [['Unknown activity', '09:00–10:00', '1 h']],
		});
	});

	test('keeps the name of a removed activity, and its restored name', async () => {
		const { Support: support = '' } = await seedActivities('Work', 'Support');
		await seedDay(march4, [
			{ activity: support, start: time(march4, '09:00'), end: time(march4, '10:00') },
		]);
		await openSettings();

		await select('Delete', 'Support');
		await evalInObsidian({
			callback: ({ app }) => (app as unknown as InternalApp).setting.close(),
			vaultPath: vaultPath(),
		});
		await showPanel();
		await pickDay(march4);

		await expect.poll(panelState).toMatchObject({
			entries: [['Support', '09:00–10:00', '1 h']],
			starts: [{ text: 'Work', disabled: false }],
		});

		await openSettings();
		await addActivity('support');
		await evalInObsidian({
			callback: ({ app }) => (app as unknown as InternalApp).setting.close(),
			vaultPath: vaultPath(),
		});

		await expect.poll(panelState).toMatchObject({
			entries: [['support', '09:00–10:00', '1 h']],
			starts: [
				{ text: 'Work', disabled: false },
				{ text: 'support', disabled: false },
			],
		});
	});
});

describe('edit entries', () => {
	test('adds an entry to a past day', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await showPanel();
		await pickDay(march4);

		await clickPanel({ text: 'Add entry' });
		await saveEntryForm({ activity: 'Work', start: '09:00', end: '17:00' });

		await expect.poll(formOpen).toBe(false);
		expect(await noteEntries(`${march4}.md`)).toEqual([
			{
				activity: work,
				start: '2026-03-04T09:00+01:00',
				end: '2026-03-04T17:00+01:00',
			},
		]);
		await expect.poll(panelState).toMatchObject({
			entries: [['Work', '09:00–17:00', '8 h']],
			total: 'Total: 8 h',
		});
	});

	test('treats an end of 00:00 as the end of the day', async () => {
		await seedActivities('Work');
		await showPanel();
		await pickDay(march4);

		await clickPanel({ text: 'Add entry' });
		await saveEntryForm({ start: '22:00', end: '00:00' });

		await expect.poll(formOpen).toBe(false);
		expect(await noteEntries(`${march4}.md`)).toMatchObject([
			{ end: '2026-03-05T00:00+01:00' },
		]);
	});

	test('changes the end of an entry and deletes it', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await seedDay(march4, [
			{ activity: work, start: time(march4, '09:00'), end: time(march4, '17:00') },
		]);
		await showPanel();
		await pickDay(march4);
		await expect.poll(panelState).toMatchObject({ total: 'Total: 8 h' });

		await clickPanel({ row: 'Work', label: 'Edit entry' });
		await saveEntryForm({ end: '16:00' });

		await expect.poll(formOpen).toBe(false);
		await expect.poll(panelState).toMatchObject({
			entries: [['Work', '09:00–16:00', '7 h']],
			total: 'Total: 7 h',
		});
		expect(await noteEntries(`${march4}.md`)).toMatchObject([
			{ end: '2026-03-04T16:00+01:00' },
		]);

		await clickPanel({ row: 'Work', label: 'Delete entry' });

		await expect.poll(panelState).toMatchObject({
			entries: [],
			total: 'Total: 0 min',
		});
		expect(await noteEntries(`${march4}.md`)).toEqual([]);
	});

	test('keeps the running entry running when its start changes', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await seedDay(yesterday(), [
			{ activity: work, start: time(yesterday(), '22:00') },
		]);
		await seedRunningDay(yesterday());
		await showPanel();
		await pickDay(yesterday());

		await clickPanel({ row: 'Work', label: 'Edit entry' });
		await saveEntryForm({ start: '21:00' });

		await expect.poll(formOpen).toBe(false);
		await expect
			.poll(async () => (await panelState())?.entries)
			.toEqual([['Work', '21:00–running', '']]);
		const [entry] = await noteEntries(`${yesterday()}.md`);
		expect(entry?.start).toContain('T21:00');
		expect(entry).not.toHaveProperty('end');
		expect(await runningDay()).toBe(yesterday());
	});

	test('keeps the activity of an entry whose activity was removed when changing it', async () => {
		const { Old: old = '' } = await seedActivities('Work', {
			name: 'Old',
			archived: true,
		});
		await seedDay(march4, [
			{ activity: old, start: time(march4, '09:00'), end: time(march4, '10:00') },
		]);
		await showPanel();
		await pickDay(march4);

		await clickPanel({ row: 'Old', label: 'Edit entry' });
		await saveEntryForm({ end: '11:00' });

		await expect.poll(formOpen).toBe(false);
		expect(await noteEntries(`${march4}.md`)).toMatchObject([
			{ activity: old, end: '2026-03-04T11:00+01:00' },
		]);
	});
});

describe('reject invalid edits', () => {
	test('rejects an end before the start and says why', async () => {
		await seedActivities('Work');
		await showPanel();
		await pickDay(march4);

		await clickPanel({ text: 'Add entry' });
		await saveEntryForm({ start: '17:00', end: '09:00' });

		await expect.poll(formError).toBe('The end must be after the start.');
		expect(await vaultFiles()).toEqual([]);
	});

	test('rejects an overlap and says why', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await seedDay(march4, [
			{ activity: work, start: time(march4, '09:00'), end: time(march4, '12:00') },
		]);
		const before = await readNote(`${march4}.md`);
		await showPanel();
		await pickDay(march4);
		await expect.poll(panelState).toMatchObject({ total: 'Total: 3 h' });

		await clickPanel({ text: 'Add entry' });
		await saveEntryForm({ start: '11:00', end: '13:00' });

		await expect.poll(formError).toBe('The entry overlaps another entry.');
		expect(await readNote(`${march4}.md`)).toBe(before);
	});

	test('rejects an overlap with the running entry of an earlier day', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await seedDay(addDays(today(), -2), [
			{ activity: work, start: time(addDays(today(), -2), '22:00') },
		]);
		await seedRunningDay(addDays(today(), -2));
		await showPanel();
		await pickDay(yesterday());

		await clickPanel({ text: 'Add entry' });
		await saveEntryForm({ start: '09:00', end: '10:00' });

		await expect.poll(formError).toBe('The entry overlaps another entry.');
		expect(await vaultFiles()).toEqual([
			`${addDays(today(), -2)}.md`,
		]);
	});

	test('rejects a running entry that would start in the future', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		const day = today();
		await seedDay(day, [{ activity: work, start: time(day, '00:00') }]);
		await seedRunningDay(day);
		await showPanel();
		await expect
			.poll(async () => (await panelState())?.entries)
			.toEqual([['Work', '00:00–running', '']]);

		await clickPanel({ row: 'Work', label: 'Edit entry' });
		await saveEntryForm({ start: '23:59' });

		await expect
			.poll(formError)
			.toBe('A running entry cannot start in the future.');
		const [entry] = await noteEntries(`${day}.md`);
		expect(entry?.start).toContain('T00:00');
	});
});

describe('update only on changes', () => {
	test('shows a change made in the note', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		const day = today();
		await seedDay(day, [
			{ activity: work, start: time(day, '03:00'), end: time(day, '04:00') },
		]);
		await showPanel();
		await expect.poll(panelState).toMatchObject({ total: 'Total: 1 h' });

		await seedDay(day, [
			{ activity: work, start: time(day, '03:00'), end: time(day, '05:00') },
		]);

		await expect.poll(panelState).toMatchObject({
			entries: [['Work', '03:00–05:00', '2 h']],
			total: 'Total: 2 h',
		});
	});

	test('shows the entry of a note that is created later', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		await showPanel();
		const day = today();

		await seedDay(day, [
			{ activity: work, start: time(day, '03:00'), end: time(day, '04:00') },
		]);

		await expect.poll(panelState).toMatchObject({ total: 'Total: 1 h' });
	});

	test('clears the entries when the note is deleted or renamed', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		const day = today();
		await seedDay(day, [
			{ activity: work, start: time(day, '03:00'), end: time(day, '04:00') },
		]);
		await showPanel();
		await expect.poll(panelState).toMatchObject({ total: 'Total: 1 h' });

		await evalInObsidian({
			input: { path: `${day}.md` },
			callback: async ({ app, path }) => {
				const file = app.vault.getFileByPath(path);
				if (file) {
					await app.fileManager.renameFile(file, 'Elsewhere.md');
				}
			},
			vaultPath: vaultPath(),
		});
		await expect.poll(panelState).toMatchObject({ total: 'Total: 0 min' });

		await evalInObsidian({
			input: { day },
			callback: async ({ app, day }) => {
				const file = app.vault.getFileByPath('Elsewhere.md');
				if (file) {
					await app.fileManager.renameFile(file, `${day}.md`);
				}
			},
			vaultPath: vaultPath(),
		});
		await expect.poll(panelState).toMatchObject({ total: 'Total: 1 h' });

		await evalInObsidian({
			input: { path: `${day}.md` },
			callback: async ({ app, path }) => {
				const file = app.vault.getFileByPath(path);
				if (file) {
					await app.vault.delete(file);
				}
			},
			vaultPath: vaultPath(),
		});
		await expect.poll(panelState).toMatchObject({ total: 'Total: 0 min' });
	});

	test('shows new and removed activities', async () => {
		await seedActivities('Work');
		await showPanel();
		await expect
			.poll(async () => (await panelState())?.starts)
			.toEqual([{ text: 'Work', disabled: false }]);

		await seedActivities('Work', 'Support');

		await expect
			.poll(async () => (await panelState())?.starts.length)
			.toBe(2);
	});

	test('does not redraw while an entry runs and nothing changes', async () => {
		const { Work: work = '' } = await seedActivities('Work');
		const day = yesterday();
		await seedDay(day, [{ activity: work, start: time(day, '22:00') }]);
		await seedRunningDay(day);
		await showPanel();
		await expect
			.poll(async () => (await panelState())?.running)
			.toContain('Work since');
		// the draws that follow the start of the panel are done
		await new Promise((resolve) => setTimeout(resolve, 500));

		const mutations = await evalInObsidian({
			callback: async () => {
				const root = document.querySelector('.daily-time-tracker-panel');
				let count = 0;
				const observer = new MutationObserver((records) => {
					count += records.length;
				});
				observer.observe(root as Node, {
					subtree: true,
					childList: true,
					attributes: true,
					characterData: true,
				});
				await new Promise((resolve) => window.setTimeout(resolve, 2500));
				observer.disconnect();
				return count;
			},
			vaultPath: vaultPath(),
		});

		expect(mutations).toBe(0);
	});

	test('shows the new date when the user returns on a new day', async () => {
		await seedActivities('Work');
		await showPanel();
		expect((await panelState())?.day).toBe(today());

		const tomorrow = addDays(today(), 1);
		await freezeClock(frozenNow + 24 * 3_600_000);
		await evalInObsidian({
			callback: () => {
				window.dispatchEvent(new Event('focus'));
			},
			vaultPath: vaultPath(),
		});

		await expect.poll(async () => (await panelState())?.day).toBe(tomorrow);
	});

	test('stays on a picked day when the day changes', async () => {
		await seedActivities('Work');
		await showPanel();
		await pickDay(march4);

		await freezeClock(frozenNow + 24 * 3_600_000);
		await evalInObsidian({
			callback: () => {
				window.dispatchEvent(new Event('focus'));
			},
			vaultPath: vaultPath(),
		});
		await new Promise((resolve) => setTimeout(resolve, 300));

		expect((await panelState())?.day).toBe(march4);
	});

	test('updates the balance on a picked day when the day changes', async () => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await showPanel();
		await pickDay(march4);
		await expect
			.poll(async () => (await panelState())?.balance)
			.toBe('Balance of 5 weeks: -16 h');

		await freezeClock(frozenNow + 7 * 24 * 3_600_000);
		await evalInObsidian({
			callback: () => {
				window.dispatchEvent(new Event('focus'));
			},
			vaultPath: vaultPath(),
		});

		await expect
			.poll(async () => (await panelState())?.balance)
			.toBe('Balance of 5 weeks: -56 h');
		expect((await panelState())?.day).toBe(march4);
	});
});

/** Switches the emulation, which reloads the window, and waits for the plugin. */
async function emulateMobile(enabled: boolean) {
	await evalInObsidian({
		input: { enabled },
		callback: ({ app, enabled }) => {
			window.setTimeout(
				() =>
					(
						app as unknown as { emulateMobile(enabled: boolean): void }
					).emulateMobile(enabled),
				300,
			);
		},
		vaultPath: vaultPath(),
	});
	await vi.waitFor(
		async () => {
			const ready = await evalInObsidian({
				input: { enabled, pluginId },
				callback: ({ app, enabled, pluginId }) =>
					document.body.hasClass('is-mobile') === enabled &&
					app.workspace.layoutReady &&
					pluginId in
						(app as unknown as { plugins: { plugins: object } }).plugins
							.plugins,
				vaultPath: vaultPath(),
			});
			if (!ready) {
				throw new Error('Not back yet');
			}
		},
		{ timeout: 20_000, interval: 200 },
	);
}

describe('use on a narrow mobile sidebar', () => {
	test('does not scroll sideways', { timeout: 60_000 }, async () => {
		const { Work: work = '' } = await seedActivities(
			{ name: 'Work', weekly: fortyHours },
			{
				name: 'A rather long name of an activity that needs to wrap',
				weekly: fortyHours,
			},
		);
		const day = today();
		await seedDay(day, [
			{ activity: work, start: time(day, '03:00'), end: time(day, '05:00') },
			{ activity: work, start: time(day, '05:00') },
		]);
		await seedRunningDay(day);
		await emulateMobile(true);
		try {
			await showPanel();
			await evalInObsidian({
				callback: () => {
					const view = document
						.querySelector('.daily-time-tracker-panel')
						?.closest<HTMLElement>('.workspace-leaf-content');
					if (view) {
						view.style.width = '260px';
					}
				},
				vaultPath: vaultPath(),
			});

			const overflow = await evalInObsidian({
				callback: () => {
					const root = document.querySelector<HTMLElement>(
						'.daily-time-tracker-panel',
					);
					return {
						mobile: document.body.hasClass('is-mobile'),
						width: root?.clientWidth ?? 0,
						overflow: (root?.scrollWidth ?? 0) - (root?.clientWidth ?? 0),
					};
				},
				vaultPath: vaultPath(),
			});

		expect(overflow.mobile).toBe(true);
			expect(overflow.width).toBeGreaterThan(0);
			expect(overflow.overflow).toBeLessThanOrEqual(0);
		} finally {
			await emulateMobile(false);
		}
	});
});

const HOUR = 3_600_000;

/** Makes "Work", with 8 h from Monday to Friday by default, and returns its id. */
async function givenWork(weekly: WeeklyTime = fortyHours) {
	const { Work: work = '' } = await seedActivities({ name: 'Work', weekly });
	return work;
}

/** Seeds the day with one finished entry of this many hours, from 08:00. */
async function seedHours(work: string, day: string, hours: number, free = false) {
	await seedDay(
		day,
		hours > 0
			? [
					{
						activity: work,
						start: time(day, '08:00'),
						end: time(day, '08:00') + hours * HOUR,
					},
				]
			: [],
		{ free: free ? [work] : [] },
	);
}

const weekOnly = (hours: number, kind: 'target' | 'limit' = 'target'): WeeklyTime => ({
	hours,
	kind,
	spread: 'week',
	weekdays: [],
});

// the frozen today is Monday 2026-06-15
const lastWednesday = '2026-06-10';
const lastThursday = '2026-06-11';
const lastFriday = '2026-06-12';

const shown = async (key: 'week' | 'share' | 'balance' | 'free' | 'freeButton') =>
	(await panelState())?.[key];

describe('mark an activity free', () => {
	test('creates the note of a day without one and reduces the week', async () => {
		const work = await givenWork({ ...fortyHours, hours: 20 });
		await showPanel();
		await pickDay(lastWednesday);
		await expect.poll(() => shown('freeButton')).toBe('Mark free');

		await clickPanel({ text: 'Mark free' });

		await expect.poll(() => shown('free')).toBe('Free');
		expect(await shown('freeButton')).toBe('Unmark free');
		expect(await shown('week')).toBe('Week: 0 min of 16 h');
		expect(await shown('share')).toBe('Day: 0 min of 0 min');
		expect(await noteProperties(`${lastWednesday}.md`)).toEqual({
			'activities-off': [work],
		});
	});

	test('does not change the share of another activity', async () => {
		const ids = await seedActivities(
			{ name: 'Work', weekly: fortyHours },
			{ name: 'Study', weekly: fortyHours },
		);
		await seedDay(today(), [], { free: [ids.Work!] });
		await showPanel();

		await expect
			.poll(async () => (await panelState())?.activities.map((lines) => lines[2]))
			.toEqual(['Day: 0 min of 0 min', 'Day: 0 min of 8 h']);
	});

	test('removes the property when unmarked and restores the share', async () => {
		const work = await givenWork();
		await seedHours(work, today(), 0, true);
		await showPanel();
		await expect.poll(() => shown('free')).toBe('Free');

		await clickPanel({ text: 'Unmark free' });

		await expect.poll(() => shown('free')).toBeNull();
		expect(await shown('share')).toBe('Day: 0 min of 8 h');
		expect(await noteProperties(`${today()}.md`)).not.toHaveProperty(
			'activities-off',
		);
	});

	test('offers no mark for a week-only time or no weekly time', async () => {
		await seedActivities({ name: 'Sport', weekly: weekOnly(3) }, 'Plain');
		await showPanel();

		await expect.poll(() => shown('week')).toBe('Week: 0 min of 3 h');
		expect(await shown('freeButton')).toBeNull();
		expect((await panelState())?.activities).toHaveLength(1);
	});
});

describe('show the week of each activity', () => {
	test('counts time on a day without a share', async () => {
		const work = await givenWork({
			...fortyHours,
			hours: 10,
			weekdays: [1, 2],
		});
		await seedHours(work, '2026-06-17', 2);
		await showPanel();

		await expect.poll(() => shown('week')).toBe('Week: 2 h of 10 h');
		expect(await shown('share')).toBe('Day: 0 min of 5 h');
	});

	test('shows a limit as exceeded', async () => {
		const work = await givenWork(weekOnly(5, 'limit'));
		await seedHours(work, today(), 6);
		await showPanel();

		await expect.poll(() => shown('week')).toBe('Week: 6 h of 5 h, exceeded');
		expect(await shown('balance')).toBeNull();
	});

	test('shows the week of the selected day', async () => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await showPanel();
		await pickDay(lastFriday);

		await expect.poll(() => shown('week')).toBe('Week: 8 h of 40 h');
	});
});

describe('show the recent balance', () => {
	async function givenThreeDays() {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 9);
		await seedHours(work, lastThursday, 6);
		await seedHours(work, lastFriday, 8);
		return work;
	}

	test('is worked time minus target', async () => {
		await givenThreeDays();
		await showPanel();

		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: -1 h');
	});

	test('does not change with finished entries of today', async () => {
		const work = await givenThreeDays();
		await seedHours(work, today(), 3);
		await showPanel();

		await expect.poll(() => shown('week')).toBe('Week: 3 h of 40 h');
		expect(await shown('balance')).toBe('Balance of 5 weeks: -1 h');
	});

	test('does not count the running week of a week-only target', async () => {
		const work = await givenWork(weekOnly(3));
		await seedHours(work, today(), 2);
		await showPanel();

		await expect.poll(() => shown('week')).toBe('Week: 2 h of 3 h');
		expect(await shown('balance')).toBe('Balance of the last 4 weeks: 0 min');
	});

	test('counts a week-only target from its first week', async () => {
		const work = await givenWork(weekOnly(3));
		await seedHours(work, lastFriday, 4);
		await showPanel();

		await expect
			.poll(() => shown('balance'))
			.toBe('Balance of the last 4 weeks: +1 h');
	});

	test('includes time worked on a free day', async () => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await seedHours(work, lastThursday, 3, true);
		await seedHours(work, lastFriday, 8);
		await showPanel();

		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: +3 h');
	});

	test('starts at the first free mark', async () => {
		const work = await givenWork();
		await seedHours(work, lastThursday, 0, true);
		await showPanel();

		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: -8 h');
	});

	test('ignores a change in a week before the period', async () => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await showPanel();
		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: -16 h');

		// the period starts on Monday 2026-05-18
		await seedHours(work, '2026-05-13', 8);
		await seedHours(work, '2026-05-14', 1);

		await expect
			.poll(async () => (await readWeekly()).activities[0]?.balance)
			.toBe(-16 * HOUR);
		expect(await shown('balance')).toBe('Balance of 5 weeks: -16 h');
	});

	test('is 0 without entries and free marks before today', async () => {
		const work = await givenWork();
		await seedHours(work, today(), 5);
		await showPanel();

		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: 0 min');
	});
});

describe('warn about notes that cannot be read', () => {
	test.each([
		['an entry that cannot be read', `time-entries:\n  - activity: x\n`],
		['properties that cannot be parsed', `activities-off: [\n`],
		['a time-entries property that is no list', `time-entries: 5\n`],
		['an activities-off property that is no list', `activities-off: 5\n`],
	])('says so for %s', async (_, frontmatter) => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await writeNote(`${lastThursday}.md`, `---\n${frontmatter}---\n`);
		await showPanel();

		await expect
			.poll(async () => (await panelState())?.balanceWarning)
			.toBe(
				'1 note in this period cannot be read, so the balance may be wrong.',
			);
	});

	test('does not warn when all notes can be read', async () => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await showPanel();

		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: -16 h');
		expect((await panelState())?.balanceWarning).toBeNull();
	});
});

describe('keep the balance current', () => {
	test('shows a past entry that is added while the panel is open', async () => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await showPanel();
		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: -16 h');

		await track('addEntry', lastThursday, {
			activity: work,
			start: time(lastThursday, '09:00'),
			end: time(lastThursday, '17:00'),
		});

		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: -8 h');
	});

	test('shows a past day that is marked free while the panel is open', async () => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await showPanel();
		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: -16 h');

		await seedHours(work, lastThursday, 0, true);

		await expect.poll(() => shown('balance')).toBe('Balance of 5 weeks: -8 h');
	});

	test('shows a changed weekly time', async () => {
		const work = await givenWork();
		await seedHours(work, lastWednesday, 8);
		await showPanel();
		await expect.poll(() => shown('week')).toBe('Week: 0 min of 40 h');

		await evalInObsidian({
			input: { pluginId, work },
			callback: async ({ app, pluginId, work }) => {
				const plugin = (
					app as unknown as {
						plugins: {
							plugins: Record<
								string,
								{ saveActivities(activities: object[]): Promise<void> }
							>;
						};
					}
				).plugins.plugins[pluginId];
				await plugin?.saveActivities([
					{
						id: work,
						name: 'Work',
						weekly: {
							hours: 24,
							kind: 'target',
							spread: 'distributed',
							weekdays: [1, 2, 3],
						},
					},
				]);
			},
			vaultPath: vaultPath(),
		});

		await expect.poll(() => shown('week')).toBe('Week: 0 min of 24 h');
		// Wednesday 8 h, Thursday and Friday have no share any more
		expect(await shown('balance')).toBe('Balance of 5 weeks: 0 min');
	});
});

/** Sets the dates in the open period dialog and selects the button. */
function submitPeriod(button: string, from?: string, to?: string) {
	return evalInObsidian({
		input: { button, dates: [from ?? null, to ?? null] },
		callback: async ({ lib, button, dates }) => {
			const inputs = document.querySelectorAll<HTMLInputElement>(
				'.modal input[type="date"]',
			);
			dates.forEach((date, index) => {
				const input = inputs[index];
				if (date && input) {
					input.value = date;
					input.dispatchEvent(new Event('input', { bubbles: true }));
				}
			});
			const element = Array.from(
				document.querySelectorAll<HTMLElement>('.modal button'),
			).find((each) => each.textContent === button);
			if (!element) {
				throw new Error(`No ${button} button`);
			}
			await lib.clickElement({ element });
		},
		vaultPath: vaultPath(),
	});
}

describe('mark all activities free for a period', () => {
	test('marks the weekdays of two weeks from the panel', async () => {
		const ids = await seedActivities(
			{ name: 'Work', weekly: fortyHours },
			{ name: 'Study', weekly: fortyHours },
		);
		await showPanel();

		await clickPanel({ text: 'Set free period' });
		await submitPeriod('Mark free', '2026-06-15', '2026-06-28');

		await expect.poll(async () => (await vaultFiles()).length).toBe(10);
		expect(await vaultFiles()).not.toContain('2026-06-20.md');
		await expect
			.poll(async () => await noteProperties('2026-06-26.md'))
			.toEqual({ 'activities-off': [ids.Work, ids.Study] });
	});

	test('marks only the activities with a share on the weekday', async () => {
		const ids = await seedActivities(
			{ name: 'Work', weekly: { ...fortyHours, weekdays: [1, 2] } },
			{ name: 'Study', weekly: { ...fortyHours, weekdays: [2] } },
			{ name: 'Sport', weekly: weekOnly(3) },
		);

		expect(await track('setFreePeriod', '2026-06-15', '2026-06-15', true)).toEqual({
			value: 1,
		});

		expect(await noteProperties('2026-06-15.md')).toEqual({
			'activities-off': [ids.Work],
		});
	});

	test('unmarks the marks in a period', async () => {
		const work = await givenWork();
		await seedHours(work, '2026-06-15', 0, true);
		await seedHours(work, '2026-06-16', 0, true);

		expect(await track('setFreePeriod', '2026-06-15', '2026-06-19', false)).toEqual({
			value: 2,
		});

		expect(await noteProperties('2026-06-15.md')).not.toHaveProperty('activities-off');
		expect(await vaultFiles()).toHaveLength(2);
	});

	test('rejects a period that ends before it starts or is too long', async () => {
		await givenWork();
		await showPanel();
		await clickPanel({ text: 'Set free period' });

		await submitPeriod('Mark free', '2026-06-16', '2026-06-15');

		await expect
			.poll(() =>
				evalInObsidian({
					callback: () =>
						document.querySelector('.modal .daily-time-tracker-error')
							?.textContent,
					vaultPath: vaultPath(),
				}),
			)
			.toBe('The end date is before the start date.');
		expect(await track('setFreePeriod', '2026-01-01', '2027-01-02', true)).toEqual({
			error: 'The range is longer than 366 days.',
		});
		expect(await vaultFiles()).toEqual([]);
		await evalInObsidian({
			callback: ({ lib }) => lib.pressKey({ key: 'Escape' }),
			vaultPath: vaultPath(),
		});
	});
});
