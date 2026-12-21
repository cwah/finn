/// <reference path="../pb_data/types.d.ts" />

// Empty means no diagnostic was captured, including all pre-migration events.
migrate(app => {
  for (const name of ['reviewEvents', 'friendReviewEvents']) {
    const events = app.findCollectionByNameOrId(name);
    events.fields.add(new TextField({ name: 'browserError', max: 500 }));
    app.save(events);
  }
}, app => {
  for (const name of ['reviewEvents', 'friendReviewEvents']) {
    const events = app.findCollectionByNameOrId(name);
    events.fields.removeByName('browserError');
    app.save(events);
  }
});
