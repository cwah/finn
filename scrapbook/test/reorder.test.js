// Dragging a thumbnail along the compose strip.
//
//   npm test
//
// The order of `pending` IS the order saved — index 0 leads the post — so the only thing
// to get right is where a drop lands, and that nothing is lost on the way.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropIndex, shifts, moveItem } from '../js/reorder.js';

// Four 76px thumbs, 8px apart, as the strip lays them out: centres 38, 122, 206, 290.
const centres = [38, 122, 206, 290];

test('a thumb that has not moved past a neighbour stays where it was', () => {
  assert.equal(dropIndex(centres, 1, 122), 1);
  assert.equal(dropIndex(centres, 1, 150), 1);
  assert.equal(dropIndex(centres, 1, 100), 1);
});

test('crossing a neighbour\'s centre takes its place', () => {
  assert.equal(dropIndex(centres, 1, 207), 2);
  assert.equal(dropIndex(centres, 1, 37), 0);
  assert.equal(dropIndex(centres, 0, 1000), 3);
  assert.equal(dropIndex(centres, 3, -50), 0);
});

test('the others step aside towards the slot being vacated', () => {
  assert.deepEqual(shifts(4, 0, 2), [0, -1, -1, 0]);
  assert.deepEqual(shifts(4, 3, 1), [0, 1, 1, 0]);
  assert.deepEqual(shifts(4, 2, 2), [0, 0, 0, 0]);
});

test('moving an item keeps every item and returns a copy', () => {
  const list = ['a', 'b', 'c', 'd'];
  assert.deepEqual(moveItem(list, 3, 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(moveItem(list, 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(list, ['a', 'b', 'c', 'd']);
});

test('a nonsense move leaves the order alone rather than dropping a photo', () => {
  const list = ['a', 'b'];
  assert.deepEqual(moveItem(list, 5, 0), ['a', 'b']);
  assert.deepEqual(moveItem(list, 0, -1), ['a', 'b']);
  assert.deepEqual(moveItem(list, 1, 1), ['a', 'b']);
});

test('dropping where the drag says produces the order the strip showed', () => {
  // Lift the last of four and hold it just left of the second's centre: the strip shows
  // it in slot 1, and that must be the order saved.
  const to = dropIndex(centres, 3, 110);
  assert.equal(to, 1);
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 3, to), ['a', 'd', 'b', 'c']);
});
