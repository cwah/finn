// This entry point has no session, studio, service worker or backend.
import { getGallery } from './js/data-static.js';
import { hangCollection } from './js/wall.js';

try {
  const { config, artworks } = await getGallery();
  hangCollection({ config: { ...config, creditLine: 'Sample collection' }, artworks });
} catch (error) {
  console.error(error);
  document.querySelector('.placard').textContent = 'The sample collection could not be loaded.';
}
