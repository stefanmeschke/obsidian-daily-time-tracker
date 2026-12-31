import type { Activity } from './activities';
import { dayTarget } from './balance';
import {
	type Day,
	type Entry,
	addDays,
	dayOf,
	dayStart,
	formatTimestamp,
	MINUTE,
	totalDuration,
} from './entries';
import type DailyTimeTrackerPlugin from './main';
import { TrackerError } from './tracker';

/** The most days one `getDays` call reads, as it reads one note per day. */
const MAX_RANGE_DAYS = 366;

export interface ApiActivity {
	id: string;
	name: string;
	removed: boolean;
}

export interface ApiEntry {
	activityId: string;
	/** "Unknown activity" if the id is not in the activity list. */
	activityName: string;
	/** Local time with the UTC offset, as `2026-06-15T09:00+02:00`. */
	start: string;
	/** `null` while the entry runs. */
	end: string | null;
	/** 0 while the entry runs. */
	minutes: number;
}

export interface ApiDay {
	/** `YYYY-MM-DD` */
	date: string;
	entries: ApiEntry[];
	/** Finished entries only. */
	workedMinutes: number;
	targetMinutes: number;
	dayOff: boolean;
	/** Items of the day's note that could not be read. They are not in `entries` or `workedMinutes`. */
	unreadable: number;
}

/**
 * What scripts and other plugins use, at
 * `app.plugins.plugins['daily-time-tracker'].api`. It is a compatibility
 * commitment, see docs/api.md and ADR 0013.
 */
export interface PluginApi {
	readonly version: 1;
	getActivities(): ApiActivity[];
	getDays(from: string, to: string): Promise<ApiDay[]>;
	getRunning(): Promise<ApiEntry | null>;
	getBalance(): Promise<number>;
	start(idOrName: string): Promise<void>;
	stop(): Promise<void>;
	setDayOff(date: string, off: boolean): Promise<void>;
}

/**
 * A facade over the tracker: every call checks its input, as scripts are not
 * type checked, and returns new objects. No method uses `this`, so a script
 * can take them apart.
 */
export function createApi(plugin: DailyTimeTrackerPlugin): PluginApi {
	const { tracker } = plugin;

	const activities = () => plugin.settings.activities;

	const toEntry = ({ activity, start, end }: Entry): ApiEntry => ({
		activityId: activity,
		activityName:
			activities().find(({ id }) => id === activity)?.name ??
			'Unknown activity',
		start: formatTimestamp(start),
		end: end === undefined ? null : formatTimestamp(end),
		minutes: end === undefined ? 0 : (end - start) / MINUTE,
	});

	return Object.freeze({
		version: 1 as const,

		getActivities: () =>
			activities().map(({ id, name, archived }) => ({
				id,
				name,
				removed: archived === true,
			})),

		async getDays(from: string, to: string) {
			const days = daysBetween(from, to);
			const read = await tracker.readDays(days);
			return days.map((day, index): ApiDay => {
				const { entries, dayOff, unreadable } = read[index]!;
				return {
					date: day,
					entries: entries.map(toEntry),
					workedMinutes: totalDuration(entries) / MINUTE,
					targetMinutes: dayTarget(day, plugin.settings, dayOff) / MINUTE,
					dayOff,
					unreadable,
				};
			});
		},

		async getRunning() {
			const running = await tracker.readRunning();
			return running ? toEntry(running.entry) : null;
		},

		/** In whole minutes, rounded as the panel shows it. */
		async getBalance() {
			const { balance } = await tracker.readWorkBalance();
			// `|| 0` turns -0 into 0
			return Math.sign(balance) * Math.round(Math.abs(balance) / MINUTE) || 0;
		},

		async start(idOrName: string) {
			const activity = findActive(activities(), idOrName);
			await tracker.startUnlessRunning(activity.id);
		},

		async stop() {
			await tracker.stop();
		},

		async setDayOff(date: string, off: boolean) {
			const day = parseDay(date, 'day');
			if (typeof off !== 'boolean') {
				throw new TrackerError('The day off setting must be true or false.');
			}
			await tracker.setDayOff(day, off);
		},
	});
}

/** The day if the value is a real date as `YYYY-MM-DD`, else a failure naming `what`. */
function parseDay(value: unknown, what: string): Day {
	if (
		typeof value !== 'string' ||
		!/^\d{4}-\d\d-\d\d$/.test(value) ||
		dayOf(dayStart(value)) !== value
	) {
		throw new TrackerError(`The ${what} must be a real date written as YYYY-MM-DD.`);
	}
	return value;
}

function daysBetween(from: unknown, to: unknown): Day[] {
	const first = parseDay(from, 'start date');
	const last = parseDay(to, 'end date');
	if (last < first) {
		throw new TrackerError('The end date is before the start date.');
	}
	const days: Day[] = [];
	for (let day = first; day <= last; day = addDays(day, 1)) {
		if (days.length === MAX_RANGE_DAYS) {
			throw new TrackerError(
				`The range is longer than ${MAX_RANGE_DAYS} days.`,
			);
		}
		days.push(day);
	}
	return days;
}

/** The active activity with this id, or else with this name, ignoring case. */
function findActive(
	activities: readonly Activity[],
	idOrName: unknown,
): Activity {
	if (typeof idOrName !== 'string' || !idOrName.trim()) {
		throw new TrackerError('The activity must be an id or a name.');
	}
	const active = activities.filter(({ archived }) => !archived);
	const name = idOrName.trim().toLowerCase();
	const found =
		active.find(({ id }) => id === idOrName) ??
		active.find((activity) => activity.name.toLowerCase() === name);
	if (!found) {
		throw new TrackerError('This activity does not exist.');
	}
	return found;
}
