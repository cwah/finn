// Called only by a worker that understands this push. The subscription row alone
// cannot tell us whether the device still runs the old, post-only worker.
function deliver(app, user, endpoint, username) {
  if (Date.now() >= Date.parse('2026-12-20T21:30:00Z')) return 'expired';
  if (typeof endpoint !== 'string' ||
      !/^https:\/\/(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\//.test(endpoint)) {
    return 'unsupported';
  }
  // A browser may have registered this SAME endpoint for multiple accounts.
  const rows = app.findRecordsByFilter('pushSubscriptions', 'endpoint = {:endpoint}', '', 2, 0, { endpoint });
  if (rows.length !== 1 || rows[0].get('user') !== user) return 'ineligible';
  const keys = { p256dh: rows[0].get('p256dh'), auth: rows[0].get('auth') };
  if (!keys.p256dh || !keys.auth) return 'ineligible';
  const cmd = $os.cmd('node', __hooks + '/../review-push/send.js');
  cmd.env = [
    'REVIEW_USER=' + user,
    'REVIEW_SUBSCRIPTION=' + JSON.stringify({ endpoint, keys }),
    ...['VAPID_PRIVATE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_SUBJECT'].map(k => k + '=' + $os.getenv(k)),
  ];
  if (!$os.getenv('VAPID_PRIVATE_KEY') || !$os.getenv('VAPID_PUBLIC_KEY')) return 'unconfigured';
  const db = app.db();
  // The original 2026 claim belongs to Catherine. Preserve it across deploys.
  // One new direct-link invitation for Adam, independent of the initial send.
  const edition = username === 'adam' ? '2026:adam:direct' : '2026';
  const claim = db.newQuery("INSERT OR IGNORE INTO review_push VALUES ({:edition}, 'pending')")
    .bind({ edition }).execute();
  if (!claim.rowsAffected()) return 'claimed';

  let result = 'unknown';
  try { result = toString(cmd.output()).trim(); } catch { /* preserve ambiguous claim */ }
  if (/^[45]\d\d$/.test(result)) {
    db.newQuery("DELETE FROM review_push WHERE edition={:edition}").bind({ edition }).execute();
  } else {
    db.newQuery("UPDATE review_push SET state={:state} WHERE edition={:edition}")
      .bind({ edition, state: result }).execute();
  }
  console.log('[review] push service:', result);
  return result;
}

module.exports = { deliver };
