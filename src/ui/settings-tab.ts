import {
	App,
	Notice,
	PluginSettingTab,
	type Setting,
	type SettingDefinitionItem,
} from 'obsidian';
import {
	type Activity,
	activeActivities,
	addActivity,
	removeActivity,
	validateName,
} from '../activities';
import type { WeeklyTime } from '../balance';
import type DailyTimeTrackerPlugin from '../main';
import { type Migration, migrationsOf } from '../migrations';
import { messageOf } from '../tracker';
import { ActivityNameModal } from './activity-name-modal';
import { MigrationModal } from './migration-modal';
import { WeeklyTimeModal } from './weekly-time-modal';

const SHORT_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** `10 h target, Mon, Tue`, `3 h limit per week`. */
function describe(weekly: WeeklyTime | undefined): string {
	if (!weekly) {
		return 'No weekly time';
	}
	const spread =
		weekly.spread === 'week'
			? ' per week'
			: `, ${weekly.weekdays.map((day) => SHORT_WEEKDAYS[day - 1]).join(', ')}`;
	return `${weekly.hours} h ${weekly.kind}${spread}`;
}

export class SettingsTab extends PluginSettingTab {
	/** What the controls show, to leave them alone when nothing changed. */
	private shown?: string;

	constructor(
		app: App,
		private readonly plugin: DailyTimeTrackerPlugin,
	) {
		super(app, plugin);
	}

	/**
	 * Obsidian calls this after every `data.json` write that it takes for an
	 * external change, also for our own when saves come quickly. Drawing the
	 * same settings again would replace the controls under the user's hands.
	 */
	override update() {
		if (this.snapshot() !== this.shown) {
			this.remember();
			super.update();
		}
	}

	private snapshot() {
		const { activities, migrations } = this.plugin.settings;
		return JSON.stringify({ activities, migrations });
	}

	private remember() {
		this.shown = this.snapshot();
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
						setting.setDesc(describe(activity.weekly));
						setting.addExtraButton((button) =>
							button
								.setIcon('target')
								.setTooltip('Weekly time')
								.onClick(() => this.editWeekly(activity)),
						);
						setting.addExtraButton((button) =>
							button
								.setIcon('pencil')
								.setTooltip('Rename')
								.onClick(() => this.edit(activity)),
						);
					},
				})),
			},
			{
				type: 'group',
				heading: 'Migrations',
				items: migrationsOf(this.plugin).map((migration) => ({
					name: migration.name,
					render: (setting: Setting) =>
						this.renderMigration(setting, migration),
				})),
			},
		];
	}

	private renderMigration(setting: Setting, migration: Migration) {
		const applied = this.plugin.settings.migrations?.[migration.id];
		setting.setDesc(
			`${migration.description} ${applied ? `Applied on ${applied}.` : 'Pending.'}`,
		);
		if (!applied) {
			setting.addButton((button) =>
				button
					.setButtonText('Dry run')
					.onClick(() => void this.dryRun(migration)),
			);
		}
	}

	private async dryRun(migration: Migration) {
		try {
			const changes = await migration.plan();
			new MigrationModal(this.plugin, migration, changes, () =>
				this.update(),
			).open();
		} catch (error) {
			new Notice(messageOf(error));
		}
	}

	private editWeekly({ id, name, weekly }: Activity) {
		new WeeklyTimeModal(this.app, name, weekly, (next) => {
			void this.save(
				this.plugin.settings.activities.map((activity) => {
					if (activity.id !== id) {
						return activity;
					}
					const { weekly: _, ...rest } = activity;
					return next ? { ...rest, weekly: next } : rest;
				}),
			);
		}).open();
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
