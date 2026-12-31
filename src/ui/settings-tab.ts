import { App, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import {
	type Activity,
	activeActivities,
	addActivity,
	removeActivity,
	validateName,
} from '../activities';
import { type Target, type Weekday, WEEKDAYS, parseWeeklyHours } from '../balance';
import type DailyTimeTrackerPlugin from '../main';
import { ActivityNameModal } from './activity-name-modal';

const WEEKDAY_NAMES = [
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday',
	'Sunday',
];

export class SettingsTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: DailyTimeTrackerPlugin,
	) {
		super(app, plugin);
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const activities = activeActivities(this.plugin.settings.activities);
		return [
			{
				type: 'list',
				heading: 'Activities',
				emptyState: 'No activities yet.',
				addItem: { name: 'Add activity', action: () => this.edit() },
				onDelete: (index) => {
					const activity = activities[index];
					if (activity) {
						void this.save(
							removeActivity(
								this.plugin.settings.activities,
								activity.id,
							),
						);
					}
				},
				items: activities.map((activity) => ({
					id: activity.id,
					name: activity.name,
					render: (setting) => {
						setting.addExtraButton((button) =>
							button
								.setIcon('pencil')
								.setTooltip('Rename')
								.onClick(() => this.edit(activity)),
						);
					},
				})),
			},
			...this.targetDefinitions(),
		];
	}

	private targetDefinitions(): SettingDefinitionItem[] {
		return [
			{
				type: 'group',
				heading: 'Work balance',
				items: [
					{
						name: 'Weekly hours',
						desc: 'The target of a week, shared by its working days.',
						render: (setting) => {
							setting.addText((text) => {
								const stored = () =>
									String(this.plugin.settings.weeklyHours);
								text.setValue(stored());
								// save when the field is left, not on every keystroke
								text.inputEl.addEventListener('change', () => {
									const weeklyHours = parseWeeklyHours(
										text.getValue(),
									);
									if (weeklyHours !== undefined) {
										void this.saveTarget({ weeklyHours });
									}
								});
								text.inputEl.addEventListener('keydown', (event) => {
									if (event.key === 'Enter') {
										text.inputEl.blur();
									}
								});
								// an invalid text was not saved: show what is kept
								text.inputEl.addEventListener('blur', () =>
									text.setValue(stored()),
								);
							});
						},
					},
					...WEEKDAYS.map((weekday) => ({
						name: WEEKDAY_NAMES[weekday - 1] ?? '',
						render: (setting: Setting) => {
							setting.addToggle((toggle) =>
								toggle
									.setValue(
										this.plugin.settings.workingDays.includes(weekday),
									)
									.onChange((on) => {
										const days = this.plugin.settings.workingDays.filter(
											(day) => day !== weekday,
										);
										const workingDays: Weekday[] = on
											? [...days, weekday].sort()
											: days;
										if (workingDays.length === 0) {
											// the last working day stays
											toggle.setValue(true);
											return;
										}
										void this.saveTarget({ workingDays });
									}),
							);
						},
					})),
				],
			},
		];
	}

	private async saveTarget(change: Partial<Target>) {
		const { weeklyHours, workingDays } = this.plugin.settings;
		await this.plugin.saveTarget({ weeklyHours, workingDays, ...change });
	}

	/** Asks for a name to add an activity, or to rename the given one. */
	private edit(activity?: Activity) {
		new ActivityNameModal(
			this.app,
			activity ? 'Rename activity' : 'Add activity',
			activity?.name ?? '',
			(input) => {
				const { activities } = this.plugin.settings;
				if (!activity) {
					const result = addActivity(input, activities, () =>
						window.crypto.randomUUID(),
					);
					if ('error' in result) {
						return result.error;
					}
					void this.save(result.activities);
					return undefined;
				}

				const result = validateName(input, activities, activity.id);
				if ('error' in result) {
					return result.error;
				}
				const { name } = result;
				void this.save(
					activities.map((other) =>
						other.id === activity.id ? { ...other, name } : other,
					),
				);
				return undefined;
			},
		).open();
	}

	private async save(activities: Activity[]) {
		await this.plugin.saveActivities(activities);
		this.update();
	}
}
