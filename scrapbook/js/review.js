import { fetchReview, reviewContent, watchReviewSession } from './pb.js';

const link = '/?review=2026';
const published = '2026-12-13 21:30:00.000Z';
const unpin = Date.parse(published.replace(' ', 'T')) + 7 * 86400000;

export async function initReview(timeline, placeCard, scrubber, userId) {
  watchReviewSession(userId);
  const styles = document.createElement('link');
  styles.rel = 'stylesheet';
  styles.href = '/css/review.css';
  document.head.append(styles);

  const status = reviewContent('status');
  if (new URLSearchParams(location.search).get('review') === '2026') {
    try {
      const frame = document.createElement('iframe');
      frame.title = 'Finn Unwrapped 2026';
      const [{ release, files }, html] = await Promise.all([status, fetchReview()]);
      if (release !== 'sample') {
        const data = await reviewContent('stats.json', release);
        if (!data?.snapshot) throw new Error('Missing snapshot');
        // Pass structured values to the same-origin player without interpolating
        // content into HTML, publishing bearer tokens or caching any media.
        frame.review = { data, files, load: name => reviewContent(name, release) };
      }
      frame.srcdoc = html;
      const dialog = document.createElement('dialog');
      dialog.className = 'review-player';
      dialog.append(frame);
      document.body.append(dialog);
      dialog.addEventListener('cancel', () => location.replace('/'));
      dialog.showModal();
      const viewport = document.querySelector('meta[name="viewport"]');
      if (viewport) viewport.content += ', maximum-scale=1, user-scalable=no';
      return;
    } catch {
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f2f4ec');
      document.documentElement.style.removeProperty('background-color');
      history.replaceState(null, '', '/');
      const error = document.createElement('p');
      error.role = 'alert';
      error.textContent = 'Couldn’t open the reel. Please try again.';
      timeline.before(error);
    }
  }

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

  status.then(({ release }) => {
    if (release === 'sample') card.querySelector('small').textContent = '2026 · Sample preview';
  }).catch(() => { card.querySelector('small').textContent = '2026 · Unavailable'; });

  // Undated entries stay first in placeCard and are skipped by the month scrubber.
  let timer;
  function release() {
    if (card.dataset.memoryDate) return;
    if (Date.now() < unpin) {
      clearTimeout(timer);
      timer = setTimeout(release, unpin - Date.now());
      return;
    }
    card.remove();
    card.dataset.memoryDate = published.slice(0, 10);
    card.dataset.happenedAt = published;
    placeCard(card);
    scrubber.refresh();
    document.removeEventListener('visibilitychange', release);
  }
  if (Date.now() < unpin) {
    timeline.prepend(card);
    document.addEventListener('visibilitychange', release);
  }
  release();
}
