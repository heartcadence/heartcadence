// Fails when a test or check exists in the repository but no CI workflow runs it.
// Why: a test that CI never runs gives false comfort (booking and analytics tests once ran only on a laptop).
// Rules, all read from the files themselves:
//   1. every package.json script named "test" or "test:*" is run by a workflow as "npm run <name>" (or "npm test");
//   2. every folder under tests/ that holds *.test.* files is covered by one of those test scripts;
//   3. every scripts/check-*.mjs and scripts/verify-build.mjs is run by a workflow;
//   4. every PUBLIC_FEATURE_<NAME> switch used under src/ or functions/ is set to "true" in the CI flags-on job,
//      so a new switch cannot be left off by mistake.
// Usage: node scripts/check-ci-coverage.mjs   (exit 1 with a list when something is not run)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const problems = [];
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const scripts = pkg.scripts ?? {};

const workflowDir = '.github/workflows';
const workflows = existsSync(workflowDir)
  ? readdirSync(workflowDir).filter((f) => /\.ya?ml$/.test(f)).map((f) => readFileSync(join(workflowDir, f), 'utf8')).join('\n')
  : '';
if (!workflows) problems.push('no workflow files found in .github/workflows.');

// A workflow line that only mentions the command in a comment does not count.
const workflowCode = workflows.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n');

const testScripts = Object.keys(scripts).filter((name) => name === 'test' || name.startsWith('test:'));
for (const name of testScripts) {
  const run = name === 'test' ? /npm (run )?test(\s|$)/ : new RegExp(`npm run ${name.replace(':', '\\:')}(\\s|$)`);
  if (!run.test(workflowCode)) problems.push(`package.json script "${name}" is not run by any workflow.`);
}

if (existsSync('tests')) {
  for (const entry of readdirSync('tests')) {
    const dir = join('tests', entry);
    if (!statSync(dir).isDirectory()) continue;
    const hasTests = readdirSync(dir).some((f) => /\.test\.[cm]?[jt]s$/.test(f));
    if (!hasTests) continue;
    const covered = testScripts.some((name) => scripts[name].includes(`tests/${entry}/`) || scripts[name].includes(`tests/${entry}\\`));
    if (!covered) problems.push(`tests/${entry}/ has test files but no "test" or "test:*" script in package.json runs them.`);
  }
}

for (const file of readdirSync('scripts')) {
  if (!(file === 'verify-build.mjs' || /^check-.*\.mjs$/.test(file)) || file === 'check-ci-coverage.mjs') continue;
  if (!workflowCode.includes(`scripts/${file}`)) problems.push(`scripts/${file} is not run by any workflow.`);
}

const walk = (dir) => (existsSync(dir) ? readdirSync(dir).flatMap((n) => { const f = join(dir, n); return statSync(f).isDirectory() ? walk(f) : [f]; }) : []);
const switches = new Set();
for (const file of [...walk('src'), ...walk('functions')].filter((f) => /\.(ts|astro|mjs|js)$/.test(f))) {
  for (const m of readFileSync(file, 'utf8').matchAll(/PUBLIC_FEATURE_([A-Z][A-Z0-9_]*)/g)) switches.add(m[1]);
}
for (const name of [...switches].sort()) {
  if (!new RegExp(`PUBLIC_FEATURE_${name}:\\s*"true"`).test(workflowCode)) problems.push(`switch PUBLIC_FEATURE_${name} is used in the code but not set to "true" in a workflow (add it to the flags-on job).`);
}

if (problems.length) {
  console.error(`check-ci-coverage: ${problems.length} problem(s):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`check-ci-coverage: OK (${testScripts.length} test script(s), all run by a workflow; ${switches.size} feature switch(es) covered).`);
