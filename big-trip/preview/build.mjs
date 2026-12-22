// Builds the opening as one HTML file, for looking at it on a phone before anything is deployed.
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';

const { outputFiles } = await build({
  entryPoints: ['preview/entry.tsx'], bundle: true, minify: true, write: false, outdir: 'out', jsx: 'automatic', target: 'es2020',
  loader: { '.woff2': 'dataurl', '.woff': 'empty' }, define: { 'process.env.NODE_ENV': '"production"' },
});
const get = (ext) => outputFiles.find((f) => f.path.endsWith(ext)).text;
await mkdir('preview/dist', { recursive: true });
await writeFile('preview/dist/index.html', `<!DOCTYPE html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><title>הטיול הגדול: מסך הפתיחה</title>
<meta name="claude:search" content="Hebrew opening flow for a private trip-planning app: an animated koi pond seen from above, then short questions with pill buttons about departure date, parts of the world and interests, ending in countries grouped by region.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>${get('.css')}</style></head><body><div id="root"></div><script>${get('.js').replaceAll('</script', '<\\/script')}</script></body></html>`);
console.log('preview/dist/index.html');
