/// <reference path="../pb_data/types.d.ts" />

// Old events have no playback samples. Zero alone never means playback started.
// Keep scene duration separate from the actual media timeline.
migrate((app) => {
  for (const [events, activity] of [['reviewEvents', 'reviewActivity'], ['friendReviewEvents', 'friendReviewActivity']]) {
    const table = app.findCollectionByNameOrId(events);
    for (const name of ['videoMs', 'videoPlayedMs', 'videoDurationMs']) {
      table.fields.add(new NumberField({ name, min: 0, max: 3600000, onlyInt: true }));
    }
    app.save(table);
    const view = app.findCollectionByNameOrId(activity);
    view.viewQuery = view.viewQuery.replace(/FROM\s+(friendReviewEvents|reviewEvents)/i,
      ', MAX(videoMs) AS videoMs, MAX(videoPlayedMs) AS videoPlayedMs, MAX(videoDurationMs) AS videoDurationMs FROM $1');
    app.save(view);
  }
}, (app) => {
  for (const [events, activity] of [['reviewEvents', 'reviewActivity'], ['friendReviewEvents', 'friendReviewActivity']]) {
    const view = app.findCollectionByNameOrId(activity);
    view.viewQuery = view.viewQuery.replace(/, MAX\(videoMs\).*?AS videoDurationMs /i, '');
    app.save(view);
    const table = app.findCollectionByNameOrId(events);
    for (const name of ['videoMs', 'videoPlayedMs', 'videoDurationMs']) table.fields.removeByName(name);
    app.save(table);
  }
});
