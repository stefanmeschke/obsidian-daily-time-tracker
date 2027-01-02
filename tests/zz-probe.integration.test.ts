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

const variants: [string, () => Promise<void>][] = [
	['immediately', async () => {}],
	['after-1s', () => sleep(1000)],
	['after-3s', () => sleep(3000)],
	[
		'collapsed-and-saved',
		async () => {
			await evalInObsidian({
				callback: ({ app }) => app.workspace.rightSplit.collapse(),
				vaultPath: vaultPath(),
			});
			await sleep(3000);
		},
	],
];

for (const [name, before] of variants) {
	for (let run = 1; run <= 4; run++) {
		test(`probe ${name} ${run}`, { timeout: 60_000 }, async () => {
			await prepare();
			await before();
			process.stdout.write(`PROBE ${name} before ${JSON.stringify(await snapshot())}\n`);
			await restartApp();
			await observe(name);
			if (name === 'collapsed-and-saved') {
				await evalInObsidian({
					callback: ({ app }) => app.workspace.rightSplit.expand(),
					vaultPath: vaultPath(),
				});
				await observe(`${name}-expanded`);
			}
		});
	}
}

/** The note changes while the app restarts, as a sync does while it is closed. */
for (let run = 1; run <= 6; run++) {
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
	});
}
