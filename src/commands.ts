import { Notice } from 'obsidian';
import { activeActivities, type Activity } from './activities';
import { dayOf } from './entries';
import type DailyTimeTrackerPlugin from './main';
import { messageOf } from './tracker';
import { ActivitySuggestModal } from './ui/activity-suggest-modal';
import { FreeDayModal } from './ui/free-day-modal';
import { openFreePeriod } from './ui/free-period-modal';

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
		id: 'toggle-free-day',
		name: 'Toggle free day',
		callback: () => toggleFreeDay(plugin),
	});
	plugin.addCommand({
		id: 'set-free-period',
		name: 'Set free period',
		callback: () => openFreePeriod(plugin, dayOf(Date.now())),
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
	if (!(await tracker.startUnlessRunning(activity.id))) {
		new Notice(`${activity.name} is already running.`);
	}
}

function toggleFreeDay({ app, tracker }: DailyTimeTrackerPlugin) {
	const activities = tracker.distributed();
	if (activities.length === 0) {
		new Notice('No activity has a distributed weekly time.');
		return;
	}
	new FreeDayModal(app, activities, dayOf(Date.now()), async (id, day) => {
		try {
			const free = !(await tracker.readDay(day)).free.includes(id);
			await tracker.setFree(day, id, free);
			const name = activities.find((activity) => activity.id === id)?.name;
			new Notice(
				free
					? `${name} is marked free on ${day}.`
					: `${name} is no longer free on ${day}.`,
			);
			return undefined;
		} catch (error) {
			return messageOf(error);
		}
	}).open();
}

/** Runs the action of a command and shows why it failed, if it did. */
async function run(action: () => Promise<unknown>) {
	try {
		await action();
	} catch (error) {
		new Notice(messageOf(error));
	}
}
