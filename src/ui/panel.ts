import type DailyTimeTrackerPlugin from '../main';
import { PANEL_VIEW_TYPE, PanelView } from './panel-view';

/** Registers the panel view and the ways to open it. */
export function registerPanel(plugin: DailyTimeTrackerPlugin) {
	const openPanel = createOpenPanel(plugin);

	plugin.registerView(PANEL_VIEW_TYPE, (leaf) => new PanelView(leaf, plugin));
	plugin.addCommand({
		id: 'open-panel',
		name: 'Open panel',
		callback: openPanel,
	});
	plugin.addRibbonIcon('clock', 'Open time tracker', openPanel);
}

function createOpenPanel({ app: { workspace } }: DailyTimeTrackerPlugin) {
	// A second call while the panel is still being created would add another.
	let opening: Promise<unknown> | undefined;

	return () => {
		opening ??= workspace
			.ensureSideLeaf(PANEL_VIEW_TYPE, 'right', { active: true })
			.finally(() => (opening = undefined));
	};
}
