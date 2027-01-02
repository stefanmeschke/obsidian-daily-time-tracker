import { type App, Modal, Setting } from 'obsidian';
import type { Activity } from '../activities';
import type { Day } from '../entries';

/** Asks for an activity and a date, which is `day` at first. */
export class FreeDayModal extends Modal {
	private activity: string;

	/** @param submit Returns why it failed, which keeps the dialog open. */
	constructor(
		app: App,
		private readonly activities: readonly Activity[],
		private day: Day,
		private readonly submit: (
			activity: string,
			day: Day,
		) => Promise<string | undefined>,
	) {
		super(app);
		this.activity = activities[0]?.id ?? '';
	}

	onOpen() {
		this.setTitle('Toggle free day');

		new Setting(this.contentEl).setName('Activity').addDropdown((dropdown) => {
			for (const { id, name } of this.activities) {
				dropdown.addOption(id, name);
			}
			dropdown
				.setValue(this.activity)
				.onChange((value) => (this.activity = value));
		});
		new Setting(this.contentEl).setName('Date').addText((text) => {
			text.inputEl.type = 'date';
			text.setValue(this.day).onChange((value) => (this.day = value));
		});
		const errorEl = this.contentEl.createEl('p', {
			cls: 'daily-time-tracker-error',
		});
		const confirm = async () => {
			const error = this.day
				? await this.submit(this.activity, this.day)
				: 'Enter a date.';
			if (error) {
				errorEl.setText(error);
			} else {
				this.close();
			}
		};
		this.contentEl.addEventListener('keydown', (event) => {
			if (event.key === 'Enter' && !event.isComposing) {
				event.preventDefault();
				void confirm();
			}
		});
		new Setting(this.contentEl).addButton((button) =>
			button
				.setButtonText('Confirm')
				.setCta()
				.onClick(() => void confirm()),
		);
	}

	onClose() {
		this.contentEl.empty();
	}
}
