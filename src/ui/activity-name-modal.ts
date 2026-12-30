import { App, Modal, Setting } from 'obsidian';

export class ActivityNameModal extends Modal {
	/**
	 * @param submit Takes the entered name. Returns why it was rejected, or
	 * `undefined` if it was accepted.
	 */
	constructor(
		app: App,
		private readonly title: string,
		private value: string,
		private readonly submit: (value: string) => string | undefined,
	) {
		super(app);
	}

	onOpen() {
		this.setTitle(this.title);

		new Setting(this.contentEl).setName('Name').addText((text) => {
			text.setValue(this.value).onChange((value) => {
				this.value = value;
			});
			text.inputEl.addEventListener('keydown', (event) => {
				if (event.key === 'Enter' && !event.isComposing) {
					event.preventDefault();
					save();
				}
			});
		});
		const errorEl = this.contentEl.createEl('p', {
			cls: 'daily-time-tracker-error',
		});
		const save = () => {
			const error = this.submit(this.value);
			if (error) {
				errorEl.setText(error);
			} else {
				this.close();
			}
		};
		new Setting(this.contentEl).addButton((button) =>
			button.setButtonText('Save').setCta().onClick(save),
		);
	}

	onClose() {
		this.contentEl.empty();
	}
}
