import { builtinModules } from 'node:module';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
	const dev = mode === 'development';

	return {
		publicDir: false,
		build: {
			lib: {
				entry: 'src/main.ts',
				formats: ['cjs'],
				fileName: () => 'main.js',
			},
			// Obsidian loads the plugin from the repository root. Never empty it.
			outDir: '.',
			emptyOutDir: false,
			target: 'es2021',
			minify: !dev,
			sourcemap: dev ? 'inline' : false,
			rolldownOptions: {
				// provided by Obsidian at runtime
				external: [
					'obsidian',
					'electron',
					/^@codemirror\//,
					/^@lezer\//,
					/^node:/,
					...builtinModules,
				],
			},
		},
	};
});
