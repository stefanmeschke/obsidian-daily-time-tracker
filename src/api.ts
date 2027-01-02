import type { Activity } from './activities';
import { balanceMinutes, dayShare, hasShare, type Weekday } from './balance';
import {
	type Day,
	type Entry,
	dayOf,
	dayStart,
	daysBetween,
	formatTimestamp,
	MINUTE,
	totalDuration,
} from './entries';
import type DailyTimeTrackerPlugin from './main';
import { TrackerError } from './tracker';

export interface ApiActivity {
	id: string;
	name: string;
	removed: boolean;
	weekly: ApiWeeklyTime | null;
}

export interface ApiWeeklyTime {
	minutes: number;
	kind: 'target' | 'limit';
	spread: 'week' | 'distributed';
	/** Monday is 1. Empty if not distributed. */
	weekdays: Weekday[];
}

/** A distributed activity on a day. */
export interface ApiShare {
	activityId: string;
	/** 0 if free or not one of the weekdays. */
	minutes: number;
	free: boolean;
}

export interface ApiBalance {
	activityId: string;
	activityName: string;
	minutes: number;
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
	/** One item per distributed activity that is not removed. */
	shares: ApiShare[];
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
	getBalance(): Promise<ApiBalance[]>;
	start(idOrName: string): Promise<void>;
	stop(): Promise<void>;
	setFree(date: string, idOrName: string, free: boolean): Promise<void>;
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
			activities().map(({ id, name, archived, weekly }) => ({
				id,
				name,
				removed: archived === true,
				weekly: weekly
					? {
							minutes: weekly.hours * 60,
							kind: weekly.kind,
							spread: weekly.spread,
							weekdays:
								weekly.spread === 'distributed'
									? [...weekly.weekdays]
									: [],
						}
					: null,
			})),

		async getDays(from: string, to: string) {
			const days = daysBetween(
				parseDay(from, 'start date'),
				parseDay(to, 'end date'),
			);
			if (typeof days === 'string') {
				throw new TrackerError(days);
			}
			const read = await tracker.readDays(days);
			return days.map((day, index): ApiDay => {
				const { entries, free, unreadable } = read[index]!;
				return {
					date: day,
					entries: entries.map(toEntry),
					workedMinutes: totalDuration(entries) / MINUTE,
					shares: tracker.distributed().map(({ id, weekly }) => {
						const isFree = free.includes(id) && hasShare(day, weekly);
						return {
							activityId: id,
							minutes: dayShare(day, weekly, isFree) / MINUTE,
							free: isFree,
						};
					}),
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
			const figures = await tracker.readWeekly();
			return figures.activities.flatMap(({ activity, balance }) =>
				balance === undefined
					? []
					: [
							{
								activityId: activity.id,
								activityName: activity.name,
								minutes: balanceMinutes(balance),
							},
						],
			);
		},

		async start(idOrName: string) {
			const activity = findActive(activities(), idOrName);
			await tracker.startUnlessRunning(activity.id);
		},

		async stop() {
			await tracker.stop();
		},

		async setFree(date: string, idOrName: string, free: boolean) {
			const day = parseDay(date, 'day');
			const activity = findActive(activities(), idOrName);
			if (typeof free !== 'boolean') {
				throw new TrackerError('The free setting must be true or false.');
			}
			await tracker.setFree(day, activity.id, free);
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
