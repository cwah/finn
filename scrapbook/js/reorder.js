// Where a thumbnail lands when it is dragged along the compose strip.
//
// Order is all a post's photos have to say about their arrangement: position 0 leads the
// post, and data-pb.js writes each photo's index as its `sort`. So reordering is nothing
// more than moving an item in `pending` — the backend, the contract and the renderer
// already honour whatever order arrives.
//
// PURE, so the arithmetic can be checked without a browser. capture.js measures the
// strip once when a thumbnail is lifted and asks these where it would drop.

/**
 * The index a dragged item would take if it were dropped now.
 *
 * Positions are the items' centres as they were when the drag began, in the strip's
 * content coordinates. The answer is how many of the OTHER items sit left of the pointer:
 * the dragged item's own centre is excluded, because it has left its slot.
 *
 * @param {number[]} centres  every item's centre, the dragged one included, in order
 * @param {number} from       index of the item being dragged
 * @param {number} x          the pointer, in the same coordinates as `centres`
 * @returns {number} 0 … centres.length - 1
 */
export function dropIndex(centres, from, x) {
  let index = 0;
  for (let j = 0; j < centres.length; j += 1) {
    if (j !== from && centres[j] < x) index += 1;
  }
  return index;
}

/**
 * How far each OTHER item steps aside while one is held over `to`, in slots: -1 to make
 * room on the left, +1 on the right, 0 to stay put. The dragged item itself is 0 — it
 * follows the pointer instead.
 *
 * @param {number} count
 * @param {number} from
 * @param {number} to
 * @returns {number[]}
 */
export function shifts(count, from, to) {
  return Array.from({ length: count }, (_, j) => {
    if (j === from) return 0;
    if (from < to && j > from && j <= to) return -1;
    if (to < from && j >= to && j < from) return 1;
    return 0;
  });
}

/**
 * A copy of `list` with the item at `from` moved to `to`. Out-of-range indices return an
 * unchanged copy rather than throwing — a drag that went wrong should leave the order
 * as it was, not lose a photo.
 *
 * @template T
 * @param {T[]} list
 * @param {number} from
 * @param {number} to
 * @returns {T[]}
 */
export function moveItem(list, from, to) {
  const out = list.slice();
  if (!(from >= 0 && from < out.length && to >= 0 && to < out.length) || from === to) return out;
  const [item] = out.splice(from, 1);
  out.splice(to, 0, item);
  return out;
}
