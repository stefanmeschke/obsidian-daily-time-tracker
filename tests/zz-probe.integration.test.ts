import { evalInObsidian } from 'obsidian-integration-testing';
import { afterEach, beforeEach, test, vi } from 'vitest';
import { addDays, timeOnDay } from '../src/entries';
import {
	freezeClock,
	frozenNow,
	frozenToday,
	restoreClock,
	seedActivities,
	seedDay,
	seedRunningDay,
} from './notes';
import { type InternalApp, resetPlugin, restartApp, vaultPath } from './plugin';

beforeEach(async () => {
	await restoreClock();
	await resetPlugin();
	await freezeClock(frozenNow);
	await evalInObsidian({
		callback: ({ app }) => app.workspace.rightSplit.collapse(),
		vaultPath: vaultPath(),
	});
});

afterEach(restoreClock);

function snapshot() {
	return evalInObsidian({
		callback: async ({ app }) => {
			let file = '';
			try {
				file = await app.vault.adapter.read(`${app.vault.configDir}/workspace.json`);
			} catch (error) {
				file = String(error);
			}
			const layout = file.startsWith('{') ? (JSON.parse(file) as { right?: { collapsed?: boolean } }) : {};
			return {
				savedPanel: file.includes('"daily-time-tracker-panel"'),
				savedCollapsed: layout.right?.collapsed ?? false,
				collapsed: app.workspace.rightSplit.collapsed,
				leaves: app.workspace.getLeavesOfType('daily-time-tracker-panel').map((leaf) => ({
					deferred: (leaf as unknown as { isDeferred: boolean }).isDeferred,
					shown: leaf.view.containerEl.isShown(),
				})),
				drawn: document.querySelector('.daily-time-tracker-day') !== null,
				running: document.querySelector('.daily-time-tracker-running span')?.textContent ?? null,
			};
		},
		vaultPath: vaultPath(),
	});
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function prepare() {
	const { Work: work = '' } = await seedActivities('Work');
	const yesterday = addDays(frozenToday, -1);
	const start = timeOnDay(yesterday, '22:00') ?? 0;
	await seedDay(yesterday, [{ activity: work, start }]);
	await seedRunningDay(yesterday);
	await evalInObsidian({
		callback: ({ app }) => {
			(app as unknown as InternalApp).commands.executeCommandById('daily-time-tracker:open-panel');
		},
		vaultPath: vaultPath(),
	});
	await vi.waitFor(async () => {
		if (!(await snapshot()).running) throw new Error('not drawn');
	});
}

async function observe(name: string) {
	const states = [];
	for (const wait of [0, 500, 3000]) {
		await sleep(wait);
		states.push(await snapshot());
	}
	process.stdout.write(`PROBE ${name} ${JSON.stringify(states)}\n`);
}

test('probe obsidian internals', async () => {
	const source = await evalInObsidian({
		callback: ({ app }) => {
			const internal = app as unknown as {
				commands: { commands: Record<string, { callback?: () => unknown }> };
				workspace: Record<string, unknown>;
			};
			return {
				reload: String(internal.commands.commands['app:reload']?.callback),
				requestSaveLayout: String(internal.workspace['requestSaveLayout']),
				saveLayout: String(internal.workspace['saveLayout']),
				run: String((internal.workspace['requestSaveLayout'] as { run?: unknown }).run),
			};
		},
		vaultPath: vaultPath(),
	});
	process.stdout.write(`PROBE source ${JSON.stringify(source)}\n`);
});

/** The steps of the flaky test, many times. */
for (let run = 1; run <= 120; run++) {
	test(`probe replica ${run}`, { timeout: 60_000 }, async () => {
		await prepare();
		const before = await snapshot();
		await restartApp();
		try {
			await vi.waitFor(
				async () => {
					if (!(await snapshot()).running) throw new Error('not shown');
				},
				{ timeout: 5000 },
			);
		} catch {
			process.stdout.write(`PROBE replica-failed ${run} ${JSON.stringify({ before, after: await snapshot() })}\n`);
		}
	});
}

/** The note changes while the app restarts, as a sync does while it is closed. */
for (let run = 1; run <= 3; run++) {
	test(`probe stale-index ${run}`, { timeout: 60_000 }, async () => {
		const { Work: work = '' } = await seedActivities('Work');
		const yesterday = addDays(frozenToday, -1);
		await seedDay(yesterday, []);
		await seedRunningDay(yesterday);
		await evalInObsidian({
			callback: async ({ app }) => {
				(app as unknown as InternalApp).commands.executeCommandById('daily-time-tracker:open-panel');
				await new Promise((resolve) => window.setTimeout(resolve, 3000));
			},
			vaultPath: vaultPath(),
		});
		await evalInObsidian({
			input: {
				path: `${yesterday}.md`,
				text: `---\ntime-entries:\n  - activity: ${work}\n    start: ${yesterday}T22:00\n---\n`,
			},
			callback: ({ app, path, text }) => {
				window.addEventListener('beforeunload', () => {
					const { basePath } = app.vault.adapter as unknown as { basePath: string };
					// synchronous, so that the old window cannot index it any more
					(window as unknown as { require(id: string): { writeFileSync(p: string, t: string): void } })
						.require('fs')
						.writeFileSync(`${basePath}/${path}`, text);
				});
			},
			vaultPath: vaultPath(),
		});
		await restartApp();
		await observe('stale-index');
		const truth = await evalInObsidian({
			input: { path: `${yesterday}.md` },
			callback: async ({ app, path }) => {
				const file = app.vault.getFileByPath(path);
				const { tracker } = (app as unknown as { plugins: { plugins: Record<string, { tracker: { readRunning(): Promise<unknown> } }> } }).plugins.plugins['daily-time-tracker']!;
				return {
					note: file ? await app.vault.adapter.read(path) : null,
					indexed: file ? (app.metadataCache.getFileCache(file)?.frontmatter ?? null) : null,
					readRunning: (await tracker.readRunning()) ?? null,
				};
			},
			vaultPath: vaultPath(),
		});
		process.stdout.write(`PROBE stale-truth ${JSON.stringify(truth)}\n`);
	});
}
