import type { Activity } from './activities';
import type { Day } from './entries';

export interface Settings {
	activities: Activity[];
	/**
	 * Where the running entry is stored, so that it is found without a search.
	 * Missing when nothing runs.
	 */
	running?: { date: Day };
	/** The day on which each applied migration was applied, by its id. */
	migrations?: Record<string, Day>;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
	activities: [],
};
