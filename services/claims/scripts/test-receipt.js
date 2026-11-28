const { inspectReceipt } = require('../receipts/validate');

const cases = {
  'real PDF': Buffer.from('%PDF-1.4 hello'),
  'real PNG': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'program named .pdf': Buffer.from('MZ fake program'),
  'too big (3 MB)': Buffer.alloc(3 * 1024 * 1024, 0x25),
  'empty file': Buffer.alloc(0)
};

for (const [name, buf] of Object.entries(cases)) {
  console.log(name.padEnd(20), JSON.stringify(inspectReceipt(buf)));
}