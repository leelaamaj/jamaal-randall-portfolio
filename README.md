# Jamaal Randall · Portfolio 2027 V2

This branch presents Jamaal’s portfolio as a digital business card. It starts from `portfolio-2027-v1` at `8978e27`. Compare the branches before deciding what to publish.

## Explore the card

- **Hover** lifts the card as soon as the mouse enters. It follows the pointer up to 4° and settles on exit. Touch and reduced motion keep it still. Set `data-tilt` on `.paper` to change the angle in degrees or use `0` to turn it off.
- **View work** opens a short list of O.R.A., JAZZMAN, Isla and SnackCheck. Each entry opens the full project. **All work** returns to the list.
- **Portrait** opens a short biography and experience. **Back to card** or Escape brings back the front. Direct links to `/#work`, `/#about`, `/#contact`, `/#experience` and `/#offers` still work.
- **Save contact** downloads a vCard with public professional details. **Email me** opens the default email app. The form is under About, then Contact. It submits only on the production domain.
- **Play** starts JAZZMAN. The 144 bars turn slowly around the still portrait. Ripples spread across the card and background as the track plays. Changing card sections keeps the same player. Opening a separate project stops it. On the JAZZMAN project page the ripples start at the cover art.
- **Cover art** opens the record visualizer. Seek through the waveform or select a scene. **Track title** opens eight listening destinations and a link to the full project.
- **Résumé**, **LinkedIn** and **GitHub** stay available along the bottom.

## Run locally

Use Node 24 or 22.18+.

```sh
npm ci
npm run check
npm run build
npm run preview
```

The [preview server](http://127.0.0.1:5182/) listens only on loopback. Select another port with `npm run preview -- --port 5183`. Build output in `dist` is regenerated each time.

`npm run review` also writes the standalone `.review/Portfolio_2027.html`. Its embedded assets include the artwork, fonts, JAZZMAN recording, O.R.A. video, vCard and résumé. Navigation uses URL fragments. The form is disabled. The recording plays offline. The optional SoundCloud fallback requires an internet connection.

## Test

```sh
npm install --no-save --package-lock=false --ignore-scripts jsdom@29.1.1
npm test
```

Without jsdom the optional DOM tests skip. To use an existing installation, set `JSDOM_PATH` to its module directory. The tests cover all seven pages, legacy links, structured data, responsive menu controls, project demos, vCard contents, contact handling, back navigation in the standalone review, and byte-range requests for the recording, video and PDF.

Playback tests simulate native audio and SoundCloud events, including rapid cancellation, stale callbacks, blocked scripts, seeking, replay and navigation while playing. Before release, check real playback and contact delivery on the target host. The tests never send an inquiry.

## Files and media

The portrait spectrum follows the audio clock. Each frame in `src/portrait-spectrum.json` stores 16 frequency bands, a broadband transient and a separate bass impact value at 30 frames per second. The player interpolates these samples and reads the last four frames for the falling peak markers. A fast attack in the 40–122 Hz range pushes the bars outward while sustained notes leave room for the next kick. The portrait’s `data-bass` setting controls the extra movement from 0 to 100 and defaults to 80.

The ring turns once every 52 seconds of playback. Each contour samples an earlier point in the recording according to its distance from the center. Seeking moves both the ring and the waves to the selected point. Pausing or ending the track fades the paper back to its original color. Reduced motion or the editor’s motion switch disables both effects.

To regenerate the measurements, decode the approved MP3 to a 44.1 kHz stereo 16-bit PCM WAV and run `python3 scripts/spectrum.py /path/to/song.wav` with NumPy installed. The WAV stays outside the repository.

- `src/card.mjs` renders the card. `src/contact.mjs` generates the vCard. `src/projects.ts` is the source for projects, contact details and titles.
- `src/pages.mjs` renders the project studies, engineering index, build notes and shared music controls. `static/client.js` handles navigation, SVG curves, audio and project demos. `static/style.css` contains the responsive design.
- `static/media` includes the [original JAZZMAN artwork](https://music.apple.com/us/album/jazzman-single/1813529685), separate AI-assisted storyboard images, the O.R.A. recording, native Isla render studies, illustrations and portraits. The waveform uses 65 groups of 193 measurements from the recording. The exact readings are available in the record viewer.
- The website serves the approved 192 kbps MP3 at `/media/jazzman.mp3`. The first Play click requests it. The card and visualizer share one audio timeline. If playback fails, visitors can try the [SoundCloud widget](https://developers.soundcloud.com/docs/api/html5-widget) or open direct listening links. Closing the visualizer pauses playback.
- The public MP3 and standalone HTML both allow people to save the recording. The build includes only `static/media/jazzman.mp3` among audio assets. Keep masters, other audio and standalone reviews outside the published directory. Publish only `dist`.
- `src/snackcheck.json` includes examples using [Open Food Facts](https://world.openfoodfacts.org/) data under ODbL and a synthetic missing-data case. DM Serif Display is bundled under the SIL Open Font License in `static/fonts/OFL.txt`.
- `dist/measurements.json` lists file sizes and a build digest. Its baseline in `src/baseline.json` refers to the original site before V1.

## Hosting

Netlify uses Node 24, `npm run build` and the `dist` directory. Preserve the directory indexes and four résumé redirects. Check the form configuration before release. A branch comparison does not require a production deploy.
