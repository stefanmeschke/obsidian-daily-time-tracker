import {
	type App,
	moment as obsidianMoment,
	normalizePath,
	type TFile,
} from 'obsidian';
import { type Day, dayStart } from './entries';

/** What the core Daily notes plugin has set, with its defaults. */
interface DailyNotesConfig {
	folder: string;
	format: string;
	template: string;
}

const DEFAULT_FORMAT = 'YYYY-MM-DD';

/** The part of moment that is used here: its typings cannot be called. */
interface Moment {
	hour(): number;
	minute(): number;
	second(): number;
	set(units: { hour: number; minute: number; second: number }): Moment;
	format(format: string): string;
}

const moment = obsidianMoment as unknown as (time?: number) => Moment;

const parseDate = obsidianMoment as unknown as (
	text: string,
	format: string,
	strict: boolean,
) => Moment & { isValid(): boolean };

/**
 * Finds and creates daily notes the way the core Daily notes plugin does.
 * Obsidian has no public API for it, so this reads the plugin's settings file.
 * The plugin does not have to be enabled.
 */
export class DailyNotes {
	constructor(private readonly app: App) {}

	/** Where the note of the day is, or would be. */
	async path(day: Day): Promise<string> {
		return notePath(await this.config(), day);
	}

	/** Where the notes of the days are, or would be, with one read of the settings. */
	async paths(days: readonly Day[]): Promise<string[]> {
		const config = await this.config();
		return days.map((day) => notePath(config, day));
	}

	/** The notes in the vault whose path is that of a daily note. */
	async all(): Promise<TFile[]> {
		const { folder, format } = await this.config();
		const root = folder ? `${normalizePath(folder)}/` : '';
		return this.app.vault.getMarkdownFiles().filter(({ path }) => {
			if (!path.startsWith(root)) {
				return false;
			}
			const name = path.slice(root.length, -'.md'.length);
			// written back, it must give the same path again
			const date = parseDate(name, format, true);
			return date.isValid() && date.format(format) === name;
		});
	}

	/** The note of the day, or `null`. Never creates it. */
	async find(day: Day): Promise<TFile | null> {
		return this.app.vault.getFileByPath(await this.path(day));
	}

	/** The note of the day, created from the template if it is missing. */
	async findOrCreate(day: Day): Promise<TFile> {
		const config = await this.config();
		const path = notePath(config, day);
		return (
			this.app.vault.getFileByPath(path) ??
			(await this.create(config, path, day))
		);
	}

	private async create(config: DailyNotesConfig, path: string, day: Day) {
		await this.createFolders(path);
		const content = await this.templateFor(config, path, day);
		return this.app.vault.create(path, content);
	}

	private async createFolders(path: string) {
		const { vault } = this.app;
		const folders = path.split('/').slice(0, -1);
		for (let depth = 1; depth <= folders.length; depth++) {
			const folder = folders.slice(0, depth).join('/');
			if (!vault.getFolderByPath(folder)) {
				await vault.createFolder(folder);
			}
		}
	}

	/** The template with the core placeholders filled in, or empty. */
	private async templateFor(config: DailyNotesConfig, path: string, day: Day) {
		if (!config.template) {
			return '';
		}
		const templatePath = normalizePath(config.template);
		const template = this.app.vault.getFileByPath(
			templatePath.endsWith('.md') ? templatePath : `${templatePath}.md`,
		);
		if (!template) {
			return '';
		}

		// like the core plugin, the time of day is the current one
		const now = moment();
		const date = moment(dayStart(day)).set({
			hour: now.hour(),
			minute: now.minute(),
			second: now.second(),
		});
		const title = path.split('/').pop()?.replace(/\.md$/, '') ?? '';
		return (await this.app.vault.read(template)).replace(
			/{{\s*(date|time|title)\s*(?::([^}]*?))?\s*}}/gi,
			(_, name: string, format: string | undefined) => {
				switch (name.toLowerCase()) {
					case 'title':
						return title;
					case 'date':
						return date.format(format || DEFAULT_FORMAT);
					default:
						return date.format(format || 'HH:mm');
				}
			},
		);
	}

	private async config(): Promise<DailyNotesConfig> {
		const { adapter, configDir } = this.app.vault;
		let stored: Partial<Record<keyof DailyNotesConfig, unknown>> = {};
		try {
			stored = JSON.parse(
				await adapter.read(`${configDir}/daily-notes.json`),
			) as typeof stored;
		} catch {
			// not configured, or not readable: the defaults of the plugin
		}
		const text = (value: unknown) =>
			typeof value === 'string' ? value.trim() : '';
		return {
			folder: text(stored.folder),
			format: text(stored.format) || DEFAULT_FORMAT,
			template: text(stored.template),
		};
	}
}

function notePath({ folder, format }: DailyNotesConfig, day: Day): string {
	return normalizePath(
		`${folder}/${moment(dayStart(day)).format(format)}.md`,
	);
}
