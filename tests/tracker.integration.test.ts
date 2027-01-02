import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
	formatTimestamp,
	parseEntries,
	totalDuration,
} from '../src/entries';
import {
	configureDailyNotes,
	deleteNote,
	freezeClock,
	frozenNow,
	frozenToday,
	noteEntries,
	noteProperties,
	readDay,
	readNote,
	restoreClock,
	runningDay,
	seedActivities,
	seedRunningDay,
	track,
	vaultFiles,
	writeNote,
	fortyHours,
} from './notes';
import { restartApp, resetPlugin } from './plugin';

/** Local times in March 2026, before the clocks move on the 29th. */
const at = (day: string, time: string, offset = '+01:00') =>
	Date.parse(`${day}T${time}:00${offset}`);
const march4 = '2026-03-04';

afterEach(restoreClock);

let work: string;
let support: string;

beforeEach(async () => {
	await restoreClock();
	await resetPlugin();
	await freezeClock(frozenNow);
	({ Work: work = '', Support: support = '' } = await seedActivities(
		'Work',
		'Support',
	));
});

/** A note with a running entry of an earlier day, as left by an earlier start. */
async function seedRunning(day: string, time: string) {
	await writeNote(
		`${day}.md`,
		`---\ntime-entries:\n  - activity: ${work}\n    start: ${formatTimestamp(at(day, time))}\n---\n`,
	);
	await seedRunningDay(day);
}

describe('store entries in the daily note', () => {
	test('stores the id and start and leaves the rest of the note', async () => {
		const today = frozenToday;
		await writeNote(
			`${today}.md`,
			'---\nmood: good\ntags:\n  - daily\n---\n# Today\n\nSome *text*.\n',
		);

		const outcome = await track('start', work);

		expect(outcome).toEqual({ value: null });
		const properties = await noteProperties(`${today}.md`);
		expect(properties).toMatchObject({ mood: 'good', tags: ['daily'] });
		const entries = (properties?.['time-entries'] ?? []) as {
			activity: string;
			start: string;
		}[];
		expect(entries).toHaveLength(1);
		expect(entries[0]?.activity).toBe(work);
		expect(entries[0]?.start).toMatch(
			/^\d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d$/,
		);
		expect(await readNote(`${today}.md`)).toMatch(
			/\n---\n# Today\n\nSome \*text\*\.\n$/,
		);
	});

	test('reads the timestamps back as they were written', async () => {
		await track('start', work, at(march4, '09:00'));
		await track('stop', at(march4, '10:30'));

		expect(await noteEntries(`${march4}.md`)).toEqual([
			{
				activity: work,
				start: '2026-03-04T09:00+01:00',
				end: '2026-03-04T10:30+01:00',
			},
		]);
		await expect
			.poll(async () => (await readDay(march4)).entries)
			.toEqual([
				{
					activity: work,
					start: at(march4, '09:00'),
					end: at(march4, '10:30'),
				},
			]);
	});

	test('leaves a note with unreadable frontmatter unchanged and says why', async () => {
		const content = '---\ntime-entries: [unclosed\n---\nText\n';
		const today = frozenToday;
		await writeNote(`${today}.md`, content);

		const outcome = await track('start', work);

		expect(outcome).toMatchObject({
			error: expect.stringContaining(`${today}.md was not changed`),
		});
		expect(await readNote(`${today}.md`)).toBe(content);
		expect(await runningDay()).toBeNull();
	});

	test('leaves a note unchanged whose time-entries is not a list', async () => {
		const content = '---\ntime-entries: nothing\n---\nText\n';
		await writeNote(`${march4}.md`, content);

		const outcome = await track('start', work, at(march4, '09:00'));

		expect(outcome).toMatchObject({
			error: expect.stringContaining('is not a list'),
		});
		expect(await readNote(`${march4}.md`)).toBe(content);
	});
});

describe('find and create daily notes', () => {
	test('creates the missing note and its folders from the template', async () => {
		await writeNote(
			'Templates/Daily.md',
			'---\ntags: daily\n---\n# {{title}}\n{{date}} {{date:DD.MM.YYYY}} {{time:HH}}h\n',
		);
		await configureDailyNotes({
			folder: 'Journal',
			format: 'YYYY/WW/YYYY-MM-DD',
			template: 'Templates/Daily',
		});
		const path = 'Journal/2026/10/2026-03-04.md';
		expect(await readNote(path)).toBeNull();

		await track('start', work, at(march4, '09:30'));

		const text = await readNote(path);
		expect(text).toContain('# 2026-03-04\n2026-03-04 04.03.2026 ');
		expect(text).toMatch(/\d\dh\n$/);
		expect(await noteProperties(path)).toEqual({
			tags: 'daily',
			'time-entries': [
				{ activity: work, start: '2026-03-04T09:30+01:00' },
			],
		});
	});

	test('uses the defaults of the Daily notes plugin when nothing is set', async () => {
		await track('start', work, at(march4, '09:00'));

		expect(await vaultFiles()).toEqual(['2026-03-04.md']);
	});

	test('does not create a note when reading a day', async () => {
		await configureDailyNotes({ folder: 'Journal' });

		const day = await readDay(march4);

		expect(day).toEqual({ hasNote: false, entries: [], unreadable: 0, free: [] });
		expect(await vaultFiles()).toEqual([]);
	});
});

describe('start an activity', () => {
	test('creates a running entry in today’s note', async () => {
		const today = frozenToday;

		await track('start', work);

		const entries = await noteEntries(`${today}.md`);
		expect(entries).toHaveLength(1);
		expect(entries[0]).toMatchObject({ activity: work });
		expect(entries[0]).not.toHaveProperty('end');
		expect(await runningDay()).toBe(today);
	});

	test('ends the running entry when another activity starts', async () => {
		await track('start', work, at(march4, '09:00'));

		await track('start', support, at(march4, '11:15'));

		expect(await noteEntries(`${march4}.md`)).toEqual([
			{
				activity: work,
				start: '2026-03-04T09:00+01:00',
				end: '2026-03-04T11:15+01:00',
			},
			{ activity: support, start: '2026-03-04T11:15+01:00' },
		]);
	});

	test('keeps one running entry when started twice at once', async () => {
		const today = frozenToday;

		await Promise.all([track('start', work), track('start', support)]);

		const entries = await noteEntries(`${today}.md`);
		expect(entries.filter((entry) => !entry.end)).toHaveLength(1);
	});

	test('refuses an activity that does not exist or was removed', async () => {
		const { Old: old = '' } = await seedActivities('Work', {
			name: 'Old',
			archived: true,
		});

		expect(await track('start', old)).toHaveProperty('error');
		expect(await track('start', 'missing')).toHaveProperty('error');
		expect(await vaultFiles()).toEqual([]);
	});
});

describe('stop the running entry', () => {
	test('ends the entry and leaves nothing running', async () => {
		await track('start', work, at(march4, '09:00'));

		const outcome = await track('stop', at(march4, '17:00'));

		expect(outcome).toEqual({ value: true });
		expect(await noteEntries(`${march4}.md`)).toEqual([
			{
				activity: work,
				start: '2026-03-04T09:00+01:00',
				end: '2026-03-04T17:00+01:00',
			},
		]);
		expect(await runningDay()).toBeNull();
		expect(await track('stop', at(march4, '17:01'))).toEqual({
			value: false,
		});
	});

	test('removes an entry that starts and ends in the same minute', async () => {
		await track('start', work, at(march4, '09:00') + 10_000);

		await track('stop', at(march4, '09:00') + 50_000);

		expect(await noteEntries(`${march4}.md`)).toEqual([]);
		expect(await runningDay()).toBeNull();
	});
});

describe('split at midnight', () => {
	test('splits an entry that started yesterday', async () => {
		await seedRunning('2026-03-03', '22:00');

		await track('stop', at(march4, '01:00'));

		expect(await noteEntries('2026-03-03.md')).toEqual([
			{
				activity: work,
				start: '2026-03-03T22:00+01:00',
				end: '2026-03-04T00:00+01:00',
			},
		]);
		expect(await noteEntries('2026-03-04.md')).toEqual([
			{
				activity: work,
				start: '2026-03-04T00:00+01:00',
				end: '2026-03-04T01:00+01:00',
			},
		]);
		expect(await runningDay()).toBeNull();
	});

	test('writes every day of an entry that started days ago', async () => {
		await seedRunning('2026-03-02', '22:00');

		await track('stop', at(march4, '10:00'));

		expect(await noteEntries('2026-03-02.md')).toMatchObject([
			{ start: '2026-03-02T22:00+01:00', end: '2026-03-03T00:00+01:00' },
		]);
		expect(await noteEntries('2026-03-03.md')).toMatchObject([
			{ start: '2026-03-03T00:00+01:00', end: '2026-03-04T00:00+01:00' },
		]);
		expect(await noteEntries('2026-03-04.md')).toMatchObject([
			{ start: '2026-03-04T00:00+01:00', end: '2026-03-04T10:00+01:00' },
		]);
	});

	test('counts the time actually elapsed when clocks move forward', async () => {
		await seedRunning('2026-03-28', '22:00');

		await track('stop', at('2026-03-29', '08:00', '+02:00'));

		const [first] = parseEntries(await noteEntries('2026-03-28.md')).entries;
		const [second] = parseEntries(
			await noteEntries('2026-03-29.md'),
		).entries;
		expect(await noteEntries('2026-03-29.md')).toMatchObject([
			{ start: '2026-03-29T00:00+01:00', end: '2026-03-29T08:00+02:00' },
		]);
		const hour = 3_600_000;
		expect(totalDuration([first ?? never(), second ?? never()])).toBe(9 * hour);
	});

	test('can be repeated after a failure and skips days it already wrote', async () => {
		await seedRunning('2026-03-03', '22:00');
		// a stop that failed after it wrote the later day
		await writeNote(
			'2026-03-04.md',
			`---\ntime-entries:\n  - activity: ${work}\n    start: 2026-03-04T00:00+01:00\n    end: 2026-03-04T01:00+01:00\n---\n`,
		);

		await track('stop', at(march4, '01:00'));

		expect(await noteEntries('2026-03-04.md')).toHaveLength(1);
		expect(await noteEntries('2026-03-03.md')).toMatchObject([
			{ end: '2026-03-04T00:00+01:00' },
		]);
	});

	test('does not add a second entry when the repeated stop is a minute later', async () => {
		await seedRunning('2026-03-03', '22:00');
		await writeNote(
			'2026-03-04.md',
			`---\ntime-entries:\n  - activity: ${work}\n    start: 2026-03-04T00:00+01:00\n    end: 2026-03-04T01:00+01:00\n---\n`,
		);

		await track('stop', at(march4, '01:05'));

		expect(await noteEntries('2026-03-04.md')).toEqual([
			{
				activity: work,
				start: '2026-03-04T00:00+01:00',
				end: '2026-03-04T01:00+01:00',
			},
		]);
		expect(await noteEntries('2026-03-03.md')).toMatchObject([
			{ end: '2026-03-04T00:00+01:00' },
		]);
	});
});

describe('keep the running entry', () => {
	test('can still be stopped after Obsidian restarts', { timeout: 30_000 }, async () => {
		await track('start', work, at(march4, '09:00'));

		await restartApp();

		expect(await runningDay()).toBe(march4);
		expect(await track('stop', at(march4, '10:00'))).toEqual({
			value: true,
		});
		expect(await noteEntries(`${march4}.md`)).toMatchObject([
			{ end: '2026-03-04T10:00+01:00' },
		]);
	});

	test('finds the running entry of today or yesterday without the stored day', async () => {
		await seedRunning('2026-03-03', '22:00');
		await seedRunningDay(undefined);

		const outcome = await track<{ day: string }>(
			'locateRunning',
			at(march4, '08:00'),
		);

		expect(outcome).toMatchObject({ value: { day: '2026-03-03' } });
		expect(await runningDay()).toBe('2026-03-03');
	});

	test('does not search further back than yesterday', async () => {
		await seedRunning('2026-03-01', '22:00');
		await seedRunningDay(undefined);

		expect(await track('locateRunning', at(march4, '08:00'))).toEqual({
			value: null,
		});
	});

	test('forgets a stored day whose entry was ended in the note', async () => {
		await track('start', work, at(march4, '09:00'));
		await writeNote(
			`${march4}.md`,
			`---\ntime-entries:\n  - activity: ${work}\n    start: 2026-03-04T09:00+01:00\n    end: 2026-03-04T10:00+01:00\n---\n`,
		);

		expect(await track('stop', at(march4, '11:00'))).toEqual({
			value: false,
		});
		expect(await runningDay()).toBeNull();
		expect(await noteEntries(`${march4}.md`)).toMatchObject([
			{ end: '2026-03-04T10:00+01:00' },
		]);
	});

	test('keeps the stored day and refuses to start while its note cannot be read', async () => {
		await track('start', work, at(march4, '09:00'));
		const broken = '---\ntime-entries: [unclosed\n---\n';
		await writeNote(`${march4}.md`, broken);

		expect(await track('stop', at(march4, '10:00'))).toMatchObject({
			error: expect.stringContaining(`${march4}.md was not changed`),
		});
		expect(await track('start', support, at(march4, '10:00'))).toHaveProperty(
			'error',
		);

		expect(await runningDay()).toBe(march4);
		expect(await readNote(`${march4}.md`)).toBe(broken);
		expect(await vaultFiles()).toEqual([`${march4}.md`]);
	});

	test('forgets a stored day whose note was deleted', async () => {
		await track('start', work, at(march4, '09:00'));
		await deleteNote(`${march4}.md`);

		expect(await track('stop', at(march4, '11:00'))).toEqual({
			value: false,
		});
		expect(await runningDay()).toBeNull();
	});
});

describe('keep entries the plugin cannot read', () => {
	test('keeps a broken item and leaves it out of the total', async () => {
		await writeNote(
			`${march4}.md`,
			`---\ntime-entries:\n  - activity: ${work}\n    start: 2026-03-04T09:00+01:00\n    end: 2026-03-04T10:00+01:00\n  - activity: ${work}\n    end: 2026-03-04T12:00+01:00\n---\n`,
		);

		await track('addEntry', march4, {
			activity: support,
			start: at(march4, '13:00'),
			end: at(march4, '14:00'),
		});

		const entries = await noteEntries(`${march4}.md`);
		expect(entries).toHaveLength(3);
		expect(entries[1]).toEqual({
			activity: work,
			end: '2026-03-04T12:00+01:00',
		});
		await expect.poll(async () => (await readDay(march4)).unreadable).toBe(1);
		const { entries: readable } = await readDay(march4);
		expect(readable).toHaveLength(2);
		expect(totalDuration(readable)).toBe(2 * 3_600_000);
	});
});

describe('mark an activity free in the daily note', () => {
	async function givenDistributed() {
		const ids = await seedActivities(
			{ name: 'Work', weekly: fortyHours },
			{ name: 'Study', weekly: fortyHours },
			'Plain',
		);
		return ids as { Work: string; Study: string; Plain: string };
	}

	test('creates the note with the mark and keeps the entries', async () => {
		const { Work: id } = await givenDistributed();

		expect(await track('setFree', march4, id, true)).toEqual({ value: null });

		expect(await noteProperties(`${march4}.md`)).toEqual({ 'activities-off': [id] });
		await track('addEntry', march4, {
			activity: id,
			start: at(march4, '09:00'),
			end: at(march4, '10:00'),
		});
		expect(await noteProperties(`${march4}.md`)).toMatchObject({
			'activities-off': [id],
			'time-entries': [{ activity: id }],
		});
	});

	test('keeps the marks of others and removes the property with the last', async () => {
		const { Work: work, Study: study } = await givenDistributed();
		await writeNote(
			`${march4}.md`,
			`---\nactivities-off:\n  - ${work}\n  - ${study}\ntags: [a]\n---\nText\n`,
		);

		await track('setFree', march4, work, false);
		expect(await noteProperties(`${march4}.md`)).toEqual({
			'activities-off': [study],
			tags: ['a'],
		});

		await track('setFree', march4, study, false);
		expect(await noteProperties(`${march4}.md`)).toEqual({ tags: ['a'] });
		expect(await readNote(`${march4}.md`)).toContain('Text');
	});

	test('does not create a note when unmarking a day without one', async () => {
		const { Work: id } = await givenDistributed();

		await track('setFree', march4, id, false);

		expect(await readNote(`${march4}.md`)).toBeNull();
	});

	test('rejects an activity that is not distributed', async () => {
		const { Plain: id } = await givenDistributed();

		expect(await track('setFree', march4, id, true)).toEqual({
			error: 'Only an activity with a distributed weekly time can be marked free.',
		});
		expect(await vaultFiles()).toEqual([]);
	});

	test('refuses a note whose properties cannot be read', async () => {
		const { Work: id } = await givenDistributed();
		await writeNote(`${march4}.md`, `---\nactivities-off: [\n---\n`);

		const result = await track('setFree', march4, id, true);

		expect(result).toMatchObject({ error: expect.stringContaining('was not changed') });
		expect(await readNote(`${march4}.md`)).toBe(`---\nactivities-off: [\n---\n`);
	});
});

function never(): never {
	throw new Error('Expected an entry');
}
