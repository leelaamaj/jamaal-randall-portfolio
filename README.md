# Jamaal Randall · Portfolio 2027

Seven static pages for jamaalrandall.com. A single project collection feeds the homepage, project studies, engineering index and metadata. The build uses Node’s native TypeScript support, HTML, CSS and a small browser script. No runtime dependencies, analytics, secrets, model calls or remote font requests.

## Review the work

The standalone review document opens directly in a browser. Use the résumé link to download the PDF. Internal navigation uses URL fragments so the whole experience can travel in one file. It includes the media, fonts and PDF. Contact submissions are disabled. Email, LinkedIn and GitHub are ordinary outbound links.

Press **Play JAZZMAN** on the homepage or the JAZZMAN page. Open **See the song**, set the slider to 1:10, then select **The reveal**. Open O.R.A. and compare both sharing decisions. Change the view and play pose in Isla. In SnackCheck, compare Coca-Cola with the missing-sugar example.

For the separate production build, use Node 24 or Node 22.18+ from the project root.

```sh
npm ci
npm run check
npm run build
npm run preview
```

Open [the local preview](http://127.0.0.1:5182/). The preview server only listens on the loopback interface. Change the port with `npm run preview -- --port 5183`. The generated `dist` directory is ready to serve. The build regenerates it from scratch, so edit the sources.

`npm run review` rebuilds the site and writes `.review/Portfolio_2027.html`. The portable version is larger because every asset is inside it. Keep it outside the production publish directory.

## Audio preview

On a checkout without the recording, the interactive record stays usable in silence and visitors have an Apple Music link. To enable full playback for a private review, place the artist’s approved 192 kbps listening copy at `static/media/jazzman.mp3` before building. Keep the audio out of the public repository unless the owner authorizes its distribution. A build that contains the song must be treated as a copy of the complete recording.

Opening a page, opening the record and selecting a cue never start playback. Both controls share a single audio element. The waveform summarizes the measured energy of the recording in 65 segments. Use the keyboard or pointer to seek. While the track plays, the visualizer follows the media clock and shows the corresponding frame. Closing the visualizer or leaving the page pauses audio.

When the song is present, the production build assigns the MP3 source only on an explicit play action. The offline review contains one embedded copy so playback works without a server. Both include the complete 192 kbps stereo listening copy from the artist’s JAZZMAN project. The original WAV is excluded. Publishing either version makes the MP3 accessible to visitors.

## Files

The homepage, JAZZMAN page and social card use the original [Lee Wolfé single artwork](https://music.amazon.com/albums/B0F87X79SQ). The 1,000 × 1,000 cover is served locally as WebP with the full frame intact. The AI-assisted club scenes belong to the video treatment. The case study links to the [released single](https://music.apple.com/us/album/jazzman-single/1813529685).

- `src/projects.ts` contains typed project entries, titles and contact destinations.
- `src/pages.mjs` renders the shared layout and page-specific controls.
- `src/snackcheck.json` contains four selected cases, including a synthetic one. Product data comes from [Open Food Facts contributors](https://world.openfoodfacts.org/) under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
- `static/client.js` handles progressive enhancement, dialog controls, consent, test traces, captured poses, video and form state.
- `static/media` holds the artist’s JAZZMAN assets, the data record, the original O.R.A. demo, a frame from it, native Isla renders, and optimized portraits. The three homepage tiles for O.R.A., Isla and SnackCheck are AI-generated editorial illustrations. The cat illustration is separate from the native renders. The video treatment uses the three-shot storyboard because the teaser file was unavailable.
- DM Serif Display is bundled under the SIL Open Font License in `static/fonts/OFL.txt`. The review document includes the license.
- `src/baseline.json` records the earlier revision. `dist/measurements.json` records the per-file sizes and a digest of the two entry pages and their measured assets.

The player was exercised with 100 rapid play/pause pairs, delayed metadata, 772 seeks through all 193 samples in both directions, replay, stale events and page changes. The in-memory preview handler was tested with 512 requests in batches of 32. This does not establish live server capacity.

## Checks completed on December 29, 2026

TypeScript passed. All 29 tests passed under Node 26.7.0 with jsdom 29.1.1 available. `npm test` rebuilds the portable review and runs all checks. Eleven use only Node. The other eighteen use jsdom and explicitly skip if it is absent. The eight player-specific checks run when the MP3 is installed. To reproduce those checks in a clean project, install a temporary test dependency after `npm ci` or point `JSDOM_PATH` at an existing jsdom installation.

```sh
npm install --no-save --package-lock=false --ignore-scripts jsdom@29.1.1
npm test
```

The tests invoke the server handler in memory, parse generated files and exercise the client with a simulated DOM. They check the seven pages and their internal links, social metadata, existing fragments, redirects, simulated form responses, byte ranges, mobile menu, demo state changes, and navigation in the offline copy. No message was submitted. The 70-second sample reads -10.57 dBFS, 1973.7 Hz and 2.08 relative. Declining a handoff prevents Echo’s suggestion from appearing. The offline copy of the MP3 matched the local track byte for byte. A separate full PCM decode produced 8,487,998 stereo frames at 44.1 kHz, matching the master. Browser playback remains a release check.

### Measured file sizes

| Entry | Earlier local bytes | Current local bytes | Earlier compressed estimate | Current compressed estimate |
| --- | ---: | ---: | ---: | ---: |
| Home | 3,363,904 | 521,815 | 3,305,345 | 481,194 |
| Engineering | 6,322 | 126,229 | 2,410 | 92,614 |

Build digest `4c07e04927c8`. Original revision `f578a9a6f2daa056fe596b14af97bf9f91a883c0`. Each page counts its HTML, CSS and JS once with gzip level 9, plus local images and font at file size. This includes the larger portrait and below-fold work tiles. It excludes three remote images on the original homepage, HTTP overhead, browser-selected icons, linked PDFs, media loaded on interaction and browser caches. The shared script is 5,206 bytes compressed. Engineering grew from a plain text entrance to the shared design. The homepage estimate fell 85.4%. These totals do not measure load time.

The 1,653,622-byte square portrait PNG became a 64,444-byte 760 px WebP and a 20,734-byte 400 px alternative. Reproduce with Sharp by resizing the original to the target width and encoding WebP at quality 84. See the build page for the public summary.

## Hosting and rollback

Netlify uses Node 24, the build command `npm run build` and the publish directory `dist`. Keep directory indexes intact for both engineering URLs. The build writes four 301 redirects for résumé links. Preview the changes and verify the existing form definition before release. Roll back with the previous successful Netlify deploy, then revert the release commit in Git.
