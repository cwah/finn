const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createECDH, generateKeyPairSync, randomBytes } = require('node:crypto');
const webpush = require('web-push');
const { send } = require('./send');

test('build a real encrypted request entirely offline', async () => {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const { x, y } = privateKey.export({ format: 'jwk' });
  const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]);
  const keys = {
    p256dh: createECDH('prime256v1').generateKeys().toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
  };
  const env = {
    VAPID_PRIVATE_KEY: privateKey.export({ format: 'pem', type: 'sec1' }),
    VAPID_PUBLIC_KEY: publicKey.toString('base64url'),
    REVIEW_SUBSCRIPTION: JSON.stringify({ endpoint: 'https://example.invalid/device', keys }),
    REVIEW_USER: 'test',
  };
  await send(env, { sendNotification(...args) {
    const request = webpush.generateRequestDetails(...args);
    assert.equal(request.headers['Content-Encoding'], 'aes128gcm');
    assert.ok(request.body.length > 100);
    assert.ok(!request.body.includes('review-2026'));
    assert.match(request.headers.Authorization, /^vapid /);
  } });
});
