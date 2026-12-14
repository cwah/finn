import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { insertionIndex } from '../js/sync.js';

test('the private review requires the exact users account, including on a direct request', () => {
  let handler;
  const hook = readFileSync(new URL('../../deploy/pb_hooks/review.pb.js', import.meta.url), 'utf8');
  vm.runInNewContext(hook, {
    routerAdd(method, route, fn) {
      assert.equal(method, 'GET');
      assert.equal(route, '/api/finnbook/review/2026');
      handler = fn;
    },
    NotFoundError: class extends Error {},
    $os: { dirFS: path => path },
    __hooks: '/pb/pb_hooks',
  });
  const request = (name, username) => handler({
    auth: name && { collection: () => ({ name }), get: field => field === 'username' ? username : 'catherine' },
    response: { header: () => ({ set: (k, v) => assert.deepEqual([k, v], ['Cache-Control', 'private, no-store']) }) },
    fileFS: (_, filename) => filename,
  });
  assert.throws(() => request(null));
  for (const username of ['other', 'Catherine', 'catherine2', 'Vardhan', 'vardhan2', '', undefined]) {
    assert.throws(() => request('users', username));
  }
  assert.throws(() => request('_superusers', 'catherine'));
  assert.equal(request('users', 'vardhan'), 'review.html');
  assert.equal(request('users', 'adam'), 'review.html');
  assert.throws(() => request('users', 'Adam'));
  assert.equal(request('users', 'catherine'), 'review.html');
});

test('new memories respect a pin and the released card sorts by date and time', () => {
  assert.equal(insertionIndex([null, '2026-12-12'], '2026-12-14'), 1);
  assert.equal(insertionIndex(['2026-12-14', '2026-12-13', '2026-12-13'], '2026-12-13',
    ['', '2026-12-13 23:00:00.000Z', '2026-12-13 18:00:00.000Z'], '2026-12-13 21:30:00.000Z'), 2);
});

test('only allowlisted accounts can request files in the active, verified edition', () => {
  let handler;
  const hook = readFileSync(new URL('../../deploy/pb_hooks/review-content.pb.js', import.meta.url), 'utf8');
  const revision = 'a'.repeat(64);
  let active = revision;
  class NotFoundError extends Error {}
  vm.runInNewContext(hook, {
    routerAdd(method, route, fn) {
      assert.equal(method, 'GET');
      assert.equal(route, '/api/finnbook/review/2026/content/{name}');
      handler = fn;
    },
    NotFoundError, toString: String,
    $os: {
      readFile: () => active + ' sample\n',
      readDir: () => ['stats.json', 'opening.mp3', 'SHA256SUMS'].map(name =>
        ({ isDir: () => false, name: () => name })),
      dirFS: path => path,
    },
  });
  const read = (username, name, version = revision) => handler({
    auth: username && { collection: () => ({ name: 'users' }), get: () => username },
    app: { dataDir: () => '/pb/pb_data' },
    request: { pathValue: () => name, url: { query: () => ({ get: () => version }) } },
    response: { header: () => ({ set: (k, v) => {
      if (k === 'Cache-Control') assert.equal(v, 'private, no-store');
    } }) },
    fileFS: (path, file) => path + '/' + file,
    json: (_, data) => data,
  });
  for (const name of ['status', 'stats.json', 'opening.mp3', 'fann-message.mp4', 'fann-message.vtt']) {
    for (const user of [null, 'other', 'Catherine']) assert.throws(() => read(user, name), NotFoundError);
  }
  assert.equal(read('vardhan', 'stats.json'), '/pb/pb_data/unwrapped/2026/releases/' + revision + '/stats.json');
  assert.equal(read('adam', 'stats.json'), '/pb/pb_data/unwrapped/2026/releases/' + revision + '/stats.json');
  assert.deepEqual([...read('catherine', 'status').files], ['stats.json', 'opening.mp3']);
  assert.equal(read('catherine', 'opening.mp3'), '/pb/pb_data/unwrapped/2026/releases/' + revision + '/opening.mp3');
  for (const name of ['SHA256SUMS', 'active', '../data.db', 'raw.json']) {
    assert.throws(() => read('catherine', name), NotFoundError);
  }
  assert.throws(() => read('catherine', 'stats.json', 'b'.repeat(64)), NotFoundError);
  active = 'sample';
  assert.equal(read('catherine', 'status').release, 'sample');
  assert.throws(() => read('catherine', 'stats.json'), NotFoundError);
});
