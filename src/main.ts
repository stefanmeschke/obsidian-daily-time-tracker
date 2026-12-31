import { Events, Plugin } from 'obsidian';
import type { Activity } from './activities';
import type { Day } from './entries';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import { Tracker } from './tracker';
import { registerPanel } from './ui/panel';
import { SettingsTab } from './ui/settings-tab';

export default class DailyTimeTrackerPlugin extends Plugin {
	settings!: Settings;
	tracker!: Tracker;
	/** Triggers `change` when the activities or the running entry changed. */
	readonly changes = new Events();

	async onload() {
		await this.loadSettings();
		this.tracker = new Tracker(this.app, {
			activities: () => this.settings.activities,
			runningDay: () => this.settings.running?.date,
			setRunningDay: (day) => this.saveRunningDay(day),
		});
		this.addSettingTab(new SettingsTab(this.app, this));
		registerPanel(this);
	}

	async onExternalSettingsChange() {
		await this.loadSettings();
		this.changes.trigger('change');
	}

	async saveActivities(activities: Activity[]) {
		await this.save({ ...this.settings, activities });
	}

	private async saveRunningDay(day: Day | undefined) {
		const { running: _, ...rest } = this.settings;
		await this.save(day ? { ...rest, running: { date: day } } : rest);
	}

	private async save(settings: Settings) {
		this.settings = settings;
		await this.saveData(this.settings);
		this.changes.trigger('change');
	}

	private async loadSettings() {
		this.settings = {
			...DEFAULT_SETTINGS,
			...((await this.loadData()) as Partial<Settings> | null),
		};
	}
}
