import { ItemView, Notice, setIcon, type WorkspaceLeaf } from 'obsidian';
import { activeActivities } from '../activities';
import { BALANCE_WEEKS, formatBalance, isExceeded } from '../balance';
import {
	type Day,
	type Entry,
	addDays,
	dayOf,
	formatDuration,
	formatTime,
	timeOnDay,
	totalDuration,
} from '../entries';
import type DailyTimeTrackerPlugin from '../main';
import { type ActivityFigures, messageOf, type WeeklyFigures } from '../tracker';
import { EntryModal } from './entry-modal';
import { openFreePeriod } from './free-period-modal';

export const PANEL_VIEW_TYPE = 'daily-time-tracker-panel';

export class PanelView extends ItemView {
	/** The day the user picked, or `undefined` to follow today. */
	private pickedDay: Day | undefined;
	/** The day that was today when the panel was last drawn. */
	private drawnToday: Day | undefined;
	/** The notes whose changes redraw the panel. */
	private shownPaths = new Set<string>();
	private drawCount = 0;

	constructor(
		leaf: WorkspaceLeaf,
		private readonly plugin: DailyTimeTrackerPlugin,
	) {
		super(leaf);
	}

	getViewType() {
		return PANEL_VIEW_TYPE;
	}

	getDisplayText() {
		return 'Daily Time Tracker';
	}

	getIcon() {
		return 'clock';
	}

	async onOpen() {
		const { app, plugin } = this;
		const redrawFor = (...paths: string[]) => {
			if (paths.some((path) => this.shownPaths.has(path))) {
				void this.redraw();
			}
		};
		if (!app.workspace.layoutReady) {
			// restored at startup: the index can still be empty, once
			const ref = app.metadataCache.on('resolved', () => {
				app.metadataCache.offref(ref);
				void this.redraw();
			});
			this.registerEvent(ref);
		}
		this.registerEvent(plugin.changes.on('change', () => void this.redraw()));
		this.registerEvent(
			app.metadataCache.on('changed', (file) => redrawFor(file.path)),
		);
		this.registerEvent(
			app.vault.on('rename', (file, oldPath) =>
				redrawFor(file.path, oldPath),
			),
		);
		this.registerEvent(
			app.vault.on('delete', (file) => redrawFor(file.path)),
		);
		this.registerEvent(
			app.workspace.on('active-leaf-change', () => this.checkNewDay()),
		);
		this.registerDomEvent(this.containerEl.win, 'focus', () => this.checkNewDay());
		this.registerDomEvent(activeDocument, 'visibilitychange', () =>
			this.checkNewDay(),
		);

		await this.run(() => plugin.tracker.locateRunning());
		await this.redraw();
	}

	/** Redraws when the day changed: the new date if the panel follows today, the week figures and balances in any case. */
	private checkNewDay() {
		if (this.drawnToday !== dayOf(Date.now())) {
			void this.redraw();
		}
	}

	/** Draws and shows why that failed, if it did. */
	private redraw() {
		return this.run(() => this.draw());
	}

	private async draw() {
		const { tracker, settings } = this.plugin;
		const drawNumber = ++this.drawCount;
		const today = dayOf(Date.now());
		const day = this.pickedDay ?? today;
		const [dayEntries, running, dayPath, weekly] =
			await Promise.all([
				tracker.readDay(day),
				tracker.readRunning(),
				tracker.notePath(day),
				tracker.readWeekly(day, today),
			]);
		const runningPath = running && (await tracker.notePath(running.day));
		if (drawNumber !== this.drawCount) {
			return;
		}

		this.drawnToday = today;
		this.shownPaths = new Set([
			dayPath,
			...weekly.paths,
			...(runningPath ? [runningPath] : []),
		]);
		const names = new Map(
			settings.activities.map(({ id, name }) => [id, name]),
		);
		const nameOf = (id: string) => names.get(id) ?? 'Unknown activity';

		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('daily-time-tracker-panel');
		contentEl.createEl('h4', { text: 'Daily Time Tracker' });

		if (running) {
			const since =
				running.day === today
					? formatTime(running.entry.start)
					: `${running.day} ${formatTime(running.entry.start)}`;
			const runningEl = contentEl.createDiv({
				cls: 'daily-time-tracker-running',
			});
			runningEl.createSpan({
				text: `${nameOf(running.entry.activity)} since ${since}`,
			});
			runningEl
				.createEl('button', { text: 'Stop', cls: 'mod-warning' })
				.addEventListener('click', () =>
					void this.run(() => tracker.stop()),
				);
		}

		const active = activeActivities(settings.activities);
		if (active.length === 0) {
			contentEl.createEl('p', {
				text: 'No activities yet. Add one in the settings.',
			});
		} else {
			const startEl = contentEl.createDiv({
				cls: 'daily-time-tracker-start',
			});
			for (const { id, name } of active) {
				const button = startEl.createEl('button', { text: name });
				button.disabled = running?.entry.activity === id;
				button.addEventListener(
					'click',
					() => void this.run(() => tracker.start(id)),
				);
			}
		}

		this.drawDayPicker(day, today);
		this.drawEntries(day, dayEntries.entries, nameOf);
		this.drawWeekly(day, weekly);
	}

	private drawWeekly(day: Day, { activities, unreadableDays }: WeeklyFigures) {
		for (const figures of activities) {
			this.drawActivity(day, figures);
		}
		if (activities.some((figures) => figures.day)) {
			this.contentEl
				.createEl('button', { text: 'Set free period' })
				.addEventListener('click', () => openFreePeriod(this.plugin, day));
		}
		if (unreadableDays > 0) {
			this.contentEl.createDiv({
				text: `${unreadableDays} ${unreadableDays === 1 ? 'note' : 'notes'} in this period cannot be read, so the balance may be wrong.`,
				cls: 'daily-time-tracker-balance-warning',
			});
		}
	}

	private drawActivity(
		day: Day,
		{ activity, week, day: today, balance }: ActivityFigures,
	) {
		const { id, name, weekly } = activity;
		const el = this.contentEl.createDiv({
			cls: 'daily-time-tracker-activity',
		});
		el.createDiv({ text: name, cls: 'daily-time-tracker-activity-name' });

		const line = (cls: string, label: string, worked: number, of: number) => {
			const exceeded = weekly.kind === 'limit' && isExceeded(worked, of);
			const text = `${label}: ${formatDuration(worked)} of ${formatDuration(of)}`;
			const lineEl = el.createDiv({
				text: exceeded ? `${text}, exceeded` : text,
				cls: cls,
			});
			lineEl.toggleClass('daily-time-tracker-exceeded', exceeded);
		};
		line('daily-time-tracker-week', 'Week', week.worked, week.target);
		if (today) {
			line('daily-time-tracker-share', 'Day', today.worked, today.share);
		}
		if (balance !== undefined) {
			const weeks =
				weekly.spread === 'week'
					? `the last ${BALANCE_WEEKS - 1} weeks`
					: `${BALANCE_WEEKS} weeks`;
			el.createDiv({
				text: `Balance of ${weeks}: ${formatBalance(balance)}`,
				cls: 'daily-time-tracker-balance-value',
			});
		}
		if (today?.selected) {
			const { free } = today;
			if (free) {
				el.createSpan({ text: 'Free', cls: 'daily-time-tracker-free' });
			}
			el.createEl('button', {
				text: free ? 'Unmark free' : 'Mark free',
			}).addEventListener(
				'click',
				() =>
					void this.run(() => this.plugin.tracker.setFree(day, id, !free)),
			);
		}
	}

	private drawDayPicker(day: Day, today: Day) {
		const pick = (picked: Day) => {
			this.pickedDay = picked === dayOf(Date.now()) ? undefined : picked;
			void this.redraw();
		};
		const pickerEl = this.contentEl.createDiv({
			cls: 'daily-time-tracker-day',
		});
		this.addIconButton(pickerEl, 'chevron-left', 'Previous day', () =>
			pick(addDays(day, -1)),
		);
		const input = pickerEl.createEl('input', {
			type: 'date',
			attr: { 'aria-label': 'Day' },
		});
		input.value = day;
		input.addEventListener('change', () => {
			if (input.value) {
				pick(input.value);
			}
		});
		this.addIconButton(pickerEl, 'chevron-right', 'Next day', () =>
			pick(addDays(day, 1)),
		);
		if (day !== today) {
			pickerEl
				.createEl('button', { text: 'Today' })
				.addEventListener('click', () => pick(today));
		}
	}

	private drawEntries(
		day: Day,
		entries: readonly Entry[],
		nameOf: (id: string) => string,
	) {
		const { contentEl } = this;
		if (entries.length === 0) {
			contentEl.createEl('p', {
				text: 'No entries on this day.',
				cls: 'daily-time-tracker-empty',
			});
		}
		const list = contentEl.createEl('ul', {
			cls: 'daily-time-tracker-entries',
		});
		for (const entry of entries) {
			const item = list.createEl('li');
			item.createSpan({
				text: nameOf(entry.activity),
				cls: 'daily-time-tracker-entry-name',
			});
			item.createSpan({
				text:
					entry.end === undefined
						? `${formatTime(entry.start)}–running`
						: `${formatTime(entry.start)}–${formatTime(entry.end)}`,
				cls: 'daily-time-tracker-entry-time',
			});
			item.createSpan({
				text:
					entry.end === undefined
						? ''
						: formatDuration(entry.end - entry.start),
				cls: 'daily-time-tracker-entry-duration',
			});
			this.addIconButton(item, 'pencil', 'Edit entry', () =>
				this.editEntry(day, entry),
			);
			this.addIconButton(item, 'trash', 'Delete entry', () =>
				this.run(() => this.plugin.tracker.deleteEntry(day, entry)),
			);
		}

		contentEl.createDiv({
			text: `Total: ${formatDuration(totalDuration(entries))}`,
			cls: 'daily-time-tracker-total',
		});
		contentEl
			.createEl('button', { text: 'Add entry' })
			.addEventListener('click', () => this.editEntry(day));
	}

	private addIconButton(
		parent: HTMLElement,
		icon: string,
		label: string,
		onClick: () => unknown,
	) {
		const button = parent.createEl('button', {
			cls: 'clickable-icon',
			attr: { 'aria-label': label },
		});
		setIcon(button, icon);
		button.addEventListener('click', () => void onClick());
	}

	/** Opens the form to add an entry, or to change the given one. */
	private editEntry(day: Day, entry?: Entry) {
		const { tracker, settings } = this.plugin;
		const choices = activeActivities(settings.activities);
		// keep the activity of an entry that was removed or is unknown
		const current = entry && settings.activities.find(({ id }) => id === entry.activity);
		const activities =
			entry && !choices.some(({ id }) => id === entry.activity)
				? [
						...choices,
						{
							id: entry.activity,
							name: current?.name ?? 'Unknown activity',
						},
					]
				: choices;
		const first = activities[0];
		if (!first) {
			new Notice('Add an activity in the settings first.');
			return;
		}

		new EntryModal(
			this.app,
			entry ? 'Change entry' : 'Add entry',
			activities,
			{
				activity: entry?.activity ?? first.id,
				start: entry ? formatTime(entry.start) : '09:00',
				end: entry
					? entry.end === undefined
						? undefined
						: formatTime(entry.end)
					: '17:00',
			},
			async (form) => {
				const start = timeOnDay(day, form.start);
				const end =
					form.end === undefined
						? undefined
						: timeOnDay(day, form.end, true);
				if (start === undefined || (form.end !== undefined && end === undefined)) {
					return 'Enter the start and the end as times that exist on this day.';
				}
				try {
					if (!entry) {
						if (end === undefined) {
							return 'Enter the start and the end as times that exist on this day.';
						}
						await tracker.addEntry(day, {
							activity: form.activity,
							start,
							end,
						});
					} else {
						await tracker.updateEntry(day, entry, {
							activity: form.activity,
							start,
							...(end === undefined ? {} : { end }),
						});
					}
					return undefined;
				} catch (error) {
					return messageOf(error);
				}
			},
		).open();
	}

	/** Runs an action of the user and shows why it failed, if it did. */
	private async run(action: () => Promise<unknown>) {
		try {
			await action();
		} catch (error) {
			new Notice(messageOf(error));
		}
	}
}
