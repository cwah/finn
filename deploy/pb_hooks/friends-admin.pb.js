// Manage the same private files as deploy/friends.py. Only explicit create
// and reveal requests return a bearer secret, never the invitation index.
routerAdd('POST', '/api/finnbook/invitations/2026', (e) => {
  e.response.header().set('Cache-Control', 'private, no-store');
  const user = e.auth;
  if (!user || user.collection().name !== 'users' ||
      !['catherine', 'adam'].includes(user.getString('username')) || !user.getBool('canPost')) {
    throw new NotFoundError();
  }

  const root = e.app.dataDir() + '/unwrapped/friends-2026/';
  const invites = root + 'invites/';
  const vault = root + 'encrypted/';
  const now = Math.floor(Date.now() / 1000);
  const hex = /^[a-f0-9]{64}$/;
  const { action, id, label, release } = e.requestInfo().body;
  function optional(read, fallback) {
    try { return read(); } catch (err) {
      if (String(err).includes('no such file or directory')) return fallback;
      throw err;
    }
  }
  function readInvite(key) {
    if (typeof key !== 'string' || !hex.test(key)) return null;
    const raw = optional(() => toString($os.readFile(invites + key)), '');
    const match = /^([a-f0-9]{64}) ([0-9]{10}) ([a-zA-Z0-9_-]{1,48})$/.exec(raw.trim());
    if (!match) return null;
    return { id: key, release: match[1], expires: Number(match[2]), label: match[3] };
  }
  function latest() {
    const files = optional(() => $os.readDir(root + 'releases'), []);
    return files.filter(f => !f.isDir() && /^[a-f0-9]{64}\.html$/.test(f.name()))
      .map(f => ({ release: f.name().slice(0, 64), published: f.info().modTime().unixMilli() }))
      .sort((a, b) => b.published - a.published)[0] || null;
  }
  // Separate this purpose from token signing. Rotating the collection secret
  // disables recovery, but verification and revocation still work by hash.
  function encryptionKey() {
    const key = user.collection().authToken.secret;
    if (!key) throw new Error('Missing invitation key');
    return $security.hs256('finnbook/friends/2026/recovery', key).slice(0, 32);
  }
  if (action === 'list') {
    const entries = optional(() => $os.readDir(invites), []);
    const rows = entries.map(f => readInvite(f.name())).filter(Boolean);
    const summaries = arrayOf(new DynamicModel({
      started: 0, ended: 0, blocked: 0, stalled: 0, retries: 0, errors: '', reached: 0,
      videoMs: 0, videoPlayedMs: 0, videoDurationMs: 0,
      invitation: '', lastViewed: 0, sessions: 0, reloads: 0, viewed: 0, position: 0, total: 0, scene: '',
    }));
    // The view is per release. A player-only update can span releases even
    // within one session, so count distinct sessions and scenes across them.
    e.app.db().newQuery(`
      SELECT a.invitation, unixepoch(MAX(a.lastSeen)) * 1000 AS lastViewed,
             MAX(e.scene = 'fann-message') AS reached,
             MAX(e.action = 'fann-playing') AS started, MAX(e.action = 'fann-ended') AS ended,
             MAX(e.action = 'fann-blocked') AS blocked, MAX(e.action = 'fann-stalled') AS stalled,
             MAX(e.action = 'fann-retry') AS retries,
             COALESCE(GROUP_CONCAT(DISTINCT CASE WHEN e.action LIKE 'fann-error-%'
                      THEN SUBSTR(e.action, 12) END), '') AS errors,
             MAX(a.videoMs) AS videoMs, MAX(a.videoPlayedMs) AS videoPlayedMs,
             MAX(a.videoDurationMs) AS videoDurationMs,
             COUNT(DISTINCT e.session) AS sessions,
             COUNT(DISTINCT CASE WHEN e.action = 'reload' THEN e.session END) AS reloads,
             COUNT(DISTINCT e.position) AS viewed, MAX(a.position) AS position,
             MAX(a.total) AS total,
             SUBSTR(MAX(printf('%03d', a.position) || a.scene), 4) AS scene
      FROM friendReviewActivity a
      JOIN friendReviewEvents e ON e.invitation = a.invitation AND e.release = a.release
      GROUP BY a.invitation
    `).all(summaries);
    const activity = new Map();
    for (const item of summaries) {
      const { invitation, lastViewed, sessions, reloads, viewed, position, total, scene } = item;
      const summary = { lastViewed, sessions, reloads, viewed, position, total, scene };
      if (item.reached || item.errors) {
        const { started, ended, blocked, stalled, retries, errors, videoMs, videoPlayedMs, videoDurationMs } = item;
        summary.message = { started, ended, blocked, stalled, retries, errors, videoMs, videoPlayedMs, videoDurationMs };
      }
      activity.set(invitation, summary);
    }
    // Keep the latest failures across retries and releases. Never include
    // entire event records or let repeated failures grow the list response.
    const failures = arrayOf(new DynamicModel({ invitation: '', action: '', at: 0, browserError: '' }));
    e.app.db().newQuery(`
      SELECT invitation, action, unixepoch(created) * 1000 AS at, browserError
      FROM (
        SELECT invitation, action, created, browserError,
               ROW_NUMBER() OVER (PARTITION BY invitation ORDER BY created DESC, rowid DESC) AS seq
        FROM friendReviewEvents WHERE browserError <> ''
      ) WHERE seq <= 3 ORDER BY invitation, seq
    `).all(failures);
    for (const { invitation, action, at, browserError } of failures) {
      const message = activity.get(invitation)?.message;
      if (!message) continue;
      if (!message.failures) message.failures = [];
      message.failures.push({ action, at, browserError });
    }
    for (const row of rows) {
      row.activity = activity.get(row.id) || null;
      row.available = row.expires > now && optional(() => !!$os.stat(vault + row.id), false);
    }
    return e.json(200, { edition: latest(), invitations: rows.sort((a, b) => b.expires - a.expires) });
  }
  if (action === 'create') {
    if (typeof label !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(label) ||
        !release || release !== latest()?.release) throw new BadRequestError();
    const secret = $security.randomStringWithAlphabet(64, '0123456789abcdef');
    const key = $security.sha256(secret);
    const expires = now + 30 * 86400;
    $os.mkdirAll(invites, 0o700);
    $os.mkdirAll(vault, 0o700);
    $os.writeFile(vault + key, $security.encrypt(secret, encryptionKey()), 0o600);
    try {
      $os.writeFile(invites + key, release + ' ' + expires + ' ' + label + '\n', 0o600);
    } catch (err) {
      $os.remove(vault + key);
      throw err;
    }
    return e.json(201, { id: key, label, expires, release, secret });
  }
  const row = readInvite(id);
  if (!row) throw new NotFoundError();
  if (action === 'revoke') {
    $os.remove(invites + id);
    optional(() => $os.remove(vault + id), null);
    e.app.db().newQuery('DELETE FROM friendReviewEvents WHERE invitation = {:id}').bind({ id }).execute();
    return e.noContent(204);
  }
  if (action === 'reveal' && row.expires > now) {
    const encrypted = optional(() => toString($os.readFile(vault + id)), '');
    if (!encrypted) throw new NotFoundError();
    const secret = toString($security.decrypt(encrypted, encryptionKey()));
    if ($security.sha256(secret) !== id) throw new NotFoundError();
    return e.json(200, { secret });
  }
  throw new NotFoundError();
});
