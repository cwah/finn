// Both authenticated and invitation players render the same message in an
// iframe. Observe the media itself, including playback via native iOS controls.
export function observeFann(doc, log) {
  const section = doc.getElementById('fann-message');
  const video = section?.querySelector('video');
  if (!video) return;
  const panel = section.querySelector('.fann-message');
  const active = () => section.classList.contains('active');
  const ms = seconds => Number.isFinite(seconds) ? Math.round(seconds * 1000) : 0;
  let checkpoint = 0;
  let playing = false;
  let stall;
  function diagnostic(error) {
    if (!error) return {};
    const name = error.name || (error.code ? 'MediaError' : 'Error');
    const code = name === 'MediaError' && error.code ? ' ' + error.code : '';
    const text = name + code + (error.message ? ' — ' + error.message : '');
    return { browserError: text
      .replace(/(?:blob:|https?:|file:|data:|\/)\S*/gi, '[URL]')
      .replace(/(?:bearer\s+|(?:token|secret|authorization|password)\s*[:=]\s*)\S+/gi, '[redacted]')
      .replace(/[a-z0-9_-]{32,}(?:\.[a-z0-9_-]+)*/gi, '[redacted]')
      .replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 500) };
  }
  function sample(action, interval = 0, error) {
    if (!active()) return;
    // played is a union of ranges. Seeking to the end doesn't fill the gap.
    const ranges = video.played;
    let seconds = 0;
    for (let i = 0; i < ranges.length; i++) seconds += ranges.end(i) - ranges.start(i);
    const videoPlayedMs = ms(seconds);
    if (interval && videoPlayedMs < checkpoint + interval) return;
    checkpoint = videoPlayedMs;
    log({ action, ...diagnostic(error), videoMs: ranges.length ? ms(ranges.end(ranges.length - 1)) : 0,
      videoPlayedMs, videoDurationMs: ms(video.duration) });
  }
  // WebKit can report playing with HAVE_ENOUGH_DATA while the timeline
  // is frozen after switching apps. Watch the clock, not just waiting.
  function watchClock() {
    clearTimeout(stall);
    if (!active() || doc.hidden || video.paused || video.ended || !video.src) return;
    const before = video.currentTime;
    stall = setTimeout(() => {
      if (!active() || doc.hidden || video.paused || video.ended) return;
      if (video.currentTime !== before) watchClock();
      else sample('fann-stalled');
    }, 8000);
  }
  function flush() {
    clearTimeout(stall);
    if (playing) sample('fann-progress', 1);
  }
  video.addEventListener('playing', () => {
    clearTimeout(stall);
    if (!active() || video.paused || !video.currentSrc) return;
    playing = true;
    watchClock();
    sample('fann-playing');
  });
  video.addEventListener('timeupdate', () => {
    if (playing) sample('fann-progress', 5000);
  });
  video.addEventListener('waiting', watchClock);
  panel.addEventListener('fann:frozen', () => {
    clearTimeout(stall);
    sample('fann-stalled');
  });
  video.addEventListener('pause', () => { flush(); playing = false; });
  video.addEventListener('ended', () => { clearTimeout(stall); sample('fann-ended'); });
  panel.addEventListener('reel:blocked', event => { if (event.detail !== 'source') sample('fann-blocked', 0, event.detail); });
  panel.addEventListener('reel:leave', () => { flush(); playing = false; });
  video.addEventListener('error', () => {
    clearTimeout(stall);
    playing = false;
    const reason = ['unknown', 'aborted', 'network', 'decode', 'unsupported'][video.error?.code] || 'unknown';
    // Sound can prime this element several chapters before the MP4 is set.
    // Attach that error to the current scene without inventing playback time.
    if (!video.hasAttribute('src')) {
      const scene = doc.querySelector('.track section.scene.active')?.id;
      if (scene) log({ scene, action: 'fann-error-prime-' + reason, ...diagnostic(video.error) });
      return;
    }
    sample('fann-error-' + reason, 0, video.error);
  }, true);
  panel.addEventListener('fann:missing', event => sample('fann-error-missing', 0, event.detail));
  panel.addEventListener('fann:retry', () => sample('fann-retry'));
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) flush(); else watchClock(); });
  doc.defaultView.addEventListener('pagehide', flush);
  doc.defaultView.addEventListener('review-close', flush);
}
