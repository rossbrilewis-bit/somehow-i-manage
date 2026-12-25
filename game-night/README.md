# Game Night

Scorecards for 500, Coon-Can, Dumble and Yahtzee, plus three playable games. It works offline and saves on the device.

- **Quarter Acre**: a New Zealand property trading game for 2–6.
- **Backblocks**: settle and trade across a hex island, for 2–4.
- **On Ya Noggin**: hold the phone to your forehead and guess the word.

The three games are original. They use well-known kinds of mechanics with their own names, boards, prices, card text and art.

`www/` is the whole app, with no build step: open `www/index.html` in a browser. Rules live in `*-engine.js`, screens in `*-ui.js`.

```bash
node test/sim.mjs 300          # computer-only games, rules checked at every step
node test/ui.mjs all           # phone-sized browser checks (needs Playwright)
npm run apk                    # GameNight.apk (needs Java 21 and an Android SDK)
```

Sign every release with the same key (see `scripts/build-apk.sh`), or Android will refuse to update the app and an uninstall loses saved games.
