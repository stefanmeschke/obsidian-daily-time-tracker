import type { Plugin } from 'obsidian';
import { PANEL_VIEW_TYPE, PanelView } from './panel-view';

/** Registers the panel view and the ways to open it. */
export function registerPanel(plugin: Plugin) {
	plugin.registerView(PANEL_VIEW_TYPE, (leaf) => new PanelView(leaf));
	plugin.addCommand({
		id: 'open-panel',
		name: 'Open panel',
		callback: () => void openPanel(plugin),
	});
	plugin.addRibbonIcon(
		'clock',
		'Open time tracker',
		() => void openPanel(plugin),
	);
}

async function openPanel({ app: { workspace } }: Plugin) {
	let leaf = workspace.getLeavesOfType(PANEL_VIEW_TYPE)[0];
	if (!leaf) {
		const rightLeaf = workspace.getRightLeaf(false);
		if (!rightLeaf) {
			return;
		}
		leaf = rightLeaf;
		await leaf.setViewState({ type: PANEL_VIEW_TYPE, active: true });
	}
	await workspace.revealLeaf(leaf);
}
