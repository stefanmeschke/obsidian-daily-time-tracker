/** Helpers that drive the plugin's UI in Obsidian from the integration tests. */
import { mkdir, writeFile } from 'node:fs/promises';
import { evalInObsidian, reloadPlugin } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import type { App } from 'obsidian';
import { vi } from 'vitest';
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
		callback: async ({ app, lib }) => {
			// a suggest picker left open by a command
			if (document.querySelector('.prompt')) {
				await lib.pressKey({ key: 'Escape' });
			}
			// a name dialog left open on top of the settings
			document
				.querySelector<HTMLElement>(
					'.modal:has(.daily-time-tracker-error) .modal-header-button',
				)
				?.click();
			// dry run dialogs, which may be stacked on the settings
			for (
				let tries = 0;
				tries < 5 && document.querySelector('.daily-time-tracker-migration');
				tries++
			) {
				await lib.pressKey({ key: 'Escape' });
			}
			(app as unknown as InternalApp).setting.close();
			app.workspace.detachLeavesOfType('daily-time-tracker-panel');
		},
		vaultPath: vaultPath(),
	});
	await clearVault();
	await reloadPlugin({
		pluginId,
		shouldRemoveDataJson: true,
		vaultPath: vaultPath(),
	});
}

/** Removes the notes, folders and Daily notes settings of an earlier test. */
async function clearVault() {
	await evalInObsidian({
		callback: async ({ app }) => {
			for (const child of [...app.vault.getRoot().children]) {
				await app.vault.delete(child, true);
			}
			await app.vault.adapter.remove(
				`${app.vault.configDir}/daily-notes.json`,
			).catch(() => undefined);
		},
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

/** Writes a JSON report next to the harness's dumps, which CI uploads. */
export async function writeReport(name: string, content: unknown) {
	const directory = 'dist/integration-test-failures';
	await mkdir(directory, { recursive: true });
	await writeFile(
		`${directory}/${name.replace(/\W+/g, '-')}-${Date.now()}.json`,
		JSON.stringify(content, null, 2),
	);
}

/** What decides whether Obsidian loads the plugin when it starts. */
export function startupState() {
	return evalInObsidian({
		input: { pluginId },
		callback: async ({ app, pluginId }) => {
			const { plugins } = app as unknown as {
				plugins: {
					isEnabled(): boolean;
					enabledPlugins: Set<string>;
					enabledListUnreadable?: boolean;
					manifests: object;
					plugins: object;
					failedLoads?: Set<string>;
				};
			};
			const read = async (file: string) => {
				try {
					return await app.vault.adapter.read(
						`${app.vault.configDir}/${file}`,
					);
				} catch (error) {
					return `unreadable: ${String(error)}`;
				}
			};
			return {
				restarted: !('beforeRestart' in window),
				layoutReady: app.workspace.layoutReady,
				pluginLoaded: pluginId in plugins.plugins,
				communityPluginsOn: plugins.isEnabled(),
				enabled: [...plugins.enabledPlugins],
				enabledListUnreadable: plugins.enabledListUnreadable ?? null,
				installed: Object.keys(plugins.manifests),
				failedLoads: [...(plugins.failedLoads ?? [])],
				communityPluginsFile: await read('community-plugins.json'),
				dataFile: await read(`plugins/${pluginId}/data.json`),
				notices: Array.from(
					document.querySelectorAll('.notice'),
					(el) => el.textContent,
				),
			};
		},
		vaultPath: vaultPath(),
	});
}

/** Loads the plugin by hand, to surface the error that startup swallowed. */
function loadAgain() {
	return evalInObsidian({
		input: { pluginId },
		callback: async ({ app, pluginId }) => {
			const { plugins } = app as unknown as {
				plugins: {
					plugins: object;
					loadPlugin(id: string): Promise<unknown>;
				};
			};
			try {
				await plugins.loadPlugin(pluginId);
				return pluginId in plugins.plugins
					? 'loads when asked'
					: 'returns without loading';
			} catch (error) {
				return error instanceof Error
					? (error.stack ?? error.message)
					: String(error);
			}
		},
		vaultPath: vaultPath(),
	});
}

/**
 * Reloads the whole app window, not only the plugin, and waits for the plugin to
 * be back. A failure reports the state before and after the reload.
 */
export async function restartApp() {
	// Obsidian writes the list of enabled plugins up to a second late. Reloading
	// earlier keeps a stale list, possibly one without this plugin from the
	// restart in `resetPlugin`, so save it now.
	await evalInObsidian({
		callback: async ({ app }) => {
			await (
				app as unknown as { plugins: { saveConfig(): Promise<unknown> } }
			).plugins.saveConfig();
		},
		vaultPath: vaultPath(),
	});
	const before = await startupState();
	await evalInObsidian({
		callback: ({ app }) => {
			(window as { beforeRestart?: boolean }).beforeRestart = true;
			// late enough for this call to return before the window reloads
			window.setTimeout(
				() =>
					(app as unknown as InternalApp).commands.executeCommandById(
						'app:reload',
					),
				500,
			);
		},
		vaultPath: vaultPath(),
	});

	let after: Awaited<ReturnType<typeof startupState>> | undefined;
	try {
		// evaluating fails while the window reloads, so retry until it is back
		await vi.waitFor(
			async () => {
				after = await startupState();
				if (
					!after.restarted ||
					!after.layoutReady ||
					!after.pluginLoaded
				) {
					throw new Error('Not back yet');
				}
			},
			{ timeout: 20_000, interval: 200 },
		);
	} catch {
		const report = JSON.stringify(
			{ before, after, loadAgain: await loadAgain() },
			null,
			2,
		);
		throw new Error(`The plugin is not back after a restart:\n${report}`);
	}
}
