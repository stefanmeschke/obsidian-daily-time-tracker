import { describe, expect, test } from 'vitest';
import {
	type Entry,
	addDays,
	dayOf,
	dayStart,
	formatDuration,
	formatTime,
	formatTimestamp,
	parseEntries,
	parseEntry,
	parseTimestamp,
	serializeEntry,
	splitAtMidnight,
	timeOnDay,
	totalDuration,
	validateEntry,
} from '../src/entries';

const at = (stamp: string) => Date.parse(stamp);

describe('time zone', () => {
	test('is Berlin for these tests', () => {
		expect(formatTimestamp(at('2026-12-30T08:00:00Z'))).toBe(
			'2026-12-30T09:00+01:00',
		);
		expect(formatTimestamp(at('2026-07-01T07:00:00Z'))).toBe(
			'2026-07-01T09:00+02:00',
		);
	});
});

describe('timestamps', () => {
	test('round trip', () => {
		const time = at('2026-12-30T09:00:00+01:00');
		expect(parseTimestamp(formatTimestamp(time))).toBe(time);
	});

	test.each(['', '2026-12-30', '2026-12-30T09:00', '09:00', 'yesterday'])(
		'rejects "%s"',
		(value) => {
			expect(parseTimestamp(value)).toBeUndefined();
		},
	);

	test('rejects what is not a string', () => {
		expect(parseTimestamp(undefined)).toBeUndefined();
		expect(parseTimestamp(42)).toBeUndefined();
	});

	test('finds the local day', () => {
		expect(dayOf(at('2026-12-30T23:30:00+01:00'))).toBe('2026-12-30');
		expect(dayOf(dayStart('2026-12-31'))).toBe('2026-12-31');
	});
});

describe('parseEntries', () => {
	const valid = {
		activity: 'a',
		start: '2026-12-30T09:00+01:00',
		end: '2026-12-30T10:00+01:00',
	};

	test('reads entries in order of start and counts broken items', () => {
		const result = parseEntries([
			{ activity: 'b', start: '2026-12-30T12:00+01:00' },
			{ activity: 'a' },
			valid,
			'text',
			null,
			{ ...valid, end: 'later' },
			{ ...valid, end: valid.start },
			{ start: valid.start },
		]);

		expect(result.unreadable).toBe(6);
		expect(result.entries).toEqual([
			parseEntry(valid),
			{ activity: 'b', start: at('2026-12-30T12:00+01:00') },
		]);
	});

	test('treats a missing or foreign property as empty', () => {
		expect(parseEntries(undefined)).toEqual({ entries: [], unreadable: 0 });
		expect(parseEntries('x')).toEqual({ entries: [], unreadable: 0 });
	});

	test('serializes what it parses', () => {
		expect(serializeEntry(parseEntry(valid) as Entry)).toEqual(valid);
		const running = { activity: 'a', start: valid.start };
		expect(serializeEntry(parseEntry(running) as Entry)).toEqual(running);
	});
});

describe('totals', () => {
	test('adds finished entries only', () => {
		const hour = 3_600_000;
		expect(
			totalDuration([
				{ activity: 'a', start: 0, end: 2 * hour },
				{ activity: 'a', start: 3 * hour, end: 4.5 * hour },
				{ activity: 'a', start: 5 * hour },
			]),
		).toBe(3.5 * hour);
	});

	test.each([
		[0, '0 min'],
		[45 * 60_000, '45 min'],
		[120 * 60_000, '2 h'],
		[210 * 60_000, '3 h 30 min'],
	])('formats %i ms as %s', (duration, text) => {
		expect(formatDuration(duration)).toBe(text);
	});
});

describe('splitAtMidnight', () => {
	const segments = (start: string, now: string) =>
		splitAtMidnight(at(start), at(now)).map(
			({ start, end }) =>
				`${formatTimestamp(start)} ${formatTimestamp(end)}`,
		);

	test('keeps an entry of one day whole', () => {
		expect(segments('2026-12-30T09:00+01:00', '2026-12-30T17:00:30+01:00')).toEqual([
			'2026-12-30T09:00+01:00 2026-12-30T17:00+01:00',
		]);
	});

	test('splits over midnight', () => {
		expect(segments('2026-12-30T22:00+01:00', '2026-12-31T01:00+01:00')).toEqual([
			'2026-12-30T22:00+01:00 2026-12-31T00:00+01:00',
			'2026-12-31T00:00+01:00 2026-12-31T01:00+01:00',
		]);
	});

	test('splits over several days', () => {
		expect(segments('2026-12-29T22:00+01:00', '2026-12-31T01:00+01:00')).toEqual([
			'2026-12-29T22:00+01:00 2026-12-30T00:00+01:00',
			'2026-12-30T00:00+01:00 2026-12-31T00:00+01:00',
			'2026-12-31T00:00+01:00 2026-12-31T01:00+01:00',
		]);
	});

	test('adds no empty segment when stopped at midnight', () => {
		expect(segments('2026-12-30T22:00+01:00', '2026-12-31T00:00:20+01:00')).toEqual([
			'2026-12-30T22:00+01:00 2026-12-31T00:00+01:00',
		]);
	});

	test('discards what starts and ends in the same minute', () => {
		expect(segments('2026-12-30T09:00+01:00', '2026-12-30T09:00:59+01:00')).toEqual([]);
	});

	test('discards an end before the start', () => {
		expect(segments('2026-12-30T09:05+01:00', '2026-12-30T09:00+01:00')).toEqual([]);
	});

	test('measures the time actually elapsed when clocks move forward', () => {
		// 2026-03-29: 02:00 became 03:00, so the day has 23 hours
		const result = splitAtMidnight(
			at('2026-03-28T22:00+01:00'),
			at('2026-03-29T08:00+02:00'),
		);

		expect(result).toHaveLength(2);
		expect(result[1]?.end).toBe(at('2026-03-29T08:00+02:00'));
		expect((result[1]?.end ?? 0) - (result[1]?.start ?? 0)).toBe(
			7 * 3_600_000,
		);
		expect(totalDuration(result.map((s) => ({ activity: 'a', ...s })))).toBe(
			9 * 3_600_000,
		);
	});

	test('measures the time actually elapsed when clocks move back', () => {
		// 2026-10-25: 03:00 became 02:00, so the day has 25 hours
		const [first, second] = splitAtMidnight(
			at('2026-10-24T23:00+02:00'),
			at('2026-10-26T00:00+01:00'),
		);

		expect(first?.end).toBe(at('2026-10-25T00:00+02:00'));
		expect(second?.end).toBe(at('2026-10-26T00:00+01:00'));
		expect((second?.end ?? 0) - (second?.start ?? 0)).toBe(25 * 3_600_000);
	});
});

describe('validateEntry', () => {
	const entry = (start: string, end?: string): Entry => ({
		activity: 'a',
		start: at(start),
		...(end ? { end: at(end) } : {}),
	});
	const now = at('2026-12-30T12:00+01:00');
	const morning = entry('2026-12-30T09:00+01:00', '2026-12-30T12:00+01:00');

	test('accepts an entry that touches another', () => {
		expect(
			validateEntry(entry('2026-12-30T12:00+01:00', '2026-12-30T13:00+01:00'), [morning], now),
		).toBeUndefined();
	});

	test('rejects an end at or before the start', () => {
		const reason = 'The end must be after the start.';
		expect(
			validateEntry(entry('2026-12-30T17:00+01:00', '2026-12-30T09:00+01:00'), [], now),
		).toBe(reason);
		expect(
			validateEntry(entry('2026-12-30T09:00+01:00', '2026-12-30T09:00+01:00'), [], now),
		).toBe(reason);
	});

	test('rejects an overlap', () => {
		expect(
			validateEntry(entry('2026-12-30T11:00+01:00', '2026-12-30T13:00+01:00'), [morning], now),
		).toBe('The entry overlaps another entry.');
	});

	test('rejects an overlap with the running entry, which lasts forever', () => {
		const running = entry('2026-12-30T10:00+01:00');
		expect(
			validateEntry(entry('2026-12-30T11:00+01:00', '2026-12-30T11:30+01:00'), [running], now),
		).toBeDefined();
		expect(
			validateEntry(entry('2026-12-30T08:00+01:00', '2026-12-30T10:00+01:00'), [running], now),
		).toBeUndefined();
	});

	test('rejects a running entry that overlaps a finished one', () => {
		expect(
			validateEntry(entry('2026-12-30T11:00+01:00'), [morning], now),
		).toBeDefined();
	});

	test('rejects a running entry that starts in the future', () => {
		expect(
			validateEntry(entry('2026-12-30T12:01+01:00'), [], now),
		).toBe('A running entry cannot start in the future.');
		expect(validateEntry(entry('2026-12-30T12:00+01:00'), [], now)).toBeUndefined();
	});
});

describe('days and times of day', () => {
	test('adds days across months and daylight saving', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
		expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
	});

	test('reads a time of day on a day', () => {
		const time = timeOnDay('2026-12-30', '09:05');

		expect(time).toBe(at('2026-12-30T09:05+01:00'));
		expect(formatTime(time ?? 0)).toBe('09:05');
	});

	test('reads 00:00 as the start or, for an end, as the end of the day', () => {
		expect(timeOnDay('2026-12-30', '00:00')).toBe(
			at('2026-12-30T00:00+01:00'),
		);
		expect(timeOnDay('2026-12-30', '00:00', true)).toBe(
			at('2026-12-31T00:00+01:00'),
		);
	});

	test('rejects a time that clocks skip when they move forward', () => {
		expect(timeOnDay('2026-03-29', '02:30')).toBeUndefined();
		expect(timeOnDay('2026-03-29', '03:30')).toBe(
			at('2026-03-29T03:30+02:00'),
		);
	});

	test.each(['', '9:00', '24:00', '09:60', 'ab:cd'])(
		'rejects the time "%s"',
		(text) => {
			expect(timeOnDay('2026-12-30', text)).toBeUndefined();
		},
	);
});
