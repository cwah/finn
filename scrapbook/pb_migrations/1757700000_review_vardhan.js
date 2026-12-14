/// <reference path="../pb_data/types.d.ts" />

// Each viewer may log their own reel events. Reads remain admin-only.
migrate((app) => {
  const events = app.findCollectionByNameOrId('reviewEvents');
  events.createRule = '(@request.auth.username = "catherine" || @request.auth.username = "adam" || @request.auth.username = "vardhan") && user = @request.auth.id';
  app.save(events);
}, (app) => {
  const events = app.findCollectionByNameOrId('reviewEvents');
  events.createRule = '(@request.auth.username = "catherine" || @request.auth.username = "adam") && user = @request.auth.id';
  app.save(events);
});
