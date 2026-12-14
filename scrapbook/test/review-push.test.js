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

test('only the intended active account requests and displays a review push', async () => {
  for (const user of ['recipient', 'switched']) {
    const w = worker(user);
    await w.dispatch('message', { data: { type: 'check-review-2026', user: 'recipient' } });
    await w.dispatch('push', push);
    if (user === 'switched') {
      assert.equal(w.shown.length + w.requests.length, 0);
      continue;
    }
    assert.equal(w.requests.length, 1);
    assert.equal(w.requests[0].url, '/api/finnbook/review/2026/push');
    assert.equal(JSON.parse(w.requests[0].init.body).directReel, true);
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

test('push route denies anonymous users and other accounts before selecting any device', () => {
  let handle;
  const hook = readFileSync(new URL('../../deploy/pb_hooks/review-push.pb.js', import.meta.url), 'utf8');
  class NotFoundError extends Error {}
  vm.runInNewContext(hook, {
    routerAdd: (_, path, fn) => { handle = fn; }, NotFoundError,
    __hooks: '', require: () => ({ deliver: () => 'eligible' }),
  });
  const call = (name, username, directReel = true) => handle({
    auth: name && { collection: () => ({ name }), get: () => username },
    requestInfo: () => ({ body: { directReel } }), json: (_, body) => body.status,
  });
  assert.throws(() => call(null), NotFoundError);
  assert.throws(() => call('users', 'other'), NotFoundError);
  assert.throws(() => call('users', 'vardhan'), NotFoundError);
  assert.throws(() => call('_superusers', 'catherine'), NotFoundError);
  assert.equal(call('users', 'adam', false), 'awaiting-update');
  assert.equal(call('users', 'adam'), 'eligible');
  assert.throws(() => call('users', 'Adam'), NotFoundError);
  assert.equal(call('users', 'catherine'), 'eligible');
});

test('shared and foreign endpoints never get a review, even with a valid Catherine session', () => {
  const source = readFileSync(new URL('../../deploy/pb_hooks/review-push.js', import.meta.url), 'utf8');
  const module = {};
  vm.runInNewContext(source, { module, Date: { parse: Date.parse, now: () => 0 } });
  for (const users of [[], ['other'], ['catherine-id', 'other']]) {
    const app = { findRecordsByFilter: () => users.map(user => ({ get: () => user })) };
    assert.equal(module.exports.deliver(app, 'catherine-id', 'https://web.push.apple.com/test'), 'ineligible');
  }
});

test('Adam gets one claim without reopening Catherine’s existing delivery', () => {
  const source = readFileSync(new URL('../../deploy/pb_hooks/review-push.js', import.meta.url), 'utf8');
  const module = {};
  const claims = new Map([['2026', 'accepted'], ['2026:adam', 'accepted']]);
  const sent = [];
  vm.runInNewContext(source, {
    module, Date: { parse: Date.parse, now: () => 0 }, console, toString: String, __hooks: '',
    $os: { getenv: () => 'test', cmd: () => ({
      output() { sent.push(this.env[0]); return 'accepted'; },
    }) },
  });
  function notify(name) {
    const app = {
      findRecordsByFilter: () => [{ get: field => field === 'user' ? name : 'key' }],
      db: () => ({ newQuery: sql => ({ bind: ({ edition, state }) => ({ execute() {
        if (sql.startsWith('INSERT') && claims.has(edition)) return { rowsAffected: () => 0 };
        claims.set(edition, state || 'pending');
        return { rowsAffected: () => 1 };
      } }) }) }),
    };
    return module.exports.deliver(app, name, 'https://fcm.googleapis.com/test', name);
  }
  assert.equal(notify('catherine'), 'claimed');
  assert.equal(notify('adam'), 'accepted');
  assert.equal(notify('adam'), 'claimed');
  assert.equal(claims.get('2026:adam:direct'), 'accepted');
  assert.deepEqual(sent, ['REVIEW_USER=adam']);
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
