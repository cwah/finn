// Both playback and activity require a live invitation. No Finnbook session.
module.exports = function invitation(e) {
  const secret = e.request.header.get('X-Finn-Invite');
  if (!/^[a-f0-9]{64}$/.test(secret)) throw new NotFoundError();
  const root = e.app.dataDir() + '/unwrapped/friends-2026/';
  const key = $security.sha256(secret);
  let record;
  try {
    record = toString($os.readFile(root + 'invites/' + key)).trim();
  } catch (_) {
    throw new NotFoundError();
  }
  const match = /^([a-f0-9]{64}) ([0-9]{10}) ([a-zA-Z0-9_-]{1,48})$/.exec(record);
  if (!match || Date.now() >= Number(match[2]) * 1000) throw new NotFoundError();
  return { root, key, release: match[1], alias: match[3] };
};
