import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained index.html: easy to host anywhere and to wrap as an app.
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 1500 } });
