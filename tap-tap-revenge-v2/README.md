# Tap Tap Revenge v2

A rhythm game for phone and desktop browsers. Plain HTML, CSS and JavaScript with no build step.

- **Play:** taps, chords and holds in 3 or 4 lanes at four difficulties. A dead-on tap is worth 100, falling to 40 at the edge of the ±135 ms window.
- **Streaks:** x2 at 10, x4 at 25, x8 at 50, x16 at 100.
- **Make charts:** record by tapping along, or place orbs on a timeline. Charts can be shared as a text code.
- **Your music:** add MP3, WAV, OGG, FLAC or unprotected M4A files. The game finds the beat and builds all four difficulties. Files stay in the browser.

## Run it

The recordings are not in git because they come to well over 100 MB. Fetch them once, then serve the folder:

```bash
python3 tools/fetch-music.py   # needs ffmpeg; downloads and checks licences
node tools/bpm.js              # measures tempos
npx serve .
npm test
```

Without `music/`, the 100 generated tracks and your own files still work.

## Music

Every recording is CC0 or CC BY. `js/songs.js` lists the artist, licence and source of each, and the game shows them on the track's page. The game's copies are shortened to two minutes and volume-levelled.

## Spotify

Not supported. Spotify's developer policy bans games, and its player never hands an app the audio needed to find the beat.

## Files

| File | What it does |
|---|---|
| `js/core.js` | beat detection, automatic charts, scoring, chart codes |
| `js/synth.js` | composes and renders the generated tracks |
| `js/audio.js` | loading, playback and the audio clock |
| `js/stage.js` | draws the highway |
| `js/editor.js` | chart editor |
| `js/app.js` | library, dialogs, play loop |
| `js/store.js` | browser storage |
