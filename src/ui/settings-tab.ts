import { App, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
import {
	type Activity,
	activeActivities,
	addActivity,
	removeActivity,
	validateName,
} from '../activities';
import type DailyTimeTrackerPlugin from '../main';
import { ActivityNameModal } from './activity-name-modal';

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
		];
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
