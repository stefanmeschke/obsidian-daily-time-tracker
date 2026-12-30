import { App, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
import { type Activity, validateName } from '../activities';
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
		return [
			{
				type: 'list',
				heading: 'Activities',
				emptyState: 'No activities yet.',
				addItem: { name: 'Add activity', action: () => this.edit() },
				onDelete: (index) =>
					void this.save(
						this.plugin.settings.activities.filter(
							(_, i) => i !== index,
						),
					),
				items: this.plugin.settings.activities.map((activity) => ({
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
				const result = validateName(input, activities, activity?.id);
				if ('error' in result) {
					return result.error;
				}

				const { name } = result;
				void this.save(
					activity
						? activities.map((other) =>
								other.id === activity.id
									? { ...other, name }
									: other,
							)
						: [
								...activities,
								{ id: window.crypto.randomUUID(), name },
							],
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
