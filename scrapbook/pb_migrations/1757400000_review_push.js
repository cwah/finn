/// <reference path="../pb_data/types.d.ts" />

// Private delivery ledger, outside the collections API. One claim across devices,
// worker updates and container restarts. No changes to posts or subscriptions.
migrate((app) => {
  app.db().newQuery('CREATE TABLE review_push (edition TEXT PRIMARY KEY, state TEXT NOT NULL)').execute();
}, (app) => {
  app.db().newQuery('DROP TABLE review_push').execute();
});
