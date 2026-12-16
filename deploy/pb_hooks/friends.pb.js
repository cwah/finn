// The fragment never enters an HTTP URL. Only the public landing page is
// available without a guest secret. Nothing here creates a users session.
routerAdd('GET', '/unwrapped/2026/invite/', (e) => {
  const headers = e.response.header();
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  headers.set('Content-Security-Policy', "default-src 'none'; connect-src 'self' data:; frame-src 'self'; frame-ancestors 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'");
  return e.fileFS($os.dirFS(__hooks), 'friends.html');
});

routerAdd('GET', '/api/unwrapped/2026/friends', (e) => {
  const headers = e.response.header();
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  const secret = e.request.header.get('X-Finn-Invite');
  if (!/^[a-f0-9]{64}$/.test(secret)) throw new NotFoundError();
  const root = e.app.dataDir() + '/unwrapped/friends-2026/';
  let record;
  try {
    record = toString($os.readFile(root + 'invites/' + $security.sha256(secret))).trim();
  } catch (_) {
    throw new NotFoundError();
  }
  const match = /^([a-f0-9]{64}) ([0-9]{10}) [a-zA-Z0-9_-]{1,48}$/.exec(record);
  if (!match || Date.now() >= Number(match[2]) * 1000) throw new NotFoundError();
  if (e.request.url.query().get('check') === '1') return e.noContent(204);
  return e.fileFS($os.dirFS(root + 'releases'), match[1] + '.html');
});
