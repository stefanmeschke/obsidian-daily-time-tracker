import { type App, parseYaml, type TFile } from 'obsidian';
import type { Activity } from './activities';
import {
	type DayFacts,
	type WeekTotal,
	type WeeklyTime,
	dayShare,
	figureDays,
	hasShare,
	periodDays,
	recentBalance,
	weekTotal,
	weekdayOf,
} from './balance';
import { DailyNotes } from './daily-notes';
import {
	type Day,
	type Entry,
	dayOf,
	daysBetween,
	dayStart,
	floorToMinute,
	isSameEntry,
	nextDayStart,
	type ParsedEntries,
	parseEntries,
	parseEntry,
	serializeEntry,
	splitAtMidnight,
	totalDuration,
	validateEntry,
} from './entries';

/** The frontmatter property of the daily note that holds the entries. */
const ENTRIES_KEY = 'time-entries';

/** The frontmatter property of the daily note that lists the free activities. */
const FREE_KEY = 'activities-off';

const WEEKDAY_NAMES = [
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday',
	'Sunday',
];

/** A failure with a reason that can be shown to the user as it is. */
export class TrackerError extends Error {}

/** The text to show the user for a failed action. */
export function messageOf(error: unknown): string {
	if (error instanceof TrackerError) {
		return error.message;
	}
	return `Something went wrong: ${error instanceof Error ? error.message : String(error)}`;
}

/** What the tracker needs from the plugin. */
export interface TrackerHost {
	activities(): readonly Activity[];
	/** The day of the note that holds the running entry, if known. */
	runningDay(): Day | undefined;
	setRunningDay(day: Day | undefined): Promise<void>;
}

export interface DayEntries extends ParsedEntries {
	/** `null` if the day has no daily note. */
	file: TFile | null;
	/** The ids of the activities that the note marks as free. */
	free: string[];
}

/** An activity that has a weekly time. */
export type TimedActivity = Activity & { weekly: WeeklyTime };

export interface ActivityFigures {
	activity: TimedActivity;
	/** The week of the selected day. */
	week: WeekTotal;
	/** The selected day, only for a distributed time. */
	day?: {
		worked: number;
		share: number;
		free: boolean;
		/** Whether the weekday is one of the selected ones. */
		selected: boolean;
	};
	/** Only for a target. */
	balance?: number;
}

export interface WeeklyFigures {
	activities: ActivityFigures[];
	/** Days read whose note could not be read completely. */
	unreadableDays: number;
	/** The notes that the figures depend on. */
	paths: string[];
}

export interface RunningEntry {
	day: Day;
	/** Has no `end`. */
	entry: Entry;
}

/** An entry with an end, which is all that can be added by hand. */
export type FinishedEntry = Entry & { end: number };

/**
 * Books time in daily notes. Everything that writes goes through one queue,
 * so that two quick calls cannot create two running entries. `now` is the
 * current time in milliseconds and is only passed in by tests.
 */
export class Tracker {
	private readonly notes: DailyNotes;
	private queue: Promise<unknown> = Promise.resolve();

	constructor(
		private readonly app: App,
		private readonly host: TrackerHost,
	) {
		this.notes = new DailyNotes(app);
	}

	/** Where the daily note of the day is, or would be. */
	notePath(day: Day): Promise<string> {
		return this.notes.path(day);
	}

	/**
	 * The entries of the day as Obsidian has indexed them. Reads one note at
	 * most and never creates it.
	 */
	async readDay(day: Day): Promise<DayEntries> {
		return this.readFile(await this.notes.find(day));
	}

	/** Like `readDay` for each day, with one read of the Daily notes settings. */
	async readDays(days: readonly Day[]): Promise<DayEntries[]> {
		const paths = await this.notes.paths(days);
		return paths.map((path) =>
			this.readFile(this.app.vault.getFileByPath(path)),
		);
	}

	private readFile(file: TFile | null): DayEntries {
		if (!file) {
			return { file, free: [], entries: [], unreadable: 0 };
		}
		const cache = this.app.metadataCache.getFileCache(file);
		const frontmatter = cache?.frontmatter as
			| Record<string, unknown>
			| undefined;
		const raw = frontmatter?.[ENTRIES_KEY];
		const parsed = parseEntries(raw);
		// A block with content that Obsidian could not parse has a yaml section
		// of more than 2 lines but no frontmatter (a block of comments only does
		// too), or a property that is no list.
		const unreadableBlock =
			(!frontmatter &&
				cache?.sections?.some(
					({ type, position }) =>
						type === 'yaml' && position.end.line > 1,
				)) ||
			!isList(raw) ||
			!isList(frontmatter?.[FREE_KEY]);
		return {
			file,
			free: idsOf(frontmatter?.[FREE_KEY]),
			entries: parsed.entries,
			unreadable: parsed.unreadable + (unreadableBlock ? 1 : 0),
		};
	}

	/**
	 * The figures of each activity with a weekly time, for the week of the
	 * selected day and with the balance as of today, from the notes of these
	 * weeks (at most 42). Nothing is stored.
	 */
	async readWeekly(
		selected: Day = dayOf(Date.now()),
		today: Day = dayOf(Date.now()),
	): Promise<WeeklyFigures> {
		const timed = this.timed();
		if (timed.length === 0) {
			return { activities: [], unreadableDays: 0, paths: [] };
		}
		const days = figureDays(selected, today);
		const paths = await this.notes.paths(days);
		const notes = new Map(
			days.map((day, index) => [
				day,
				this.readFile(this.app.vault.getFileByPath(paths[index] ?? '')),
			]),
		);
		const balanceDays = new Set(periodDays(today));
		const unreadableDays = days.filter(
			(day) => balanceDays.has(day) && notes.get(day)!.unreadable > 0,
		).length;

		const activities = timed.map((activity): ActivityFigures => {
			const { id, weekly } = activity;
			const facts = new Map<Day, DayFacts>(
				days.map((day) => {
					const { entries, free } = notes.get(day)!;
					const own = entries.filter((entry) => entry.activity === id);
					return [
						day,
						{
							worked: totalDuration(own),
							hasEntries: own.length > 0,
							free: free.includes(id),
						},
					];
				}),
			);
			const { worked, free } = facts.get(selected)!;
			return {
				activity,
				week: weekTotal(selected, weekly, facts),
				...(weekly.spread === 'distributed'
					? {
							day: {
								worked,
								free,
								share: dayShare(selected, weekly, free),
								selected: hasShare(selected, weekly),
							},
						}
					: {}),
				...(weekly.kind === 'target'
					? { balance: recentBalance(today, weekly, facts) }
					: {}),
			};
		});
		return { activities, unreadableDays, paths };
	}

	/** The activities that can be marked free. */
	distributed(): TimedActivity[] {
		return this.timed().filter(
			({ weekly }) => weekly.spread === 'distributed',
		);
	}

	/**
	 * Marks a distributed activity as free on one of its weekdays, which creates
	 * the note if it is missing, or removes the mark, which never creates one.
	 */
	setFree(day: Day, activityId: string, free: boolean): Promise<void> {
		return this.enqueue(async () => {
			const activity = this.distributed().find(
				({ id }) => id === activityId,
			);
			if (!activity) {
				throw new TrackerError(
					'Only an activity with a distributed weekly time can be marked free.',
				);
			}
			if (!hasShare(day, activity.weekly)) {
				throw new TrackerError(
					`${activity.name} has no share on a ${WEEKDAY_NAMES[weekdayOf(day) - 1]}.`,
				);
			}
			await this.mark(day, [activityId], free);
		});
	}

	/**
	 * Marks or unmarks every distributed activity on each day of the period on
	 * which it has a share. Returns how many days changed.
	 */
	setFreePeriod(from: Day, to: Day, free: boolean): Promise<number> {
		return this.enqueue(async () => {
			const days = daysBetween(from, to);
			if (typeof days === 'string') {
				throw new TrackerError(days);
			}
			const activities = this.distributed();
			let changed = 0;
			for (const day of days) {
				const ids = activities
					.filter(({ weekly }) => hasShare(day, weekly))
					.map(({ id }) => id);
				if (ids.length > 0 && (await this.mark(day, ids, free))) {
					changed++;
				}
			}
			return changed;
		});
	}

	private timed(): TimedActivity[] {
		return this.host
			.activities()
			.filter(
				(activity): activity is TimedActivity =>
					!activity.archived && activity.weekly !== undefined,
			);
	}

	/** Adds or removes free marks. Returns whether the note changed. */
	private async mark(
		day: Day,
		ids: readonly string[],
		free: boolean,
	): Promise<boolean> {
		const file = free ? await this.noteFor(day) : await this.notes.find(day);
		if (!file) {
			return false;
		}
		const marked = idsOf((await this.frontmatter(file))?.[FREE_KEY]);
		if (ids.every((id) => marked.includes(id) === free)) {
			return false;
		}
		await this.edit(file, (frontmatter) => {
			const value = frontmatter[FREE_KEY];
			if (!isList(value)) {
				throw new TrackerError(
					`${file.path} was not changed: its ${FREE_KEY} property is not a list.`,
				);
			}
			const others = ((value ?? []) as unknown[]).filter(
				(item) => !ids.includes(item as string),
			);
			const list = free ? [...others, ...ids] : others;
			if (list.length > 0) {
				frontmatter[FREE_KEY] = list;
			} else {
				delete frontmatter[FREE_KEY];
			}
		});
		return true;
	}

	/** The running entry, found through the stored day, without a search. */
	async readRunning(): Promise<RunningEntry | undefined> {
		const day = this.host.runningDay();
		if (!day) {
			return undefined;
		}
		const entry = (await this.readDay(day)).entries.find(
			({ end }) => end === undefined,
		);
		return entry && { day, entry };
	}

	/**
	 * Finds the running entry in the notes, also when the stored day is missing
	 * or stale, and corrects the stored day.
	 */
	locateRunning(now = Date.now()): Promise<RunningEntry | undefined> {
		return this.enqueue(() => this.locate(now));
	}

	/** Ends the running entry, if any, and starts the activity now. */
	start(activityId: string, now = Date.now()): Promise<void> {
		return this.enqueue(async () => {
			await this.begin(activityId, now);
		});
	}

	/**
	 * Like `start`, but changes nothing if the activity is already running.
	 * Returns whether it started. The check and the start are one queue entry,
	 * so quick calls cannot end an entry that they just started.
	 */
	startUnlessRunning(activityId: string, now = Date.now()): Promise<boolean> {
		return this.enqueue(() => this.begin(activityId, now, true));
	}

	private async begin(
		activityId: string,
		now: number,
		unlessRunning = false,
	): Promise<boolean> {
		const known = this.host
			.activities()
			.some(({ id, archived }) => id === activityId && !archived);
		if (!known) {
			throw new TrackerError('This activity does not exist.');
		}

		const running = await this.locate(now);
		if (unlessRunning && running?.entry.activity === activityId) {
			return false;
		}
		if (running) {
			await this.end(running, now);
		}
		const start = floorToMinute(now);
		const day = dayOf(start);
		await this.change(await this.noteFor(day), (list) =>
			list.push(serializeEntry({ activity: activityId, start })),
		);
		await this.host.setRunningDay(day);
		return true;
	}

	/** Ends the running entry now. Returns `false` if nothing was running. */
	stop(now = Date.now()): Promise<boolean> {
		return this.enqueue(async () => {
			const running = await this.locate(now);
			if (!running) {
				return false;
			}
			await this.end(running, now);
			return true;
		});
	}

	addEntry(
		day: Day,
		entry: FinishedEntry,
		now = Date.now(),
	): Promise<void> {
		return this.enqueue(async () => {
			await this.check(day, entry, undefined, now);
			await this.change(await this.noteFor(day), (list) =>
				list.push(serializeEntry(entry)),
			);
		});
	}

	/** Replaces `original`, a running entry stays running. */
	updateEntry(
		day: Day,
		original: Entry,
		updated: Entry,
		now = Date.now(),
	): Promise<void> {
		return this.enqueue(async () => {
			if ((original.end === undefined) !== (updated.end === undefined)) {
				throw new TrackerError(
					'An entry cannot start or stop running this way.',
				);
			}
			await this.check(day, updated, original, now);
			await this.changeEntry(day, original, (list, index) => {
				const item = list[index] as Record<string, unknown>;
				Object.assign(item, serializeEntry(updated));
				if (updated.end === undefined) {
					delete item.end;
				}
			});
		});
	}

	deleteEntry(day: Day, original: Entry): Promise<void> {
		return this.enqueue(async () => {
			await this.changeEntry(day, original, (list, index) =>
				list.splice(index, 1),
			);
			if (original.end === undefined && this.host.runningDay() === day) {
				await this.host.setRunningDay(undefined);
			}
		});
	}

	private enqueue<T>(task: () => Promise<T>): Promise<T> {
		const result = this.queue.then(task);
		this.queue = result.catch(() => undefined);
		return result;
	}

	/**
	 * Looks where the running entry is stored: first at the stored day, then in
	 * the notes of today and yesterday.
	 */
	private async locate(now: number): Promise<RunningEntry | undefined> {
		const stored = this.host.runningDay();
		const today = dayOf(now);
		const yesterday = dayOf(dayStart(today) - 1);
		const days = [stored, today, yesterday].filter(
			(day, index, all): day is Day =>
				day !== undefined && all.indexOf(day) === index,
		);
		const unreadable: string[] = [];
		for (const day of days) {
			let entries: Entry[] | undefined;
			try {
				entries = (await this.readFresh(day))?.entries;
			} catch (error) {
				if (!(error instanceof TrackerError)) {
					throw error;
				}
				unreadable.push(error.message);
				continue;
			}
			const entry = entries?.find(({ end }) => end === undefined);
			if (entry) {
				if (day !== stored) {
					await this.host.setRunningDay(day);
				}
				return { day, entry };
			}
		}
		// A note that cannot be read may hold the running entry: keep the
		// stored day and do not start a second entry next to it.
		if (unreadable[0]) {
			throw new TrackerError(
				`${unreadable[0]} Fix it first, it may hold the running entry.`,
			);
		}
		if (stored) {
			await this.host.setRunningDay(undefined);
		}
		return undefined;
	}

	/**
	 * Ends the entry at `now`, split per day. The later days are written first
	 * and the original entry last, so a failure leaves it running and the stop
	 * can be repeated.
	 */
	private async end({ day, entry }: RunningEntry, now: number) {
		const [first, ...later] = splitAtMidnight(entry.start, now);
		for (const segment of later) {
			const segmentDay = dayOf(segment.start);
			const finished = { activity: entry.activity, ...segment };
			await this.change(
				await this.noteFor(segmentDay),
				(list) => {
					// also an earlier, shorter try of this stop
					if (!list.some((item) => startsSame(item, finished))) {
						list.push(serializeEntry(finished));
					}
				},
			);
		}
		await this.changeEntry(day, entry, (list, index) => {
			if (first) {
				(list[index] as Record<string, unknown>).end = serializeEntry({
					...entry,
					end: first.end,
				}).end;
			} else {
				list.splice(index, 1);
			}
		});
		await this.host.setRunningDay(undefined);
	}

	/** The note of the day, created if missing. */
	private async noteFor(day: Day): Promise<TFile> {
		try {
			return await this.notes.findOrCreate(day);
		} catch (error) {
			const reason = error instanceof Error ? error.message : String(error);
			throw new TrackerError(
				`The note of ${day} cannot be created: ${reason}`,
			);
		}
	}

	/** Rejects a manual entry that cannot be saved, with the reason. */
	private async check(
		day: Day,
		entry: Entry,
		original: Entry | undefined,
		now: number,
	) {
		if (dayOf(entry.start) !== day || entry.start !== floorToMinute(entry.start)) {
			throw new TrackerError('The entry must start on this day.');
		}
		if (entry.end !== undefined && entry.end > nextDayStart(entry.start)) {
			throw new TrackerError('The entry must end by midnight.');
		}
		const others = (await this.readFresh(day))?.entries.filter(
			(other) => !(original && isSameEntry(other, original)),
		) ?? [];
		// a running entry of another day still blocks the time since its start
		const running = await this.locate(now);
		if (running && running.day !== day) {
			others.push(running.entry);
		}
		const reason = validateEntry(entry, others, now);
		if (reason) {
			throw new TrackerError(reason);
		}
	}

	/**
	 * The entries as saved in the note, which can be newer than the index.
	 * Throws if the note's frontmatter or its `time-entries` cannot be read.
	 */
	private async readFresh(day: Day): Promise<ParsedEntries | undefined> {
		const file = await this.notes.find(day);
		if (!file) {
			return undefined;
		}
		const value = (await this.frontmatter(file))?.[ENTRIES_KEY];
		if (value !== undefined && value !== null && !Array.isArray(value)) {
			throw new TrackerError(
				`${file.path} was not changed: its ${ENTRIES_KEY} property is not a list.`,
			);
		}
		return parseEntries(value);
	}

	/** The properties as saved in the note. Throws if they cannot be parsed. */
	private async frontmatter(
		file: TFile,
	): Promise<Record<string, unknown> | null> {
		const text = await this.app.vault.read(file);
		const block = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
		try {
			return block
				? (parseYaml(block) as Record<string, unknown> | null)
				: null;
		} catch {
			throw new TrackerError(
				`${file.path} was not changed: its frontmatter cannot be read.`,
			);
		}
	}

	/** Changes the list item that still holds `original`. */
	private async changeEntry(
		day: Day,
		original: Entry,
		change: (list: unknown[], index: number) => void,
	) {
		const file = await this.notes.find(day);
		if (!file) {
			throw new TrackerError('The entry is gone.');
		}
		await this.change(file, (list) => {
			const index = list.findIndex((item) => isSame(item, original));
			if (index < 0) {
				throw new TrackerError('The entry was changed in the meantime.');
			}
			change(list, index);
		});
	}

	/** Changes the list of entries in the note, or nothing if that fails. */
	private change(file: TFile, change: (list: unknown[]) => void) {
		return this.edit(file, (frontmatter) => {
			const value = frontmatter[ENTRIES_KEY];
			if (
				value !== undefined &&
				value !== null &&
				!Array.isArray(value)
			) {
				throw new TrackerError(
					`${file.path} was not changed: its ${ENTRIES_KEY} property is not a list.`,
				);
			}
			const list = (value ?? []) as unknown[];
			change(list);
			frontmatter[ENTRIES_KEY] = list;
		});
	}

	/** Changes the frontmatter of the note, or nothing if that fails. */
	private async edit(
		file: TFile,
		change: (frontmatter: Record<string, unknown>) => void,
	) {
		try {
			await this.app.fileManager.processFrontMatter(file, change);
		} catch (error) {
			if (error instanceof TrackerError) {
				throw error;
			}
			const reason = error instanceof Error ? error.message : String(error);
			throw new TrackerError(
				`${file.path} was not changed: its properties cannot be read or written (${reason}).`,
			);
		}
	}
}

/** Whether the item is an entry of the same activity and start. */
function startsSame(item: unknown, entry: Entry): boolean {
	const parsed = parseEntry(item);
	return (
		parsed !== undefined &&
		parsed.activity === entry.activity &&
		parsed.start === entry.start
	);
}

function isSame(item: unknown, entry: Entry): boolean {
	const parsed = parseEntry(item);
	return parsed !== undefined && isSameEntry(parsed, entry);
}

/** Whether a property is a list, or absent. */
function isList(value: unknown): boolean {
	return value === undefined || value === null || Array.isArray(value);
}

function idsOf(value: unknown): string[] {
	return Array.isArray(value)
		? value.filter((item): item is string => typeof item === 'string')
		: [];
}
