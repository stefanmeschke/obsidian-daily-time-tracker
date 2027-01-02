import { type App, Modal, Notice, Setting } from 'obsidian';
import type { Day } from '../entries';
import type DailyTimeTrackerPlugin from '../main';
import { messageOf } from '../tracker';

/** Asks for a period to mark or unmark all distributed activities as free. */
export function openFreePeriod(
	{ app, tracker }: DailyTimeTrackerPlugin,
	day: Day,
) {
	if (tracker.distributed().length === 0) {
		new Notice('No activity has a distributed weekly time.');
		return;
	}
	new FreePeriodModal(app, day, async (from, to, free) => {
		try {
			const days = await tracker.setFreePeriod(from, to, free);
			new Notice(`${days} ${days === 1 ? 'day' : 'days'} changed.`);
			return undefined;
		} catch (error) {
			return messageOf(error);
		}
	}).open();
}

class FreePeriodModal extends Modal {
	private from: Day;
	private to: Day;
	private busy = false;

	constructor(
		app: App,
		day: Day,
		private readonly submit: (
			from: Day,
			to: Day,
			free: boolean,
		) => Promise<string | undefined>,
	) {
		super(app);
		this.from = day;
		this.to = day;
	}

	onOpen() {
		this.setTitle('Set free period');

		const date = (name: string, value: Day, change: (day: Day) => void) => {
			new Setting(this.contentEl).setName(name).addText((text) => {
				text.inputEl.type = 'date';
				text.inputEl.setAttribute('aria-label', name);
				text.setValue(value).onChange(change);
			});
		};
		date('First day', this.from, (day) => (this.from = day));
		date('Last day', this.to, (day) => (this.to = day));
		const errorEl = this.contentEl.createEl('p', {
			cls: 'daily-time-tracker-error',
		});

		const apply = async (free: boolean) => {
			if (this.busy) {
				return;
			}
			if (!this.from || !this.to) {
				errorEl.setText('Enter both dates.');
				return;
			}
			this.busy = true;
			const error = await this.submit(this.from, this.to, free);
			this.busy = false;
			if (error) {
				errorEl.setText(error);
			} else {
				this.close();
			}
		};
		new Setting(this.contentEl)
			.addButton((button) =>
				button.setButtonText('Unmark').onClick(() => void apply(false)),
			)
			.addButton((button) =>
				button
					.setButtonText('Mark free')
					.setCta()
					.onClick(() => void apply(true)),
			);
	}

	onClose() {
		this.contentEl.empty();
	}
}
