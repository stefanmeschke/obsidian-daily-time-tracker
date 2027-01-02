/**
 * The weekly time of an activity: shares of days, week figures and the recent
 * balance. No Obsidian here, so that it can be unit tested. Durations are
 * milliseconds and are rounded only when shown.
 */
import { type Day, MINUTE, addDays, dayStart, formatDuration } from './entries';

/** Monday is 1 and Sunday is 7. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export const DEFAULT_WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5];

export interface WeeklyTime {
	hours: number;
	/** A target is to be reached, a limit is not to be exceeded. */
	kind: 'target' | 'limit';
	/** Summed up over the week, or split into equal shares of weekdays. */
	spread: 'week' | 'distributed';
	/** Used when distributed. */
	weekdays: readonly Weekday[];
}

/** The most hours a week has. */
const MAX_WEEKLY_HOURS = 168;

/** What the notes say about one activity on a day. */
export interface DayFacts {
	/** The duration of the finished entries. */
	worked: number;
	/** Whether the day has an entry, running or finished. */
	hasEntries: boolean;
	/** Whether the note marks the activity as free. */
	free: boolean;
}

/** The weeks of the balance: the current one and the 4 before it. */
export const BALANCE_WEEKS = 5;

const HOUR = 3_600_000;

export function weekdayOf(day: Day): Weekday {
	const weekday = new Date(dayStart(day)).getDay();
	return (weekday === 0 ? 7 : weekday) as Weekday;
}

/** The Monday of the week that holds the day. */
export function weekStart(day: Day): Day {
	return addDays(day, 1 - weekdayOf(day));
}

/** The hours as the user typed them, or `undefined` if they are not valid. */
export function parseWeeklyHours(text: string): number | undefined {
	const hours = /^\s*\d+(?:[.,]\d+)?\s*$/.test(text)
		? Number(text.trim().replace(',', '.'))
		: undefined;
	return hours !== undefined && hours > 0 && hours <= MAX_WEEKLY_HOURS
		? hours
		: undefined;
}

export function isValidWeeklyTime(value: unknown): value is WeeklyTime {
	if (typeof value !== 'object' || value === null) {
		return false;
	}
	const { hours, kind, spread, weekdays } = value as Record<string, unknown>;
	return (
		typeof hours === 'number' &&
		Number.isFinite(hours) &&
		hours > 0 &&
		hours <= MAX_WEEKLY_HOURS &&
		(kind === 'target' || kind === 'limit') &&
		(spread === 'week' || spread === 'distributed') &&
		Array.isArray(weekdays) &&
		weekdays.every((weekday) => WEEKDAYS.includes(weekday as Weekday)) &&
		(spread === 'week' || weekdays.length > 0)
	);
}

/** Whether the day is one of the days that a distributed time is split over. */
export function hasShare(day: Day, weekly: WeeklyTime): boolean {
	return (
		weekly.spread === 'distributed' &&
		weekly.weekdays.includes(weekdayOf(day))
	);
}

/** The share of the day: 0 if free, not selected or not distributed. */
export function dayShare(day: Day, weekly: WeeklyTime, free: boolean): number {
	if (free || !hasShare(day, weekly)) {
		return 0;
	}
	return (weekly.hours * HOUR) / new Set(weekly.weekdays).size;
}

type Facts = ReadonlyMap<Day, DayFacts>;

const NO_FACTS: DayFacts = { worked: 0, hasEntries: false, free: false };

/** The 7 days of the week that holds the day, Monday first. */
function weekOf(day: Day): Day[] {
	const monday = weekStart(day);
	return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** The days that the balance reads, Monday 4 weeks ago to this Sunday. */
export function periodDays(today: Day): Day[] {
	const first = addDays(weekStart(today), -7 * (BALANCE_WEEKS - 1));
	return Array.from({ length: 7 * BALANCE_WEEKS }, (_, index) =>
		addDays(first, index),
	);
}

/** The days to read for the week of the selected day and for the balance. */
export function figureDays(selected: Day, today: Day): Day[] {
	return [...new Set([...periodDays(today), ...weekOf(selected)])];
}

export interface WeekTotal {
	worked: number;
	target: number;
}

/** The finished time of the week of the day against the weekly time, less free shares. */
export function weekTotal(day: Day, weekly: WeeklyTime, facts: Facts): WeekTotal {
	let worked = 0;
	let target = 0;
	for (const each of weekOf(day)) {
		const { worked: done, free } = facts.get(each) ?? NO_FACTS;
		worked += done;
		target += dayShare(each, weekly, free);
	}
	return {
		worked,
		target: weekly.spread === 'week' ? weekly.hours * HOUR : target,
	};
}

/**
 * Finished time minus target, 0 for a limit. A distributed target counts up to
 * yesterday, a week-only one the completed weeks. Counting starts at the first
 * day, or week, with an entry or a free mark.
 */
export function recentBalance(today: Day, weekly: WeeklyTime, facts: Facts): number {
	if (weekly.kind === 'limit') {
		return 0;
	}
	const byWeek = weekly.spread === 'week';
	const end = byWeek ? weekStart(today) : today;
	const past = periodDays(today).filter((day) => day < end);
	const first = past.findIndex((day) => {
		const { hasEntries, free } = facts.get(day) ?? NO_FACTS;
		return hasEntries || free;
	});
	if (first < 0) {
		return 0;
	}
	const counted = past.slice(byWeek ? first - (first % 7) : first);
	const target = byWeek
		? (counted.length / 7) * weekly.hours * HOUR
		: counted.reduce(
				(sum, day) =>
					sum + dayShare(day, weekly, (facts.get(day) ?? NO_FACTS).free),
				0,
			);
	return counted.reduce(
		(sum, day) => sum + (facts.get(day) ?? NO_FACTS).worked,
		-target,
	);
}

/** Whether a limit is passed, compared in whole minutes. */
export function isExceeded(worked: number, limit: number): boolean {
	return Math.round(worked / MINUTE) > Math.round(limit / MINUTE);
}

/** Whole minutes, rounded away from zero like the shown balance, and never -0. */
export function balanceMinutes(balance: number): number {
	return Math.sign(balance) * Math.round(Math.abs(balance) / MINUTE) || 0;
}

/** `+3 h`, `-1 h 30 min`, `0 min`. */
export function formatBalance(balance: number): string {
	const text = formatDuration(Math.abs(balance));
	if (text === '0 min') {
		return text;
	}
	return `${balance < 0 ? '-' : '+'}${text}`;
}
