import obsidianmd from 'eslint-plugin-obsidianmd';
import { defineConfig } from 'oxlint';

export default defineConfig({
	jsPlugins: ['eslint-plugin-obsidianmd'],
	env: { browser: true },
	rules: {
		// the rules that need no type information
		...obsidianmd.ruleConfigs.recommended,
		// obsidianmd/rule-custom-message does not report the Function constructor
		'no-new-func': 'error',
	},
});
