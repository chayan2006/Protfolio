#!/usr/bin/env node
/* =========================================================
   Build index.html from content/site.json (same renderer as the
   admin portal uses when you press Publish).

     node admin/build.js           # write index.html
     node admin/build.js --check   # fail if index.html is out of date
   ========================================================= */
'use strict';
const fs = require('fs');
const path = require('path');
const { renderSite } = require('./render.js');

const root = path.join(__dirname, '..');
const content = JSON.parse(fs.readFileSync(path.join(root, 'content', 'site.json'), 'utf8'));
const target = path.join(root, 'index.html');
// Keep the © year from the last build so --check is stable across years; main.js updates it live.
const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
const yearMatch = /<span data-year>(\d{4})<\/span>/.exec(current);
const html = renderSite(content, { year: yearMatch ? Number(yearMatch[1]) : new Date().getFullYear() });

if (process.argv.includes('--check')) {
    if (current !== html) {
        console.error('index.html is out of date with content/site.json. Run: node admin/build.js');
        process.exit(1);
    }
    console.log('index.html is up to date.');
} else {
    fs.writeFileSync(target, html);
    console.log('Wrote index.html (' + html.length + ' bytes).');
}
