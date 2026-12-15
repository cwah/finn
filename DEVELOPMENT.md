# Developing Finnbook and FinnArt

Finnbook and FinnArt have separate frontends, dev servers and tests. In production they share one origin, one PocketBase instance and one sign-in. Finn Unwrapped runs inside Finnbook and has its own [standalone demo instructions](unwrapped/README.md#run-the-demo-locally).

## Running locally

Both frontends use native JavaScript modules. Neither needs a build step or a package install.

For the family apps, follow [Finnbook’s setup guide](scrapbook/DEVELOPMENT.md) to start PocketBase on port 8090 and create accounts. Run PocketBase from `scrapbook/` so both apps use the same local database in `scrapbook/pb_data/`.

Run each command from the repository root in a separate terminal.

```sh
(cd scrapbook && python3 serve.py)  # http://localhost:8765/
(cd gallery && python3 serve.py)    # http://localhost:8766/
```

The ports give the local sites separate origins, so sign in to each one. To work without PocketBase, use the [Finnbook demo](scrapbook/README.md#repository-layout) or [FinnArt’s fictional collection](gallery/DEVELOPMENT.md#choose-a-collection).

Run the test suites independently from the repository root.

```sh
(cd scrapbook && npm test)
(cd gallery && npm test)
```

## Sharing PocketBase

- **Schema.** [One migrations directory](scrapbook/pb_migrations/) covers both sites. Finnbook uses `posts`, `photos`, `users` and `config`. Prefix gallery-specific collections with `gallery_` and reuse `users` for accounts.
- **Sign-in.** [Finnbook’s client](scrapbook/js/pb.js) and [FinnArt’s session module](gallery/js/session.js) use the same `scrapbook.auth` key in `localStorage`. Change the key or record format in both places together or one site will appear signed out.
- **Security.** Both sites can read the same session in production. Keep third-party scripts off both pages. Shared [PocketBase hooks](deploy/pb_hooks/) run for the whole service.

## Installation and sharing

Each app has its own manifest, icons, service worker and standalone window. The manifest IDs are `/` for Finnbook and `/gallery/` for FinnArt. The [Finnbook worker](scrapbook/sw.js) passes through requests under `/gallery/` so the [gallery worker](gallery/sw.js) can handle them.

On Android with Chrome, installed apps appear in the system share sheet. On iOS, open the app and use its file picker.

| Share target | Accepts | Opens |
| --- | --- | --- |
| Finnbook | Images, video and motion photos | A new memory with the files attached |
| FinnArt | Images | The studio at `/gallery/admin.html` with the drawing loaded |

The receiving worker intercepts the share POST, stores the files temporarily in Cache Storage and returns a 303 redirect. The destination page retrieves the files and passes them through the same input handler as a manual selection. That keeps Live Photo pairing, motion photo splitting, poster frames, smart cropping and Finnbook’s 30-second clip limit consistent.

## Caching and offline use

Both workers try the network first for code and fall back to cached files if the request fails. A stale module once broke sign-in, and a service worker cache can survive a hard reload.

Finnbook caches the app shell and previously viewed images. It fetches the timeline from PocketBase so deleted posts don’t reappear from a cached feed. Video range requests go straight to the network so seeking works.

FinnArt precaches the sample drawings listed in [the artwork manifest](gallery/data/artworks.json). The static collection can work offline. The private collection still needs PocketBase.

## Deploying

[Render’s blueprint](render.yaml) runs one container with one persistent disk. PocketBase serves the API, Finnbook at `/` and FinnArt at `/gallery/`. Keep the trailing slash so relative asset URLs resolve inside the gallery.

Use the repository root as the Docker build context. The [Dockerfile](deploy/Dockerfile) copies files from both apps. See the [deployment guide](deploy/DEPLOY.md) for setup and operational checks.
