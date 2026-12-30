// Fails when the versions disagree or a release file is missing.
import { existsSync, readFileSync } from 'node:fs';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const manifest = read('manifest.json');
const { version } = manifest;
const tag = process.argv[2];
const errors = [];

if (read('package.json').version !== version) {
	errors.push(`package.json is not at version ${version}`);
}
if (read('versions.json')[version] !== manifest.minAppVersion) {
	errors.push(`versions.json must map ${version} to ${manifest.minAppVersion}`);
}
if (tag && tag !== version) {
	errors.push(`tag ${tag} differs from manifest.json version ${version}`);
}
for (const file of ['main.js', 'manifest.json', 'styles.css']) {
	if (!existsSync(file)) {
		errors.push(`${file} is missing`);
	}
}

if (errors.length) {
	console.error(errors.join('\n'));
	process.exit(1);
}
console.log(`Release ${version} is consistent.`);
