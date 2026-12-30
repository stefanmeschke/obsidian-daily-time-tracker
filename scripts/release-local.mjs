// Installs the built plugin into the developer's vault. Never touches data.json.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const vault = process.env.OBSIDIAN_VAULT_PATH?.replace(/^~(?=\/|$)/, homedir());

if (!vault || !existsSync(join(vault, '.obsidian'))) {
	console.error(
		`OBSIDIAN_VAULT_PATH is ${vault ? `not a vault: ${vault}` : 'not set'}.\n` +
			'Copy .env.example to .env and set it to the folder that contains .obsidian.',
	);
	process.exit(1);
}

const { id } = JSON.parse(readFileSync('manifest.json', 'utf8'));
const target = join(vault, '.obsidian', 'plugins', id);

mkdirSync(target, { recursive: true });
for (const file of ['main.js', 'manifest.json', 'styles.css']) {
	copyFileSync(file, join(target, file));
}
console.log(`Installed into ${target}. Reload Obsidian to use it.`);
