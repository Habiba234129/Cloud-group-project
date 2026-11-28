// Receipt function: checks the file, then stores it privately in S3.
// The caller (the Claims API) must already have checked that the user owns the claim.
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { inspectReceipt } = require('./validate');

const s3 = new S3Client({ region: 'us-east-1', forcePathStyle: true });
const BUCKET = process.env.RECEIPT_BUCKET || 'g27-claims-receipts';
const SAFE_ID = /^[A-Za-z0-9-]{1,64}$/;

exports.handler = async (event) => {
  const { userId, claimId, dataBase64 } = event || {};

  // IDs go into the S3 key, so only plain characters are allowed (no ../ tricks).
  if (!SAFE_ID.test(String(userId)) || !SAFE_ID.test(String(claimId))) {
    return { ok: false, reason: 'BAD_ID' };
  }

  const buffer = Buffer.from(String(dataBase64 || ''), 'base64');
  const result = inspectReceipt(buffer);
  if (!result.ok) return result;

  // The key uses the fingerprint and detected type, never the user's file name.
  const key = `receipts/${userId}/${claimId}/${result.sha256}.${result.ext}`;
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: buffer,
    ContentType: result.mime,
    ServerSideEncryption: 'AES256'
  }));

  return { ok: true, key, sha256: result.sha256, size: result.size, mime: result.mime };
};