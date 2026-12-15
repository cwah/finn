import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function worker(user = 'recipient', windows = [], openWindow) {
  const handlers = {};
  const shown = [], opened = [], requests = [];
  const token = 'test.' + Buffer.from(JSON.stringify({ id: user, exp: 4000000000 })).toString('base64url') + '.test';
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), {
    URL, atob, console,
    caches: { open: async () => ({ match: async () => Response.json({ token }) }) },
    fetch: async (url, init) => {
      requests.push({ url, init });
      return Response.json({ items: [], status: 'claimed' });
    },
    self: {
      location: { origin: 'https://example.invalid' },
      addEventListener: (name, fn) => { handlers[name] = fn; },
      registration: {
        pushManager: { getSubscription: async () => ({ endpoint: 'https://example.invalid/device' }) },
        showNotification: (title, options) => shown.push({ title, ...options }),
      },
      clients: { matchAll: async () => windows, openWindow: openWindow ?? (url => { opened.push(url); }) },
    },
  });
  function dispatch(name, args) {
    let done;
    handlers[name]({ ...args, waitUntil: promise => { done = promise; } });
    return done;
  }
  return { shown, opened, requests, dispatch };
}

const message = { type: 'review-2026', user: 'recipient' };
const push = { data: { json: () => message, text: () => JSON.stringify(message) } };
const tap = { notification: { close() {}, data: { url: '/?review=2026' } } };

test('only the intended active account displays a review push', async () => {
  for (const user of ['recipient', 'switched']) {
    const w = worker(user);
    await w.dispatch('push', push);
    if (user === 'switched') {
      assert.equal(w.shown.length + w.requests.length, 0);
      continue;
    }
    assert.equal(w.requests.length, 0);
    assert.equal(w.shown[0].data.url, '/?review=2026');
    assert.match(w.shown[0].body, /Year in Review/);
    await w.dispatch('push', { data: null });
    assert.equal(w.shown[1].tag, 'finnbook-new-memory');
    assert.notEqual(w.shown[1].tag, w.shown[0].tag);
  }
});

test('review tap opens the reel directly from closed and open Finnbook', async () => {
  const cold = worker();
  await cold.dispatch('notificationclick', tap);
  assert.deepEqual(cold.opened, ['/?review=2026']);
  const actions = [];
  const warm = worker('recipient', [{
    url: 'https://example.invalid/?post=previous',
    navigate: async url => { actions.push(url); return { focus: () => actions.push('focus') }; },
  }]);
  await warm.dispatch('notificationclick', tap);
  assert.deepEqual(actions, ['https://example.invalid/?review=2026', 'focus']);
  assert.equal(warm.opened.length, 0);
});

test('launch sends once per subscribed browser, even across preview claims and restarts', () => {
  const source = readFileSync(new URL('../../deploy/pb_hooks/review-push.js', import.meta.url), 'utf8');
  const module = {};
  const claims = new Map([['2026', 'accepted'], ['2026:adam:direct', 'accepted']]);
  const sent = [];
  vm.runInNewContext(source, {
    module, console, toString: String, __hooks: '', $security: { sha256: value => value },
    $os: { getenv: () => 'test', readFile: () => 'a'.repeat(64),
      readDir: () => [{ isDir: () => false, name: () => 'stats.json' }],
      cmd: () => ({
        output() { sent.push(this.env[0]); return sent.length === 2 ? '410' : 'accepted'; },
      }) },
  });
  function subscription(user, device) {
    const data = { user, endpoint: 'https://fcm.googleapis.com/' + device, auth: 'key', p256dh: 'key' };
    return { get: field => data[field] };
  }
  const app = {
    dataDir: () => '/data',
    findAllRecords: () => ['first', 'second', 'third'].map(id => ({ id })),
    findRecordsByFilter: () => [
      subscription('first', 'shared'), subscription('second', 'shared'),
      subscription('second', 'expired'), subscription('second', 'phone'),
      subscription('deleted', 'old'),
    ],
    db: () => ({ newQuery: sql => ({ bind: ({ edition, state }) => ({ execute() {
      if (sql.startsWith('INSERT') && claims.has(edition)) return { rowsAffected: () => 0 };
      claims.set(edition, state || 'pending');
      return { rowsAffected: () => 1 };
    } }) }) }),
  };
  module.exports.run(app);
  module.exports.run(app);
  assert.deepEqual(sent, ['REVIEW_USER=first', 'REVIEW_USER=second', 'REVIEW_USER=second']);
  assert.deepEqual(JSON.parse(claims.get('2026:launch')), {
    accounts: 3, devices: 3, reachedAccounts: 2, outcomes: { accepted: 2, 410: 1 },
  });
});

test('a standalone launch that reuses the feed still navigates to the reel', async () => {
  const actions = [];
  const w = worker('recipient', [], () => ({
    url: 'https://example.invalid/',
    navigate: async url => { actions.push(url); return { focus: () => actions.push('focus') }; },
  }));
  await w.dispatch('notificationclick', tap);
  assert.deepEqual(actions, ['https://example.invalid/?review=2026', 'focus']);
});
