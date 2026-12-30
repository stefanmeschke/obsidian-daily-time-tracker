import { cp, mkdir } from 'node:fs/promises';
import { setup as obsidianSetup } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import type { TestProject } from 'vitest/node';

export { teardown } from 'obsidian-integration-testing/vitest-global-setup-plugin';

/**
 * The harness installs the plugin from `dist/build`, releases ship it from the
 * root. Timestamps are kept, so that the harness still rejects a stale build.
 */
export async function setup(project: TestProject) {
	await mkdir('dist/build', { recursive: true });
	for (const file of ['main.js', 'manifest.json', 'styles.css']) {
		await cp(file, `dist/build/${file}`, { preserveTimestamps: true });
	}
	await obsidianSetup(project);
}
