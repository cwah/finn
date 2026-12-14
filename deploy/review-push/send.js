// Only an opaque event and the recipient id travel in the encrypted Web Push.
// Use the existing PEM key. web-push expects its P-256 scalar as base64url.
const { createPrivateKey } = require('node:crypto');
const webpush = require('web-push');

async function send(env, transport = webpush) {
  const subscription = JSON.parse(env.REVIEW_SUBSCRIPTION);
  const key = createPrivateKey(env.VAPID_PRIVATE_KEY).export({ format: 'jwk' });
  const payload = JSON.stringify({ type: 'review-2026', user: env.REVIEW_USER });
  await transport.sendNotification(subscription, payload, {
    TTL: 3600, timeout: 12000, urgency: 'high', topic: 'finnbook-review-2026',
    vapidDetails: {
      subject: env.VAPID_SUBJECT || 'mailto:nobody@example.com',
      privateKey: key.d,
      publicKey: env.VAPID_PUBLIC_KEY,
    },
  });
}

if (require.main === module) {
  send(process.env).then(() => console.log('accepted')).catch(error => {
    // Never log endpoints or keys. Only definite rejections are safe to retry.
    console.log(error.statusCode || 'unknown');
  });
}
module.exports = { send };
