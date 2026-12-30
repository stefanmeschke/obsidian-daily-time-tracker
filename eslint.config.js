// Oxlint lints the source. ESLint only checks the files Oxlint cannot parse.
import json from '@eslint/json';
import obsidianmd from 'eslint-plugin-obsidianmd';
import { defineConfig } from 'eslint/config';

export default defineConfig(
	{
		files: ['manifest.json'],
		language: 'json/json',
		plugins: { json, obsidianmd },
		rules: { 'obsidianmd/validate-manifest': 'error' },
	},
	{
		files: ['LICENSE'],
		language: 'obsidianmd/plain-text',
		plugins: { obsidianmd },
		rules: { 'obsidianmd/validate-license': 'warn' },
	},
);
