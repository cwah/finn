// Use the mock adapter's draft conversion. Only this tab holds the resulting records.
import { updatePost as fromDraft } from './data-mock.js';

const currentAuthor = { id: 'sam', name: 'Sam' };
const other = { id: 'jo', name: 'Jo' };
const dinosaur = ['2026-05-02-tyrannosaurus', 2048, 1536, 'Green dinosaur in a party hat'];
const house = ['2026-03-14-house-rain', 1536, 2048, 'A house in the rain'];
const cat = ['2025-11-30-long-cat', 2400, 600, 'An exceptionally long cat'];
const rocket = ['2026-07-30-rocket-grocery', 1200, 1600, 'A rocket on a grocery run'];
const mom = ['2026-06-21-mom-on-a-tuesday', 1600, 1600, 'A portrait of Mom'];

function memory(memoryDate, author, caption, art = [], title, location) {
  const id = memoryDate.replaceAll('-', '');
  const happenedAt = memoryDate + 'T12:00:00Z';
  return {
    id, memoryDate, author, caption, happenedAt, createdAt: happenedAt, location,
    milestone: title ? { isMilestone: true, title } : null,
    photos: art.map(([name, width, height, alt], i) => {
      const url = 'art/' + name + '.svg';
      return { id: id + i, width, height, alt, url, cardUrl: url, viewUrl: url, thumbUrl: url };
    }),
  };
}

const posts = [
  memory('2026-05-24', currentAuthor, 'He drew the hat first. The dinosaur was an afterthought.',
    [dinosaur], 'First birthday card', 'Kitchen table'),
  memory('2026-05-12', other, '“Can we put the rain on pause? My socks are outside.”'),
  memory('2026-04-06', currentAuthor, 'Two ways to get to Grandma’s. One needs fuel and the other needs boots.', [rocket, house]),
  memory('2026-03-17', other, 'The refrigerator gallery, before we ran out of magnets.',
    [mom, dinosaur, house, rocket, cat], 'First exhibition'),
  memory('2026-02-20', currentAuthor, 'We had to tape two sheets together for the tail.', [cat]),
  memory('2026-01-03', other, '“Yesterday was last year? Did I sleep too long?”'),
  memory('2025-12-19', currentAuthor, 'The shopping list says milk, pears and one moon.', [rocket], 'First flight'),
  memory('2025-11-08', other, 'Three portraits of the family. Dad is the green one.', [mom, dinosaur, cat]),
  memory('2025-09-30', currentAuthor, '“I can do it myself. You do the hard part.”'),
  memory('2025-07-04', other, 'A whole afternoon indoors drawing the weather.', [house], null, 'Library'),
  memory('2025-05-15', currentAuthor, 'I asked what he wanted for his birthday. “Another birthday.”', [], 'Three today'),
];

export function getConfig() {
  return { birthDate: '2022-05-15', currentAuthor, canPost: true };
}

export function getPosts({ page = 0, pageSize = 5 } = {}) {
  const start = page * pageSize;
  return { items: posts.slice(start, start + pageSize), hasMore: start + pageSize < posts.length };
}

export async function updatePost(id, draft, author) {
  const post = await fromDraft(id, draft, author);
  deletePost(id);
  posts.unshift(post);
  posts.sort((a, b) => b.memoryDate.localeCompare(a.memoryDate) || b.happenedAt.localeCompare(a.happenedAt));
  return post;
}

export function createPost(draft, author) {
  return updatePost('demo-' + Date.now(), draft, author);
}

export function deletePost(id) {
  const index = posts.findIndex(post => post.id === id);
  if (index >= 0) posts.splice(index, 1);
}
