// Lints known violations and fails when a linter no longer reports them, so that
// an update cannot silently turn lint off.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = '.lint-selftest';

const source = `import { Plugin } from 'obsidian';

export default class Bad extends Plugin {
	onload() {
		this.addCommand({
			id: 'open',
			name: 'Open',
			hotkeys: [{ modifiers: ['Mod'], key: 'k' }],
			callback: () => {},
		});
	}
	onunload() {
		this.app.workspace.detachLeavesOfType('bad');
	}
}
`;

function expectReport(rule, command, args, cwd) {
	const { status, stdout, stderr } = spawnSync(command, args, { cwd, encoding: 'utf8' });
	const output = `${stdout}${stderr}`;
	// reporting is not enough, the lint task must fail on it
	if (status === 0 || !output.includes(rule.split('/').at(-1))) {
		console.error(`Not reported: ${rule}\n${output}`);
		process.exitCode = 1;
	}
}

try {
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, 'bad.ts'), source);
	writeFileSync(join(dir, 'manifest.json'), '{ "id": "bad" }\n');
	writeFileSync(join(dir, 'LICENSE'), 'Copyright (C) 2000 by Dynalist Inc.\n');

	for (const rule of [
		'obsidianmd/commands/no-default-hotkeys',
		'obsidianmd/detach-leaves',
	]) {
		expectReport(rule, 'oxlint', ['--deny-warnings', join(dir, 'bad.ts')]);
	}

	const config = resolve('eslint.config.js');
	for (const [file, rule] of [
		['manifest.json', 'obsidianmd/validate-manifest'],
		['LICENSE', 'obsidianmd/validate-license'],
	]) {
		expectReport(rule, 'eslint', ['--max-warnings', '0', '-c', config, file], dir);
	}
} finally {
	rmSync(dir, { recursive: true, force: true });
}
