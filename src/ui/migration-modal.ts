import { Modal, Notice, Setting } from 'obsidian';
import type DailyTimeTrackerPlugin from '../main';
import { applyMigration, type Change, type Migration } from '../migrations';
import { messageOf } from '../tracker';

/** The result of a dry run, from which it can be applied. */
export class MigrationModal extends Modal {
	private busy = false;

	constructor(
		private readonly plugin: DailyTimeTrackerPlugin,
		private readonly migration: Migration,
		private changes: readonly Change[],
		private readonly done: () => void,
	) {
		super(plugin.app);
	}

	onOpen() {
		this.setTitle(this.migration.name);
		this.draw();
	}

	onClose() {
		this.contentEl.empty();
	}

	private draw(message?: string) {
		const { contentEl, changes } = this;
		contentEl.empty();
		contentEl.addClass('daily-time-tracker-migration');
		if (message) {
			contentEl.createEl('p', {
				text: message,
				cls: 'daily-time-tracker-error',
			});
		}
		contentEl.createEl('p', {
			text:
				changes.length === 0
					? 'Nothing to change.'
					: `${changes.length} ${changes.length === 1 ? 'note' : 'notes'} would change:`,
		});
		const list = contentEl.createEl('ul');
		for (const { path, summary } of changes) {
			list.createEl('li', { text: `${path}: ${summary}` });
		}
		contentEl.createEl('p', {
			text: 'Back up your vault first. A migration cannot be undone.',
		});
		new Setting(contentEl).addButton((button) =>
			button
				.setButtonText('Apply')
				.setCta()
				.onClick(() => void this.apply()),
		);
	}

	private async apply() {
		if (this.busy) {
			return;
		}
		this.busy = true;
		try {
			const result = await applyMigration(
				this.plugin,
				this.migration,
				this.changes,
			);
			if ('changed' in result) {
				this.changes = result.changed;
				this.draw('The notes changed since the dry run. Check them again.');
				return;
			}
			if ('failed' in result) {
				this.draw(`Could not change: ${result.failed.join(', ')}`);
				return;
			}
			this.close();
			this.done();
		} catch (error) {
			new Notice(messageOf(error));
		} finally {
			this.busy = false;
		}
	}
}
