import { initEditor } from './js/admin/editor.js';
import { bakeDisplay } from './js/admin/bake-canvas.js';
import { getGallery } from './js/data-static.js';
import { placardLines } from './js/placard.js';
import { renderArtwork } from './js/render.js';

const el = selector => document.querySelector(selector);
const field = name => el(`[data-f="${name}"]`);
const fields = ['title', 'createdOn', 'medium', 'dimensions', 'alt', 'note'];
const file = el('[data-el="file"]');
const dialog = el('dialog');
const note = field('note');
const draft = el('[data-act="describe"]');
const state = { brightness: 1, contrast: 1 };
const error = message => { el('#error').textContent = message; };
let originalNote;
let sampleWork;

function resetDraft() {
  originalNote = undefined;
  draft.textContent = 'Try a sample caption';
}

const editor = initEditor(state, error, sample => {
  error('');
  sampleWork = sample;
  for (const name of fields) field(name).value = sample?.[name] ?? '';
  field('createdOn').value ||= new Date().toISOString().slice(0, 10);
  if (sample) note.value = 'The dinosaur was invited. One cupcake is his.';
  editor.updateAgePreview();
  resetDraft();
  el('[data-el="note-hint"]').textContent =
    'This demo uses a prewritten example. No AI service receives your image or text.';
});

el('#choose').onclick = () => file.click();
let choseFile = false;
file.onchange = () => { choseFile = true; file.value = ''; };
note.oninput = resetDraft;
draft.onclick = () => {
  if (originalNote === undefined) {
    originalNote = note.value;
    note.value = sampleWork ? sampleWork.note :
      'The artist considered the work complete. The curatorial staff took rather longer to decide which way up it went.';
    draft.textContent = 'Restore my note';
  } else {
    note.value = originalNote;
    resetDraft();
  }
  note.focus();
};

el('#hang').onclick = async () => {
  if (!field('createdOn').reportValidity()) return;
  const status = el('[role="status"]');
  const { image } = state;
  const data = Object.fromEntries(fields.map(name => [name, field(name).value.trim()]));
  el('#hang').disabled = true;
  try {
    const { blob, width, height } = await bakeDisplay(image, {
      ...state, width: image.naturalWidth, height: image.naturalHeight,
    });
    if (state.image !== image) return;
    const src = URL.createObjectURL(blob);
    dialog.addEventListener('close', () => URL.revokeObjectURL(src), { once: true });
    const artwork = { ...data, id: 'preview', image: { src, width, height } };
    const config = { artistName: 'Finn', showAge: true, birthDate: state.birthDate, creditLine: 'Studio preview' };
    renderArtwork({ art: el('.art'), artwork: el('.artwork'), placard: el('.placard'), status }, {
      artwork, frame: 'walnut', lines: placardLines(artwork, config, [artwork]), index: 0, total: 1,
    });
    dialog.showModal();
  } catch (problem) {
    status.textContent = problem.message;
  } finally {
    el('#hang').disabled = false;
  }
};

try {
  const { config, artworks } = await getGallery();
  state.birthDate = config.birthDate;
  const work = artworks.find(item => item.id === 'tyrannosaurus-birthday');
  const response = await fetch(work.image.src);
  if (!response.ok) throw new Error('Missing sample');
  const picture = new File([await response.blob()], 'Birthday party.svg', { type: 'image/svg+xml' });
  el('#sample').disabled = false;
  el('#sample').onclick = () => editor.load(picture, work);
  if (!choseFile) await editor.load(picture, work);
} catch {
  error('The sample could not be opened. Choose a photo to continue.');
}
