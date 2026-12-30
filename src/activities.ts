export interface Activity {
	/** Stays the same across renames, so bookings can refer to it. */
	id: string;
	name: string;
}

export type NameResult = { name: string } | { error: string };

/**
 * Trims a new name and rejects it if it is empty or taken, ignoring case.
 * Pass the `id` of the activity being renamed, so it can keep its own name.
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

	const taken = activities.some(
		(activity) =>
			activity.id !== id &&
			activity.name.toLowerCase() === name.toLowerCase(),
	);
	return taken
		? { error: 'An activity with this name already exists.' }
		: { name };
}
