// This runs only in the disposable CI checkout, before Forge bundles the app.
// Keep the normal build's selectors and module names intact in the repository.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const profile = new URL('../src/lib/demoScope.js', import.meta.url);
const manifest = new URL('../manifest.yml', import.meta.url);
const source = readFileSync(profile, 'utf8');
const yaml = readFileSync(manifest, 'utf8');
assert.match(source, /^export const RELEASE_CHECK = false;$/m);
assert.match(yaml, /^  id: ari:cloud:ecosystem::app\/5fd1f336-e698-4ba0-a37f-37e30398389b$/m);
const titled = yaml
  .replace(/^      title: Avalon( settings)?$/gm, '      title: Avalon Release Check$1')
  .replace(/^      name: Avalon Auditor$/m, '      name: Avalon Release Auditor')
  .replace(/^      name: Avalon$/m, '      name: Avalon Release Check')
  .replaceAll('https://code.example.com/avalon-demo', 'https://code.example.com/avalon-release-check')
  .replaceAll('value: Avalon demo ', 'value: Avalon Release Check ');
assert.equal(titled.match(/title: Avalon Release Check/g)?.length, 3);
writeFileSync(profile, source.replace('export const RELEASE_CHECK = false;', 'export const RELEASE_CHECK = true;'));
writeFileSync(manifest, titled);
