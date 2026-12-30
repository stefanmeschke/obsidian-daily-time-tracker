import { defineConfig } from 'vitest/config';
import manifest from './manifest.json' with { type: 'json' };

/** Integration tests run once against each of these Obsidian versions. */
const obsidianVersions = {
	'min-app-version': manifest.minAppVersion,
	latest: 'public-latest',
};

export default defineConfig({
	test: {
		// integration tests share one Obsidian instance per version
		fileParallelism: false,
		projects: [
			{
				test: {
					name: 'unit',
					include: ['{src,tests}/**/*.test.ts'],
					exclude: ['**/*.integration.test.ts'],
				},
			},
			...Object.entries(obsidianVersions).map(([name, version]) => ({
				test: {
					name: `integration:${name}`,
					include: ['tests/**/*.integration.test.ts'],
					globalSetup: ['tests/global-setup.ts'],
					environmentOptions: {
						obsidianTransport: {
							type: 'obsidian-cdp',
							obsidianVersion: version,
							// download the app, so that no installed Obsidian is needed
							obsidianInstallerVersion: version,
							isObsidianAppVisible: false,
						},
					},
				},
			})),
		],
	},
});
