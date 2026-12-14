// Resolve the active release on every request, including media. Old releases
// are available for rollback on disk, never by guessing a URL.
routerAdd('GET', '/api/finnbook/review/2026/content/{name}', (e) => {
  e.response.header().set('Cache-Control', 'private, no-store');
  e.response.header().set('X-Content-Type-Options', 'nosniff');
  if (!e.auth || e.auth.collection().name !== 'users' || !['catherine', 'adam', 'vardhan'].includes(e.auth.get('username'))) {
    throw new NotFoundError();
  }

  const name = e.request.pathValue('name');
  const root = e.app.dataDir() + '/unwrapped/2026';
  const allowed = /^(?:stats\.json|fann-message\.(?:mp4|jpg|vtt)|(?:cabin|opening|maybe|shushing|lullabies|pumping|care|pump-music|adventure)\.mp3)$/;
  let release = 'sample';
  try {
    release = toString($os.readFile(root + '/active')).trim().split(' ')[0];
  } catch (error) {
    // An edition with no published content retains the bundled sample.
    if (!String(error).includes('no such file or directory')) throw error;
  }
  if (release === 'sample' && name === 'status') return e.json(200, { release, files: [] });
  if (!/^[a-f0-9]{64}$/.test(release)) throw new NotFoundError();
  const dir = root + '/releases/' + release;
  if (name === 'status') {
    const files = $os.readDir(dir).filter(f => !f.isDir() && allowed.test(f.name())).map(f => f.name());
    if (!files.includes('stats.json')) throw new NotFoundError();
    return e.json(200, { release, files });
  }
  if (!allowed.test(name) || e.request.url.query().get('release') !== release) throw new NotFoundError();
  return e.fileFS($os.dirFS(dir), name);
});
