/**
 * Adds what the harness's failure dump lacks: whether and why Obsidian has the
 * plugin enabled and loaded.
 */
import { afterEach } from 'vitest';
import { writeReport, startupState } from './plugin';

afterEach(async ({ task }) => {
	if (task.result?.state === 'fail') {
		await writeReport(task.name, await startupState());
	}
});
