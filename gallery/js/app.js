// Private gallery entry point. The public demo has its own entry point.
import { getGallery } from './data.js';
import { isSignedIn, signIn, clearSession } from './session.js';
import { resolveApiBase, PbError } from './pb.js';
import { hangCollection } from './wall.js';
import { initPwa } from './pwa.js';

const refs = {
  stage: document.querySelector('.stage'),
  placard: document.querySelector('.placard'),
  gate: document.querySelector('.gate'),
  gateForm: document.querySelector('.gate-form'),
  gateError: document.querySelector('.gate-error'),
};

/** Show the wall, or the label asking to be let in. */
function showGate(show) {
  if (refs.gate) refs.gate.hidden = !show;
  refs.stage.hidden = show;
}

refs.gateForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  refs.gateError.hidden = true;
  try {
    await signIn(await resolveApiBase(), form.identity.value.trim(), form.password.value);
    form.reset();
    showGate(false);
    await start();
  } catch (problem) {
    refs.gateError.textContent = problem.message;
    refs.gateError.hidden = false;
  }
});

async function start() {
  // The gallery is private. Ask before fetching, so a signed-out visitor gets the gate
  // rather than a failed request that has to be interpreted.
  if (!isSignedIn()) {
    showGate(true);
    return;
  }
  showGate(false);

  hangCollection(await getGallery());
}

start().catch((error) => {
  // A session that has expired or been revoked is not a broken gallery — it is a
  // signed-out one. Anything else is a real failure and says so.
  if (error instanceof PbError && (error.status === 401 || error.status === 403)) {
    clearSession();
    showGate(true);
    return;
  }
  console.error(error);
  refs.placard.replaceChildren();
  const message = document.createElement('p');
  message.className = 'placard-note';
  message.textContent = 'The collection could not be loaded.';
  refs.placard.append(message);
});

// The app works identically without a service worker; this only adds installability
// and, for a collection of five drawings, the ability to look at them on a train.
initPwa();
