import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({ root: import.meta.dirname, assetsInclude: ['**/*.bin'], plugins: [viteSingleFile()], build: { target: 'es2022' } });
