import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const page = readFileSync(new URL("./pb_hooks/friends.html", import.meta.url), "utf8");
const script = page.split('<script type="module">')[1].split("</script>")[0];
const invite = "a".repeat(64);

function tab(blocked = false) {
  const storage = new Map();
  const history = { replaceState(state) { this.state = state; } };
  const requests = [];
  async function open(hash = "", status = 200) {
    const message = {};
    const node = { append() {}, remove() {} };
    await runInNewContext(script, {
      location: { hash, pathname: "/unwrapped/2026/invite/" }, history,
      window: { addEventListener() {} },
      get sessionStorage() {
        if (blocked) throw new Error("Storage blocked");
        return {
          getItem: key => storage.get(key),
          setItem: (key, value) => storage.set(key, value),
          removeItem: key => storage.delete(key),
        };
      },
      document: {
        createElement: () => node, querySelector: () => message,
        body: node, addEventListener() {},
      },
      async fetch(url, options) {
        requests.push(options.headers["X-Finn-Invite"]);
        return { status, ok: status === 200, text: async () => "reel" };
      },
      setInterval() {}, clearInterval() {},
    });
    return message.textContent;
  }
  return { open, requests, history, storage };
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
  assert.equal(await open("#" + invite), undefined);
  assert.match(await open(), /original invitation/);
  assert.deepEqual(requests, [invite]);
});
