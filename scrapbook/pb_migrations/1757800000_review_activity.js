/// <reference path="../pb_data/types.d.ts" />

// Aggregate existing and future events without copying private activity.
migrate((app) => {
  app.save(new Collection({
    name: 'reviewActivity',
    type: 'view',
    listRule: null,
    viewRule: null,
    viewQuery: `
      SELECT MIN(id) AS id, edition, user, scene, action,
             COUNT(*) AS events,
             COUNT(DISTINCT session) AS sessions,
             ROUND(SUM(durationMs) / 1000.0, 2) AS seconds,
             MAX(created) AS lastSeen
      FROM reviewEvents
      GROUP BY edition, user, scene, action
    `,
  }));
}, (app) => app.delete(app.findCollectionByNameOrId('reviewActivity')));
