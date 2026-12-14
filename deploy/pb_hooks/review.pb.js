// The feed entry is virtual. Nothing is written to posts or the push queue.
routerAdd('GET', '/api/finnbook/review/2026', (e) => {
  e.response.header().set('Cache-Control', 'private, no-store');
  if (!e.auth || e.auth.collection().name !== 'users' || !['catherine', 'adam', 'vardhan'].includes(e.auth.get('username'))) {
    throw new NotFoundError();
  }
  return e.fileFS($os.dirFS(__hooks + '/..'), 'review.html');
});
