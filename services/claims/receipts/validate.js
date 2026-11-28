// Decides whether an uploaded receipt is acceptable. Pure logic, no AWS calls.
const crypto = require('crypto');

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

// The type is decided by the first bytes of the file, never by its name.
const TYPES = [
  { ext: 'pdf', mime: 'application/pdf', magic: [0x25, 0x50, 0x44, 0x46] },
  { ext: 'png', mime: 'image/png', magic: [0x89, 0x50, 0x4e, 0x47] },
  { ext: 'jpg', mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] }
];

function inspectReceipt(buffer) {
  if (!buffer || buffer.length === 0) return { ok: false, reason: 'EMPTY_FILE' };
  if (buffer.length > MAX_BYTES) return { ok: false, reason: 'FILE_TOO_LARGE' };

  const type = TYPES.find((t) => t.magic.every((byte, i) => buffer[i] === byte));
  if (!type) return { ok: false, reason: 'UNSUPPORTED_FILE_TYPE' };

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return { ok: true, ext: type.ext, mime: type.mime, size: buffer.length, sha256 };
}

module.exports = { inspectReceipt, MAX_BYTES };