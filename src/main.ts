import { Plugin } from 'obsidian';
import type { Activity } from './activities';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import { registerPanel } from './ui/panel';
import { SettingsTab } from './ui/settings-tab';

export default class DailyTimeTrackerPlugin extends Plugin {
	settings!: Settings;

	async onload() {
		this.settings = {
			...DEFAULT_SETTINGS,
			...((await this.loadData()) as Partial<Settings> | null),
		};
		this.addSettingTab(new SettingsTab(this.app, this));
		registerPanel(this);
	}

	async saveActivities(activities: Activity[]) {
		this.settings = { ...this.settings, activities };
		await this.saveData(this.settings);
	}
}
