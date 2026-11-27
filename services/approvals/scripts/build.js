const fs = require('fs'); const path = require('path');
const here = path.join(__dirname,'..'); const out = path.join(here,'build');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
for (const f of ['app.js','lambda.js','routes','controllers','services'])
fs.cpSync(path.join(here, f), path.join(out, f), { recursive: true });
fs.cpSync(path.join(here,'../../nodemodules'), path.join(out,'nodemodules'),
{ recursive: true, dereference: true }); // includes @g27/shared as real files
console.log('build/ ready');