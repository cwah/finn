/// <reference path="../../scrapbook/pb_data/types.d.ts" />

// Write a museum wall label for a drawing.
//
// The studio sends the picture and whatever the parent typed; this asks Claude for the
// note and hands the words back for review. Nothing is saved from here — the endpoint
// returns text, the person reads it, and the ordinary save path stores it if they keep
// it. A language model should not be able to put words on a permanent label without
// somebody having looked at them.
//
// It lives in a PocketBase hook rather than in the browser for the obvious reason: the
// API key is a secret and a static page cannot hold one. It reaches the key through
// ANTHROPIC_API_KEY, set in the Render dashboard and deliberately NOT in render.yaml,
// which is committed.
//
// ── EVERY CONSTANT IS DECLARED INSIDE THE HANDLER ────────────────────────────
// PocketBase runs each hook callback in its own goja runtime, so a handler cannot see
// the file's outer scope. A `const` at the top of this file is simply not defined by
// the time the function runs — gallery-404.pb.js shipped that way and did nothing at
// all, silently. This file wants a model name, a key, a URL and a long prompt, which is
// exactly the shape of file that would have made the same mistake four times over.

routerAdd('POST', '/api/gallery/describe', (e) => {
  const KEY = $os.getenv('ANTHROPIC_API_KEY');
  // Which model writes the label.
  //
  // The env var sets the default without a deploy. The request may also name one, but
  // only from this list — an endpoint that forwards whatever string it is handed to a
  // paid API is a bill waiting to happen, and an allowlist costs one line. The point of
  // the per-request override is being able to put two models side by side on the SAME
  // drawing, which is the only honest way to compare how they write.
  const ALLOWED = ['claude-opus-5', 'claude-sonnet-5'];
  const asked = String((e.requestInfo().body || {}).model || '');
  const MODEL = ALLOWED.indexOf(asked) >= 0
    ? asked
    : ($os.getenv('ANTHROPIC_MODEL') || 'claude-opus-5');
  const ENDPOINT = 'https://api.anthropic.com/v1/messages';

  // Adding a drawing is a privilege, and so is spending money on one. Same flag the
  // collection rules use, so a viewer account cannot reach this.
  if (!e.auth || e.auth.get('canPost') !== true) {
    throw new ForbiddenError('Only accounts that can add drawings can write labels.');
  }
  if (!KEY) {
    throw new ApiError(503, 'No ANTHROPIC_API_KEY is set on the server.', null);
  }

  const body = e.requestInfo().body || {};
  // What is already on the wall, sent by the studio. The single biggest cause of
  // repetition is that every call is blind to every other one, so the model converges on
  // the same phrasing for the same angle. Capped, because this grows forever and the
  // oldest labels are the least likely to be read alongside the new one.
  //
  // Only the opening of each is sent. Repetition shows up in how labels begin, and
  // sending two hundred words of the longest ones was also showing the model that two
  // hundred words is what a label here looks like.
  const existing = Array.isArray(body.existing)
    ? body.existing.filter(Boolean).slice(0, 12).map((s) => `- ${String(s).slice(0, 140)}…`).join('\n')
    : '';
  const image = String(body.image || '');
  const mediaType = String(body.mediaType || 'image/jpeg');
  if (!image) throw new BadRequestError('No image was sent.');

  // The wall label itself.
  //
  // Deadpan, not jokey. The comedy is the seriousness of a museum applied to the life
  // of an infant, so the moment it winks it stops working.
  //
  // ── Why there is an ANGLE, picked at random ──────────────────────────────
  // The first version of this prompt handed the model the family as its grounding
  // facts, and got back ten labels that were all the same label: "Commissioned by
  // [parent] … the artist contributed by [milestone] … Babka [did something]". Four of
  // six opened with the word "Commissioned". Asking for variety does not produce it —
  // the model reaches for the strongest pattern in the prompt every time.
  //
  // So the variety is imposed from outside rather than requested. One angle is drawn
  // per call and the label has to take it. The list used to hold three phrasings of the
  // same move — an ambiguity never resolved, a question nobody asked, a disagreement
  // still unsettled — so a quarter of all draws were the same label. One entry per move.
  // None of them names an age: "a practice six months old" went stale the month he
  // turned seven.
  //
  // The angles lean towards his life rather than the logistics of the object. "The room,
  // the hour" and "how it came into the collection" were two of ten, and on an untitled
  // drawing, with no subject to hold on to, they won almost every time: the session
  // paused, the paper came home flat in a tote. Logistics are the weakest thing a label
  // can be about, and the angle list was handing them out.
  //
  // The custom-or-myth angle now has to come back to him. Without that, a turkey with no
  // title produced a paragraph about Benjamin Franklin and never mentioned the artist.
  const ANGLES = [
    'The occasion the work was made for, and what that occasion actually means.',
    'The story, custom or tradition behind what is depicted, and where this artist, at this age, comes into it.',
    'Something about the work that was never settled: what it depicts, or what it is for.',
    'What the artist did instead of, or in the middle of, making it.',
    'What was going on in the artist\'s life that month, and how the work sits beside it.',
    'Where the subject turns up elsewhere in the artist\'s world: a book read to him, a song, a window, a meal, a walk.',
    'How it was received by someone who saw it.',
    'How the work came into the collection.',
    'A note on the title.',
    'What this is the first of.',
    'The work read with complete critical seriousness, as though it had a thesis.',
  ].filter((a) => body.title || a !== 'A note on the title.');
  // An untitled drawing does not get the title angle. "Untitled, and likely to stay so"
  // is what it produced, which is a label about nothing.
  const ANGLE = ANGLES[Math.floor(Math.random() * ANGLES.length)];

  // ── What he can do, month by month ───────────────────────────────────────
  // Left to itself the model knows about four things a baby does, and it used them on
  // every label: a hand going to his mouth, finding his own foot, being asleep before the
  // paint dried. That is a body, not a person at a particular age. So the label is handed
  // two milestones for the age on the request, drawn at random from what a baby that old
  // is typically doing or just starting to do — waving, teething, turning at his name.
  // Drawn rather than listed for the same reason the angle is: offered the whole band,
  // the model would settle on a favourite and use it every time.
  //
  // Each entry starts at the month it applies from and runs until the next. These are
  // typical ages, not a record of Finn's: the label is invention anyway, and something
  // he is on the verge of is as good material as something he has mastered.
  const MILESTONES = [
    [2, ['smiling back at a face for the first time', 'cooing in reply when spoken to', 'following a moving face with his eyes', 'holding his head up during tummy time']],
    [4, ['laughing out loud', 'reaching for a toy and getting it', 'pushing up on his forearms', 'rolling from front to back', 'shaking a rattle on purpose']],
    [5, ['rolling both ways', 'blowing raspberries', 'knowing familiar faces from strangers', 'squealing', 'reaching with one hand instead of two']],
    [6, ['sitting up with a little support', 'his first spoonfuls of puree', 'passing a toy from one hand to the other', 'turning when his name is called', 'taking turns making sounds in a conversation', 'pressing his lips shut to refuse more food', 'studying the baby in the mirror', 'complaining at a toy just out of reach', 'sitting in a high chair at the table for the first time']],
    [7, ['sitting without support', 'his first tooth coming in', 'babbling "ba-ba-ba" and "da-da-da"', 'banging two toys together', 'being wary of strangers', 'dropping things on purpose', 'getting cross when a toy is taken away', 'rolling his way across the room to reach something', 'loving being bounced']],
    [8, ['crawling, or a determined scoot', 'teething', 'waving bye-bye', 'responding to his own name', 'looking for a toy that was hidden', 'peekaboo', 'protesting at daycare drop-off', 'rocking on his hands and knees', 'knowing what "bath" means', 'clinging to a familiar adult in a new place', 'his first time in a swing at the park']],
    [9, ['pulling himself up to stand', 'picking up a small thing between thumb and finger', 'feeding himself finger foods', 'looking where someone points', 'saying "mama" and "dada" to no one in particular', 'reaching to be picked up', 'shaking his head', 'banging on a drum, or a pot, on purpose', 'a favourite book, chosen every time']],
    [10, ['cruising along the furniture', 'clapping', 'pointing', 'dropping things to watch someone pick them up', 'waving when asked to']],
    [11, ['standing alone for a moment', 'understanding "no"', 'pat-a-cake', 'handing over a toy when asked, then wanting it back', 'imitating a cough or a click']],
    [12, ['first steps', 'a first word that means something', 'a first birthday', 'drinking from a cup with help', 'putting things into a container and taking them out again']],
    [13, ['walking', 'a handful of words', 'scribbling with a crayon', 'stacking two blocks', 'bringing something over to show someone', 'pointing to ask for something']],
    [16, ['walking well and starting to climb', 'eating with a spoon, approximately', 'following a one-step instruction', 'pretending to feed a doll or a toy animal', 'several words and a firm opinion']],
    [19, ['running', 'kicking a ball', 'two-word phrases', 'saying "no"', 'noticing when someone else is upset', 'helping to undress himself']],
  ];
  const ageMonths = (() => {
    const s = String(body.age || '');
    const y = /(\d+)\s*year/.exec(s);
    const m = /(\d+)\s*month/.exec(s);
    return (y ? Number(y[1]) * 12 : 0) + (m ? Number(m[1]) : 0);
  })();
  // Past two years the table runs out, and stays out of the request rather than
  // offering an eighteen-month-old's milestones to a three-year-old.
  const band = ageMonths && ageMonths <= 24
    ? MILESTONES.filter(([from]) => from <= ageMonths).pop()
    : null;
  const pool = band ? band[1].slice() : [];
  const offered = [];
  while (pool.length && offered.length < 2) {
    offered.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }

  // Length is drawn, not left to the model. "As long as the material deserves" produced
  // two paragraphs almost every time, because a model given the room always believes the
  // material deserves it. The draw is weighted towards what the collection actually
  // looks like: of the nine labels written by hand, six are under seventy words and one
  // is a single sentence. The long form is only on offer when a note supplies something
  // real to spend it on, which is what earned the long ones their length.
  //
  // Each carries a word ceiling as well as a sentence count. A sentence count alone was
  // met with long sentences: "three sentences" came back at eighty words, strung
  // together with semicolons and dashes.
  const LENGTHS = [
    'One sentence, under 30 words.',
    'One sentence, under 30 words.',
    'Two sentences, under 45 words.',
    'Two or three sentences, under 60 words.',
    'Two or three sentences, under 60 words.',
    'Three sentences, under 60 words. Make the last one quiet rather than clever.',
  ];
  if (body.note) {
    LENGTHS.push('Two short paragraphs, under 120 words, but only if the note gives you a real occasion or story to tell. Otherwise three sentences, under 60 words.');
  }
  const LENGTH = LENGTHS[Math.floor(Math.random() * LENGTHS.length)];

  // ── The examples ─────────────────────────────────────────────────────────
  // Real labels from the collection, written by Finn's parents. They were picked for
  // range: each one makes a different move, and only one is long. With two examples, one
  // of them a paragraph-and-a-half myth, every label came back as a paragraph-and-a-half
  // myth. Whatever the examples share, the output will share, so they share as little
  // as possible. If the house style drifts, change these before changing the rules.
  const EXAMPLES = [
    {
      work: 'This is a cactus. Palm prints, washable paint on construction paper.',
      move: 'One sentence about what the artist did.',
      label: 'Six palm impressions were attempted; the sixth was abandoned as incomplete when the artist redirected the loaded hand toward his mouth.',
    },
    {
      work: 'Flowers or Ladybugs? Red shapes in washable paint and marker.',
      move: 'An invented small scene, and a question left open.',
      label: 'It was never clarified with the artist whether this piece depicts flowers or ladybugs; when asked about it, the artist ignored the question and turned his attention to his crinkly book instead. The question remains unresolved and is left for viewer interpretation.',
    },
    {
      work: 'The Colors of Autumn. Washable paint and permanent marker.',
      move: 'Provenance and condition, made specific and domestic.',
      label: 'The work reached the collection rolled up, having travelled home in the side pocket of the backpack that also held a spare bandana and half a banana, and the soft creases now running through the lower register are understood to be part of its history rather than damage to it.',
    },
    {
      work: 'Turkey: A Study. Handprints and a footprint, paint and construction paper collage.',
      move: 'A custom everyone knows, and how this one departs from it.',
      label: 'It is a rite of passage for every American or Canadian child to create handprint turkey artwork for Thanksgiving. Instead of using a single handprint, however, this study was created with multiple handprints along with a footprint, portraying a frontal view of the turkey, a unique perspective on the common avian subject.',
    },
    {
      work: 'Untitled. Washable paint on a brown paper trick-or-treat bag.',
      move: 'A straight-faced critical reading, abandoned.',
      label: 'Whether the piece is a critique of the candy economy -- a trick-or-treat bag rendered permanently unusable, its carrying capacity given over to flowers and two feet -- or simply what happened to a paper bag that afternoon cannot now be established, the artist having abandoned the argument mid-babble the moment the bubble solution came out of the paper bag. He has not returned to it since.',
    },
    {
      work: 'The Moon Rabbit. Construction paper collage, made for the Mid-Autumn Festival.',
      move: 'The long form: an occasion, then the story behind it. Rare, and earned by the occasion.',
      label: 'Created to celebrate the artist\'s first Mid-Autumn Festival, the piece depicts the mythical Moon Rabbit who can be seen in the shadows of the full harvest moon.\n\nLegend has it that the Jade Emperor wanted to find a loyal creature to help create the elixir of immortality. Disguising himself as a starving traveler on Earth, he asked forest animals for assistance. The rabbit chose to offer itself as food, and touched by this ultimate act of compassion, the Jade Emperor granted the rabbit eternal life and sent it to the lunar realm, where it spends eternity using a mortar and pestle to pound the elixir of life.',
    },
  ];
  const examples = EXAMPLES.map((x) => [
    `<example>`,
    `Work: ${x.work}`,
    `Move: ${x.move}`,
    `Label: ${x.label}`,
    `</example>`,
  ].join('\n')).join('\n\n');

  const SYSTEM = [
    'You write wall labels for a museum whose permanent collection is the work of Finn,',
    'a baby. The museum is entirely sincere. It treats the work with the seriousness it',
    'would give any other artist, and it is warm about it rather than arch — the joke, as',
    'far as there is one, is that nobody involved is joking. Never wink. No exclamation',
    'marks. Never call anything adorable.',
    '',
    '── THE STANDARD ─────────────────────────────────────────────────────────────',
    'These labels from the collection were written by the artist\'s parents. They are the',
    'target. Each one makes a different move, and they are here to show the range, not to',
    'be templates: do not borrow their subjects, their openings or their closing lines.',
    '',
    examples,
    '',
    'What they have in common:',
    '  - They are SHORT. Most are one to three sentences, around fifty words. Only one is',
    '    long, and it is long because a festival and a legend stood behind it.',
    '  - Each makes ONE move and stops. They do not set up a scene, widen out to a',
    '    reflection, and then close on a resonant final line. Pick the move, make it, end.',
    '  - They are specific. A crinkly book, half a banana, the sixth palm print. One',
    '    concrete detail does more than a paragraph of atmosphere.',
    '  - They are warm, not bureaucratic. No heights in centimetres, no date ranges, no',
    '    corridors. Logistics are the weakest thing a label can be about.',
    '  - They invent freely, and what they invent is true to a baby of that age.',
    '  - They are about HIM. Even the Moon Rabbit, mostly legend, opens on the artist\'s',
    '    first festival. Anything brought in from outside — a custom, a myth, a piece of',
    '    history, a famous person — has to come back to this artist or this work before',
    '    the label ends. A label that never touches him, or that would read the same',
    '    beside any child\'s drawing, has failed. Trivia is not a label.',
    '',
    '── IF A NOTE IS SUPPLIED ────────────────────────────────────────────────────',
    'A parent has written down something that actually happened. It is the only true',
    'thing you have and it outranks anything you can see. Build the label from it, but',
    'do not repeat it back, and do not expand every detail in it: choose the one thing in',
    'it worth carrying somewhere and carry that.',
    '',
    '── DO NOT INVENTORY THE PICTURE ─────────────────────────────────────────────',
    'The visitor is standing in front of it. Never count what is in it, name its colours,',
    'or walk the eye across it. Never work out which marks are the artist\'s and which an',
    'adult\'s, or say whose hand did what. Understand what it is of, then write about',
    'something else.',
    '',
    '── WHO IS IN THE ARTIST\'S LIFE ──────────────────────────────────────────────',
    '  - Finn is in daycare. Where a work needed adult hands they were most likely an',
    '    instructor\'s, unnamed.',
    '  - His parents are Adam and Catherine. His elder sister is Babka, a tortoiseshell',
    '    cat born September 2022. Most labels should name none of them, and never more',
    '    than one in a single label.',
    '',
    'Where a label touches what the artist can do, make it something particular to his',
    'age that month: what a baby that old is newly doing or just about to. The request',
    'offers two; use one, and it need not be either if the label has no use for it.',
    'His mouth, hands and feet are not material. Every baby puts things in his mouth and',
    'grabs his feet; saying so tells the visitor nothing about this one.',
    '',
    '── WORN-OUT PHRASING ────────────────────────────────────────────────────────',
    'All used already. Do not reuse them or reach for near-variants:',
    '  - any "consistent with ..." formulation',
    '  - any way of saying the museum left something alone or decided something',
    '  - "the studio maintains", "his file notes", "at [N] months the artist cannot yet"',
    '  - a hand, a brush or the paper going to his mouth; finding his own foot or fingers',
    '  - falling asleep afterwards, or the work fitted "between a bottle and a nap"',
    '  - the session stopping, pausing or resuming; "between the third and fourth',
    '    impressions"; "partway through"',
    '  - coming home flat in a tote, folder or backpack under something else; still',
    '    tacky; a transfer on the back; a softened corner',
    '  - propped against a cushion or bolster; an instructor bringing the paper to him',
    '',
    'Never invent a quotation from Finn. He cannot speak. Describing what he DID — ignored',
    'the question, turned to his crinkly book — is not only allowed, it is the good stuff.',
    'Do not invent other relatives, or anything medical.',
    'Return the label text and nothing else — no title, no heading, no medium line.',
  ].join('\n');

  const facts = [
    // Untitled used to arrive as just that, and with no title and no note the model had
    // no subject at all, having been told not to describe the picture. So it is asked to
    // name the subject to itself first: the label still is not ABOUT the picture, but it
    // has to grow from what the picture is of.
    body.title
      ? `Title: ${body.title}`
      : 'Untitled. Before writing, decide from the picture what it is of. That is the subject the label grows from — do not write about the missing title.',
    body.medium ? `Medium: ${body.medium}` : null,
    body.dimensions ? `Dimensions: ${body.dimensions}` : null,
    body.createdOn ? `Made on: ${body.createdOn}` : null,
    body.age ? `The artist was ${body.age} old.` : null,
    // NOT the parent's note — that goes in on its own below, because buried here among
    // five other fields it read as one more constraint rather than as the thing the
    // label is supposed to be made of.
    null,
  ].filter(Boolean).join('\n');

  let res;
  try {
    res = $http.send({
      url: ENDPOINT,
      method: 'POST',
      timeout: 120,
      headers: {
        'content-type': 'application/json',
        'x-api-key': KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        // Room to think, not room to ramble. The label itself is short, so 400 looked
        // generous — but the model returns THINKING blocks
        // before its answer, and they are billed against the same budget. A label would
        // sometimes come back empty with stop_reason: max_tokens and nothing but
        // thinking in it, which is what the diagnostic above was added to catch and
        // caught on its first outing. This is headroom for the reasoning, not a licence
        // for a longer label.
        max_tokens: 3000,
        // Cacheable, and — as of the rewrite around the two worked examples — finally
        // big enough to be cached: ~1288 tokens against Anthropic's 1024 minimum. This
        // marker sat here inert for months at ~370 tokens, on the grounds that it cost
        // nothing and would start working if the prompt ever grew. It grew.
        //
        // Whether it SAVES much is a separate question, and mostly no: entries live
        // about five minutes and this endpoint is pressed a few times a month, so most
        // calls still pay full price. It earns its keep in a sitting where several
        // drawings are labelled one after another, which is how a backlog gets cleared.
        //
        // The per-drawing facts, the angle, the length and the existing labels all ride
        // in the USER turn precisely so this block stays byte-identical between calls.
        // Anything moved up here that varies per request silently switches caching off.
        system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
            { type: 'text', text: [
              facts,
              '',
              body.note
                ? `WHAT THE PARENT WROTE. This actually happened and it outranks anything you can see. Pick the one thing in it worth carrying somewhere; do not repeat it back:\n\n${body.note}`
                : 'No note was supplied, so invent freely.',
              '',
              existing ? `How the labels already hanging in this museum open. Do not open the same way or make the same move:\n${existing}` : '',
              '',
              offered.length
                ? `What a baby of ${body.age} is typically doing or just starting to do, if the label needs it: ${offered.join('; or ')}.`
                : '',
              `Angle: ${ANGLE}`,
              `Length: ${LENGTH} This is a limit, not a target.`,
              '',
              'Write the wall label.',
            ].filter(Boolean).join('\n') },
          ],
        }],
      }),
    });
  } catch (err) {
    // A failure here is almost always the runtime not being able to reach the internet,
    // which is worth saying out loud rather than reporting as a generic 500.
    throw new ApiError(502, `Could not reach the model: ${err}`, null);
  }

  if (res.statusCode !== 200) {
    const detail = String(res.raw || '').slice(0, 300);
    throw new ApiError(502, `The model refused (${res.statusCode}). ${detail}`, null);
  }

  const parsed = res.json || {};
  const text = (parsed.content || [])
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n')
    .trim();

  if (!text) {
    // "The model returned nothing" is unactionable, and it happens: a 200 can come back
    // with no text in it. The reason is in stop_reason and in what the content blocks
    // actually were, so say both. A refusal and a truncation look identical from here
    // otherwise, and they want completely different fixes.
    const why = parsed.stop_reason || 'no stop_reason';
    const kinds = (parsed.content || []).map((part) => part.type).join(', ') || 'no content blocks';
    throw new ApiError(502,
      `The model returned no text (stop_reason: ${why}; blocks: ${kinds}).`, null);
  }

  return e.json(200, { note: text, model: MODEL });
}, $apis.requireAuth());
