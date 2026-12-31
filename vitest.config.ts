import { defineConfig } from 'vitest/config';
import manifest from './manifest.json' with { type: 'json' };

// Day and daylight saving logic depends on the time zone. The test workers and
// the Obsidian of the integration tests inherit it.
process.env.TZ = 'Europe/Berlin';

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
					// the harness setup writes a screenshot, DOM and console
					// of a failed test to dist/integration-test-failures
					setupFiles: [
						'obsidian-integration-testing/vitest-setup',
						'tests/failure-report.ts',
					],
					environmentOptions: {
						obsidianTransport: {
							type: 'obsidian-cdp',
							obsidianVersion: manifest.minAppVersion,
							// On Linux mise provides `obsidian`, see mise.toml.
							// Elsewhere the harness downloads it.
							obsidianInstallerVersion:
								process.platform === 'linux'
									? undefined
									: manifest.minAppVersion,
							isObsidianAppVisible: false,
						},
					},
				},
			},
		],
	},
});
