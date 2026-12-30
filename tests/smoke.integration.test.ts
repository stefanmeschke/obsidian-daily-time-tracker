import { evalInObsidian } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import { describe, expect, test } from 'vitest';
import manifest from '../manifest.json';

describe('plugin', () => {
	const vault = getTemporaryVault();

	test('is loaded and enabled', async () => {
		const state = await evalInObsidian({
			input: { pluginId: manifest.id },
			callback: ({ app, pluginId }) => {
				const { plugins } = app as unknown as {
					plugins: {
						enabledPlugins: Set<string>;
						plugins: Record<string, unknown>;
					};
				};
				return {
					enabled: plugins.enabledPlugins.has(pluginId),
					loaded: pluginId in plugins.plugins,
				};
			},
			vaultPath: vault.path,
		});

		expect(state).toEqual({ enabled: true, loaded: true });
	});
});
