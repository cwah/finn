/// <reference path="../pb_data/types.d.ts" />

// Only the current reel audience can submit events. Reads stay admin-only.
// A button has zero duration. Scene rows measure one visible interval each.
migrate((app) => {
  app.save(new Collection({
    name: 'reviewEvents',
    type: 'base',
    createRule: '@request.auth.username = "catherine" && user = @request.auth.id',
    listRule: null, viewRule: null, updateRule: null, deleteRule: null,
    fields: [
      { type: 'relation', name: 'user', required: true, maxSelect: 1,
        collectionId: app.findCollectionByNameOrId('users').id, cascadeDelete: true },
      { type: 'text', name: 'edition', required: true, pattern: '^2026$' },
      { type: 'text', name: 'session', required: true, pattern: '^[a-f0-9-]{36}$' },
      { type: 'text', name: 'scene', required: true, max: 100, pattern: '^[a-zA-Z0-9_-]+$' },
      { type: 'text', name: 'action', required: true, max: 100, pattern: '^[a-zA-Z0-9_-]+$' },
      { type: 'number', name: 'durationMs', min: 0, onlyInt: true },
      { type: 'autodate', name: 'created', onCreate: true },
    ],
  }));
}, (app) => app.delete(app.findCollectionByNameOrId('reviewEvents')));
