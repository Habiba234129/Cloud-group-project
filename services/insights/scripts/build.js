// Builds services/insights/lambda.zip: our code + only the packages it needs + the shared code.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const here = path.join(__dirname, '..');            // services/insights
const root = path.join(here, '..', '..');           // project root
const out = path.join(here, 'build');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of ['app.js', 'lambda.js', 'validation.js', 'csv.js', 'routes', 'controllers', 'services'])
  fs.cpSync(path.join(here, f), path.join(out, f), { recursive: true });

// install only what we need: our packages + the shared code's packages
const shared = require(path.join(root, 'shared', 'package.json'));
const own = require(path.join(here, 'package.json'));
const deps = { ...shared.dependencies, ...own.dependencies };
delete deps['@g27/shared'];
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify({ name: 'insights-lambda', private: true, dependencies: deps }, null, 2));
execSync('npm install --omit=dev --no-audit --no-fund --loglevel=error --workspaces=false', { cwd: out, stdio: 'inherit' });

// copy the team's shared code in as @g27/shared
fs.cpSync(path.join(root, 'shared'), path.join(out, 'node_modules', '@g27', 'shared'),
  { recursive: true, filter: (src) => !src.includes('node_modules') });

fs.rmSync(path.join(here, 'lambda.zip'), { force: true });
execSync('npx --yes bestzip ../lambda.zip *', { cwd: out, stdio: 'inherit' });
console.log('lambda.zip ready');
