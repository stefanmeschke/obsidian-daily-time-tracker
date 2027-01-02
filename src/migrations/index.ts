import { dayOf } from '../entries';
import type DailyTimeTrackerPlugin from '../main';
import type { Change, Migration } from './migration';
import { removeDayOff } from './remove-day-off';

export type { Change, Migration };

/** Every migration, oldest first. */
export function migrationsOf(plugin: DailyTimeTrackerPlugin): Migration[] {
	return [removeDayOff(plugin.app, () => plugin.settings.activities)];
}

export type ApplyResult =
	/** Everything was written, and the migration is marked as applied. */
	| { applied: true }
	/** The plan differs from the dry run. Nothing was written. */
	| { changed: Change[] }
	/** These files could not be changed. The migration stays pending. */
	| { failed: string[] };

/** Applies what the dry run showed, once. */
export async function applyMigration(
	plugin: DailyTimeTrackerPlugin,
	migration: Migration,
	shown: readonly Change[],
): Promise<ApplyResult> {
	if (plugin.settings.migrations?.[migration.id]) {
		return { applied: true };
	}
	const changes = await migration.plan();
	if (JSON.stringify(changes) !== JSON.stringify(shown)) {
		return { changed: changes };
	}
	const failed: string[] = [];
	for (const change of changes) {
		try {
			await migration.write(change);
		} catch {
			failed.push(change.path);
		}
	}
	if (failed.length > 0) {
		return { failed };
	}
	await plugin.saveApplied(migration.id, dayOf(Date.now()));
	return { applied: true };
}
