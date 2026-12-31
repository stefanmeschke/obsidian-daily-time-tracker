import { describe, expect, test } from 'vitest';
import {
	type DayFacts,
	type Target,
	DEFAULT_TARGET,
	dayTarget,
	formatBalance,
	isValidTarget,
	parseWeeklyHours,
	periodDays,
	recentBalance,
	weekStart,
	weekTotal,
	weekdayOf,
} from '../src/balance';
import type { Day } from '../src/entries';

const HOUR = 3_600_000;

// 2026-06-15 is a Monday
const monday = '2026-06-15';

/** Facts for days with this many worked hours; `off` marks a day off. */
function facts(
	days: Record<Day, number | { hours: number; off?: true } | 'off'>,
): Map<Day, DayFacts> {
	return new Map(
		Object.entries(days).map(([day, value]) => {
			const { hours, off } =
				value === 'off'
					? { hours: 0, off: true }
					: typeof value === 'number'
						? { hours: value, off: undefined }
						: value;
			return [
				day,
				{ worked: hours * HOUR, hasEntries: hours > 0, off: off === true },
			];
		}),
	);
}

describe('weekdays', () => {
	test.each([
		['2026-06-15', 1],
		['2026-06-20', 6],
		['2026-06-21', 7],
	])('%s is weekday %i', (day, weekday) => {
		expect(weekdayOf(day)).toBe(weekday);
	});

	test('the week starts on Monday', () => {
		expect(weekStart('2026-06-21')).toBe('2026-06-15');
		expect(weekStart('2026-06-15')).toBe('2026-06-15');
	});
});

describe('day target', () => {
	test('is 8 h from Monday to Friday and 0 on the weekend by default', () => {
		const targets = ['15', '16', '17', '18', '19', '20', '21'].map(
			(date) => dayTarget(`2026-06-${date}`, DEFAULT_TARGET, false) / HOUR,
		);
		expect(targets).toEqual([8, 8, 8, 8, 8, 0, 0]);
	});

	test('divides the weekly hours by the working days', () => {
		const partTime: Target = { weeklyHours: 24, workingDays: [1, 2, 3] };
		const targets = ['15', '16', '17', '18', '19'].map(
			(date) => dayTarget(`2026-06-${date}`, partTime, false) / HOUR,
		);
		expect(targets).toEqual([8, 8, 8, 0, 0]);
	});

	test('is 0 on a day off', () => {
		expect(dayTarget(monday, DEFAULT_TARGET, true)).toBe(0);
	});
});

describe('target validation', () => {
	test.each(['40', ' 7.5 ', '7,5', '0'])('accepts "%s" hours', (text) => {
		expect(parseWeeklyHours(text)).toBeDefined();
	});

	test.each(['-1', 'abc', '', '1e3', '169', '4 0'])(
		'rejects "%s" hours',
		(text) => {
			expect(parseWeeklyHours(text)).toBeUndefined();
		},
	);

	test('parses decimals with a comma', () => {
		expect(parseWeeklyHours('7,5')).toBe(7.5);
	});

	test('rejects a target without working days', () => {
		expect(isValidTarget({ weeklyHours: 40, workingDays: [] })).toBe(false);
		expect(isValidTarget(DEFAULT_TARGET)).toBe(true);
	});
});

describe('week total', () => {
	test('sums the finished time against the targets of the week', () => {
		const result = weekTotal(
			'2026-06-17',
			DEFAULT_TARGET,
			facts({
				'2026-06-15': 8,
				'2026-06-16': 6,
				'2026-06-17': 6,
				'2026-06-18': 'off',
			}),
		);
		expect(result).toEqual({ worked: 20 * HOUR, target: 32 * HOUR });
	});

	test('counts a Sunday as part of the week that began on Monday', () => {
		const result = weekTotal(
			'2026-06-21',
			DEFAULT_TARGET,
			facts({ '2026-06-15': 8, '2026-06-22': 8 }),
		);
		expect(result).toEqual({ worked: 8 * HOUR, target: 40 * HOUR });
	});
});

describe('recent balance', () => {
	test('is worked time minus target', () => {
		const result = recentBalance(
			'2026-06-18',
			DEFAULT_TARGET,
			facts({ '2026-06-15': 9, '2026-06-16': 6, '2026-06-17': 8 }),
		);
		expect(result).toBe(-1 * HOUR);
	});

	test('does not count today', () => {
		const base = facts({ '2026-06-15': 9 });
		const withToday = facts({ '2026-06-15': 9, '2026-06-16': 3 });
		expect(recentBalance('2026-06-16', DEFAULT_TARGET, withToday)).toBe(
			recentBalance('2026-06-16', DEFAULT_TARGET, base),
		);
	});

	test('counts time worked on a day off', () => {
		const result = recentBalance(
			'2026-06-17',
			DEFAULT_TARGET,
			facts({
				'2026-06-15': 8,
				'2026-06-16': { hours: 3, off: true },
			}),
		);
		expect(result).toBe(3 * HOUR);
	});

	test('starts at the first day with an entry', () => {
		const result = recentBalance(
			'2026-06-22',
			DEFAULT_TARGET,
			facts({ '2026-06-17': 8 }),
		);
		// Wednesday 8 h of 8 h, Thursday and Friday 0 of 8 h each
		expect(result).toBe(-16 * HOUR);
	});

	test('starts at the first day marked off', () => {
		const result = recentBalance(
			'2026-06-18',
			DEFAULT_TARGET,
			facts({ '2026-06-16': 'off' }),
		);
		// Wednesday has no time of 8 h
		expect(result).toBe(-8 * HOUR);
	});

	test('does not read weeks before the period', () => {
		const days = periodDays(monday);
		expect(days).toHaveLength(35);
		expect(days[0]).toBe('2026-05-18');
		expect(days[34]).toBe('2026-06-21');
		const older = facts({ '2026-05-15': 12, '2026-06-01': 8 });
		const result = recentBalance(monday, DEFAULT_TARGET, older);
		// from Monday 1 June: 8 h worked, 4 days without time, 5 days of the
		// last week without time
		expect(result).toBe(-72 * HOUR);
		const changed = facts({ '2026-05-15': 1, '2026-06-01': 8 });
		expect(recentBalance(monday, DEFAULT_TARGET, changed)).toBe(result);
	});

	test('is 0 without entries and day-off marks', () => {
		expect(recentBalance(monday, DEFAULT_TARGET, facts({}))).toBe(0);
		expect(
			recentBalance(monday, DEFAULT_TARGET, facts({ [monday]: 5 })),
		).toBe(0);
	});

	test('follows a changed target for past weeks', () => {
		const worked = facts({ '2026-06-15': 6, '2026-06-16': 6 });
		const partTime: Target = { weeklyHours: 24, workingDays: [1, 2, 3] };
		expect(recentBalance('2026-06-17', partTime, worked)).toBe(-4 * HOUR);
		expect(recentBalance('2026-06-17', DEFAULT_TARGET, worked)).toBe(
			-4 * HOUR,
		);
		const fewer: Target = { weeklyHours: 20, workingDays: [1, 2] };
		expect(recentBalance('2026-06-17', fewer, worked)).toBe(-8 * HOUR);
	});
});

describe('format balance', () => {
	test.each([
		[0, '0 min'],
		[3 * HOUR, '+3 h'],
		[-90 * 60_000, '-1 h 30 min'],
		[10_000, '0 min'],
		[-10_000, '0 min'],
	])('%i ms is %s', (balance, text) => {
		expect(formatBalance(balance)).toBe(text);
	});
});

describe('date boundaries', () => {
	test('a week across the change to summer time has 7 days', () => {
		// 2026-03-29 is the Sunday on which the clocks move
		expect(weekStart('2026-03-29')).toBe('2026-03-23');
		const days = periodDays('2026-03-29');
		expect(days).toHaveLength(35);
		expect(days[0]).toBe('2026-02-23');
		expect(days[34]).toBe('2026-03-29');
		expect(new Set(days).size).toBe(35);
		expect(weekdayOf('2026-03-29')).toBe(7);
	});

	test('the period crosses the year boundary', () => {
		expect(weekStart('2027-01-01')).toBe('2026-12-28');
		const days = periodDays('2027-01-01');
		expect(days[0]).toBe('2026-11-30');
		expect(days[34]).toBe('2027-01-03');
		expect(days).toContain('2026-12-31');
		const result = weekTotal(
			'2027-01-01',
			DEFAULT_TARGET,
			facts({ '2026-12-28': 8, '2027-01-01': 4 }),
		);
		expect(result).toEqual({ worked: 12 * HOUR, target: 40 * HOUR });
		expect(
			recentBalance('2027-01-01', DEFAULT_TARGET, facts({ '2026-12-29': 8 })),
		).toBe(-16 * HOUR);
	});
});
