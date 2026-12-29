# Jamaal Randall · Portfolio 2027

Seven static pages for jamaalrandall.com. A single project collection feeds the homepage, project studies, engineering index and metadata. The build uses Node’s native TypeScript support, HTML, CSS and a small browser script. No runtime dependencies, analytics, secrets, model calls or remote font requests.

## Review the work

The standalone review document opens directly in a browser. Use the résumé link to download the PDF. Internal navigation uses URL fragments so the whole experience can travel in one file. It includes the media, fonts and PDF. Contact submissions are disabled. Email, LinkedIn and GitHub are ordinary outbound links.

Try **See the song**, set the slider to 1:10, then select **The reveal**. Open O.R.A. and compare both sharing decisions. Change the view and play pose in Isla. In SnackCheck, compare Coca-Cola with the missing-sugar example.

For the separate production build, use Node 24 or Node 22.18+ from the project root.

```sh
npm ci
npm run check
npm run build
npm run preview
```

Open [the local preview](http://127.0.0.1:5182/). The preview server only listens on the loopback interface. Change the port with `npm run preview -- --port 5183`. The included `dist` is ready to serve. The build regenerates it from scratch, so edit the sources.

`npm run review` rebuilds the site and writes `.review/Portfolio_2027.html`. The portable version is larger because every asset is inside it. Keep it outside the production publish directory.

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

TypeScript passed. All 19 tests passed under Node 26.7.0 with jsdom 29.1.1 available. `npm test` rebuilds the portable review and runs all checks. Nine use only Node. The other ten use jsdom and explicitly skip if it is absent. To reproduce those checks in a clean project, install a temporary test dependency after `npm ci` or point `JSDOM_PATH` at an existing jsdom installation.

```sh
npm install --no-save --package-lock=false --ignore-scripts jsdom@29.1.1
npm test
```

The tests invoke the server handler in memory, parse generated files and exercise the client with a simulated DOM. They check the seven pages and their internal links, social metadata, existing fragments, redirects, simulated form responses, byte ranges, mobile menu, demo state changes, and navigation in the offline copy. No message was submitted. The 70-second sample reads -10.57 dBFS, 1973.7 Hz and 2.08 relative. Declining a handoff prevents Echo’s suggestion from appearing. The recording was separately checked by decoding sample frames. Browser playback remains a release check.

### Measured file sizes

| Entry | Earlier local bytes | Current local bytes | Earlier compressed estimate | Current compressed estimate |
| --- | ---: | ---: | ---: | ---: |
| Home | 3,363,904 | 511,837 | 3,305,345 | 478,605 |
| Engineering | 6,322 | 119,085 | 2,410 | 90,686 |

Build digest `fc32f212fa30`. Original revision `f578a9a6f2daa056fe596b14af97bf9f91a883c0`. Each page counts its HTML, CSS and JS once with gzip level 9, plus local images and font at file size. This includes the larger portrait and below-fold work tiles. It excludes three remote images on the original homepage, HTTP overhead, browser-selected icons, linked PDFs, media loaded on interaction and browser caches. The shared script is 4,062 bytes compressed. Engineering grew from a plain text entrance to the shared design. The homepage estimate fell 85.5%. These totals do not measure load time.

The 1,653,622-byte square portrait PNG became a 64,444-byte 760 px WebP and a 20,734-byte 400 px alternative. Reproduce with Sharp by resizing the original to the target width and encoding WebP at quality 84. See the build page for the public summary.

## Hosting and rollback

Netlify uses Node 24, the build command `npm run build` and the publish directory `dist`. Keep directory indexes intact for both engineering URLs. The build writes four 301 redirects for résumé links. Preview the changes and verify the existing form definition before release. Roll back with the previous successful Netlify deploy, then revert the release commit in Git.
