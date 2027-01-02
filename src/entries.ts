/**
 * Time entries and everything computed from them. No Obsidian here, so that it
 * can be unit tested. Times are epoch milliseconds, days are local dates.
 */

export interface Entry {
	/** The id of the activity, see `Activity`. */
	activity: string;
	start: number;
	/** Missing while the entry runs. */
	end?: number;
}

/** A local date as `YYYY-MM-DD`. */
export type Day = string;

export const MINUTE = 60_000;

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

export function dayOf(time: number): Day {
	const date = new Date(time);
	return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Midnight at the start of the day, in local time. */
export function dayStart(day: Day): number {
	const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
	return new Date(year, month - 1, date).getTime();
}

/** The next local midnight after the time. A day can last 23 or 25 hours. */
export function nextDayStart(time: number): number {
	const date = new Date(time);
	return new Date(
		date.getFullYear(),
		date.getMonth(),
		date.getDate() + 1,
	).getTime();
}

/** The day `count` days after the day, or before it if negative. */
export function addDays(day: Day, count: number): Day {
	const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
	return dayOf(new Date(year, month - 1, date + count).getTime());
}

/** Local time of day as `HH:mm`. */
export function formatTime(time: number): string {
	const date = new Date(time);
	return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * The time on the day for `HH:mm`, or `undefined` if the text is not a time.
 * With `endOfDay`, 00:00 means the midnight that ends the day. A time that
 * clocks skip on that day, such as 02:30 when they move forward, is not valid.
 */
export function timeOnDay(
	day: Day,
	text: string,
	endOfDay = false,
): number | undefined {
	const match = /^(\d\d):(\d\d)$/.exec(text);
	const hours = Number(match?.[1]);
	const minutes = Number(match?.[2]);
	if (!match || hours > 23 || minutes > 59) {
		return undefined;
	}
	const start = dayStart(day);
	if (endOfDay && hours === 0 && minutes === 0) {
		return nextDayStart(start);
	}
	const date = new Date(start);
	date.setHours(hours, minutes);
	return date.getHours() === hours && date.getMinutes() === minutes
		? date.getTime()
		: undefined;
}

export function floorToMinute(time: number): number {
	return Math.floor(time / MINUTE) * MINUTE;
}

/** Local time to the minute with the UTC offset: `2026-12-30T09:00+01:00`. */
export function formatTimestamp(time: number): string {
	const date = new Date(time);
	const offset = -date.getTimezoneOffset();
	const sign = offset < 0 ? '-' : '+';
	const hours = pad(Math.floor(Math.abs(offset) / 60));
	const minutes = pad(Math.abs(offset) % 60);
	return `${dayOf(time)}T${pad(date.getHours())}:${pad(date.getMinutes())}${sign}${hours}:${minutes}`;
}

const TIMESTAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?(Z|[+-]\d\d:\d\d)$/;

/** Returns `undefined` for anything but a timestamp with a UTC offset. */
export function parseTimestamp(value: unknown): number | undefined {
	if (typeof value !== 'string' || !TIMESTAMP.test(value)) {
		return undefined;
	}
	const time = Date.parse(value);
	return Number.isNaN(time) ? undefined : time;
}

/** The text of an entry in the frontmatter, see `serializeEntry`. */
export interface RawEntry {
	activity: string;
	start: string;
	end?: string;
}

export function serializeEntry(entry: Entry): RawEntry {
	return {
		activity: entry.activity,
		start: formatTimestamp(entry.start),
		...(entry.end === undefined ? {} : { end: formatTimestamp(entry.end) }),
	};
}

/** Returns `undefined` if the item is not a usable entry. */
export function parseEntry(raw: unknown): Entry | undefined {
	if (typeof raw !== 'object' || raw === null) {
		return undefined;
	}
	const { activity, start, end } = raw as Record<string, unknown>;
	const startTime = parseTimestamp(start);
	if (typeof activity !== 'string' || !activity || startTime === undefined) {
		return undefined;
	}
	if (end === undefined || end === null) {
		return { activity, start: startTime };
	}
	const endTime = parseTimestamp(end);
	return endTime === undefined || endTime <= startTime
		? undefined
		: { activity, start: startTime, end: endTime };
}

export interface ParsedEntries {
	/** In order of start. */
	entries: Entry[];
	/** How many items could not be read. They are not part of `entries`. */
	unreadable: number;
}

/** Reads the value of the `time-entries` property. */
export function parseEntries(raw: unknown): ParsedEntries {
	if (!Array.isArray(raw)) {
		return { entries: [], unreadable: 0 };
	}
	const entries: Entry[] = [];
	let unreadable = 0;
	for (const item of raw) {
		const entry = parseEntry(item);
		if (entry) {
			entries.push(entry);
		} else {
			unreadable++;
		}
	}
	return { entries: entries.sort((a, b) => a.start - b.start), unreadable };
}

export function isSameEntry(a: Entry, b: Entry): boolean {
	return a.activity === b.activity && a.start === b.start && a.end === b.end;
}

/** The duration of the finished entries. */
export function totalDuration(entries: readonly Entry[]): number {
	return entries.reduce(
		(sum, { start, end }) => sum + (end === undefined ? 0 : end - start),
		0,
	);
}

/** `3 h 30 min`, `2 h`, `45 min`. */
export function formatDuration(duration: number): string {
	const minutes = Math.round(duration / MINUTE);
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;
	if (hours === 0) {
		return `${rest} min`;
	}
	return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export interface Segment {
	start: number;
	end: number;
}

/**
 * Cuts the time from `start` until `now` (to the minute) at every local
 * midnight, one segment per day. Empty when nothing is left, which is the
 * case when the entry would start and end in the same minute.
 */
export function splitAtMidnight(start: number, now: number): Segment[] {
	const end = floorToMinute(now);
	const segments: Segment[] = [];
	let from = start;
	while (end > from) {
		const midnight = nextDayStart(from);
		segments.push({ start: from, end: Math.min(end, midnight) });
		from = midnight;
	}
	return segments;
}

/**
 * Why a manual entry cannot be saved, or `undefined`. `others` are the other
 * entries of the day and the running entry, which has no end yet and counts as
 * lasting forever.
 */
export function validateEntry(
	candidate: Entry,
	others: readonly Entry[],
	now: number,
): string | undefined {
	if (candidate.end !== undefined && candidate.end <= candidate.start) {
		return 'The end must be after the start.';
	}
	if (candidate.end === undefined && candidate.start > now) {
		return 'A running entry cannot start in the future.';
	}
	const candidateEnd = candidate.end ?? Infinity;
	const overlaps = others.some(
		(other) =>
			candidate.start < (other.end ?? Infinity) &&
			other.start < candidateEnd,
	);
	return overlaps ? 'The entry overlaps another entry.' : undefined;
}

/** The most days that one action reads or writes, as each day is one note. */
export const MAX_RANGE_DAYS = 366;

/** The days from `first` to `last`, both included, or why that is no range. */
export function daysBetween(first: Day, last: Day): Day[] | string {
	if (last < first) {
		return 'The end date is before the start date.';
	}
	const days: Day[] = [];
	for (let day = first; day <= last; day = addDays(day, 1)) {
		if (days.length === MAX_RANGE_DAYS) {
			return `The range is longer than ${MAX_RANGE_DAYS} days.`;
		}
		days.push(day);
	}
	return days;
}
