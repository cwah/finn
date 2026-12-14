routerAdd('POST', '/api/finnbook/review/2026/push', (e) => {
  if (!e.auth || e.auth.collection().name !== 'users' || !['catherine', 'adam'].includes(e.auth.get('username'))) {
    throw new NotFoundError();
  }
  const endpoint = e.requestInfo().body.endpoint;
  const status = require(__hooks + '/review-push.js').deliver(e.app, e.auth.id, endpoint, e.auth.get('username'));
  return e.json(200, { status });
});
