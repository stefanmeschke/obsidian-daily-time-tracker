import { type App, Modal, Setting } from 'obsidian';
import type { Day } from '../entries';

/** Asks for a date, which is `day` at first. */
export class DayModal extends Modal {
	/** @param submit Takes the chosen day, once the user confirms. */
	constructor(
		app: App,
		private title: string,
		private day: Day,
		private readonly submit: (day: Day) => void,
	) {
		super(app);
	}

	onOpen() {
		this.setTitle(this.title);

		new Setting(this.contentEl).setName('Date').addText((text) => {
			text.inputEl.type = 'date';
			text.setValue(this.day).onChange((value) => (this.day = value));
		});
		const errorEl = this.contentEl.createEl('p', {
			cls: 'daily-time-tracker-error',
		});
		const confirm = () => {
			if (!this.day) {
				errorEl.setText('Enter a date.');
				return;
			}
			this.close();
			this.submit(this.day);
		};
		this.contentEl.addEventListener('keydown', (event) => {
			if (event.key === 'Enter' && !event.isComposing) {
				event.preventDefault();
				confirm();
			}
		});
		new Setting(this.contentEl).addButton((button) =>
			button.setButtonText('Confirm').setCta().onClick(confirm),
		);
	}

	onClose() {
		this.contentEl.empty();
	}
}
