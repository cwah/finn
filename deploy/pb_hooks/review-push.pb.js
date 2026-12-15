// Only the production service sends the launch. No client request initiates a send.
cronAdd('review-launch-2026', '* * * * *', () => {
  if ($os.getenv('RENDER_SERVICE_ID') !== 'srv-da5u43e417fc738mqon0' ||
      Date.now() >= Date.parse('2026-12-16T08:00:00Z')) return;
  try {
    require(__hooks + '/review-push.js').run($app);
  } catch {
    console.log('[review] launch check failed');
  }
});

// Short-lived read-only deployment receipt. No account or device identifiers.
routerAdd('GET', '/api/finnbook/review/2026/launch-receipt', e => {
  if (Date.now() >= Date.parse('2026-12-15T11:00:00Z') ||
      $security.sha256(e.request.header.get('X-Launch-Receipt')) !== 'ce0ab3423f1e4ac74a0c91324b745296b29a3cb952edfaa1027351c091151dc9') throw new NotFoundError();
  const row = new DynamicModel({ state: '' });
  e.app.db().newQuery("SELECT COALESCE((SELECT state FROM review_push WHERE edition='2026:launch'), 'waiting') AS state").one(row);
  e.response.header().set('Cache-Control', 'private, no-store');
  return e.json(200, { state: row.state });
});
