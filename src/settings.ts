import type { Activity } from './activities';

export interface Settings {
	activities: Activity[];
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
	activities: [],
};
