import { manageInvitations, watchReviewSession } from './pb.js';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const expired = row => row.expires * 1000 <= Date.now();

function make(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

export function messageSummary(message) {
  const { started, ended, blocked, stalled, retries, errors, videoMs, videoPlayedMs, videoDurationMs } = message;
  const seconds = ms => +(ms / 1000).toFixed(1) + 's';
  const state = ended ? 'Reached end' : videoPlayedMs ? 'Started'
    : started ? 'Playback signaled · No progress confirmed' : 'No playback confirmed';
  const lines = ['Fann message · ' + state];
  if (videoPlayedMs) {
    const duration = videoDurationMs ? ' of ' + seconds(videoDurationMs) : '';
    lines.push('Played ' + seconds(videoPlayedMs) + duration + ' · Furthest ' + seconds(videoMs));
  }
  if (blocked) lines.push('Native controls offered');
  if (stalled) lines.push('Playback stalled');
  if (errors) lines.push('Video error · ' + errors.split(',').map(reason =>
    reason.replace(/^prime-/, 'before source assignment · ')).join(', '));
  if (retries) lines.push('Alternate source tried');
  return lines;
}

function browserFailure({ action, at, browserError }) {
  const stage = action.startsWith('fann-error-prime-') ? 'Sound setup'
    : action === 'fann-blocked' ? 'Play request'
    : action === 'fann-error-missing' ? 'Video load' : 'Video playback';
  const item = make('div', '', 'invite-failure');
  item.append(make('small', stage + ' · ' + date.format(at)), make('p', browserError));
  return item;
}

function activitySummary(activity) {
  const box = make('div', '', 'invite-activity');
  if (!activity) {
    box.append(make('small', 'No opening recorded'));
    return box;
  }
  const { lastViewed, position, viewed, total, scene, sessions, reloads } = activity;
  const label = scene.replaceAll('-', ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase());
  const bar = document.createElement('progress');
  bar.max = total;
  bar.value = viewed;
  bar.setAttribute('aria-label', 'Distinct scenes viewed');
  const loads = sessions + (sessions === 1 ? ' page load' : ' page loads');
  const refreshes = reloads + (reloads === 1 ? ' refresh' : ' refreshes');
  box.append(make('small', 'Opened · Last viewed ' + date.format(lastViewed)),
    make('small', loads + ' including ' + refreshes), bar,
    make('small', viewed + ' of ' + total + ' scenes viewed'),
    make('small', 'Furthest scene · ' + position + ' — ' + label));
  if (activity.message) {
    for (const line of messageSummary(activity.message)) box.append(make('small', line));
    const [latest, ...earlier] = activity.message.failures || [];
    if (latest) box.append(make('small', 'Latest browser error'), browserFailure(latest));
    if (earlier.length) {
      const history = document.createElement('details');
      history.append(make('summary', 'Earlier browser errors'), ...earlier.map(browserFailure));
      box.append(history);
    }
  }
  return box;
}

export function initInvitations(page, userId) {
  watchReviewSession(userId);
  document.title = 'Friends edition invitations · Finnbook';
  page.className = 'invitations';
  page.removeAttribute('aria-live');
  page.innerHTML = `
    <a href="/">← Finnbook</a>
    <header>
      <small>Finn Unwrapped · 2026</small>
      <h2>Friends edition</h2>
      <p>Each private link lasts 30 days. Anyone with the link can watch, so send one per friend.</p>
    </header>
    <form>
      <label for="alias">New invitation</label>
      <p id="edition">Checking the published edition…</p>
      <div class="invite-actions">
        <input id="alias" placeholder="Friend’s name or alias" required maxlength="48"
          autocomplete="off" autocapitalize="none" spellcheck="false" pattern="[A-Za-z0-9_\\-]+"
          title="Use letters, numbers, hyphens or underscores" aria-describedby="alias-help">
        <button class="invite-primary" disabled>Create link</button>
      </div>
      <small id="alias-help">Use letters, numbers, hyphens or underscores.</small>
    </form>
    <div class="invite-actions"><h3>Invitations</h3><button id="reload">Refresh</button></div>
    <p class="invite-help">Anyone with a link can watch. Page loads include repeat visits and refreshes by the same person.</p>
    <div role="status"></div>
    <section aria-label="Invitations"></section>`;
  const form = page.querySelector('form');
  const input = form.querySelector('input');
  const edition = page.querySelector('#edition');
  const status = page.querySelector('[role=status]');
  const list = page.querySelector('section');
  let release, rows = [], busy = false;

  async function run(task) {
    if (busy) return;
    busy = true;
    status.textContent = '';
    page.setAttribute('aria-busy', 'true');
    try {
      await task();
    } catch (error) {
      if (error.status === 401) return location.reload();
      status.textContent = 'Couldn’t complete that request. Refresh the list before trying again.';
    } finally {
      busy = false;
      page.removeAttribute('aria-busy');
    }
  }

  function button(text, handler) {
    const el = make('button', text);
    el.type = 'button';
    el.onclick = () => run(handler);
    return el;
  }

  function showLink(container, row, secret, toggle) {
    toggle.textContent = 'Hide link';
    const url = new URL('/unwrapped/2026/invite/#' + secret, location.origin).href;
    const field = document.createElement('input');
    field.readOnly = true;
    field.value = url;
    field.setAttribute('aria-label', 'Invitation for ' + row.label);
    field.onclick = () => field.select();
    const actions = make('div', '', 'invite-actions');
    const note = make('small', '');
    note.role = 'status';
    actions.append(button('Copy link', async () => {
      try {
        await navigator.clipboard.writeText(url);
        note.textContent = 'Link copied.';
      } catch {
        field.focus();
        field.select();
        note.textContent = 'Select Copy to copy this link.';
      }
    }));
    if (navigator.share) actions.append(button('Share', async () => {
      try { await navigator.share({ title: 'Finn Unwrapped 2026', url }); }
      catch (error) { if (error.name !== 'AbortError') note.textContent = 'Please copy the link instead.'; }
    }));
    container.replaceChildren(field, actions, note);
  }

  function render(created) {
    list.replaceChildren();
    const active = rows.filter(row => !expired(row));
    const past = document.createElement('details');
    past.append(make('summary', 'Expired (' + (rows.length - active.length) + ')'));
    if (!active.length) list.append(make('p', 'No active invitations yet.'));
    for (const row of rows) {
      const card = document.createElement('article');
      const ended = expired(row);
      const actions = make('div', '', 'invite-actions');
      const detail = document.createElement('div');
      card.append(make('strong', row.label), make('p', (ended ? 'Expired ' : 'Expires ') +
        date.format(row.expires * 1000) + (row.release !== release ? ' · Earlier edition' : '')));
      card.append(activitySummary(row.activity));
      if (!ended) {
        if (row.available) {
          const toggle = button('View link', async () => {
            if (detail.childElementCount) {
              detail.replaceChildren();
              toggle.textContent = 'View link';
              return;
            }
            const result = await manageInvitations('reveal', { id: row.id });
            showLink(detail, row, result.secret, toggle);
          });
          actions.append(toggle);
          if (created?.id === row.id) showLink(detail, row, created.secret, toggle);
        } else {
          card.append(make('small', 'Original URL unavailable. Create a new invitation to share again.'));
        }
        const revoke = button('Revoke', async () => {
          if (!confirm('Revoke the link for ' + row.label + '? This cannot be undone.')) return;
          await manageInvitations('revoke', { id: row.id });
          rows = rows.filter(item => item.id !== row.id);
          render();
          status.textContent = 'Revoked the invitation for ' + row.label + '.';
        });
        revoke.className = 'invite-revoke';
        actions.append(revoke);
        card.append(actions, detail);
      }
      (ended ? past : list).append(card);
    }
    if (past.childElementCount > 1) list.append(past);
  }

  function refresh() {
    return run(async () => {
      form.querySelector('button').disabled = true;
      list.replaceChildren();
      const data = await manageInvitations('list');
      rows = data.invitations;
      release = data.edition?.release;
      edition.textContent = release ? 'Published ' + date.format(data.edition.published) : 'No friends edition published yet.';
      form.querySelector('button').disabled = !release;
      render();
    });
  }
  page.querySelector('#reload').onclick = refresh;
  form.onsubmit = event => {
    event.preventDefault();
    run(async () => {
      const created = await manageInvitations('create', { label: input.value, release });
      const { id, label, expires } = created;
      rows.unshift({ id, label, expires, release, available: true });
      input.value = '';
      input.blur();
      render(created);
      status.textContent = 'Invitation ready for ' + row.label + '.';
    });
  };
  window.addEventListener('pagehide', () => list.replaceChildren());
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  return refresh();
}
