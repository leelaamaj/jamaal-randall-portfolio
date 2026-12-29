# Jamaal Randall · Portfolio 2027

Seven static pages for jamaalrandall.com. A single project collection feeds the homepage, project studies, engineering index and metadata. The build uses Node’s native TypeScript support, HTML, CSS and a small browser script. The pages have no runtime framework, analytics, secrets, model calls or remote fonts. Music playback uses the SoundCloud Widget API after a visitor presses Play.

## Review the work

The standalone review document opens directly in a browser. Use the résumé link to download the PDF. Internal navigation uses URL fragments so the whole experience can travel in one file. It includes the artwork, video, fonts and PDF. Playing the song requires an internet connection. Contact submissions are disabled. Email, LinkedIn and GitHub are ordinary outbound links.

Press **Play JAZZMAN** on the homepage or the JAZZMAN page. Open **See the song**, set the slider to 1:10, then select **The reveal**. Open O.R.A. and compare both sharing decisions. Change the view and play pose in Isla. In SnackCheck, compare Coca-Cola with the missing-sugar example.

For the separate production build, use Node 24 or Node 22.18+ from the project root.

```sh
npm ci
npm run check
npm run build
npm run preview
```

Open [the local preview](http://127.0.0.1:5182/). The preview server only listens on the loopback interface. Change the port with `npm run preview -- --port 5183`. The generated `dist` directory is ready to serve. The build regenerates it from scratch, so edit the sources.

`npm run review` rebuilds the site and writes `.review/Portfolio_2027.html`. The portable version embeds local assets and excludes the song itself. Keep it outside the production publish directory.

## Streaming JAZZMAN

Opening the page, inspecting the record or selecting a cue stays silent. Pressing Play loads the [SoundCloud player](https://developers.soundcloud.com/docs/api/html5-widget) for [Lee Wolfé’s track](https://soundcloud.com/leelaamajwolfe/jazzman). Both controls share a single widget. The button shows Cancel while the player loads and changes to Pause when SoundCloud confirms playback. A pause signal during setup cannot cancel the request. If the script fails, the native player and a link to the recording remain available. Automatic playback and download buttons are disabled. The iframe receives playback permission only after the visitor’s click. The provider handles audio delivery. If a browser requires a second tap, use the native SoundCloud control. Closing the visualizer pauses the stream. Leaving the page removes it.

The waveform shows 65 segments based on 193 readings from the recording. Both sliders follow SoundCloud progress events and work in silence before playback. The artist’s [release page](https://leewolfe.komi.io/music/jazzman) and [music service listing](https://song.link/i/1813529686) supply the eight direct links. They remain accessible if SoundCloud or JavaScript is blocked.

Keep recordings out of the project. Git ignores common audio formats and the build filters them out of the static directory. No public page or review document needs a copy of the song. Like any online stream, this cannot prevent someone from recording playback.

## Files

The homepage, JAZZMAN page and social card use the original [Lee Wolfé single artwork](https://music.amazon.com/albums/B0F87X79SQ). The 1,000 × 1,000 cover is served locally as WebP with the full frame intact. The AI-assisted club scenes belong to the video treatment. The case study links to the [released single](https://music.apple.com/us/album/jazzman-single/1813529685).

- `src/projects.ts` contains typed project entries, titles and contact destinations.
- `src/pages.mjs` renders the shared layout and page-specific controls.
- `src/snackcheck.json` contains four selected cases, including a synthetic one. Product data comes from [Open Food Facts contributors](https://world.openfoodfacts.org/) under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
- `static/client.js` handles progressive enhancement, dialog controls, consent, test traces, captured poses, video and form state.
- `static/media` holds the artist’s JAZZMAN assets, the data record, the original O.R.A. demo, a frame from it, native Isla renders, and optimized portraits. The three homepage tiles for O.R.A., Isla and SnackCheck are AI-generated editorial illustrations. The cat illustration is separate from the native renders. The video treatment uses the three-shot storyboard because the teaser file was unavailable.
- DM Serif Display is bundled under the SIL Open Font License in `static/fonts/OFL.txt`. The review document includes the license.
- `src/baseline.json` records the earlier revision. `dist/measurements.json` records the per-file sizes and a digest of the two entry pages and their measured assets.

## Checks completed on December 29, 2026

TypeScript passed. All 36 checks passed under Node 26.7.0 with jsdom 29.1.1 available. The widget tests simulate provider events. They cover 100 rapid play and cancel pairs, 772 seeks across all 193 samples, replay, an initial pause event, stale events, blocked scripts, failed widget initialization and navigation. The preview handler served 512 in-memory requests in batches of 32 for pages, video and PDF ranges. This does not measure the live server’s capacity. A separate build with seven dummy audio files excluded all seven.

Run the following after `npm ci`. The DOM tests skip when jsdom is unavailable. You can also set `JSDOM_PATH` to an existing installation.

```sh
npm install --no-save --package-lock=false --ignore-scripts jsdom@29.1.1
npm test
```

The tests invoke the server handler in memory, parse generated files and exercise the client with a simulated DOM. They check the seven pages and their internal links, social metadata, existing fragments, redirects, simulated form responses, byte ranges, mobile menu, demo state changes, and navigation in the offline copy. No message was submitted. The 70-second sample reads -10.57 dBFS, 1973.7 Hz and 2.08 relative. Declining a handoff prevents Echo’s suggestion from appearing. The SoundCloud widget page identified JAZZMAN by Lee Wolfé. Listening in a browser remains a release check.

### Measured file sizes

| Entry | Earlier local bytes | Current local bytes | Earlier compressed estimate | Current compressed estimate |
| --- | ---: | ---: | ---: | ---: |
| Home | 3,363,904 | 529,433 | 3,305,345 | 483,090 |
| Engineering | 6,322 | 131,652 | 2,410 | 94,227 |

Build digest `308de7e151ae`. Original revision `f578a9a6f2daa056fe596b14af97bf9f91a883c0`. Each page counts its HTML, CSS and JS once with gzip level 9, plus local images and font at file size. This includes the larger portrait and below-fold work tiles. It excludes three remote images on the original homepage, HTTP overhead, browser-selected icons, linked PDFs, media loaded on interaction and browser caches. The shared script is 6,375 bytes compressed. Engineering grew from a plain text entrance to the shared design. The homepage estimate fell 85.4%. These totals do not measure load time.

The 1,653,622-byte square portrait PNG became a 64,444-byte 760 px WebP and a 20,734-byte 400 px alternative. Reproduce with Sharp by resizing the original to the target width and encoding WebP at quality 84. See the build page for the public summary.

## Hosting and rollback

Netlify uses Node 24, the build command `npm run build` and the publish directory `dist`. Keep directory indexes intact for both engineering URLs. The build writes four 301 redirects for résumé links. Preview the changes and verify the existing form definition before release. Roll back with the previous successful Netlify deploy, then revert the release commit in Git.
