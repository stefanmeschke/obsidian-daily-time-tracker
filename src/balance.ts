/**
 * Day targets, the week total and the recent balance. No Obsidian here, so
 * that it can be unit tested. Durations are milliseconds and are rounded only
 * when shown.
 */
import { type Day, addDays, dayStart, formatDuration } from './entries';

/** Monday is 1 and Sunday is 7. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export interface Target {
	weeklyHours: number;
	workingDays: readonly Weekday[];
}

export const DEFAULT_TARGET: Readonly<Target> = {
	weeklyHours: 40,
	workingDays: [1, 2, 3, 4, 5],
};

/** The most hours a week has. */
const MAX_WEEKLY_HOURS = 168;

/** What the notes say about a day. */
export interface DayFacts {
	/** The duration of the finished entries. */
	worked: number;
	/** Whether the day has an entry, running or finished. */
	hasEntries: boolean;
	/** Whether the note marks the day as off. */
	off: boolean;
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
	return hours !== undefined && hours <= MAX_WEEKLY_HOURS ? hours : undefined;
}

export function isValidTarget({ weeklyHours, workingDays }: Target): boolean {
	return (
		typeof weeklyHours === 'number' &&
		Array.isArray(workingDays) &&
		Number.isFinite(weeklyHours) &&
		weeklyHours >= 0 &&
		weeklyHours <= MAX_WEEKLY_HOURS &&
		workingDays.length > 0 &&
		workingDays.every((weekday) => WEEKDAYS.includes(weekday))
	);
}

/** The target of the day: 0 on a day off or a day that is not a working day. */
export function dayTarget(day: Day, target: Target, off: boolean): number {
	if (off || !target.workingDays.includes(weekdayOf(day))) {
		return 0;
	}
	const days = new Set(target.workingDays).size;
	return (target.weeklyHours * HOUR) / days;
}

type Facts = ReadonlyMap<Day, DayFacts>;

const NO_FACTS: DayFacts = { worked: 0, hasEntries: false, off: false };

/** The 7 days of the week that holds the day, Monday first. */
function weekOf(day: Day): Day[] {
	const monday = weekStart(day);
	return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** All days that the week total and the balance read, Monday 4 weeks ago to this Sunday. */
export function periodDays(today: Day): Day[] {
	const first = addDays(weekStart(today), -7 * (BALANCE_WEEKS - 1));
	return Array.from({ length: 7 * BALANCE_WEEKS }, (_, index) =>
		addDays(first, index),
	);
}

export interface WeekTotal {
	worked: number;
	target: number;
}

/** The finished time of the current week against the targets of its days. */
export function weekTotal(today: Day, target: Target, facts: Facts): WeekTotal {
	let worked = 0;
	let sum = 0;
	for (const day of weekOf(today)) {
		const { worked: done, off } = facts.get(day) ?? NO_FACTS;
		worked += done;
		sum += dayTarget(day, target, off);
	}
	return { worked, target: sum };
}

/**
 * Worked time minus target over the period up to yesterday. It starts at the
 * first day with an entry or a day-off mark, and is 0 if there is none.
 */
export function recentBalance(today: Day, target: Target, facts: Facts): number {
	const past = periodDays(today).filter((day) => day < today);
	const first = past.findIndex((day) => {
		const { hasEntries, off } = facts.get(day) ?? NO_FACTS;
		return hasEntries || off;
	});
	if (first < 0) {
		return 0;
	}
	return past.slice(first).reduce((sum, day) => {
		const { worked, off } = facts.get(day) ?? NO_FACTS;
		return sum + worked - dayTarget(day, target, off);
	}, 0);
}

/** `+3 h`, `-1 h 30 min`, `0 min`. */
export function formatBalance(balance: number): string {
	const text = formatDuration(Math.abs(balance));
	if (text === '0 min') {
		return text;
	}
	return `${balance < 0 ? '-' : '+'}${text}`;
}
