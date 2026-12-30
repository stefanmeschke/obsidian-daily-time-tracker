/** Helpers that drive the plugin's UI in Obsidian from the integration tests. */
import { evalInObsidian, reloadPlugin } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import type { App } from 'obsidian';
import manifest from '../manifest.json';

export const pluginId = manifest.id;

/** Parts of the app that the public typings leave out. */
export type InternalApp = App & {
	commands: { executeCommandById(id: string): boolean };
	setting: { close(): void };
};

export const vaultPath = () => getTemporaryVault().path;

/** Closes all UI of an earlier test and restarts the plugin without data. */
export async function resetPlugin() {
	await evalInObsidian({
		callback: ({ app }) => {
			// a name dialog left open on top of the settings
			document
				.querySelector<HTMLElement>(
					'.modal:has(.daily-time-tracker-error) .modal-header-button',
				)
				?.click();
			(app as unknown as InternalApp).setting.close();
			app.workspace.detachLeavesOfType('daily-time-tracker-panel');
		},
		vaultPath: vaultPath(),
	});
	await reloadPlugin({
		pluginId,
		shouldRemoveDataJson: true,
		vaultPath: vaultPath(),
	});
}

export async function openSettings() {
	await evalInObsidian({
		input: { pluginId },
		callback: async ({ lib, pluginId }) => {
			await lib.openSettingsTab({ tabId: pluginId });
		},
		vaultPath: vaultPath(),
	});
}

/** The names shown in the settings tab, in order. */
export function listedNames() {
	return evalInObsidian({
		callback: () =>
			Array.from(
				document.querySelectorAll(
					// only activity rows, not the empty state
					'.mod-settings .setting-item:has([aria-label="Rename"]) .setting-item-name',
				),
				(el) => el.textContent,
			),
		vaultPath: vaultPath(),
	});
}

/** Selects the button with this label, next to the named activity if given. */
export async function select(label: string, activity?: string) {
	await evalInObsidian({
		input: { label, activity: activity ?? null },
		callback: async ({ lib, label, activity }) => {
			const scope = activity
				? Array.from(
						document.querySelectorAll(
							'.mod-settings .setting-items .setting-item',
						),
					).find(
						(row) =>
							row.querySelector('.setting-item-name')
								?.textContent === activity,
					)
				: document.querySelector('.mod-settings');
			const element = scope?.querySelector<HTMLElement>(
				`[aria-label="${label}"]`,
			);
			if (!element) {
				throw new Error(`No "${label}" button`);
			}
			await lib.clickElement({ element });
		},
		vaultPath: vaultPath(),
	});
}

/** Replaces the text in the name dialog and submits it with Enter. */
export async function submitName(name: string) {
	await evalInObsidian({
		input: { name },
		callback: async ({ lib, name }) => {
			const input = document.querySelector<HTMLInputElement>(
				'.modal:has(.daily-time-tracker-error) input',
			);
			if (!input) {
				throw new Error('The name dialog is not open');
			}
			input.focus();
			input.select();
			document.execCommand('insertText', false, name);
			await lib.pressKey({ key: 'Enter' });
		},
		vaultPath: vaultPath(),
	});
}

/** The message of the name dialog, or `null` if the dialog is closed. */
export function dialogError() {
	return evalInObsidian({
		callback: () =>
			document.querySelector('.daily-time-tracker-error')?.textContent ??
			null,
		vaultPath: vaultPath(),
	});
}

export async function addActivity(name: string) {
	await select('Add activity');
	await submitName(name);
}
