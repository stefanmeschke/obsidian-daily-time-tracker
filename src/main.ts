import { Events, Plugin } from 'obsidian';
import type { Activity } from './activities';
import { createApi, type PluginApi } from './api';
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
	/** For scripts and other plugins, see docs/api.md. */
	api!: PluginApi;
	private settingTab?: SettingsTab;
	/** Triggers `change` when the activities, the target or the running entry changed. */
	readonly changes = new Events();
	/** How many saves have started, and how many are still writing. */
	private saves = 0;
	private saving = 0;

	async onload() {
		await this.loadSettings();
		this.tracker = new Tracker(this.app, {
			activities: () => this.settings.activities,
			runningDay: () => this.settings.running?.date,
			setRunningDay: (day) => this.saveRunningDay(day),
			target: () => this.settings,
		});
		this.api = createApi(this);
		this.settingTab = new SettingsTab(this.app, this);
		this.addSettingTab(this.settingTab);
		registerPanel(this);
		registerCommands(this);
	}

	/**
	 * Obsidian also reports our own saves as external changes when they come
	 * quickly, and then a read can see the file before our latest save. That
	 * read is dropped, as it would undo the newer settings.
	 */
	async onExternalSettingsChange() {
		// our own save is in flight and will be what the file ends up with
		if (this.saving > 0) {
			return;
		}
		const savesBefore = this.saves;
		const stored = await this.loadData();
		if (this.saves !== savesBefore) {
			return;
		}
		const before = JSON.stringify(this.settings);
		this.useStored(stored as Partial<Settings> | null);
		if (JSON.stringify(this.settings) !== before) {
			this.changes.trigger('change');
			// Obsidian may have drawn the tab before the file was read
			this.settingTab?.update();
		}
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
		this.saves++;
		this.saving++;
		try {
			await this.saveData(this.settings);
		} finally {
			this.saving--;
		}
		this.changes.trigger('change');
	}

	private async loadSettings() {
		this.useStored((await this.loadData()) as Partial<Settings> | null);
	}

	private useStored(stored: Partial<Settings> | null) {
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
