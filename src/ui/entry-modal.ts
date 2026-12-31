import { App, Modal, Setting } from 'obsidian';

/** The texts of the form: times are `HH:mm`. */
export interface EntryForm {
	activity: string;
	start: string;
	/** `undefined` for a running entry, which has no end. */
	end: string | undefined;
}

export class EntryModal extends Modal {
	/**
	 * @param activities The choices, as id and name.
	 * @param submit Takes the form. Returns why it was rejected, or `undefined`
	 * if it was saved.
	 */
	constructor(
		app: App,
		private readonly title: string,
		private readonly activities: readonly { id: string; name: string }[],
		private readonly form: EntryForm,
		private readonly submit: (form: EntryForm) => Promise<string | undefined>,
	) {
		super(app);
	}

	onOpen() {
		this.setTitle(this.title);
		const { form, contentEl } = this;

		new Setting(contentEl).setName('Activity').addDropdown((dropdown) => {
			for (const { id, name } of this.activities) {
				dropdown.addOption(id, name);
			}
			dropdown
				.setValue(form.activity)
				.onChange((value) => (form.activity = value));
		});
		this.addTime('Start', form.start, (value) => (form.start = value));
		if (form.end !== undefined) {
			this.addTime('End', form.end, (value) => (form.end = value));
		}

		const errorEl = contentEl.createEl('p', {
			cls: 'daily-time-tracker-error',
		});
		let saving = false;
		const save = async () => {
			if (saving) {
				return;
			}
			saving = true;
			try {
				const error = await this.submit(form);
				if (error) {
					errorEl.setText(error);
				} else {
					this.close();
				}
			} finally {
				saving = false;
			}
		};
		contentEl.addEventListener('keydown', (event) => {
			if (event.key === 'Enter' && !event.isComposing) {
				event.preventDefault();
				void save();
			}
		});
		new Setting(contentEl).addButton((button) =>
			button
				.setButtonText('Save')
				.setCta()
				.onClick(() => void save()),
		);
	}

	private addTime(
		name: string,
		value: string,
		onChange: (value: string) => void,
	) {
		new Setting(this.contentEl).setName(name).addText((text) => {
			text.inputEl.type = 'time';
			text.setValue(value).onChange(onChange);
		});
	}

	onClose() {
		this.contentEl.empty();
	}
}
