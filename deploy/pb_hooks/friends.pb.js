// The fragment never enters an HTTP URL. Only the public landing page is
// available without a guest secret. Nothing here creates a users session.
routerAdd('GET', '/unwrapped/2026/invite/', (e) => {
  const headers = e.response.header();
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  headers.set('Content-Security-Policy', "default-src 'none'; connect-src 'self' data:; frame-src 'self'; frame-ancestors 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'");
  // Inline only this shared module so the guest CSP need not allow scripts
  // from the rest of Finnbook (including uploaded files).
  const page = toString($os.readFile(__hooks + '/friends.html'));
  const observer = toString($os.readFile(__hooks + '/../pb_public/js/fann-playback.js'));
  return e.html(200, page.replace('/* shared Fann observer */', () => observer));
});

routerAdd('GET', '/api/unwrapped/2026/friends', (e) => {
  const headers = e.response.header();
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  const { root, release } = require(__hooks + '/friends-access.js')(e);
  if (e.request.url.query().get('check') === '1') return e.noContent(204);
  const size = $os.stat(root + 'releases/' + release + '.html').size();
  headers.set('X-Reel-Bytes', String(size));
  return e.fileFS($os.dirFS(root + 'releases'), release + '.html');
});

// Guest events are written only through the invitation gate. Identity and
// release come from the record on disk, never from a browser-supplied label.
routerAdd('POST', '/api/unwrapped/2026/friends/progress', (e) => {
  e.response.header().set('Cache-Control', 'private, no-store');
  const { position, total, scene, action, session, videoMs, videoPlayedMs, videoDurationMs, browserError } = e.requestInfo().body;
  e.app.runInTransaction(app => {
    const { key, release, alias } = require(__hooks + '/friends-access.js')(e);
    const actions = ['open', 'reload', 'scene-enter', 'return', 'next', 'previous', 'chapters', 'jump',
      'autoplay', 'sound', 'quiz', 'heart', 'unwrap', 'video-play', 'video-pause',
      'fann-error-prime-aborted', 'fann-error-prime-network', 'fann-error-prime-decode',
      'fann-error-prime-unsupported', 'fann-error-prime-unknown'];
    const sample = ['fann-playing', 'fann-progress', 'fann-ended', 'fann-blocked', 'fann-stalled', 'fann-retry',
      'fann-error-aborted', 'fann-error-network', 'fann-error-decode', 'fann-error-unsupported',
      'fann-error-missing', 'fann-error-unknown'].includes(action);
    const times = [videoMs, videoPlayedMs, videoDurationMs];
    if (sample ? (scene !== 'fann-message' ||
        times.some(n => !Number.isInteger(n) || n < 0 || n > 3600000) ||
        videoPlayedMs > videoMs || (videoDurationMs && videoMs > videoDurationMs + 1000))
        : times.some(n => n !== undefined)) throw new BadRequestError();
    if (!Number.isInteger(position) || !Number.isInteger(total) ||
        position < 1 || position > total || total > 128 || (!sample && !actions.includes(action)) ||
        typeof session !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(session) ||
        typeof scene !== 'string' || scene.length > 64 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(scene)) {
      throw new BadRequestError();
    }
    const event = new Record(app.findCollectionByNameOrId('friendReviewEvents'));
    const fields = { invitation: key, alias, edition: '2026', release, position, total, scene, action, session };
    if (typeof browserError === 'string') fields.browserError = browserError;
    if (sample) Object.assign(fields, { videoMs, videoPlayedMs, videoDurationMs });
    for (const name of Object.keys(fields)) event.set(name, fields[name]);
    app.save(event);
  });
  return e.noContent(204);
});

// The SSH command revokes by removing the private record without opening
// the live database. Sweep those events separately. Expired records remain.
cronAdd('friend-review-revoked', '17 * * * *', () => {
  const dir = $app.dataDir() + '/unwrapped/friends-2026/invites';
  const rows = $app.findAllRecords('friendReviewActivity');
  if (!rows.length) return;
  const files = new Set($os.readDir(dir).map(f => f.name()));
  for (const row of rows) {
    const key = row.getString('invitation');
    if (files.has(key)) continue;
    // Recheck after the directory snapshot in case a new link was just issued.
    try { $os.stat(dir + '/' + key); } catch (err) {
      if (!String(err).includes('no such file or directory')) throw err;
      $app.db().newQuery('DELETE FROM friendReviewEvents WHERE invitation = {:key}').bind({ key }).execute();
    }
  }
});
