import { evalInObsidian } from 'obsidian-integration-testing';
import { beforeEach, describe, expect, test } from 'vitest';
import { type InternalApp, resetPlugin, vaultPath } from './plugin';

beforeEach(async () => {
	await resetPlugin();
	await evalInObsidian({
		callback: ({ app }) => app.workspace.rightSplit.collapse(),
		vaultPath: vaultPath(),
	});
});

function panels() {
	return evalInObsidian({
		callback: ({ app }) =>
			app.workspace
				.getLeavesOfType('daily-time-tracker-panel')
				.map((leaf) => ({
					inRightSidebar:
						leaf.getRoot() === app.workspace.rightSplit,
					visible:
						!app.workspace.rightSplit.collapsed &&
						leaf.view.containerEl.isShown(),
					text: Array.from(
						leaf.view.containerEl.querySelectorAll(
							'.view-content > *',
						),
						(el) => el.textContent,
					),
				})),
		vaultPath: vaultPath(),
	});
}

async function runOpenCommand() {
	await evalInObsidian({
		callback: ({ app }) => {
			(app as unknown as InternalApp).commands.executeCommandById(
				'daily-time-tracker:open-panel',
			);
		},
		vaultPath: vaultPath(),
	});
}

const openPanel = { inRightSidebar: true, visible: true };

describe('tracker panel', () => {
	test('opens in the right sidebar by command', async () => {
		expect(await panels()).toEqual([]);

		await runOpenCommand();

		await expect.poll(panels).toMatchObject([openPanel]);
	});

	test('opens in the right sidebar by ribbon icon', async () => {
		await evalInObsidian({
			callback: async ({ lib }) => {
				const element = document.querySelector<HTMLElement>(
					'.side-dock-ribbon-action[aria-label="Open time tracker"]',
				);
				if (!element) {
					throw new Error('No ribbon icon');
				}
				await lib.clickElement({ element });
			},
			vaultPath: vaultPath(),
		});

		await expect.poll(panels).toMatchObject([openPanel]);
	});

	test('reveals the existing panel instead of adding one', async () => {
		await runOpenCommand();
		await expect.poll(panels).toMatchObject([openPanel]);
		await evalInObsidian({
			callback: ({ app }) => app.workspace.rightSplit.collapse(),
			vaultPath: vaultPath(),
		});

		await runOpenCommand();

		await expect.poll(panels).toMatchObject([openPanel]);
		expect(await panels()).toHaveLength(1);
	});

	test('adds only one panel when opened twice at once', async () => {
		await evalInObsidian({
			callback: ({ app }) => {
				const { commands } = app as unknown as InternalApp;
				commands.executeCommandById('daily-time-tracker:open-panel');
				commands.executeCommandById('daily-time-tracker:open-panel');
			},
			vaultPath: vaultPath(),
		});

		await expect.poll(panels).toMatchObject([openPanel]);
		expect(await panels()).toHaveLength(1);
	});

	test('shows the title and the message', async () => {
		await runOpenCommand();

		await expect.poll(panels).toMatchObject([
			{
				text: [
					'Daily Time Tracker',
					'Time tracking is not available yet.',
				],
			},
		]);
	});
});
