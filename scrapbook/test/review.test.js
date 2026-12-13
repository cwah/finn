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
  for (const username of ['other', 'Catherine', 'catherine2', '', undefined]) {
    assert.throws(() => request('users', username));
  }
  assert.throws(() => request('_superusers', 'catherine'));
  assert.equal(request('users', 'catherine'), 'review.html');
});

test('new memories respect a pin and the released card sorts by date and time', () => {
  assert.equal(insertionIndex([null, '2026-12-12'], '2026-12-14'), 1);
  assert.equal(insertionIndex(['2026-12-14', '2026-12-13', '2026-12-13'], '2026-12-13',
    ['', '2026-12-13 23:00:00.000Z', '2026-12-13 18:00:00.000Z'], '2026-12-13 21:30:00.000Z'), 2);
});
