import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const patches = new URL('../patches/', import.meta.url);
const manifest = readFileSync(new URL('SHA256SUMS.txt', patches), 'utf8');
const [digest, name] = manifest.trim().split(/\r?\n/).at(-1).split(/\s+/);
assert.match(name, /^Kallamo-Companion-Bridge-2\.0\.3-beta\.\d+\.patch$/);
const patch = fileURLToPath(new URL(name, patches));
assert.equal(createHash('sha256').update(readFileSync(patch)).digest('hex'), digest, 'Unexpected patch checksum');
console.log(name, digest);

if (process.argv[2]) {
  const git = (...args) => execFileSync('git', args, { cwd: process.argv[2], encoding: 'utf8' }).trim();
  assert.equal(git('rev-parse', 'HEAD'), '5bf4f66fa11f0a80458a407d224604f9e70e4d8c', 'Expected official Kallamo v2.0.3');
  assert.equal(git('status', '--porcelain'), '', 'Use a clean Kallamo source checkout');
  git('apply', '--check', '--index', patch);
  console.log('Patch applies cleanly. No files changed.');
}
