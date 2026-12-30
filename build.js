// npm run build: packs web/ into dist/ for the live site. The code becomes a few small files named after what's in them, so browsers can keep them for good, and everything is compressed in advance.
// Nothing here is needed to work on the site: npm start serves web/ as it is.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { rolldown } from 'rolldown';

const at = name => fileURLToPath(new URL(name, import.meta.url)), OUT = process.argv[2] ?? at('dist'), WEB = at('web'), PAGES = { 'index.html': 'app', 'story.html': 'story', 'moves.html': 'gallery', 'desk.html': 'desk' };
rmSync(OUT, { recursive: true, force: true }); mkdirSync(join(OUT, 'js'), { recursive: true });
for (const kept of ['fonts', 'film', 'icon.svg']) if (existsSync(join(WEB, kept))) cpSync(join(WEB, kept), join(OUT, kept), { recursive: true }); cpSync(join(WEB, 'vendor', 'LENIS-LICENSE.txt'), join(OUT, 'LENIS-LICENSE.txt')); cpSync(join(WEB, 'vendor', 'VIDEOJS-LICENSE.txt'), join(OUT, 'VIDEOJS-LICENSE.txt'));

// What the pages have in common goes in one shared file, so the second page somebody opens has almost nothing left to fetch.
const bundle = await rolldown({ input: Object.fromEntries(Object.values(PAGES).map(name => [name, join(WEB, 'js', `${name}.js`)])) });
const { output } = await bundle.write({ dir: join(OUT, 'js'), format: 'esm', minify: true, entryFileNames: '[name]-[hash].js', chunkFileNames: 'shared-[hash].js', codeSplitting: { groups: [{ name: 'shared', minShareCount: 2 }] } }), files = output.filter(f => f.type === 'chunk');

const styles = {}; for (const name of ['style.css', 'story.css']) { const text = readFileSync(join(WEB, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim(); styles[name] = `${name.slice(0, -4)}-${createHash('sha256').update(text).digest('hex').slice(0, 8)}.css`; writeFileSync(join(OUT, styles[name]), text); }
for (const [page, name] of Object.entries(PAGES)) {
  let html = readFileSync(join(WEB, page), 'utf8'); const root = html.includes('src="/js/') ? '/' : '', entry = files.find(f => f.isEntry && f.name === name), needs = new Set(), walk = f => f.imports.forEach(i => { if (!needs.has(i)) { needs.add(i); walk(files.find(x => x.fileName === i)); } }); walk(entry);
  for (const [from, to] of Object.entries(styles)) html = html.replace(`href="${root}${from}"`, `href="${root}${to}"`);
  html = html.replace(`src="${root}js/${name}.js"`, `src="${root}js/${entry.fileName}"`).replace('</head>', `${[entry.fileName, ...needs].map(f => `  <link rel="modulepreload" href="${root}js/${f}">\n`).join('')}</head>`); if (/js\/(app|story|gallery|desk)\.js/.test(html)) throw new Error(`${page} still points at the unpacked code`); writeFileSync(join(OUT, page), html);
}
let before = 0, after = 0;
for (const f of readdirSync(OUT, { recursive: true })) if (['.js', '.css', '.html', '.svg', '.txt', '.vtt'].includes(extname(f))) { const body = readFileSync(join(OUT, f)), small = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }); writeFileSync(join(OUT, `${f}.br`), small); before += body.length; after += small.length; }
console.log(`Packed ${files.length} code files, ${Math.round(before / 1024)} KB, sent as ${Math.round(after / 1024)} KB.`);
