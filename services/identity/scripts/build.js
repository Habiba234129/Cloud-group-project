// Makes build/ for lambda.zip: own code + node_modules + real copies of @g27/shared (same as approvals)
const fs = require('fs'); const path = require('path');
const here = path.join(__dirname, '..'); const root = path.join(here, '../..');
const out = path.join(here, 'build');
const notLink = (src) => !fs.lstatSync(src).isSymbolicLink();      // skip workspace links and .bin links
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
for (const f of ['app.js', 'lambda.js', 'routes', 'controllers', 'services'])
  fs.cpSync(path.join(here, f), path.join(out, f), { recursive: true });
fs.cpSync(path.join(root, 'node_modules'), path.join(out, 'node_modules'), { recursive: true, filter: notLink });
fs.cpSync(path.join(root, 'shared'), path.join(out, 'node_modules/@g27/shared'),
  { recursive: true, filter: (src) => notLink(src) && !src.includes(`${path.sep}node_modules`) });
console.log('build/ ready');
