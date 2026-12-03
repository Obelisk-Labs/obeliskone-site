import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const origin = 'https://obeliskone.app';
const workerPath = 'sw.js';
const cacheVersion = /^(const CACHE_VERSION = )'[^']*';$/m;

function filesIn(directory = '') {
  return readdirSync(join(publicDir, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}${entry.name}`;
    return entry.isDirectory() ? filesIn(`${path}/`) : entry.isFile() ? [path] : [];
  });
}

function hash(content) {
  return createHash('sha256').update(content).digest('hex');
}

const files = filesIn().sort();
const hashes = new Map(files.map((file) => [file, hash(readFileSync(join(publicDir, file)))]));
const versions = new Map(files
  .filter((file) => file !== workerPath && /\.(?:css|js)$/.test(file))
  .map((file) => [new URL(file, `${origin}/`).pathname, hashes.get(file).slice(0, 12)]));

function stampUrl(value, page = '', separator = '&') {
  const url = new URL(value, `${origin}/${page}`);
  const version = versions.get(url.pathname);
  if (url.origin !== origin || !version) return value;

  const [, reference, fragment] = value.match(/^([^#]*)(.*)$/s);
  const parameter = /([?&]|&amp;)v=[^&]*/;
  if (parameter.test(reference)) return reference.replace(parameter, `$1v=${version}`) + fragment;
  return `${reference}${reference.includes('?') ? separator : '?'}v=${version}${fragment}`;
}

const workerFile = join(publicDir, workerPath);
const workerBefore = readFileSync(workerFile, 'utf8');
if (!cacheVersion.test(workerBefore)) throw new Error('CACHE_VERSION not found in public/sw.js');

const worker = workerBefore.replace(/(['"])(\/[^'"\r\n]+)\1/g,
  (_, quote, value) => `${quote}${stampUrl(value)}${quote}`);

for (const file of files.filter((path) => path.endsWith('.html'))) {
  const path = join(publicDir, file);
  const before = readFileSync(path, 'utf8');
  const html = before.replace(/<(?:link|script)\b[^>]*>/gi, (tag) =>
    tag.replace(/(\s(?:href|src)\s*=\s*)(['"])(.*?)\2/gi,
      (_, attribute, quote, value) => `${attribute}${quote}${stampUrl(value, file, '&amp;')}${quote}`));
  if (html !== before) {
    writeFileSync(path, html);
    hashes.set(file, hash(html));
  }
}

// Omit the old cache name so identical files always produce the same version.
hashes.set(workerPath, hash(worker.replace(cacheVersion, "$1'';")));
const version = hash(JSON.stringify([...hashes])).slice(0, 16);
const workerAfter = worker.replace(cacheVersion, `$1'${version}';`);
if (workerAfter !== workerBefore) writeFileSync(workerFile, workerAfter);
console.log(`Stamped ${versions.size} CSS/JS assets. Offline cache: ${version}`);
