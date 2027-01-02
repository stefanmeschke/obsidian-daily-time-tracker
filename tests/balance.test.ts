import { describe, expect, test } from 'vitest';
import {
	type DayFacts,
	type WeeklyTime,
	balanceMinutes,
	dayShare,
	figureDays,
	formatBalance,
	isExceeded,
	isValidWeeklyTime,
	parseWeeklyHours,
	periodDays,
	recentBalance,
	weekStart,
	weekTotal,
	weekdayOf,
} from '../src/balance';
import { type Day, daysBetween } from '../src/entries';

const HOUR = 3_600_000;

// 2026-06-15 is a Monday
const monday = '2026-06-15';

const forty: WeeklyTime = {
	hours: 40,
	kind: 'target',
	spread: 'distributed',
	weekdays: [1, 2, 3, 4, 5],
};
const three: WeeklyTime = { hours: 3, kind: 'target', spread: 'week', weekdays: [] };

/** Facts for days with this many worked hours; `free` marks the activity free. */
function facts(
	days: Record<Day, number | { hours: number; free: true } | 'free'>,
): Map<Day, DayFacts> {
	return new Map(
		Object.entries(days).map(([day, value]) => {
			const { hours, free } =
				value === 'free'
					? { hours: 0, free: true }
					: typeof value === 'number'
						? { hours: value, free: false }
						: value;
			return [day, { worked: hours * HOUR, hasEntries: hours > 0, free }];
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

describe('share of a day', () => {
	test('divides the weekly hours by the selected weekdays', () => {
		const weekly: WeeklyTime = { ...forty, hours: 10, weekdays: [1, 2] };
		const shares = ['15', '16', '17'].map(
			(date) => dayShare(`2026-06-${date}`, weekly, false) / HOUR,
		);
		expect(shares).toEqual([5, 5, 0]);
	});

	test('is 0 when free or not distributed', () => {
		expect(dayShare(monday, forty, true)).toBe(0);
		expect(dayShare(monday, three, false)).toBe(0);
	});
});

describe('validation', () => {
	test.each(['40', ' 7.5 ', '7,5', '168'])('accepts "%s" hours', (text) => {
		expect(parseWeeklyHours(text)).toBeDefined();
	});

	test.each(['0', '-1', 'abc', '', '1e3', '169', '4 0'])(
		'rejects "%s" hours',
		(text) => {
			expect(parseWeeklyHours(text)).toBeUndefined();
		},
	);

	test('needs a weekday only when distributed', () => {
		expect(isValidWeeklyTime(three)).toBe(true);
		expect(isValidWeeklyTime({ ...forty, weekdays: [] })).toBe(false);
		expect(isValidWeeklyTime({ ...forty, kind: 'other' })).toBe(false);
		expect(isValidWeeklyTime(undefined)).toBe(false);
	});
});

describe('week total', () => {
	test('reduces a distributed time by free days', () => {
		const result = weekTotal(
			'2026-06-17',
			forty,
			facts({ '2026-06-15': 8, '2026-06-16': 6, '2026-06-18': 'free' }),
		);
		expect(result).toEqual({ worked: 14 * HOUR, target: 32 * HOUR });
	});

	test('does not reduce a week-only time', () => {
		const result = weekTotal(monday, three, facts({ [monday]: 'free' }));
		expect(result).toEqual({ worked: 0, target: 3 * HOUR });
	});

	test('adds shares of a third up to the weekly time', () => {
		const weekly: WeeklyTime = { ...forty, hours: 10, weekdays: [1, 2, 3] };
		const { target } = weekTotal(monday, weekly, facts({}));
		expect(Math.round(target)).toBe(10 * HOUR);
	});
});

describe('balance of a distributed target', () => {
	test('is worked time minus target', () => {
		const result = recentBalance(
			'2026-06-18',
			forty,
			facts({ '2026-06-15': 9, '2026-06-16': 6, '2026-06-17': 8 }),
		);
		expect(result).toBe(-1 * HOUR);
	});

	test('does not count today', () => {
		const result = recentBalance(
			'2026-06-16',
			forty,
			facts({ '2026-06-15': 9, '2026-06-16': 3 }),
		);
		expect(result).toBe(1 * HOUR);
	});

	test('counts time worked on a free day', () => {
		const result = recentBalance(
			'2026-06-17',
			forty,
			facts({ '2026-06-15': 8, '2026-06-16': { hours: 3, free: true } }),
		);
		expect(result).toBe(3 * HOUR);
	});

	test('does not read weeks before the period', () => {
		const older = facts({ '2026-05-15': 12, '2026-06-01': 8 });
		expect(recentBalance(monday, forty, older)).toBe(-72 * HOUR);
	});

	test('is 0 without entries and free marks', () => {
		expect(recentBalance(monday, forty, facts({}))).toBe(0);
	});
});

describe('balance of a week-only target', () => {
	test('counts completed weeks from the first with an entry', () => {
		expect(recentBalance(monday, three, facts({ '2026-06-12': 4 }))).toBe(HOUR);
		expect(recentBalance(monday, three, facts({ '2026-06-02': 4 }))).toBe(
			-2 * HOUR,
		);
	});

	test('ignores the running week', () => {
		expect(recentBalance('2026-06-17', three, facts({ [monday]: 9 }))).toBe(0);
	});
});

describe('limits', () => {
	test('have no balance', () => {
		const limit: WeeklyTime = { ...three, kind: 'limit' };
		expect(recentBalance(monday, limit, facts({ '2026-06-12': 9 }))).toBe(0);
	});

	test('are exceeded only by more than a minute', () => {
		expect(isExceeded(HOUR, HOUR)).toBe(false);
		expect(isExceeded(HOUR + 60_000, HOUR)).toBe(true);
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

	test('gives minutes without -0', () => {
		expect(Object.is(balanceMinutes(-10_000), 0)).toBe(true);
		expect(balanceMinutes(-HOUR)).toBe(-60);
	});
});

describe('date boundaries', () => {
	test('a week across the change to summer time has 7 days', () => {
		// 2026-03-29 is the Sunday on which the clocks move
		const days = periodDays('2026-03-29');
		expect(days).toHaveLength(35);
		expect(days[0]).toBe('2026-02-23');
		expect(days[34]).toBe('2026-03-29');
		expect(new Set(days).size).toBe(35);
	});

	test('reads the selected week in addition to the period', () => {
		expect(figureDays(monday, monday)).toHaveLength(35);
		expect(figureDays('2026-03-04', monday)).toHaveLength(42);
	});

	test('limits a range to 366 days', () => {
		expect(daysBetween('2026-01-01', '2027-01-01')).toHaveLength(366);
		expect(daysBetween('2026-01-01', '2027-01-02')).toBe(
			'The range is longer than 366 days.',
		);
		expect(daysBetween('2026-01-02', '2026-01-01')).toBe(
			'The end date is before the start date.',
		);
	});
});
