# FinnArt

**[Visit the public gallery →](https://finnart.vibrantiris3.chatgpt.site)** · [Try the studio](https://finnart.vibrantiris3.chatgpt.site/studio.html)

[![The Long Cat. A grey cat stretches across a very long strip of cardboard, its tail tipped with glitter.](art/2025-11-30-long-cat.svg)](https://finnart.vibrantiris3.chatgpt.site/?art=the-long-cat)

*The Long Cat*, 2025 · Pencil and glitter glue on cardboard · 6 × 24 in

The artist required a delivery box for this work. None of the paper in the house was long enough.

FinnArt gives a child's drawings the full museum treatment. Each piece gets a wall to itself, a frame chosen for its proportions and a small placard recording what was made, when, and occasionally why the dinosaur was at the party.

The public demo has five fictional works, complete with invented dates, ages and curatorial notes. You can walk through the whole exhibition without an account. The family collection and its studio stay private.

## A short tour

The gallery borrows its pace from a comic strip archive. You arrive at the newest work and go back one drawing at a time. There's no timer. Stay with a picture for as long as you like.

| Work | Look for |
| --- | --- |
| [Rocket to the Grocery Store](https://finnart.vibrantiris3.chatgpt.site/?art=rocket-grocery) | The lettering at lower right. The artist has confirmed that it says FOOD. |
| [Mom on a Tuesday](https://finnart.vibrantiris3.chatgpt.site/?art=mom-on-a-tuesday) | A star awarded to the sitter for being the mom. |
| [Tyrannosaurus at a Birthday Party](https://finnart.vibrantiris3.chatgpt.site/?art=tyrannosaurus-birthday) | Three cupcakes. One is already spoken for. |
| [Our House in the Rain](https://finnart.vibrantiris3.chatgpt.site/?art=our-house-in-the-rain) | The one square of the picture where it's dry. |
| [The Long Cat](https://finnart.vibrantiris3.chatgpt.site/?art=the-long-cat) | The oldest work in the show and easily the widest. |

Use the **left arrow** for earlier work and the **right arrow** for later work. On a touchscreen, swipe right to bring an older drawing in from the left. Swipe left to return. **Home** takes you to the latest piece and **End** to the earliest.

The arrow at the end of the collection fades and the tour stops there. Browser Back retraces your steps. The front door always opens on the newest piece, while a link with `?art=` points to a particular work.

## A room for one picture

The wall is warm grey plaster (`#CDC5B9`) with a fine grain, a pool of light and soft brown shadows. The ivory placard (`#F6F3EB`) sits beside the frame on a wide screen and below it on a phone. A thin brass rule (`#B08D44`) separates the facts from the story.

Titles are italic. The gallery uses the reader's own serif fonts, starting with Hoefler Text, Iowan Old Style and Palatino, and the system sans serif for the small print. The [favicon](assets/icon-source.svg) frames a sun over a hill. The collection can change without having to elect one drawing to represent all the others.

There are six frames — plain oak, thin black, matted white, brushed metal, walnut and gilt baroque. Look at the bottom of a paper mat and you'll see a little more space than at the top. That's a framing convention that keeps a picture from looking as though it has slipped down. For an especially long cat, the mat gets thinner.

The room is quiet. There's no soundtrack or autoplay. A short fade covers the change in frame size. With reduced motion enabled, the picture changes immediately. Screen readers announce the new position, title and year without reading the whole placard again.

## From the kitchen table to the wall

**[Try the studio with a birthday dinosaur →](https://finnart.vibrantiris3.chatgpt.site/studio.html)**

The studio is the gallery's back room. Visitors see the art. The person hanging it gets the tools, including a way to rescue a photograph taken at a slight angle while someone was still drawing.

1. **Choose a photo** or keep the sample. Drag a corner to crop and drag inside to reposition. Focus a corner and use the arrow keys for finer adjustments. Straighten by up to 15° either way, adjust brightness and contrast, then choose **Done adjusting** to check the result. **Adjust again** reopens the controls. **Reset adjustments** restores the original view.
2. **Write the placard.** Enter the date drawn to preview the artist's age in years and months. Add a medium and dimensions. A blank title becomes *Untitled*. Alt text describes what the visitor can see. The note can explain who invited the dinosaur.
3. **Try a sample caption**, edit it and choose **Preview on the wall**. The demo frames the picture and typesets your label. It uses prewritten text and keeps your photo and changes in this tab. Reloading starts over.

In the private studio, **Hang it** saves the piece to the family collection. **Hung so far** lets contributors edit their own labels or remove a work. Deletion takes a second press within four seconds. On supported phones, sharing a picture to the installed app opens the same photo editor.

### How the museum finds its voice

In the private studio, **Write the label for me** asks Claude for a draft. A parent can supply just a fragment. Here's the fictional example from the demo.

> The dinosaur was invited. One cupcake is his.

The sample wall text gives that information the gravity it deserves.

> Begun the morning after his own party and finished in one sitting. The artist has confirmed that the dinosaur is a guest and not an intruder, and that the three shapes on the table at right are cupcakes, one of which is spoken for.

The [prompt](../deploy/pb_hooks/gallery-describe.pb.js) pairs parent-written examples with a short explanation of what each one does. It asks for one specific observation in a sincere museum voice. No inventory of colors, no invented quotations from Finn and no calling the work adorable. A parent's note takes priority over guesses from the image. The prompt allows invention, so the draft goes into an editable text box for review before anyone hangs it.

## Technical design

The gallery uses HTML, CSS and native JavaScript modules. The private app shares Finnbook's sign-in and reads artwork and configuration from PocketBase. The demo reads a [static manifest](data/artworks.json) and five SVGs. Both give the [same gallery code](js/wall.js) a list of works and a configuration. The [sample studio](demo/studio.js) shares the photo controls and placard renderer. The public export omits authentication, database access, the service worker and model calls.

Three decisions keep the room still while the collection changes.

- **Measure before hanging.** The image dimensions arrive with the label. CSS uses the available width and height to size the picture inside its frame before the image loads. A tall drawing fits a short screen without cropping. Only the neighboring images preload.
- **Choose frames oldest first.** The [frame picker](js/frames.js) uses the work's ID and orientation, avoiding the previous frame when possible. Adding a new work at the front leaves the existing choices alone. An explicit choice wins, as it does for the white mat around *Our House in the Rain*.
- **Keep the original separate.** The studio uses Canvas to make a display copy with a maximum long edge of 2,000 pixels. It saves the adjustments alongside the original. The gallery can show the smaller copy without throwing away the source photograph.

### Inside the studio

**Photo processing.** The [editor](js/admin/editor.js) shows a preview up to 900 pixels across its longest side. It stores the crop as fractions of the rotated image so the same rectangle works on a full-resolution photograph. The [geometry code](js/bake.js) checks all four corners against the original photo. When straightening exposes an empty wedge, the crop pulls back inside the paper. The private studio saves the original, the adjustment recipe and the display copy together.

**Caption requests.** For a new drawing, the [studio](js/admin.js) makes a separate image up to 1,024 pixels on its long edge. An authenticated PocketBase hook keeps the API key on the server. It sends Claude the image, title, medium, dimensions, date, age and parent's note. The fixed instructions and examples can be cached separately from these details.

**Avoiding repetition.** Four of six early drafts opened with “Commissioned.” The hook now randomly chooses one angle, such as the occasion or the work's reception, and a length limit, usually under 60 words. It supplies the first 140 characters of up to 12 previous labels as openings to avoid. For younger artists it may suggest age-typical activities as inspiration. Those suggestions are fictional possibilities, so the curator checks the result. The server returns only the note. The studio records whether the saved draft was left untouched or edited.

### Checks behind the scenes

A [comparison of three drawings](js/admin/bake-canvas.js) at the same 2,000-pixel size found that WebP at quality 0.85 used 153–187 KB per image. JPEG at the same setting used 272–331 KB. The studio checks whether the browser can actually encode WebP and falls back to JPEG when needed.

The [test suite](test/) covers frame selection, chronological order, age and accession numbers, swipe thresholds, image orientation and cropping. For the public demo, all five SVG sizes were checked against their labels. A navigation check started at the oldest work, walked forward to the rocket and exercised the keyboard, history and touch controls.

### Run the sample locally

From the repository root, with Python 3 installed, run

```sh
python3 gallery/demo/build.py
python3 -m http.server 8766 --bind 127.0.0.1 --directory gallery/demo/dist
```

Open [the local gallery](http://127.0.0.1:8766/) or [the sample studio](http://127.0.0.1:8766/studio.html). The export copies static files and needs no account or database. To run the tests, use `npm test` from `gallery/`.
