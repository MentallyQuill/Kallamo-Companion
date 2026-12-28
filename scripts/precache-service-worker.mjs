import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

function assetFiles(directory, root = directory) {
  if (!existsSync(directory)) return [];
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...assetFiles(absolute, root));
    else if (entry.isFile()) files.push(`/assets/${relative(root, absolute).split(sep).join('/')}`);
  }
  return files;
}

export function precacheServiceWorker(distDir = 'dist') {
  const htmlPath = join(distDir, 'index.html');
  const workerPath = join(distDir, 'sw.js');
  if (!existsSync(htmlPath) || !existsSync(workerPath)) {
    throw new Error('Cannot precache Companion assets: dist/index.html or dist/sw.js is missing.');
  }
  const html = readFileSync(htmlPath, 'utf8');
  const shell = new Set(['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-192.png', '/icons/icon-maskable-512.png']);
  if (existsSync(join(distDir, 'favicon.ico'))) shell.add('/favicon.ico');
  for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) shell.add(match[1]);
  for (const asset of assetFiles(join(distDir, 'assets'))) {
    if (/\.(js|css)$/.test(asset)) {
      const file = join(distDir, asset);
      writeFileSync(file + '.gz', gzipSync(readFileSync(file), { level: 9 }));
      shell.add(asset);
    } else if (/-latin-wght-normal-.*\.woff2$/.test(asset)) shell.add(asset);
  }
  const worker = readFileSync(workerPath, 'utf8');
  const shellPattern = /const SHELL = \[[^\]]*\];/;
  if (!shellPattern.test(worker)) throw new Error('Cannot precache Companion assets: SHELL declaration is missing from sw.js.');
  const template = worker.replace(shellPattern, 'const SHELL = ' + JSON.stringify([...shell].sort()) + ';')
    .replace(/const CACHE = [^;]+;/, "const CACHE = 'kallamo-companion-shell-BUILD_ID';");
  const hash = createHash('sha256').update(template).update(html);
  for (const path of [...shell].sort()) {
    if (path !== '/' && existsSync(join(distDir, path))) hash.update(readFileSync(join(distDir, path)));
  }
  writeFileSync(workerPath, template.replace('BUILD_ID', hash.digest('hex').slice(0, 16)));
  return [...shell].sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const shell = precacheServiceWorker();
  console.log(`SERVICE_WORKER_PRECACHE_OK assets=${shell.length}`);
}
