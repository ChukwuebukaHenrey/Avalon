// Runs the 40-case fixture suite and writes engine/results/fixtures-results.{json,md}.
// Usage: node scripts/run-fixtures.mjs   (exit code 1 if any verdict disagrees)
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { cases } from '../fixtures/cases.mjs';
import { evaluateChange, evaluateDeployment, repositoryLevelCheck } from '../src/evaluate.js';

const here = dirname(fileURLToPath(import.meta.url));
const CONFIG = { serviceAccounts: ['acct-svc-deploy-bot'] };

export function runFixtures() {
  const rows = cases.map((fx) => {
    const config = { ...CONFIG, ...(fx.config || {}) };
    if (fx.kind === 'deployment') {
      const r = evaluateDeployment(fx.input, config);
      const actual = { C4: r.C4.verdict };
      return { fx, actual, reasons: { C4: r.C4.reason }, mismatches: diff(fx.expected, actual) };
    }
    const r = evaluateChange(fx.input, config);
    const actual = { ...Object.fromEntries(Object.entries(r.controls).map(([k, x]) => [k, x.verdict])), overall: r.overall };
    const reasons = Object.fromEntries(Object.entries(r.controls).map(([k, x]) => [k, x.reason]));
    return { fx, actual, reasons, mismatches: diff(fx.expected, actual), repoCheck: repositoryLevelCheck(fx.input) };
  });
  const failed = rows.filter((r) => r.mismatches.length);
  return { rows, failed, total: rows.length, agreed: rows.length - failed.length };
}

const diff = (exp, act) =>
  Object.keys(exp)
    .filter((k) => exp[k] !== act[k])
    .map((k) => ({ control: k, expected: exp[k], actual: act[k] }));

function writeResults({ rows, failed, total, agreed }) {
  const out = join(here, '..', 'results');
  mkdirSync(out, { recursive: true });
  const generatedAt = new Date().toISOString();
  const json = {
    generatedAt,
    engine: 'engine/src/evaluate.js',
    spec: 'engine/CONTROLS.md v0.1',
    total,
    agreed,
    agreementPct: Math.round((agreed / total) * 1000) / 10,
    failures: failed.map((r) => ({ id: r.fx.id, title: r.fx.title, mismatches: r.mismatches })),
    cases: rows.map((r) => ({ id: r.fx.id, title: r.fx.title, tags: r.fx.tags, expected: r.fx.expected, actual: r.actual, reasons: r.reasons, repositoryLevelCheck: r.repoCheck })),
  };
  writeFileSync(join(out, 'fixtures-results.json'), JSON.stringify(json, null, 2) + '\n');

  const cell = (v) => ({ pass: 'pass', fail: '**FAIL**', insufficient: 'insufficient', not_applicable: 'n/a' })[v] || v || '';
  const lines = [
    '# Fixture results',
    '',
    `Generated ${generatedAt} by \`node engine/scripts/run-fixtures.mjs\` against [CONTROLS.md](../CONTROLS.md) v0.1.`,
    '',
    `**Agreement with hand-labelled verdicts: ${agreed}/${total} (${json.agreementPct}%).**${failed.length ? ' Disagreements are listed below.' : ' No disagreements.'}`,
    '',
  ];
  if (failed.length) {
    lines.push('## Disagreements', '', '| Case | Control | Expected | Actual |', '| --- | --- | --- | --- |');
    for (const r of failed) for (const m of r.mismatches) lines.push(`| ${r.fx.id} | ${m.control} | ${m.expected} | ${m.actual} |`);
    lines.push('');
  }
  lines.push(
    '## Per-case verdicts (actual; every cell matched its label unless listed above)',
    '',
    '| Case | Scenario | C1 | C2 | C3 | C4 | Overall |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  );
  for (const r of rows) {
    const a = r.actual;
    lines.push(`| ${r.fx.id} | ${r.fx.title} | ${cell(a.C1)} | ${cell(a.C2)} | ${cell(a.C3)} | ${cell(a.C4)} | ${cell(a.overall)} |`);
  }
  const p4 = rows.filter((r) => r.fx.tags.some((t) => t === 'P4a' || t === 'P4b'));
  lines.push(
    '',
    '## P4: why per-change, not per-repository',
    '',
    'A repository-level check ("every merged PR has an approval from someone other than its author") run on the same data:',
    '',
    '| Case | Scenario | Repository-level check | Avalon overall | Failing control |',
    '| --- | --- | --- | --- | --- |',
  );
  for (const r of p4) {
    const failing = Object.entries(r.actual).filter(([k, v]) => k !== 'overall' && v === 'fail').map(([k]) => `${k}: ${r.reasons[k]}`).join('; ');
    lines.push(`| ${r.fx.id} | ${r.fx.title} | ${r.repoCheck} | ${r.actual.overall} | ${failing} |`);
  }
  lines.push('');
  writeFileSync(join(out, 'fixtures-results.md'), lines.join('\n'));
  return json;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const res = runFixtures();
  const json = writeResults(res);
  console.log(`Fixtures: ${json.agreed}/${json.total} agree (${json.agreementPct}%)`);
  for (const f of json.failures) console.log(`  ${f.id} ${f.title}: ${JSON.stringify(f.mismatches)}`);
  process.exit(json.failures.length ? 1 : 0);
}
