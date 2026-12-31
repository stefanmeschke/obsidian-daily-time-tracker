import { type App, parseYaml, type TFile } from 'obsidian';
import type { Activity } from './activities';
import {
	type DayFacts,
	type Target,
	type WeekTotal,
	dayTarget,
	periodDays,
	recentBalance,
	weekTotal,
} from './balance';
import { DailyNotes } from './daily-notes';
import {
	type Day,
	type Entry,
	dayOf,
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

/** The frontmatter property of the daily note that marks the day as off. */
const DAY_OFF_KEY = 'day-off';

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
	/** The weekly hours and working days. */
	target(): Target;
}

export interface DayEntries extends ParsedEntries {
	/** `null` if the day has no daily note. */
	file: TFile | null;
	/** Whether the note marks the day as off. */
	dayOff: boolean;
}

export interface WorkBalance {
	week: WeekTotal;
	/** Worked time minus target over the recent weeks, up to yesterday. */
	balance: number;
	/** Days of the period whose note could not be read completely. */
	unreadableDays: number;
	/** The notes of the period, which the figures depend on. */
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
			return { file, dayOff: false, entries: [], unreadable: 0 };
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
			(raw !== undefined && raw !== null && !Array.isArray(raw));
		return {
			file,
			dayOff: frontmatter?.[DAY_OFF_KEY] === true,
			entries: parsed.entries,
			unreadable: parsed.unreadable + (unreadableBlock ? 1 : 0),
		};
	}

	/** The target of the day: 0 on a day off or a day that is not a working day. */
	async readDayTarget(day: Day): Promise<number> {
		const { dayOff } = await this.readDay(day);
		return dayTarget(day, this.host.target(), dayOff);
	}

	/**
	 * The week total and the balance as of today, from the notes of the weeks
	 * that they cover (at most 35). Nothing is stored.
	 */
	async readWorkBalance(today = dayOf(Date.now())): Promise<WorkBalance> {
		const days = periodDays(today);
		const paths = await this.notes.paths(days);
		let unreadableDays = 0;
		const facts = new Map<Day, DayFacts>(
			days.map((day, index) => {
				const { dayOff, entries, unreadable } = this.readFile(
					this.app.vault.getFileByPath(paths[index] ?? ''),
				);
				if (unreadable > 0) {
					unreadableDays++;
				}
				return [
					day,
					{
						worked: totalDuration(entries),
						hasEntries: entries.length > 0,
						off: dayOff,
					},
				];
			}),
		);
		const target = this.host.target();
		return {
			week: weekTotal(today, target, facts),
			balance: recentBalance(today, target, facts),
			unreadableDays,
			paths,
		};
	}

	/**
	 * Marks the day as off, which creates its note if it is missing, or removes
	 * the mark, which never creates a note.
	 */
	setDayOff(day: Day, off: boolean): Promise<void> {
		return this.enqueue(async () => {
			const file = off ? await this.noteFor(day) : await this.notes.find(day);
			if (!file) {
				return;
			}
			await this.edit(file, (frontmatter) => {
				if (off) {
					frontmatter[DAY_OFF_KEY] = true;
				} else {
					delete frontmatter[DAY_OFF_KEY];
				}
			});
		});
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
		const text = await this.app.vault.read(file);
		const block = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
		let value: unknown;
		try {
			const frontmatter = block ? (parseYaml(block) as unknown) : null;
			value = (frontmatter as Record<string, unknown> | null)?.[
				ENTRIES_KEY
			];
		} catch {
			throw new TrackerError(
				`${file.path} was not changed: its frontmatter cannot be read.`,
			);
		}
		if (value !== undefined && value !== null && !Array.isArray(value)) {
			throw new TrackerError(
				`${file.path} was not changed: its ${ENTRIES_KEY} property is not a list.`,
			);
		}
		return parseEntries(value);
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
