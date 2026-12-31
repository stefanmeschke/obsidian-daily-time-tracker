import type { Activity } from './activities';
import { DEFAULT_TARGET, type Target } from './balance';
import type { Day } from './entries';

export interface Settings extends Target {
	activities: Activity[];
	/**
	 * Where the running entry is stored, so that it is found without a search.
	 * Missing when nothing runs.
	 */
	running?: { date: Day };
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
	activities: [],
	...DEFAULT_TARGET,
};
