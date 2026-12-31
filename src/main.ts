import { Events, Plugin } from 'obsidian';
import type { Activity } from './activities';
import { DEFAULT_TARGET, isValidTarget, type Target, type Weekday } from './balance';
import { registerCommands } from './commands';
import type { Day } from './entries';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import { Tracker } from './tracker';
import { registerPanel } from './ui/panel';
import { SettingsTab } from './ui/settings-tab';

export default class DailyTimeTrackerPlugin extends Plugin {
	settings!: Settings;
	tracker!: Tracker;
	/** Triggers `change` when the activities, the target or the running entry changed. */
	readonly changes = new Events();

	async onload() {
		await this.loadSettings();
		this.tracker = new Tracker(this.app, {
			activities: () => this.settings.activities,
			runningDay: () => this.settings.running?.date,
			setRunningDay: (day) => this.saveRunningDay(day),
			target: () => this.settings,
		});
		this.addSettingTab(new SettingsTab(this.app, this));
		registerPanel(this);
		registerCommands(this);
	}

	async onExternalSettingsChange() {
		await this.loadSettings();
		this.changes.trigger('change');
	}

	async saveActivities(activities: Activity[]) {
		await this.save({ ...this.settings, activities });
	}

	/** Saves the weekly hours and working days. Throws if they are not valid. */
	async saveTarget(target: Target) {
		if (!isValidTarget(target)) {
			throw new Error('The target needs 0 to 168 weekly hours and a working day.');
		}
		const { weeklyHours, workingDays } = target;
		await this.save({ ...this.settings, weeklyHours, workingDays });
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
		const stored = (await this.loadData()) as Partial<Settings> | null;
		const target = {
			weeklyHours: stored?.weeklyHours as number,
			workingDays: stored?.workingDays as Weekday[],
		};
		this.settings = {
			...DEFAULT_SETTINGS,
			...stored,
			// a hand-edited or merged file must not break the panel
			...(isValidTarget(target)
				? target
				: DEFAULT_TARGET),
		};
	}
}
