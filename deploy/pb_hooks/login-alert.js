// What the "new sign-in" email says.
//
// PocketBase sends an auth alert whenever an account signs in from an IP + browser pair it
// has not seen before, and its own template says only "a new location" followed by one raw
// string: "2026-11-30 20:14:01.123Z - 203.0.113.7 Mozilla/5.0 (Linux; Android 14; …)".
// That tells nobody anything they can act on. This turns it into who, when, what device
// and roughly where, in words.
//
// A plain CommonJS module, like notify-rule.js, so the same file runs in PocketBase's JSVM
// (login-alert.pb.js requires it) and under node's test runner. One copy, two runtimes.
//
// The hook does the one impure thing — the place lookup — and hands the result in here.

/**
 * Pull apart PocketBase's `meta.info`. The format comes from apis/record_helpers.go:
 * `fmt.Sprintf("%s - %s %s", now, ip, userAgent)`, with the agent cut at 200 characters.
 * Anything that does not fit yields nulls rather than a throw: a missing detail is a
 * shorter email, never a missing one.
 */
function parseAlertInfo(info) {
  const out = { when: null, ip: null, userAgent: null };
  if (typeof info !== 'string') return out;
  const sep = info.indexOf(' - ');
  if (sep < 0) return out;

  const when = new Date(info.slice(0, sep).trim().replace(' ', 'T'));
  if (!isNaN(when.getTime())) out.when = when;

  const rest = info.slice(sep + 3).trim();
  const space = rest.indexOf(' ');
  out.ip = (space < 0 ? rest : rest.slice(0, space)) || null;
  out.userAgent = space < 0 ? null : rest.slice(space + 1).trim() || null;
  return out;
}

/**
 * "Chrome on an Android phone". Order matters throughout: every Chromium browser also says
 * "Chrome", Chrome also says "Safari", and an Android UA also says "Linux".
 */
function describeDevice(ua) {
  if (!ua) return 'an unknown device';

  // Not a browser: the Telegram bot and anything scripted sign in too, and saying so is
  // the most useful thing this email can tell its reader about them.
  const tool = /^(curl|wget|node|undici|python-requests|python-urllib|go-http-client|axios|okhttp|postmanruntime)\b/i.exec(ua);
  if (tool) return `a program (${tool[1]})`;

  let browser = null;
  if (/\bEdg(e|A|iOS)?\//.test(ua)) browser = 'Edge';
  else if (/\bSamsungBrowser\//.test(ua)) browser = 'Samsung Internet';
  else if (/\b(OPR|Opera)\//.test(ua)) browser = 'Opera';
  else if (/\b(Firefox|FxiOS)\//.test(ua)) browser = 'Firefox';
  else if (/\b(Chrome|CriOS|Chromium)\//.test(ua)) browser = 'Chrome';
  else if (/\bSafari\//.test(ua) && /\bVersion\//.test(ua)) browser = 'Safari';

  let device = null;
  if (/\biPhone\b/.test(ua)) device = 'an iPhone';
  else if (/\biPad\b/.test(ua)) device = 'an iPad';
  else if (/\bAndroid\b/.test(ua)) device = /\bMobile\b/.test(ua) ? 'an Android phone' : 'an Android tablet';
  else if (/\bCrOS\b/.test(ua)) device = 'a Chromebook';
  // An iPad on iPadOS 13+ claims to be a Mac. There is no telling them apart from here.
  else if (/\bMacintosh\b|\bMac OS X\b/.test(ua)) device = 'a Mac';
  else if (/\bWindows\b/.test(ua)) device = 'a Windows computer';
  else if (/\bLinux\b/.test(ua)) device = 'a Linux computer';

  if (browser && device) return `${browser} on ${device}`;
  if (device) return device;
  if (browser) return browser;
  return 'an unrecognised browser';
}

/**
 * True for addresses a geolocation service cannot place: loopback, private ranges, link-
 * local, and the IPv6 equivalents. Locally that is every sign-in; in production it means
 * PocketBase is seeing the proxy's address rather than the visitor's (see login-alert.pb.js).
 */
function isPrivateIp(ip) {
  if (!ip) return true;
  const v = ip.toLowerCase().replace(/^::ffff:/, '');
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(v);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return a === 10 || a === 127 || a === 0
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168)
      || (a === 169 && b === 254)
      || (a === 100 && b >= 64 && b <= 127); // carrier-grade NAT
  }
  return v === '::1' || v === '::' || /^f[cd]/.test(v) || /^fe[89ab]/.test(v);
}

/**
 * What ipwho.is said, reduced to what the email uses. Null when it said nothing usable.
 * `offset` is seconds east of UTC at the place, DST included, which is all the formatting
 * below needs — the JSVM has no reliable Intl time zone support to lean on instead.
 */
function placeFromLookup(json) {
  if (!json || json.success !== true) return null;
  const parts = [json.city, json.region, json.country]
    .filter((p, i, all) => p && all.indexOf(p) === i);
  const tz = json.timezone || {};
  return {
    label: parts.length ? parts.join(', ') : null,
    offset: typeof tz.offset === 'number' ? tz.offset : null,
    abbr: tz.abbr || null,
  };
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];

/**
 * "Monday 30 November 2026, 8:14 pm PST". In the time zone of where the sign-in came from
 * when that is known — the reader is usually the person who signed in, so it is their own
 * clock — and plainly marked UTC when it is not.
 */
function formatWhen(when, offset, abbr) {
  if (!(when instanceof Date) || isNaN(when.getTime())) return null;
  const known = typeof offset === 'number';
  const t = new Date(when.getTime() + (known ? offset : 0) * 1000);
  const h = t.getUTCHours();
  const clock = `${h % 12 || 12}:${String(t.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  let zone = 'UTC';
  if (known && abbr) zone = abbr;
  else if (known) {
    const sign = offset < 0 ? '−' : '+';
    const mins = Math.abs(offset) / 60;
    zone = `UTC${sign}${Math.floor(mins / 60)}${mins % 60 ? ':' + String(mins % 60).padStart(2, '0') : ''}`;
  }
  return `${DAYS[t.getUTCDay()]} ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}, ${clock} ${zone}`;
}

/** The user agent is whatever the client chose to send, so everything is escaped. */
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

/**
 * The finished email.
 *
 * @param {object} a
 * @param {string} a.username   the account that signed in
 * @param {string} [a.name]     what to call them, when the account has a name
 * @param {string} a.info       PocketBase's meta.info, verbatim
 * @param {object|null} a.place placeFromLookup's result, or null
 * @param {string} [a.appUrl]   the site, for the link at the bottom
 * @returns {{subject: string, html: string, text: string}}
 */
function buildAlert({ username, name, info, place, appUrl }) {
  const parsed = parseAlertInfo(info);
  const device = describeDevice(parsed.userAgent);
  const when = formatWhen(parsed.when, place?.offset, place?.abbr);
  const where = place?.label || null;
  const who = name || username || 'there';

  const subject = `New Finnbook sign-in: ${device}${where ? `, near ${place.label.split(', ')[0]}` : ''}`;

  // [label, value, note] — a row is left out entirely when its value is unknown.
  const rows = [
    ['Account', username || null],
    ['When', when],
    ['Device', device],
    ['Where', where ? `Around ${where}` : null,
      'Worked out from the network, so it can be a city or more out — further on mobile data.'],
    ['IP address', parsed.ip],
  ].filter((r) => r[1]);

  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.5;color:#2e3a30;max-width:520px">
<p>Hi ${escapeHtml(who)},</p>
<p>Your Finnbook account was just signed in to from a device or network it hasn't seen before.</p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0">
${rows.map(([label, value, note]) => `<tr><td style="padding:4px 16px 4px 0;vertical-align:top;color:#6b776d;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:4px 0;vertical-align:top"><strong>${escapeHtml(value)}</strong>${note ? `<br><span style="font-size:13px;color:#6b776d">${escapeHtml(note)}</span>` : ''}</td></tr>`).join('\n')}
</table>
<p><strong>If this was you</strong> — a new phone, a different wifi, mobile data — there's nothing to do.</p>
<p><strong>If it wasn't</strong>, ask whoever runs Finnbook to change your password straight away. Changing it signs out every other device.</p>
${appUrl ? `<p style="font-size:13px;color:#6b776d"><a href="${escapeHtml(appUrl)}" style="color:#6b776d">${escapeHtml(appUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></p>` : ''}
</div>`;

  const text = [
    `Hi ${who},`,
    '',
    "Your Finnbook account was just signed in to from a device or network it hasn't seen before.",
    '',
    ...rows.map(([label, value, note]) => `${label}: ${value}${note ? `\n  (${note})` : ''}`),
    '',
    "If this was you — a new phone, a different wifi, mobile data — there's nothing to do.",
    "If it wasn't, ask whoever runs Finnbook to change your password straight away. Changing it signs out every other device.",
    ...(appUrl ? ['', appUrl] : []),
  ].join('\n');

  return { subject, html, text };
}

module.exports = {
  parseAlertInfo, describeDevice, isPrivateIp, placeFromLookup, formatWhen, escapeHtml, buildAlert,
};
