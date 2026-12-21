import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const page = readFileSync(new URL("./pb_hooks/friends.html", import.meta.url), "utf8");
const observer = readFileSync(new URL("../scrapbook/js/fann-playback.js", import.meta.url), "utf8");
const script = page.replace("/* shared Fann observer */", observer.replace("export function", "function")).split('<script type="module">')[1].split("</script>")[0];
const invite = "a".repeat(64);
const session = "11111111-1111-4111-8111-111111111111";

function tab(blocked = false, respond) {
  const timers = new Map();
  const retry = {}, main = {}, message = {};
  const storage = new Map();
  const history = { replaceState(state) { this.state = state; } };
  const requests = [];
  const reports = [];
  const listeners = {};
  const frame = { isConnected: true };
  const doc = {
    createElement: tag => tag === "iframe" ? frame : { append() {}, remove() {} },
    body: { append() {} },
    addEventListener(name, fn) { listeners[name] = fn; },
  };
  async function open(hash = "", status = 200) {
    doc.querySelector = selector => ({ button: retry, main, p: message })[selector];
    await runInNewContext(script, {
      location: { hash, pathname: "/unwrapped/2026/invite/" }, history,
      window: { crypto: { randomUUID: () => session }, addEventListener() {} },
      get sessionStorage() {
        if (blocked) throw new Error("Storage blocked");
        return {
          getItem: key => storage.get(key),
          setItem: (key, value) => storage.set(key, value),
          removeItem: key => storage.delete(key),
        };
      },
      document: doc,
      async fetch(url, options) {
        if (url.endsWith("/progress")) {
          assert.equal(options.headers["X-Finn-Invite"], invite);
          reports.push(JSON.parse(options.body));
          throw new Error("Offline");
        }
        requests.push(options.headers["X-Finn-Invite"]);
        if (respond) return respond(options);
        return { status, ok: status === 200, text: async () => "reel" };
      },
      AbortController, TextDecoder, setInterval() {}, clearInterval() {},
      setTimeout(fn, delay) { timers.set(delay, fn); return delay; },
      clearTimeout(id) { timers.delete(id); },
    });
    return message.textContent;
  }
  return { open, requests, history, storage, doc, frame, reports, listeners, timers, retry, message };
}

test("refresh rechecks the invitation and clears it after revocation or expiry", async () => {
  const { open, requests, storage } = tab();
  await open("#" + invite);
  await open();
  assert.match(await open("", 404), /no longer available/);
  assert.equal(storage.size, 0);
  assert.match(await open(), /original invitation/);
  assert.deepEqual(requests, [invite, invite, invite]);
});

test("a bare URL or invalid replacement never opens an earlier invitation", async () => {
  const { open, requests, history } = tab();
  await open("#" + invite);
  history.state = null;
  assert.match(await open(), /original invitation/);
  await open("#" + "b".repeat(64), 404);
  assert.match(await open(), /original invitation/);
  assert.deepEqual(requests, [invite, "b".repeat(64)]);
});

test("a full link works even when session storage is blocked", async () => {
  const { open, requests } = tab(true);
  assert.match(await open("#" + invite), /Starting the reel/);
  assert.match(await open(), /original invitation/);
  assert.deepEqual(requests, [invite]);
});

test("only visible scene entries and validated returns report activity", async () => {
  const { open, frame, doc, listeners, reports } = tab();
  await open("#" + invite);
  assert.deepEqual(reports, []);
  const scenes = ["hello", "unwrap", "finnale"].map(id => ({
    id, classList: { contains: name => name === "active" && id === "finnale" },
  }));
  const controls = {};
  frame.contentDocument = {
    getElementById: () => null,
    querySelectorAll: () => scenes,
    addEventListener(name, fn) { controls[name] = fn; },
  };
  doc.hidden = true;
  frame.rememberScene("finnale");
  assert.deepEqual(reports, []);
  doc.hidden = false;
  listeners.visibilitychange();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(reports, [{ session, action: "open", scene: "finnale", position: 3, total: 3 }]);
  frame.rememberScene("finnale");
  assert.equal(reports[1].action, "scene-enter");
  controls.click({ target: { closest: selector => selector.includes(".photo-answer") } });
  assert.deepEqual(reports[2], { session, action: "quiz", scene: "finnale", position: 3, total: 3 });
});

test("a media error during sound setup stays on the opening scene without playback fields", async () => {
  const { open, frame, reports } = tab();
  await open("#" + invite);
  const hello = { id: "hello", classList: { contains: name => name === "active" } };
  const panel = new EventTarget();
  const video = Object.assign(new EventTarget(), { hasAttribute: () => false, error: { code: 4 } });
  frame.contentDocument = Object.assign(new EventTarget(), {
    defaultView: new EventTarget(),
    querySelector: () => hello,
    querySelectorAll: () => [hello],
    getElementById: () => ({ querySelector: selector => selector === "video" ? video : panel }),
  });
  frame.rememberScene("hello");
  video.dispatchEvent(new Event("error"));
  assert.deepEqual(reports.at(-1), {
    session, browserError: "MediaError 4", action: "fann-error-prime-unsupported", scene: "hello", position: 1, total: 1,
  });
});

test("a stalled transfer can retry from the original invitation without storage", async () => {
  let attempts = 0;
  const html = '<head><script type="application/json" id="friends">{"name":"Finn’s"}</script></head>';
  const { open, frame, retry, timers, requests } = tab(true, ({ signal }) => {
    if (++attempts === 1) {
      return new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
    }
    return new Response(html, { headers: { "X-Reel-Bytes": String(Buffer.byteLength(html)) } });
  });
  const stalled = open("#" + invite);
  timers.get(30000)();
  assert.match(await stalled, /stalled/);
  assert.equal(retry.hidden, false);
  await retry.onclick();
  assert.deepEqual(requests, [invite, invite]);
  assert.equal(frame.payload, '{"name":"Finn’s"}');
  assert.equal(frame.srcdoc, "<head></head>");
  assert.equal(retry.hidden, true);
  timers.get(25000)();
  assert.equal(retry.hidden, false);
});

test("incomplete responses never mount a broken frame", async () => {
  const { open, frame, retry } = tab(false, () => new Response("incomplete", {
    headers: { "X-Reel-Bytes": "2000" },
  }));
  assert.match(await open("#" + invite), /couldn’t load/);
  assert.equal(frame.srcdoc, undefined);
  assert.equal(retry.hidden, false);
});
