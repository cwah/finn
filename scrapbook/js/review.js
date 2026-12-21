import { observeFann } from './fann-playback.js';
import { logReview, fetchReview, reviewContent, watchReviewSession } from './pb.js';

const link = '/?review=2026';
const reviewTitle = 'Finn Unwrapped 2026';
const published = '2026-12-13 21:30:00.000Z';
const unpin = Date.parse(published.replace(' ', 'T')) + 7 * 86400000;

// Keep the lock scoped to the reel. Some browsers only accept it in fullscreen,
// and Safari may only expose the rotation angle (see the CSS fallback).
function keepPortrait(stage) {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const orientation = screen.orientation;
  const controller = new AbortController();
  const { signal } = controller;
  function updateAngle() {
    const angle = window.orientation ?? orientation?.angle;
    stage.classList.toggle('turn-right', angle === -90 || angle === 270);
  }
  async function lock() {
    if (signal.aborted || !orientation?.lock) return;
    try {
      await orientation.lock('portrait-primary');
    } catch {
      // CSS keeps the frame upright when the browser denies the lock.
    }
  }
  updateAngle();
  orientation?.addEventListener('change', updateAngle, { signal });
  window.addEventListener('orientationchange', updateAngle, { signal });
  stage.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === stage) lock();
  }, { signal });
  lock();
  return () => {
    controller.abort();
    try {
      orientation?.unlock?.();
    } catch {
      // A browser without orientation control must still let the reel close.
    }
  };
}

export async function initReview(timeline, placeCard, scrubber, userId, canManageInvitations) {
  watchReviewSession(userId);
  const theme = document.querySelector('meta[name="theme-color"]');
  const viewport = document.querySelector('meta[name="viewport"]');
  const initialViewport = viewport.content;
  const initialTitle = document.title;
  const reelIcon = document.querySelector('#review-icon') ?? document.createElement('link');
  reelIcon.rel = 'icon';
  reelIcon.type = 'image/x-icon';
  reelIcon.sizes = '16x16 32x32 48x48 64x64';
  reelIcon.href = '/assets/finn-unwrapped.ico';
  let dialog, releasePortrait;

  function closeReview() {
    dialog?.querySelector('iframe')?.contentWindow?.dispatchEvent(new Event('review-close'));
    releasePortrait?.();
    releasePortrait = undefined;
    dialog?.remove();
    dialog = null;
    reelIcon.remove();
    document.documentElement.classList.remove('review-open');
    theme.content = theme.dataset.feed;
    viewport.content = initialViewport;
    document.title = initialTitle;
  }

  function exitReview() {
    if (history.state?.fromFeed) history.back();
    else {
      history.replaceState(null, '', '/');
      closeReview();
    }
  }

  async function openReview() {
    if (dialog) return;
    const current = document.createElement('dialog');
    dialog = current;
    current.className = 'review-player';
    document.title = reviewTitle;
    current.setAttribute('aria-label', reviewTitle);
    current.addEventListener('cancel', event => {
      event.preventDefault();
      exitReview();
    });
    document.documentElement.classList.add('review-open');
    theme.content = '#000000';
    viewport.content = initialViewport + ', maximum-scale=1, user-scalable=no';
    document.head.append(reelIcon);
    document.body.append(current);
    current.showModal();
    // Android Chrome can keep a light gesture bar outside a standalone
    // app's viewport. Request fullscreen while the card tap is still active.
    const stage = document.createElement('div');
    stage.className = 'review-stage';
    current.append(stage);
    releasePortrait = keepPortrait(stage);
    const installedAndroid = matchMedia('(display-mode: standalone)').matches
      && /Android/i.test(navigator.userAgent);
    stage.classList.toggle('android-standalone', installedAndroid);
    // Switching apps can revoke fullscreen. Only navigation, dialog cancel
    // or the reel's close button should end this viewing session.
    function expand() {
      if (dialog === current && !document.hidden && !document.fullscreenElement && document.fullscreenEnabled) {
        stage.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      }
    }
    const fromTap = installedAndroid && navigator.userActivation.isActive;
    // Chrome can retain the old status bar divider if fullscreen starts
    // during its theme transition, even after two animation frames.
    if (fromTap) setTimeout(expand, 300);
    try {
      const [{ release, files }, html] = await Promise.all([reviewContent('status'), fetchReview()]);
      if (dialog !== current) return;
      const frame = document.createElement('iframe');
      frame.title = reviewTitle;
      frame.exitReview = exitReview;
      // Android may discard the tab under memory pressure. Keep the scene
      // on this history entry only, so opening a fresh reel starts at the top.
      frame.initialScene = history.state?.reviewScene;
      let observing = false;
      frame.rememberScene = scene => {
        if (frame.review && !observing) {
          observing = true;
          observeFann(frame.contentDocument, event => frame.review.log({ scene: 'fann-message', ...event }));
        }
        if (dialog !== current || history.state?.reviewScene === scene) return;
        history.replaceState({ ...history.state, reviewScene: scene }, '');
      };
      if (release !== 'sample') {
        const data = await reviewContent('stats.json', release);
        if (dialog !== current) return;
        if (!data?.snapshot) throw new Error('Missing snapshot');
        const session = crypto.randomUUID();
        frame.review = {
          data, files, load: name => reviewContent(name, release),
          log: event => logReview({ session, ...event }),
        };
      }
      // A new user gesture can restore fullscreen after returning to the app.
      if (installedAndroid) frame.addEventListener('load', () => {
        // Let the sound control use the gesture before fullscreen consumes it.
        frame.contentDocument.addEventListener('click', event => {
          if (!event.target.closest('.exit-reel')) expand();
        });
      }, { once: true });
      frame.srcdoc = html;
      stage.append(frame);
    } catch {
      if (dialog !== current) return;
      exitReview();
      const error = document.createElement('p');
      error.role = 'alert';
      error.textContent = 'Couldn’t open the reel. Please try again.';
      timeline.before(error);
    }
  }

  function syncReview() {
    if (new URLSearchParams(location.search).get('review') === '2026') openReview();
    else if (dialog) closeReview();
  }
  window.addEventListener('popstate', syncReview);
  syncReview();

  const card = document.createElement('a');
  card.className = 'review-card';
  card.href = link;
  card.innerHTML = `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="#d0f477" d="M7 27h50v31H7zM3 17h58v13H3z"/>
      <path fill="none" stroke="#6342db" stroke-width="2" d="M7 30h50"/>
      <path stroke="#ff968b" stroke-width="8" d="M32 17v41"/>
      <path fill="none" stroke="#ff968b" stroke-width="5" d="M32 17C4 22 14-13 32 17C50-13 60 22 32 17Z"/>
    </svg>
    <span><small>2026</small><strong>Finn Unwrapped</strong>Watch Finn’s Year in Review →</span>`;

  card.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({ fromFeed: true }, '', link);
    openReview();
  });
  reviewContent('status').then(({ release }) => {
    if (release === 'sample') card.querySelector('small').textContent = '2026 · Sample preview';
  }).catch(() => { card.querySelector('small').textContent = '2026 · Unavailable'; });

  let entry = card;
  if (canManageInvitations) {
    entry = document.createElement('div');
    entry.className = 'review-admin';
    const manage = document.createElement('a');
    manage.href = '/?invitations=2026';
    manage.textContent = 'Manage friends’ invitations →';
    entry.append(card, manage);
  }

  // Undated entries stay first in placeCard and are skipped by the month scrubber.
  let timer;
  function release() {
    if (entry.dataset.memoryDate) return;
    if (Date.now() < unpin) {
      clearTimeout(timer);
      timer = setTimeout(release, unpin - Date.now());
      return;
    }
    entry.remove();
    entry.dataset.memoryDate = published.slice(0, 10);
    entry.dataset.happenedAt = published;
    placeCard(entry);
    scrubber.refresh();
    document.removeEventListener('visibilitychange', release);
  }
  if (Date.now() < unpin) {
    timeline.prepend(entry);
    document.addEventListener('visibilitychange', release);
  }
  release();
}
