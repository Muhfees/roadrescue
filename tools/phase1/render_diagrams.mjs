import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const output = path.join(root, 'outputs/phase-1-review/diagrams');
const markdown = await fs.readFile(path.join(root, 'design.md'), 'utf8');
const diagrams = [...markdown.matchAll(/## ([^\r\n]+)[\s\S]*?```mermaid\r?\n([\s\S]*?)```/g)];
if (diagrams.length !== 5) throw new Error(`Expected 5 diagrams, found ${diagrams.length}`);
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.PHASE1_BROWSER_PATH ? { executablePath: process.env.PHASE1_BROWSER_PATH } : {}) });
const report = [];
try {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 1 });
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"><style>body{margin:24px;background:white;font-family:Arial,sans-serif}#diagram{display:inline-block;padding:16px}svg{max-width:none!important}</style></head><body><div id="diagram"></div></body></html>');
  await page.addScriptTag({ url: 'https://cdn.jsdelivr.net/npm/mermaid@11.12.2/dist/mermaid.min.js' });
  await page.evaluate(() => mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', fontFamily: 'Arial', fontSize: 16, flowchart: { htmlLabels: false, useMaxWidth: false, curve: 'linear' }, sequence: { useMaxWidth: false, wrap: true }, er: { useMaxWidth: false }, state: { useMaxWidth: false } }));
  for (const [index, match] of diagrams.entries()) {
    const title = match[1].trim();
    const source = match[2].trim();
    const basename = `${index + 1}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}`;
    const result = await page.evaluate(async ({source, index}) => {
      await mermaid.parse(source);
      const rendered = await mermaid.render(`phase1diagram${index}`, source);
      document.querySelector('#diagram').innerHTML = rendered.svg;
      await document.fonts.ready;
      const svg = document.querySelector('#diagram svg');
      // Explicit label colors avoid neutral-theme ER labels matching their background.
      for (const label of svg.querySelectorAll('.edgeLabel text, .edgeLabel tspan')) label.style.setProperty('fill', '#172b3a', 'important');
      for (const background of svg.querySelectorAll('.edgeLabel rect.background')) background.style.setProperty('fill', '#ffffff', 'important');
      const {width,height} = svg.viewBox.baseVal;
      svg.setAttribute('width', String(Math.ceil(width)));
      svg.setAttribute('height', String(Math.ceil(height)));
      return { svg: svg.outerHTML, width, height, text: svg.textContent };
    }, {source, index});
    if (!(result.width > 0 && result.height > 0) || /Syntax error in text/.test(result.text)) throw new Error(`Invalid render: ${title}`);
    await fs.writeFile(path.join(output, `${basename}.svg`), result.svg);
    await fs.writeFile(path.join(output, `${basename}.mmd`), `${source}\n`);
    await page.locator('#diagram').screenshot({ path: path.join(output, `${basename}.png`) });
    report.push({ title, basename, width: result.width, height: result.height, parse: 'passed', render: 'passed' });
    console.log(`Rendered ${title}: ${Math.ceil(result.width)} x ${Math.ceil(result.height)}`);
  }
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  await fs.writeFile(path.join(output, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RoadRescue Phase 1 diagrams</title><style>body{font:16px/1.6 Arial,sans-serif;color:#172b3a;margin:32px}h1{font-size:30px}section{margin:36px 0;border-top:1px solid #cbd5e1}.diagram{overflow:auto;padding:16px;background:#fafafa}img{max-width:none}a{color:#135c9e}@media print{section{break-before:page}.diagram{overflow:visible}img{max-width:100%;height:auto}}</style><h1>RoadRescue: Phase 1 diagrams</h1><p>Design baseline for supervisor review. Prepared 23 November 2026. Scroll within large diagrams or open the scalable SVG. These diagrams describe a proposed system.</p>${report.map(d=>`<section><h2>${escape(d.title)}</h2><p><a href="${d.basename}.svg">Open scalable diagram</a> · <a href="${d.basename}.mmd">Mermaid source</a></p><div class="diagram"><img src="${d.basename}.svg" alt="${escape(d.title)}" width="${Math.ceil(d.width)}" height="${Math.ceil(d.height)}"></div></section>`).join('')}</html>`);
  await fs.writeFile(path.join(output, 'render-results.json'), JSON.stringify({ renderer: 'Mermaid 11.12.2', browser: await browser.version(), source: 'design.md', sourceSha256: createHash('sha256').update(markdown).digest('hex'), diagrams: report }, null, 2));
} finally { await browser.close(); }
