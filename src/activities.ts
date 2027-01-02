import type { WeeklyTime } from './balance';

export interface Activity {
	/** Stays the same across renames, so bookings can refer to it. */
	id: string;
	name: string;
	/**
	 * Set when the user removed the activity. It is kept so that old entries
	 * still show its name.
	 */
	archived?: true;
	/** Missing if the activity has no weekly time. */
	weekly?: WeeklyTime;
}

export type NameResult = { name: string } | { error: string };

/** The activities that can be booked on, in the order the user keeps them. */
export function activeActivities(
	activities: readonly Activity[],
): Activity[] {
	return activities.filter((activity) => !activity.archived);
}

/**
 * Trims a new name and rejects it if it is empty or taken by an active
 * activity, ignoring case. Pass the `id` of the activity being renamed, so it
 * can keep its own name. A renamed activity cannot take the name of a removed
 * one either, as that would make two activities look alike in old entries;
 * adding the name again restores the removed one instead, see `addActivity`.
 */
export function validateName(
	input: string,
	activities: readonly Activity[],
	id?: string,
): NameResult {
	const name = input.trim();
	if (!name) {
		return { error: 'Enter a name.' };
	}

	const same = activities.filter(
		(activity) =>
			activity.id !== id &&
			activity.name.toLowerCase() === name.toLowerCase(),
	);
	if (same.some((activity) => !activity.archived)) {
		return { error: 'An activity with this name already exists.' };
	}
	return id !== undefined && same.length > 0
		? {
				error: 'A removed activity has this name. Add it again to restore it.',
			}
		: { name };
}

export type AddResult = { activities: Activity[] } | { error: string };

/**
 * Adds an activity at the end of the list. If a removed activity has this
 * name, that one is restored under the new spelling, again at the end.
 */
export function addActivity(
	input: string,
	activities: readonly Activity[],
	newId: () => string,
): AddResult {
	const result = validateName(input, activities);
	if ('error' in result) {
		return result;
	}

	const { name } = result;
	const removed = activities.find(
		(activity) =>
			activity.archived &&
			activity.name.toLowerCase() === name.toLowerCase(),
	);
	if (!removed) {
		return { activities: [...activities, { id: newId(), name }] };
	}
	return {
		activities: [
			...activities.filter((activity) => activity !== removed),
			{ id: removed.id, name },
		],
	};
}

/** Archives the activity, used or not: finding out would need a vault scan. */
export function removeActivity(
	activities: readonly Activity[],
	id: string,
): Activity[] {
	return activities.map((activity) =>
		activity.id === id ? { ...activity, archived: true } : activity,
	);
}
