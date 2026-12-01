// What the new-sign-in email says.
//
//   npm test
//
// The module lives in deploy/pb_hooks/ because PocketBase's JSVM runs it. Required through
// createRequire, like notify-rule.js, so the thing tested is the thing that ships.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const {
  parseAlertInfo, describeDevice, isPrivateIp, placeFromLookup, formatWhen, buildAlert,
} = createRequire(import.meta.url)('../../deploy/pb_hooks/login-alert.js');

const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const INFO = `2026-11-30 04:14:01.123Z - 203.0.113.7 ${PIXEL}`;
const SAN_JOSE = { success: true, city: 'San Jose', region: 'California', country: 'United States',
  timezone: { id: 'America/Los_Angeles', abbr: 'PST', offset: -28800 } };

// ── Reading PocketBase's string ───────────────────────────────────
test('the info string splits into time, IP and browser', () => {
  const p = parseAlertInfo(INFO);
  assert.equal(p.when.toISOString(), '2026-11-30T04:14:01.123Z');
  assert.equal(p.ip, '203.0.113.7');
  assert.equal(p.userAgent, PIXEL);
});

test('an IPv6 address is not mistaken for the browser', () => {
  const p = parseAlertInfo('2026-11-30 04:14:01.123Z - 2001:db8::1 curl/8.4.0');
  assert.equal(p.ip, '2001:db8::1');
  assert.equal(p.userAgent, 'curl/8.4.0');
});

test('a string in some other shape gives nulls, not a throw', () => {
  assert.deepEqual(parseAlertInfo('nonsense'), { when: null, ip: null, userAgent: null });
  assert.deepEqual(parseAlertInfo(undefined), { when: null, ip: null, userAgent: null });
});

// ── Devices in words ──────────────────────────────────────────────
test('common phones and computers are named plainly', () => {
  assert.equal(describeDevice(PIXEL), 'Chrome on an Android phone');
  assert.equal(describeDevice(IPHONE), 'Safari on an iPhone');
  assert.equal(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0 Mobile/15E148 Safari/604.1'),
    'Chrome on an iPhone');
  assert.equal(describeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'),
    'Chrome on a Mac');
  assert.equal(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0'),
    'Edge on a Windows computer');
  assert.equal(describeDevice('Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0'),
    'Firefox on a Linux computer');
  assert.equal(describeDevice('Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'),
    'Samsung Internet on an Android phone');
});

test('a script signing in is called a program, not a browser', () => {
  assert.equal(describeDevice('node'), 'a program (node)');
  assert.equal(describeDevice('curl/8.4.0'), 'a program (curl)');
});

test('nothing to go on still reads as a sentence', () => {
  assert.equal(describeDevice(null), 'an unknown device');
  assert.equal(describeDevice('SomethingElse/1.0'), 'an unrecognised browser');
});

// ── Which addresses are worth looking up ──────────────────────────
test('private and local addresses are not sent for lookup', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.17.0.1', '192.168.1.5', '169.254.1.1',
    '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '', null]) {
    assert.equal(isPrivateIp(ip), true, String(ip));
  }
  for (const ip of ['203.0.113.7', '8.8.8.8', '172.32.0.1', '2001:db8::1']) {
    assert.equal(isPrivateIp(ip), false, ip);
  }
});

// ── The place and the clock ───────────────────────────────────────
test('a lookup becomes a label and an offset', () => {
  assert.deepEqual(placeFromLookup(SAN_JOSE),
    { label: 'San Jose, California, United States', offset: -28800, abbr: 'PST' });
  assert.equal(placeFromLookup({ success: false, message: 'reserved range' }), null);
  assert.equal(placeFromLookup(null), null);
});

test('a city-state is not named twice', () => {
  assert.equal(placeFromLookup({ success: true, city: 'Singapore', region: 'Singapore', country: 'Singapore' }).label,
    'Singapore');
});

test('the time is shown on the clock of where the sign-in came from', () => {
  const when = new Date('2026-11-30T04:14:01Z');
  // 04:14 UTC is 8:14 pm the previous evening in California.
  assert.equal(formatWhen(when, -28800, 'PST'), 'Sunday 29 November 2026, 8:14 pm PST');
  assert.equal(formatWhen(when, 19800, null), 'Monday 30 November 2026, 9:44 am UTC+5:30');
  assert.equal(formatWhen(when, null, null), 'Monday 30 November 2026, 4:14 am UTC');
  assert.equal(formatWhen(new Date('2026-11-30T12:05:00Z'), 0, null), 'Monday 30 November 2026, 12:05 pm UTC+0');
});

// ── The email ─────────────────────────────────────────────────────
test('the email names the account, device, place and time', () => {
  const m = buildAlert({ username: 'cat', name: '', info: INFO, place: placeFromLookup(SAN_JOSE),
    appUrl: 'https://finnbook.example/' });
  assert.equal(m.subject, 'New Finnbook sign-in: Chrome on an Android phone, near San Jose');
  for (const s of ['cat', 'Chrome on an Android phone', 'Around San Jose, California, United States',
    'Sunday 29 November 2026, 8:14 pm PST', '203.0.113.7']) {
    assert.ok(m.html.includes(s), `html missing ${s}`);
    assert.ok(m.text.includes(s), `text missing ${s}`);
  }
  assert.ok(m.html.includes('href="https://finnbook.example/"'));
});

test('with no place, the Where line goes and the time says UTC', () => {
  const m = buildAlert({ username: 'cat', info: INFO, place: null });
  assert.equal(m.subject, 'New Finnbook sign-in: Chrome on an Android phone');
  assert.ok(!m.html.includes('Where'));
  assert.ok(m.text.includes('Monday 30 November 2026, 4:14 am UTC'));
});

test('the browser string cannot inject markup', () => {
  const m = buildAlert({ username: 'cat', info: '2026-11-30 04:14:01Z - 203.0.113.7 <img src=x onerror=alert(1)>', place: null });
  assert.ok(!m.html.includes('<img'));
});
