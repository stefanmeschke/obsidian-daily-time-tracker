import { ItemView } from 'obsidian';

export const PANEL_VIEW_TYPE = 'daily-time-tracker-panel';

export class PanelView extends ItemView {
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
		this.contentEl.empty();
		this.contentEl.createEl('h4', { text: 'Daily Time Tracker' });
		this.contentEl.createEl('p', {
			text: 'Time tracking is not available yet.',
		});
	}
}
