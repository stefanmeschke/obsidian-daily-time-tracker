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
import { type InternalApp, resetPlugin, startupState, vaultPath } from './plugin';

beforeEach(async () => {
	await restoreClock();
	await resetPlugin();
	await freezeClock(frozenNow);
	await evalInObsidian({
		callback: ({ app }) => app.workspace.rightSplit.collapse(),
		vaultPath: vaultPath(),
	});
	// let the layout without the panel reach workspace.json
	await sleep(3000);
});

afterEach(restoreClock);

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const yesterday = addDays(frozenToday, -1);
const say = (text: string) => process.stdout.write(`PROBE ${text}\n`);

function snapshot() {
	return evalInObsidian({
		callback: async ({ app }) => {
			const file = await app.vault.adapter
				.read(`${app.vault.configDir}/workspace.json`)
				.catch(String);
			const { plugins } = app as unknown as {
				plugins: { plugins: Record<string, { tracker: { readRunning(): Promise<unknown> }; settings: { running?: unknown } }> };
			};
			const plugin = plugins.plugins['daily-time-tracker'];
			return {
				savedPanel: file.includes('"daily-time-tracker-panel"'),
				leaves: app.workspace.getLeavesOfType('daily-time-tracker-panel').length,
				drawn: document.querySelector('.daily-time-tracker-day') !== null,
				shown: document.querySelector('.daily-time-tracker-running span')?.textContent ?? null,
				storedDay: plugin?.settings.running ?? null,
				read: (await plugin?.tracker.readRunning()) ?? null,
			};
		},
		vaultPath: vaultPath(),
	});
}

/** Opens the panel and resolves with the ms until workspace.json lists it. */
function openPanel(waitForSave: boolean) {
	return evalInObsidian({
		input: { waitForSave },
		callback: async ({ app, waitForSave }) => {
			const started = performance.now();
			(app as unknown as InternalApp).commands.executeCommandById('daily-time-tracker:open-panel');
			while (!document.querySelector('.daily-time-tracker-day')) {
				await new Promise((resolve) => window.setTimeout(resolve, 10));
			}
			const drawn = performance.now() - started;
			while (waitForSave && performance.now() - started < 10_000) {
				const file = await app.vault.adapter.read(`${app.vault.configDir}/workspace.json`);
				if (file.includes('"daily-time-tracker-panel"')) break;
				await new Promise((resolve) => window.setTimeout(resolve, 25));
			}
			return { drawn, saved: performance.now() - started };
		},
		vaultPath: vaultPath(),
	});
}

/** Reloads at once, optionally changing a file while the window unloads. */
async function reload(change?: { path: string; text: string }, saveLayout = false) {
	await evalInObsidian({
		input: { change: change ?? null, saveLayout },
		callback: async ({ app, change, saveLayout }) => {
			await (app as unknown as { plugins: { saveConfig(): Promise<unknown> } }).plugins.saveConfig();
			if (saveLayout) {
				await (app.workspace as unknown as { saveLayout(): Promise<void> }).saveLayout();
			}
			(window as { beforeRestart?: boolean }).beforeRestart = true;
			if (change) {
				window.addEventListener('beforeunload', () => {
					const { basePath } = app.vault.adapter as unknown as { basePath: string };
					(window as unknown as { require(id: string): { writeFileSync(p: string, t: string): void } })
						.require('fs')
						.writeFileSync(`${basePath}/${change.path}`, change.text);
				});
			}
			window.setTimeout(() => window.location.reload(), 0);
		},
		vaultPath: vaultPath(),
	});
	await vi.waitFor(
		async () => {
			const state = await startupState();
			if (!state.restarted || !state.layoutReady || !state.pluginLoaded) {
				throw new Error('Not back yet');
			}
		},
		{ timeout: 20_000, interval: 200 },
	);
	await sleep(4000);
}

async function seed(running: boolean) {
	const { Work: work = '' } = await seedActivities('Work');
	const start = timeOnDay(yesterday, '22:00') ?? 0;
	await seedDay(yesterday, running ? [{ activity: work, start }] : []);
	if (running) await seedRunningDay(yesterday);
	return work;
}

for (let run = 1; run <= 3; run++) {
	test(`save latency ${run}`, { timeout: 60_000 }, async () => {
		await seed(true);
		say(`latency ${JSON.stringify(await openPanel(true))}`);
	});

	test(`reload before the layout is saved ${run}`, { timeout: 60_000 }, async () => {
		await seed(true);
		await openPanel(false);
		say(`unsaved-before ${JSON.stringify(await snapshot())}`);
		await reload();
		say(`unsaved-after ${JSON.stringify(await snapshot())}`);
	});

	test(`reload after saving the layout ${run}`, { timeout: 60_000 }, async () => {
		await seed(true);
		await openPanel(false);
		await reload(undefined, true);
		say(`saved-after ${JSON.stringify(await snapshot())}`);
	});

	test(`note changes during the restart ${run}`, { timeout: 60_000 }, async () => {
		const work = await seed(false);
		await openPanel(true);
		await seedRunningDay(yesterday);
		await reload({
			path: `${yesterday}.md`,
			text: `---\ntime-entries:\n  - activity: ${work}\n    start: ${yesterday}T22:00\n---\n`,
		});
		say(`changed-note ${JSON.stringify(await snapshot())}`);
	});

	test(`reload right after starting ${run}`, { timeout: 60_000 }, async () => {
		const work = await seed(false);
		await openPanel(true);
		await evalInObsidian({
			input: { work },
			callback: async ({ app, work }) => {
				const { plugins } = app as unknown as {
					plugins: { plugins: Record<string, { tracker: { start(id: string): Promise<void> } }> };
				};
				await plugins.plugins['daily-time-tracker']?.tracker.start(work);
			},
			vaultPath: vaultPath(),
		});
		await reload();
		say(`just-started ${JSON.stringify(await snapshot())}`);
	});
}
