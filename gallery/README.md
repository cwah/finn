# FinnArt

**[Visit the public gallery →](https://finnart.vibrantiris3.chatgpt.site)** · [Try the studio](https://finnart.vibrantiris3.chatgpt.site/studio.html)

[![The Long Cat. A grey cat stretches across a very long strip of cardboard, its tail tipped with glitter.](art/2025-11-30-long-cat.svg)](https://finnart.vibrantiris3.chatgpt.site/?art=the-long-cat)

*The Long Cat*, 2025 · Pencil and glitter glue on cardboard · 6 × 24 in

The artist required a delivery box for this work. None of the paper in the house was long enough.

FinnArt gives each drawing a wall to itself, a frame and a museum placard. The public gallery has five fictional works. The family collection stays private.

## Visit the gallery

Start with [Rocket to the Grocery Store](https://finnart.vibrantiris3.chatgpt.site/?art=rocket-grocery). Press **←** or swipe right for older work, **→** or swipe left for newer. **Home** and **End** jump to the newest and oldest pieces. The tour stops at either end. Browser Back retraces your steps.

Watch for the badge in [Mom on a Tuesday](https://finnart.vibrantiris3.chatgpt.site/?art=mom-on-a-tuesday), the reserved cupcake in [Tyrannosaurus at a Birthday Party](https://finnart.vibrantiris3.chatgpt.site/?art=tyrannosaurus-birthday) and the one dry spot in [Our House in the Rain](https://finnart.vibrantiris3.chatgpt.site/?art=our-house-in-the-rain).

Warm plaster, ivory labels and a brass rule carry through to the [favicon](assets/icon-source.svg). Italic serif titles sit beside the frame on wide screens and below it on phones. There's no soundtrack or timer. Reduced motion skips the fade, and screen readers announce each new title and position.

## Behind the wall

[Try the studio](https://finnart.vibrantiris3.chatgpt.site/studio.html) with the birthday dinosaur or your own photo. Edits stay in the tab. The demo uses prewritten captions.

1. **Adjust the photo.** Drag a corner to crop or drag inside to reposition. Straighten up to 15° either way, tune brightness and contrast, then select **Done adjusting**.
2. **Write the label.** The date drawn sets the artist's age and the work's place in the collection. Add materials, dimensions and alt text. Save the story for the note.
3. **Preview on the wall.** Try a sample caption and edit it before framing. In the private studio, **Hang it** saves the work. Contributors can edit their labels or remove their pieces under **Hung so far**.

### Who writes the caption?

In the private studio, **Write the label for me** sends a small image and the curator's details to Claude through a PocketBase hook. The [prompt](../deploy/pb_hooks/gallery-describe.pb.js) uses parent-written examples to teach a sincere museum voice. A parent's note takes priority. The model can invent details, so the curator reviews the draft before saving.

Four of six early drafts began with “Commissioned.” The hook now varies the angle and word limit and shows Claude the openings of up to 12 earlier labels to avoid repeating them.

## Technical design

The private gallery shares Finnbook's PocketBase sign-in. The static demo feeds fictional records to the same HTML, CSS and JavaScript components.

- **Frames.** The picker uses orientation and a hash of the artwork ID to choose among six styles. Working oldest first keeps earlier frames stable when a new drawing arrives. CSS handles five finishes. SVG supplies the carved gilt.
- **Photos.** Canvas saves a display copy up to 2,000 pixels on its long edge. The studio keeps the original and crop settings. In a [three-drawing comparison](js/admin/bake-canvas.js), WebP used 153–187 KB versus 272–331 KB for JPEG at the same quality setting. JPEG remains the fallback.

## Repository layout

| Inside `gallery/` | What lives there |
| --- | --- |
| [index.html](index.html) · [admin.html](admin.html) | Private gallery and studio entry points |
| [js/](js/) · [js/admin/](js/admin/) | Navigation, frames, placards and photo editing |
| [css/](css/) · [assets/](assets/) | Wall, frame styles and icons |
| [art/](art/) · [data/](data/) · [demo/](demo/) | Fictional drawings, labels and static demo |
| [test/](test/) · [tools/](tools/) | Node tests, image measurement and icon generation |

See [DEVELOPMENT.md](DEVELOPMENT.md) for local setup, tests and adding sample artwork.
