import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';

const notices = [
  '@fontsource-variable/manrope/LICENSE',
  '@fontsource-variable/jetbrains-mono/LICENSE',
  '@lucide/svelte/LICENSE',
  'svelte/LICENSE.md',
  ...(process.env.TMB_BUILD === '1' ? ['maplibre-gl/LICENSE.txt'] : []),
]
  .map((file) => readFileSync(new URL('./node_modules/' + file, import.meta.url), 'utf8'))
  .join('\n');

export default defineConfig({
  define: { 'import.meta.env.PRIVATE_MAP': JSON.stringify(process.env.TMB_BUILD === '1') },
  resolve: {
    alias: process.env.TMB_BUILD === '1' ? { './timetable.json': './tmb.local.json' } : {},
  },
  build: { outDir: process.env.TMB_BUILD === '1' ? 'dist-tmb' : 'dist' },
  plugins: [
    svelte(),
    viteSingleFile(),
    {
      name: 'include-third-party-notices',
      transformIndexHtml(html) {
        return html.replace('</body>', '<!--\n' + notices + '\n-->\n</body>');
      },
    },
  ],
});
