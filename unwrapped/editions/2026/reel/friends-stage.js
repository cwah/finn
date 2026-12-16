// The invitation already has a frame. Give the standalone phone preview the
// same viewport so rotating the phone never reflows or restarts a scene.
const touch = matchMedia("(pointer: coarse)").matches;
function blockZoom(doc) {
  const prevent = event => event.preventDefault();
  for (const type of ["gesturestart", "gesturechange", "dblclick"]) {
    doc.addEventListener(type, prevent, { passive: false });
  }
  doc.addEventListener("touchmove", event => {
    if (event.touches.length > 1) prevent(event);
  }, { passive: false });
}

function keepPortrait(frame) {
  const doc = frame.ownerDocument;
  const host = doc.defaultView;
  const orientation = host.screen.orientation;
  const stage = frame.parentElement;
  const style = frame.ownerDocument.createElement("style");
  style.textContent = `
    .friends-stage {
      position: fixed; inset: 0; overflow: hidden; background: black;
      display: flex; align-items: center; justify-content: center;
      container-type: size; touch-action: pan-x pan-y;
      height: 100dvh;
    }
    .friends-insets {
      position: absolute; visibility: hidden; pointer-events: none;
      padding: env(safe-area-inset-top) env(safe-area-inset-right)
               env(safe-area-inset-bottom) env(safe-area-inset-left);
    }
    .friends-stage iframe {
      display: block; position: static; flex: none; width: 100%; height: 100%; border: none;
    }
    @container (orientation: landscape) {
      .friends-stage iframe { width: 100cqh; height: 100cqw; transform: rotate(-90deg); }
      .friends-stage.turn-right iframe { transform: rotate(90deg); }
    }`;
  // Safe-area values are often zero inside srcdoc. Measure them on the host
  // and move only the controls inward, keeping the artwork full bleed.
  const insets = doc.createElement("div");
  insets.className = "friends-insets";
  stage.append(style, insets);
  stage.classList.add("friends-stage");
  function syncInsets() {
    const pads = host.getComputedStyle(insets);
    const sideways = stage.clientWidth > stage.clientHeight;
    const right = stage.classList.contains("turn-right");
    const top = right ? pads.paddingRight : pads.paddingLeft;
    const bottom = right ? pads.paddingLeft : pads.paddingRight;
    document.documentElement.style.setProperty("--safe-top", sideways ? top : pads.paddingTop);
    document.documentElement.style.setProperty("--safe-bottom", sideways ? bottom : pads.paddingBottom);
  }
  const observer = new ResizeObserver(syncInsets);
  observer.observe(insets, { box: "border-box" });
  observer.observe(stage);
  function updateAngle() {
    const angle = host.orientation ?? orientation?.angle;
    stage.classList.toggle("turn-right", angle === -90 || angle === 270);
    syncInsets();
  }
  updateAngle();
  orientation?.addEventListener("change", updateAngle);
  host.addEventListener("orientationchange", updateAngle);
  async function lockPortrait() {
    try { await orientation?.lock?.("portrait-primary"); } catch { /* CSS handles rotation. */ }
  }
  lockPortrait();
  document.addEventListener("reel:unwrap", async () => {
    if (doc.fullscreenElement || doc.webkitFullscreenElement) return;
    try {
      if (doc.fullscreenEnabled && stage.requestFullscreen) {
        await stage.requestFullscreen({ navigationUI: "hide" });
      } else if (doc.webkitFullscreenEnabled && stage.webkitRequestFullscreen) {
        await stage.webkitRequestFullscreen();
      } else return;
      // Android may only grant the orientation lock after entering fullscreen.
      lockPortrait();
    } catch {
      // A denied request must never interrupt the unwrap or autoplay.
    }
  });
  window.addEventListener("pagehide", event => {
    if (event.persisted) return;
    observer.disconnect();
    orientation?.removeEventListener("change", updateAngle);
    host.removeEventListener("orientationchange", updateAngle);
    try { orientation?.unlock?.(); } catch {}
  });
}

if (touch) blockZoom(document);
if (touch && window === window.top) {
  const frame = document.createElement("iframe");
  frame.title = document.title;
  frame.allow = "autoplay; web-share";
  frame.initialScene = location.hash.slice(1);
  frame.rememberScene = id => history.replaceState(null, "", "#" + id);
  // Keep the large approved payload out of the serialized copy of the page.
  const payload = document.querySelector("#friends");
  payload.remove();
  frame.payload = payload.textContent;
  frame.srcdoc = "<!doctype html>" + document.documentElement.outerHTML;
  const stage = document.createElement("div");
  stage.append(frame);
  document.body.replaceChildren(stage);
} else {
  if (touch && window.frameElement) {
    if (!window.frameElement.payload) blockZoom(window.frameElement.ownerDocument);
    keepPortrait(window.frameElement);
  }
  await import("/reel.js");
}
