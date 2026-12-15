// Separate launch claims from the earlier private previews. A shared browser
// receives one invitation, addressed to the most recently synced account.
const launch = '2026:launch';
function claim(app, edition) {
  return app.db().newQuery("INSERT OR IGNORE INTO review_push VALUES ({:edition}, 'pending')")
    .bind({ edition }).execute().rowsAffected() > 0;
}
function record(app, edition, state) {
  app.db().newQuery('UPDATE review_push SET state={:state} WHERE edition={:edition}')
    .bind({ edition, state }).execute();
}
function send(row) {
  const endpoint = row.get('endpoint');
  if (!/^https:\/\/(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\//.test(endpoint)) return 'unsupported';
  const keys = { p256dh: row.get('p256dh'), auth: row.get('auth') };
  if (!keys.p256dh || !keys.auth) return 'missingKeys';
  const cmd = $os.cmd('node', __hooks + '/../review-push/send.js');
  cmd.env = [
    'REVIEW_USER=' + row.get('user'),
    'REVIEW_SUBSCRIPTION=' + JSON.stringify({ endpoint, keys }),
    ...['VAPID_PRIVATE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_SUBJECT'].map(k => k + '=' + $os.getenv(k)),
  ];
  // A timeout is ambiguous. Keep the claim to prevent duplicate alerts.
  try {
    const status = toString(cmd.output()).trim();
    if (status === 'accepted' || /^[45]\d\d$/.test(status)) return status;
  } catch { /* no subscription data in logs */ }
  return 'unknown';
}

function run(app) {
  if (!$os.getenv('VAPID_PRIVATE_KEY') || !$os.getenv('VAPID_PUBLIC_KEY')) return;
  const root = app.dataDir() + '/unwrapped/2026';
  const active = toString($os.readFile(root + '/active')).trim().split(' ')[0];
  if (!/^[a-f0-9]{64}$/.test(active) ||
      !$os.readDir(root + '/releases/' + active).some(f => !f.isDir() && f.name() === 'stats.json')) return;

  const users = new Set(app.findAllRecords('users').map(row => row.id));
  const subscriptions = app.findRecordsByFilter('pushSubscriptions', 'id != ""', '-updated,id', 0, 0);
  const devices = new Map();
  for (const row of subscriptions) {
    const endpoint = row.get('endpoint');
    if (users.has(row.get('user')) && !devices.has(endpoint)) devices.set(endpoint, row);
  }
  if (!claim(app, launch)) return;
  const result = { accounts: users.size, devices: devices.size, reachedAccounts: 0, outcomes: {} };
  const accepted = new Set();
  for (const [endpoint, row] of devices) {
    const key = launch + ':' + $security.sha256(endpoint);
    if (!claim(app, key)) continue;
    const state = send(row);
    record(app, key, state);
    result.outcomes[state] = (result.outcomes[state] || 0) + 1;
    if (state === 'accepted') accepted.add(row.get('user'));
  }
  result.reachedAccounts = accepted.size;
  record(app, launch, JSON.stringify(result));
  console.log('[review] launch summary', JSON.stringify(result));
}
module.exports = { run };
