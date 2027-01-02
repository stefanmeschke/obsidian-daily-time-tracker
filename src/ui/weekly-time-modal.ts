import { type App, Modal, Setting } from 'obsidian';
import {
	DEFAULT_WEEKDAYS,
	type Weekday,
	WEEKDAYS,
	type WeeklyTime,
	parseWeeklyHours,
} from '../balance';

const WEEKDAY_NAMES = [
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday',
	'Sunday',
];

/** Edits the weekly time of an activity. Empty hours mean none. */
export class WeeklyTimeModal extends Modal {
	private hours: string;
	private kind: WeeklyTime['kind'];
	private spread: WeeklyTime['spread'];
	private readonly weekdays: Set<Weekday>;

	constructor(
		app: App,
		private readonly name: string,
		current: WeeklyTime | undefined,
		private readonly submit: (weekly: WeeklyTime | undefined) => void,
	) {
		super(app);
		this.hours = current ? String(current.hours) : '';
		this.kind = current?.kind ?? 'target';
		this.spread = current?.spread ?? 'week';
		this.weekdays = new Set(
			current?.spread === 'distributed' ? current.weekdays : DEFAULT_WEEKDAYS,
		);
	}

	onOpen() {
		this.setTitle(`Weekly time of ${this.name}`);

		new Setting(this.contentEl)
			.setName('Weekly hours')
			.setDesc('Leave empty for no weekly time.')
			.addText((text) => {
				text.inputEl.setAttribute('aria-label', 'Weekly hours');
				text.setValue(this.hours).onChange((value) => (this.hours = value));
			});
		new Setting(this.contentEl).setName('Kind').addDropdown((dropdown) => {
			dropdown.selectEl.setAttribute('aria-label', 'Kind');
			dropdown
				.addOption('target', 'Target')
				.addOption('limit', 'Limit')
				.setValue(this.kind)
				.onChange((value) => (this.kind = value as WeeklyTime['kind']));
		});
		new Setting(this.contentEl).setName('Spread').addDropdown((dropdown) => {
			dropdown.selectEl.setAttribute('aria-label', 'Spread');
			dropdown
				.addOption('week', 'Summed up per week')
				.addOption('distributed', 'Distributed over weekdays')
				.setValue(this.spread)
				.onChange((value) => {
					this.spread = value as WeeklyTime['spread'];
					daysEl.toggle(this.spread === 'distributed');
				});
		});
		const daysEl = this.contentEl.createDiv();
		for (const weekday of WEEKDAYS) {
			const name = WEEKDAY_NAMES[weekday - 1] ?? '';
			new Setting(daysEl).setName(name).addToggle((toggle) => {
				toggle.toggleEl.setAttribute('aria-label', name);
				toggle.setValue(this.weekdays.has(weekday)).onChange((on) => {
					if (on) {
						this.weekdays.add(weekday);
					} else {
						this.weekdays.delete(weekday);
					}
				});
			});
		}
		daysEl.toggle(this.spread === 'distributed');

		const errorEl = this.contentEl.createEl('p', {
			cls: 'daily-time-tracker-error',
		});
		new Setting(this.contentEl).addButton((button) =>
			button
				.setButtonText('Save')
				.setCta()
				.onClick(() => {
					const error = this.save();
					if (error) {
						errorEl.setText(error);
					} else {
						this.close();
					}
				}),
		);
	}

	onClose() {
		this.contentEl.empty();
	}

	private save(): string | undefined {
		if (!this.hours.trim()) {
			this.submit(undefined);
			return undefined;
		}
		const hours = parseWeeklyHours(this.hours);
		if (hours === undefined) {
			return 'Enter more than 0 and at most 168 hours.';
		}
		if (this.spread === 'distributed' && this.weekdays.size === 0) {
			return 'Select at least one weekday.';
		}
		this.submit({
			hours,
			kind: this.kind,
			spread: this.spread,
			weekdays: WEEKDAYS.filter((weekday) => this.weekdays.has(weekday)),
		});
		return undefined;
	}
}
