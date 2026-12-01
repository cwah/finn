/// <reference path="../../scrapbook/pb_data/types.d.ts" />

// Replace PocketBase's "Login from a new location" email with one that says who, when,
// what device and roughly where. The words live in login-alert.js, which is tested; this
// file only gathers the inputs and does the one network call.
//
// Everything is required and declared INSIDE the handler: a hook callback runs in its own
// runtime and cannot see this file's top level (see the root CLAUDE.md).
//
// THE PLACE LOOKUP sends the sign-in's IP address — and nothing else — to ipwho.is over
// HTTPS: free, keyless, and it returns the place's time zone, so the time can be shown on
// the reader's own clock. It is skipped for private addresses and given four seconds;
// any failure just leaves the "Where" line out. The alert is sent synchronously during
// sign-in, so that timeout is also the most a sign-in can be slowed by.
//
// If every alert arrives with no "Where" and a 10.x IP, PocketBase is seeing Render's
// proxy rather than the visitor: Settings → Application → "User IP proxy headers" needs
// X-Forwarded-For. That also affects PocketBase's rate limiter, which keys on the same IP.

onMailerRecordAuthAlertSend((e) => {
  try {
    const alert = require(`${__hooks}/login-alert.js`);
    const info = String((e.meta && e.meta.info) || '');
    const ip = alert.parseAlertInfo(info).ip;

    let place = null;
    if (ip && !alert.isPrivateIp(ip)) {
      try {
        const res = $http.send({
          url: `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city,region,country,timezone`,
          method: 'GET',
          timeout: 4,
        });
        if (res.statusCode === 200) place = alert.placeFromLookup(res.json);
      } catch (err) {
        console.log('[login-alert] place lookup failed:', err);
      }
    }

    const msg = alert.buildAlert({
      username: e.record.getString('username'),
      name: e.record.getString('name'),
      info,
      place,
      appUrl: e.app.settings().meta.appURL,
    });
    e.message.subject = msg.subject;
    e.message.html = msg.html;
    e.message.text = msg.text;
  } catch (err) {
    // PocketBase's own email still goes out. A plainer alert beats no alert.
    console.log('[login-alert] falling back to the default email:', err);
  }
  e.next();
}, 'users');
