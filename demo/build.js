'use strict';
// Baut die Browser-Demo nach demo/dist: node demo/build.js
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const dist = path.join(__dirname, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });
fs.mkdirSync(path.join(__dirname, 'gen'), { recursive: true });

// public/app.js (Live-Preis) als aufrufbare Funktion, damit es nach jedem Seitenwechsel läuft.
const priceJs = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8')
  .replace(/^\(function \(\) \{/m, 'module.exports = function () {').replace(/\}\)\(\);\s*$/, '};\n');
fs.writeFileSync(path.join(__dirname, 'gen/price-script.js'), priceJs);

const shim = (f) => path.join(__dirname, 'shims', f);
esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'entry.js')],
  bundle: true, platform: 'browser', format: 'iife', target: 'es2020',
  outfile: path.join(dist, 'app.js'),
  alias: { express: shim('express.js'), 'node:sqlite': shim('sqlite.js'), 'node:crypto': shim('crypto.js'), nodemailer: shim('empty.js'), 'node:path': shim('empty.js') },
  inject: [shim('buffer-global.js')],
  define: { 'process.env': '{}', __dirname: '"/"' },
  external: ['fs', 'path', 'crypto', 'node:fs', 'node:path', 'node:crypto'],
  logLevel: 'warning',
});

fs.writeFileSync(path.join(dist, 'style.css'),
  fs.readFileSync(path.join(root, 'public/style.css'), 'utf8').replaceAll('/static/fonts/', 'fonts/'));
for (const f of fs.readdirSync(path.join(root, 'public/fonts'))) fs.copyFileSync(path.join(root, 'public/fonts', f), path.join(dist, 'fonts', f));
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(dist, 'index.html'));
fs.copyFileSync(require.resolve('sql.js/dist/sql-asm.js'), path.join(dist, 'sql-asm.js'));
console.log('demo/dist gebaut');
