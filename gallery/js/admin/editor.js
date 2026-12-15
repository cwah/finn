// Shared photo controls. Saving and writing captions belong to the caller.
import { loadImage, paintPreview } from './bake-canvas.js';
import { initCropBox } from './crop-box.js';
import { largestInscribedCrop, cropIsCovered, usableAngle } from '../bake.js';
import { ageLabel, monthsAt } from '../placard.js';

const PREVIEW_MAX = 900;
const el = (selector) => document.querySelector(selector);
const at = (name) => el(`[data-el="${name}"]`);
const field = (name) => el(`[data-f="${name}"]`);

export function initEditor(state, say, onLoaded) {
  let cropBox = null;
  let latest = 0;

  /**
   * Show the artist line the placard will carry.
   *
   * The age is worked out here and stored on the drawing, so a failure to read the birth
   * date is otherwise completely silent — the save succeeds and the label just quietly
   * says nothing, or worse says "age 0". Putting it on screen next to the date makes a
   * wrong answer visible while it can still be fixed.
   */
  function updateAgePreview() {
    const hint = at('age-preview');
    if (!hint) return;
    const createdOn = field('createdOn').value;
    if (!state.birthDate) {
      hint.textContent = 'No birth date available, so the label will carry no age.';
      hint.dataset.warn = 'true';
      return;
    }
    if (!createdOn) {
      hint.textContent = '';
      delete hint.dataset.warn;
      return;
    }
    const label = ageLabel(monthsAt(state.birthDate, createdOn));
    hint.textContent = label
      ? `The label will read "Finn, age ${label}".`
      : 'That date is before Finn was born, so the label will carry no age.';
    if (label) delete hint.dataset.warn;
    else hint.dataset.warn = 'true';
  }

  field('createdOn').addEventListener('input', updateAgePreview);

  // ── The photograph ──────────────────────────────────────────────────────────
  at('file').addEventListener('change', (event) => load(event.target.files?.[0]));

  async function load(file, sample = null) {
    if (!file) return;
    const request = ++latest;
    try {
      const image = await loadImage(file);
      if (request !== latest) return;
      state.file = file;
      state.image = image;
      // A fresh photo starts unrotated and uncropped; the moment the angle moves, the
      // default becomes the largest rectangle that is still all photograph.
      state.angle = 0;
      state.crop = { x: 0, y: 0, w: 1, h: 1 };
      state.generatedNote = null;

      at('filename').textContent =
        `${file.name} — ${image.naturalWidth} × ${image.naturalHeight}`;
      el('.editor').hidden = false;
      el('.editor').dataset.mode = 'adjust';
      document.querySelector('[data-act="mode"]').textContent = 'Done adjusting';
      el('.label-form').hidden = false;
      el('.actions').hidden = false;

      if (!cropBox) cropBox = initCropBox(at('crop'), { onChange: onCropChange });
      cropBox.setSource({ width: image.naturalWidth, height: image.naturalHeight, angle: 0 });
      cropBox.setCrop(state.crop);
      redraw();
      onLoaded?.(sample);
    } catch (problem) {
      if (request === latest) say(problem.message, true);
    }
  }

  function onCropChange(crop) {
    // No covered/uncovered branch any more: crop-box.js constrains the gesture itself,
    // so an illegal crop is unreachable rather than reported after the fact.
    state.crop = crop;
  }

  /**
   * Repaint the preview and keep the crop overlay exactly on top of it.
   *
   * While adjusting, this shows the WHOLE rotated frame including the empty corners
   * rotation leaves behind — they are much easier to stay clear of when visible. Once
   * done, it shows the cropped result instead, so the last thing seen before saving is
   * the thing that will actually hang.
   */
  function redraw() {
    if (!state.image) return;
    const done = el('.editor').dataset.mode === 'done';
    const size = paintPreview(at('preview'), state.image, {
      width: state.image.naturalWidth,
      height: state.image.naturalHeight,
      angle: state.angle,
      brightness: state.brightness,
      contrast: state.contrast,
    }, PREVIEW_MAX, done ? state.crop : null);

    // The overlay is sized to the canvas rather than the other way round, so a crop
    // fraction is a percentage of the same box the geometry was computed in.
    // Hand CSS the canvas's natural size as a CEILING rather than as a width. Setting
    // `width` in pixels here overflows the panel on a narrow screen — max-inline-size
    // cannot rescue an inline width, and the crop handles end up off the side of the page.
    const stage = at('stage');
    stage.style.setProperty('--nat-w', `${size.width}px`);
    stage.style.aspectRatio = `${size.width} / ${size.height}`;
  }

  // ── Straighten and adjust ───────────────────────────────────────────────────
  at('angle').addEventListener('input', (event) => {
    state.angle = usableAngle(event.target.value);
    at('angle-out').textContent = `${state.angle.toFixed(1)}°`;

    cropBox?.setSource({ angle: state.angle });
    // Rotating leaves empty wedges in the corners. If the crop that was fine a moment ago
    // now reaches into one, pull it back to the largest rectangle that is still covered —
    // silently doing nothing here is how a transparent corner gets baked in.
    if (state.image && !cropIsCovered(state.crop, state.image.naturalWidth,
      state.image.naturalHeight, state.angle)) {
      cropBox?.setCrop(largestInscribedCrop(state.image.naturalWidth,
        state.image.naturalHeight, state.angle));
    }
    redraw();
  });

  for (const [name, format] of [['brightness', (v) => `${Math.round(v * 100)}%`],
    ['contrast', (v) => `${Math.round(v * 100)}%`]]) {
    at(name).addEventListener('input', (event) => {
      state[name] = Number(event.target.value);
      at(`${name}-out`).textContent = format(state[name]);
      redraw();
    });
  }

  document.querySelector('[data-act="mode"]').addEventListener('click', (event) => {
    const editor = el('.editor');
    const done = editor.dataset.mode !== 'done';
    editor.dataset.mode = done ? 'done' : 'adjust';
    event.currentTarget.textContent = done ? 'Adjust again' : 'Done adjusting';
    redraw();
  });

  document.querySelector('[data-act="reset"]').addEventListener('click', () => {
    state.angle = 0;
    state.brightness = 1;
    state.contrast = 1;
    at('angle').value = '0';
    at('brightness').value = '1';
    at('contrast').value = '1';
    at('angle-out').textContent = '0.0°';
    at('brightness-out').textContent = '100%';
    at('contrast-out').textContent = '100%';
    cropBox?.setSource({ angle: 0 });
    cropBox?.setCrop({ x: 0, y: 0, w: 1, h: 1 });
    redraw();
  });

  return {
    load, updateAgePreview,
    clearSource() {
      latest++;
      cropBox?.setSource({ width: 1, height: 1, angle: 0 });
    },
  };
}
