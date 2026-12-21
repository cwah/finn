import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observeFann } from '../js/fann-playback.js';
import { messageSummary } from '../js/invitations.js';

function player() {
  const doc = new EventTarget();
  const panel = new EventTarget();
  const video = new EventTarget();
  const samples = [];
  const ranges = [];
  let active = false;
  doc.defaultView = new EventTarget();
  doc.getElementById = id => id === 'fann-message' && {
    classList: { contains: () => active },
    querySelector: selector => selector === 'video' ? video : panel,
  };
  video.hasAttribute = name => name === 'src' && !!video.src;
  video.duration = 36;
  video.played = {
    get length() { return ranges.length; },
    start: i => ranges[i][0], end: i => ranges[i][1],
  };
  observeFann(doc, event => samples.push(event));
  return { doc, video, panel, ranges, samples, enter() {
    active = true;
    video.src = video.currentSrc = 'blob:private';
  } };
}

test('only actual Fann playback counts, with distinct ranges and an exit checkpoint', () => {
  const { video, samples, enter, ranges, panel } = player();
  video.dispatchEvent(new Event('playing'));
  enter();
  video.dispatchEvent(new Event('play'));
  assert.deepEqual(samples, []);
  video.dispatchEvent(new Event('playing'));
  ranges.push([0, 4]);
  video.dispatchEvent(new Event('timeupdate'));
  assert.equal(samples.length, 1);
  ranges.push([30, 32]);
  video.dispatchEvent(new Event('timeupdate'));
  assert.deepEqual(samples[1], { action: 'fann-progress', videoMs: 32000, videoPlayedMs: 6000, videoDurationMs: 36000 });
  ranges[1][1] = 33;
  panel.dispatchEvent(new Event('reel:leave'));
  video.dispatchEvent(new Event('pause'));
  assert.equal(samples.length, 3);
  assert.equal(samples[2].videoPlayedMs, 7000);
});

test('a block, media failure, retry and recovery stay distinguishable', () => {
  const { video, samples, enter, ranges, panel } = player();
  enter();
  panel.dispatchEvent(new Event('reel:blocked'));
  video.error = { code: 3, message: 'Decoder failed at blob:https://private/file' };
  video.dispatchEvent(new Event('error'));
  panel.dispatchEvent(new Event('fann:retry'));
  video.dispatchEvent(new Event('playing'));
  ranges.push([30, 36]);
  video.dispatchEvent(new Event('ended'));
  assert.deepEqual(samples.map(s => s.action), ['fann-blocked', 'fann-error-decode', 'fann-retry', 'fann-playing', 'fann-ended']);
  assert.equal(samples[1].browserError, 'MediaError 3 — Decoder failed at [URL]');
  assert.deepEqual(messageSummary({ ...samples.at(-1), started: 1, ended: 1, retries: 1, errors: 'decode' }),
    ['Fann message · Reached end', 'Played 6s of 36s · Furthest 36s', 'Video error · decode', 'Alternate source tried']);
});

test('source-less media errors belong to the current scene and never imply a message visit', () => {
  const { doc, video, samples } = player();
  doc.querySelector = selector => selector === '.track section.scene.active' && { id: 'hello' };
  for (const code of [1, 2, 3, 4, 99]) {
    video.error = { code, message: 'Bad source' };
    video.dispatchEvent(new Event('error'));
  }
  assert.deepEqual(samples, ['aborted', 'network', 'decode', 'unsupported', 'unknown'].map((reason, i) =>
    ({ action: 'fann-error-prime-' + reason, scene: 'hello', browserError: 'MediaError ' + [1, 2, 3, 4, 99][i] + ' — Bad source' })));
  assert.match(messageSummary({ errors: 'prime-unsupported' })[1], /before source assignment · unsupported/);
});

test('a missing source and a prolonged wait do not imply playback', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { video, samples, enter, panel } = player();
  enter();
  panel.dispatchEvent(new Event('fann:missing'));
  video.dispatchEvent(new Event('waiting'));
  video.readyState = 1;
  t.mock.timers.tick(8000);
  assert.deepEqual(samples.map(s => s.action), ['fann-error-missing', 'fann-stalled']);
  assert.match(messageSummary({ errors: 'missing' })[0], /No playback confirmed/);
});

test('a ready video can freeze after foregrounding without firing waiting', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { doc, video, samples, enter } = player();
  enter();
  assert.match(messageSummary({ started: 1, videoPlayedMs: 0 })[0], /No progress confirmed/);
  video.currentTime = 10;
  video.readyState = 4;
  video.dispatchEvent(new Event('playing'));
  video.currentTime = 12;
  t.mock.timers.tick(8000);
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(10000);
  assert.equal(samples.length, 1);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  video.dispatchEvent(new Event('playing'));
  t.mock.timers.tick(18000);
  assert.deepEqual(samples.map(s => s.action), ['fann-playing', 'fann-playing', 'fann-stalled']);
});

test('play and load failures carry only bounded, scrubbed diagnostics', () => {
  const { samples, enter, panel } = player();
  enter();
  const emit = (type, detail) => panel.dispatchEvent(Object.assign(new Event(type), { detail }));
  emit('reel:blocked', 'source');
  emit('reel:blocked', { name: 'NotAllowedError', message: 'Gesture required\n' + 'a'.repeat(64) });
  emit('fann:missing', new TypeError('Failed to load data:video/mp4;base64,private ' + 'more '.repeat(200)));
  assert.equal(samples.length, 2);
  assert.equal(samples[0].browserError, 'NotAllowedError — Gesture required [redacted]');
  assert.match(samples[1].browserError, /^TypeError — Failed to load \[URL\] more/);
  assert.equal(samples[1].browserError.length, 500);
});
