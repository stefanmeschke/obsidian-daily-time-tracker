import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		// integration tests share one Obsidian instance
		fileParallelism: false,
		projects: [
			{
				test: {
					name: 'unit',
					include: ['{src,tests}/**/*.test.ts'],
					exclude: ['**/*.integration.test.ts'],
				},
			},
			{
				test: {
					name: 'integration',
					include: ['tests/**/*.integration.test.ts'],
					globalSetup: ['tests/global-setup.ts'],
					environmentOptions: {
						obsidianTransport: {
							type: 'obsidian-cdp',
							obsidianVersion: 'public-latest',
							// download the app, so that no installed Obsidian is needed
							obsidianInstallerVersion: 'public-latest',
							isObsidianAppVisible: false,
						},
					},
				},
			},
		],
	},
});
