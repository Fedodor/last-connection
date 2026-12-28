import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';

const server = process.env.SERVER_BUILD === '1';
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
  base: './',
  define: { 'import.meta.env.PRIVATE_MAP': JSON.stringify(process.env.TMB_BUILD === '1') },
  resolve: {
    alias: process.env.TMB_BUILD === '1' ? { './timetable.json': './private-feed.js' } : {},
  },
  build: { outDir: server ? 'dist-server' : process.env.TMB_BUILD === '1' ? 'dist-tmb' : 'dist' },
  plugins: [
    svelte(),
    viteSingleFile(),
    {
      name: 'include-third-party-notices',
      transformIndexHtml(html) {
        if (process.env.TMB_BUILD === '1') {
          const data = server
            ? '{}'
            : readFileSync('src/tmb.local.json', 'utf8').replaceAll('<', '\\u003c');
          html = html.replace(
            '<body>',
            () => '<body><script id="private-feed" type="application/json">' + data + '</script>',
          );
        }
        html = html.replace(
          '</head>',
          '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-180.png"></head>',
        );
        return html.replace('</body>', '<!--\n' + notices + '\n-->\n</body>');
      },
      writeBundle({ dir }) {
        const revision = createHash('sha256')
          .update(readFileSync(dir + '/index.html'))
          .digest('hex');
        writeFileSync(
          dir + '/sw.js',
          'const REVISION = "' + revision + '";\n' + readFileSync('sw.js', 'utf8'),
        );
      },
    },
  ],
});
