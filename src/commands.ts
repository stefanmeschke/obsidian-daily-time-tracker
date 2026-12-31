import { Notice } from 'obsidian';
import { activeActivities, type Activity } from './activities';
import { dayOf } from './entries';
import type DailyTimeTrackerPlugin from './main';
import { messageOf } from './tracker';
import { ActivitySuggestModal } from './ui/activity-suggest-modal';
import { DayModal } from './ui/day-modal';

/**
 * Registers the commands that do what the panel does. They are always listed
 * and tell the user when there is nothing to do, so that a hotkey or the
 * mobile toolbar gives feedback.
 */
export function registerCommands(plugin: DailyTimeTrackerPlugin) {
	plugin.addCommand({
		id: 'start-tracking',
		name: 'Start tracking',
		callback: () => startTracking(plugin),
	});
	plugin.addCommand({
		id: 'stop-tracking',
		name: 'Stop tracking',
		callback: () =>
			void run(async () => {
				if (!(await plugin.tracker.stop())) {
					new Notice('Nothing is running.');
				}
			}),
	});
	plugin.addCommand({
		id: 'toggle-day-off',
		name: 'Toggle day off',
		callback: () =>
			new DayModal(plugin.app, 'Toggle day off', dayOf(Date.now()), (day) =>
				void run(() => toggleDayOff(plugin, day)),
			).open(),
	});
}

function startTracking(plugin: DailyTimeTrackerPlugin) {
	const activities = activeActivities(plugin.settings.activities);
	const [only] = activities;
	if (!only) {
		new Notice('Add an activity in the settings first.');
	} else if (activities.length === 1) {
		void run(() => start(plugin, only));
	} else {
		new ActivitySuggestModal(plugin.app, activities, (activity) =>
			void run(() => start(plugin, activity)),
		).open();
	}
}

async function start({ tracker }: DailyTimeTrackerPlugin, activity: Activity) {
	const running = await tracker.locateRunning();
	if (running?.entry.activity === activity.id) {
		new Notice(`${activity.name} is already running.`);
		return;
	}
	await tracker.start(activity.id);
}

async function toggleDayOff({ tracker }: DailyTimeTrackerPlugin, day: string) {
	const off = !(await tracker.readDay(day)).dayOff;
	await tracker.setDayOff(day, off);
	new Notice(off ? `${day} is marked as day off.` : `${day} is no longer a day off.`);
}

/** Runs the action of a command and shows why it failed, if it did. */
async function run(action: () => Promise<unknown>) {
	try {
		await action();
	} catch (error) {
		new Notice(messageOf(error));
	}
}
