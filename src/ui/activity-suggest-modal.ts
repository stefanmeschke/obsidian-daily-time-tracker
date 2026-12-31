import { type App, SuggestModal } from 'obsidian';
import type { Activity } from '../activities';

/** Lets the user pick one of the activities by typing part of its name. */
export class ActivitySuggestModal extends SuggestModal<Activity> {
	constructor(
		app: App,
		private readonly activities: readonly Activity[],
		private readonly choose: (activity: Activity) => void,
	) {
		super(app);
		this.setPlaceholder('Pick an activity to start');
	}

	getSuggestions(query: string): Activity[] {
		const text = query.trim().toLowerCase();
		return this.activities.filter(({ name }) =>
			name.toLowerCase().includes(text),
		);
	}

	renderSuggestion({ name }: Activity, el: HTMLElement) {
		el.setText(name);
	}

	onChooseSuggestion(activity: Activity) {
		this.choose(activity);
	}
}
