/// <reference path="../pb_data/types.d.ts" />

// Guests have no users record. Only the validated invitation hook can append.
// No backfill: prior releases did not collect guest events.
migrate((app) => {
  app.save(new Collection({
    type: 'base', name: 'friendReviewEvents',
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { type: 'text', name: 'invitation', required: true, pattern: '^[0-9a-f]{64}$' },
      { type: 'text', name: 'alias', required: true, max: 48 },
      { type: 'text', name: 'edition', required: true, pattern: '^2026$' },
      { type: 'text', name: 'release', required: true, pattern: '^[0-9a-f]{64}$' },
      { type: 'text', name: 'session', required: true, pattern: '^[0-9a-f-]{36}$' },
      { type: 'text', name: 'scene', required: true, max: 64 },
      { type: 'number', name: 'position', required: true, min: 1, max: 128, onlyInt: true },
      { type: 'number', name: 'total', required: true, min: 1, max: 128, onlyInt: true },
      { type: 'text', name: 'action', required: true, max: 32 },
      { type: 'autodate', name: 'created', onCreate: true },
    ],
    indexes: ['CREATE INDEX idx_friend_review_invitation ON friendReviewEvents (invitation, created)'],
  }));

  // A zero-padded prefix selects the label belonging to the highest position.
  // Jumps count only the positions actually visited, including across replays.
  app.save(new Collection({
    type: 'view', name: 'friendReviewActivity', listRule: null, viewRule: null,
    viewQuery: `
      SELECT MIN(id) AS id, invitation, alias, edition, release,
             COUNT(*) AS events, COUNT(DISTINCT session) AS sessions,
             COUNT(DISTINCT CASE WHEN action = 'reload' THEN session END) AS reloads,
             COUNT(DISTINCT position) AS viewed, MAX(total) AS total,
             MAX(position) AS position,
             SUBSTR(MAX(printf('%03d', position) || scene), 4) AS scene,
             MIN(created) AS firstSeen, MAX(created) AS lastSeen
      FROM friendReviewEvents
      GROUP BY invitation, alias, edition, release
    `,
  }));
}, (app) => {
  app.delete(app.findCollectionByNameOrId('friendReviewActivity'));
  app.delete(app.findCollectionByNameOrId('friendReviewEvents'));
});
