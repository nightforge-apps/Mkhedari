# Mkhedari

*მხედრის კვალი: ისწავლე შენი თამაშებიდან*

Mkhedari is a local desktop app for improving at chess through finished games. It imports your public Chess.com archive by username, scans the games with Stockfish, and makes practice positions from decisions that changed the evaluation.

**Improve** has seven training bundles, from 100–400 up to 1900–2200. Each one combines puzzles, openings, middlegames and endgames, and ends with a test of ten puzzles. The main page recommends the bundle for your level, worked out from your Chess.com and Lichess ratings. Lichess ratings are converted to the Chess.com scale first, using the [ChessGoals comparison](https://chessgoals.com/rating-comparison/).

## Run from source

Install Node.js 24 or newer and pnpm, then run the following from this folder.

```powershell
corepack pnpm install
corepack pnpm start
```

On Windows, after installing the dependencies you can also double-click **Start Mkhedari.cmd**.

Use **Import games** and enter your Chess.com username. Choose a game to analyze individually or use **Analyze games** to run through the queue. **Try a sample** opens a built-in game and runs its analysis immediately.

## Build the Windows app

```powershell
corepack pnpm dist
```

The Windows downloads in `release/` are `Mkhedari-Setup-<version>.exe`, an installer that adds Start menu and desktop shortcuts and an uninstaller, and `Mkhedari-Portable-<version>.exe`, which runs without installing. The builds aren't code-signed, so Windows SmartScreen may warn the first time you run one. To regenerate the desktop and in-app icons after editing `branding/mkhedari-icon.svg` or `mkhedari-icon-small.svg` (16 to 24 px), run `corepack pnpm icon`.

On Windows the app uses its own title bar, with game search, the language switch and a light/dark toggle next to the native minimize, maximize and close buttons. Import and analysis progress shows on the taskbar button. The window remembers its size and position, and opening the app a second time switches to the running window.

Keyboard shortcuts: **Ctrl+1** to **Ctrl+9** switch sections, **Ctrl+0** opens Improve, **Ctrl+K** searches your games, **Ctrl+,** opens Settings, and **Ctrl+I** opens Import games. The next move board has no shortcut of its own.

## Update the Windows app

Install version 0.1.1 or later once using the Windows installer. For future releases, choose **Check for updates** in the sidebar, then **Download update** and **Restart and update**. Your saved study progress carries over. The portable copy can't replace itself: **Check for updates** tells you when a newer version is out and opens its download page. Source builds update with git.

To ship an update, increase the version in `package.json` and run `corepack pnpm dist`. Create a stable release with the matching `v<version>` tag in [Mkhedari on GitHub](https://github.com/nightforge-apps/Mkhedari). Attach `latest.yml`, `Mkhedari-Setup-<version>.exe`, and its `.blockmap` from the same build. Publish the release after all files are attached. You can also attach the portable `.exe` as a separate download.

## Settings

Mkhedari speaks Georgian (default) and English. Switch with the ქარ / EN buttons in the title bar or under Settings → General. Translations live in `src/locales/`; `node scripts/i18n-keys.mjs` lists any missing Georgian strings, and the tests fail if one is missing.

Open **Settings** from the gear at the bottom of the sidebar or press **Ctrl+,**. **General** holds language, training and sound. **Visual** has ten themes (Lilac, the default, Gold, Ember, Ocean, Aurora, Amethyst, Rosé, Nord, Sand and Mono), each with a dark and a light version, plus a pure black background for OLED screens, accent colours and layout options. **Board** shows every board style and piece set as a preview card, with coordinates, arrows, animation and puzzle orientation. Settings stay the same when you switch accounts, and each card can be reset on its own. Press **Ctrl+K** to search your games.

## Fair play and security

Mkhedari is a study tool for finished games. It is built so it cannot help during a game you are playing.

- **Analysis board.** Play both colors with live Stockfish feedback, import a PGN from text or a file, or open one of your imported Chess.com or Lichess games. Step through the moves or try a different continuation. Imported PGNs are saved locally.
- **Game report.** Accuracy for both players, an evaluation graph with the key moves marked, a count of every move grade, and accuracy in the opening, middlegame and endgame. **Start review** steps through the game with a verdict, the best line and an explanation for each move. Play your own move on the board to have Stockfish grade it, or open **Engine** for its three best lines.
- **Finished games only.** Full-game reports and practice positions use finished games verified against Chess.com or Lichess, games you played against Stockfish in the app, or the built-in sample.
- **Read-only, public data.** The app reads the public Chess.com and Lichess APIs, one request at a time for each. It never signs in, never stores a password, never plays or sends moves, and never contacts the Chess.com website. Mkhedari is not affiliated with Chess.com or Lichess.
- **Locked-down app.** The installed app has no DevTools or menu, refuses remote-debugging and inspector flags, denies all browser permissions (camera, microphone, notifications, and so on), blocks navigation, new windows, and webviews, and runs its page sandboxed with context isolation. Electron fuses disable `NODE_OPTIONS` and `--inspect`, and the app loads only from its packaged archive.

Using engine help in a game you are playing breaks [Chess.com's Fair Play Policy](https://www.chess.com/legal/fair-play) and Lichess's rules. Review your games after they end.

## What you can study

- **Play Stockfish at your level.** Pick a strength from 250 to full, or let the app take it from your rating; strengths below 1320 are approximate. A finished game is saved to Your games, where the coach reviews it and your mistakes become practice positions. In any reviewed game, **Replay from here** takes your side again from that move, against Stockfish. Two players can also share the board.
- **Next move board.** Play both sides yourself. After every move the coach says why it was good or bad and which moves were better, and you can take it back and try again. Ask for a hint or the good moves with their reasons, and start from the first position or from an opening.
- Replay a whole game with an evaluation for each move. Jump to the largest turning points and compare the moves and likely replies on the board.
- Retry key positions with optional hints. Solved positions return on a spaced schedule, and missed positions come back sooner.
- Link a Chess.com and a Lichess account side by side. Games from both appear in Home, Your games, Practice, Openings and the Analysis board, and you can filter by site. **Stats** has a tab for each with its own ratings, results and puzzles. Open either account from the sidebar to sync or remove it. Removing an account deletes its games and stats from this computer. Favorites stay, and the account on the site isn’t touched.
- See whether you are improving: **Stats** compares your accuracy and blunders per game month by month, and shows how you use your clock. A game report shows the time you spent on each move and the mistakes you made in time trouble or in a hurry.
- See which themes repeat across your games and which openings you have played most often.
- **Home** shows your next game to review, recent games with their accuracy, a quick game against Stockfish or a friend, your puzzle rating and streak, a position to practise, and your training over the last week. Set your level in Settings to match puzzles to it when you have no account.
- Learn piece movement, captures, check, checkmate, stalemate, special moves, and opening principles through fixed board exercises. Each lesson finishes with three related puzzles.
- Solve 6,200 rated Lichess puzzles, more than 1,700 of them rated below 800, in Mix, Rapid, Blitz, and Bullet tracks, or choose a phase or tactic. Each track adapts separately. Rapid favors deeper calculation, Blitz marks late solves against a soft 40-second target, and Bullet counts a miss after 12 seconds by default. Timers can be adjusted or disabled in Settings.
- Choose an opening in **Library** to open its course in **Lessons**. Recommendations use your imported games and study level. Each course groups its variations into chapters and saves progress separately for White and Black. Finished lines return for review after 1, 3, 7, 14, 30 and 60 days; a wrong move or a hint brings a line back the next day.
- The library contains all 3,865 named lines from the Lichess opening list across 141 openings. Search by name, ECO code or moves, filter by first move, and replay each lesson with move explanations. Short lines include a labeled sample continuation from the catalog or a precomputed Stockfish line. **Your openings** shows your results with each opening and colour from your imported games.
- Hear from the coach on every move. In game review and on the analysis board, it says why the move was good or bad, what happens next, which move was better and why, and gives a habit to remember. It knows which side you played, so it speaks about your moves and your opponent’s differently.
- Read an explanation of every move: in game review, practice positions, puzzles and opening lines. Mkhedari reads the board for captures and exchanges, checks, forks, pins, skewers, discovered attacks, mate threats, hanging and rescued pieces, development, the centre, castling, open files and pawn structure. In analyzed games it adds Stockfish’s evaluation, its preferred move and why, the best line, and the opponent’s best answer. Explanations are built on your computer, need no internet, and are available in Georgian and English.
- Keep favourite games. **Add to favorites** on a game saves it, with its review, to `favorites.json`, a separate file from your tracked games, so syncing, switching accounts or importing more games never removes it. Save one game or all favourites as a PGN file.
- Practice endgame technique: basic mates, the ladder mate, the rule of the square, escorting a pawn, the Lucena position, and the Philidor defense.

An import finds up to 25 recent standard games: on Chess.com across the six newest available archive months, on Lichess the newest 25 games. **Load older games** under Your games adds up to 25 more each time. Lichess classical games train as rapid and correspondence games as daily. Repeated imports keep the games already saved and add newly found games. The app contacts Chess.com, and Lichess if you link it, to sync the profile, stats, and games, and contacts GitHub Releases when you check for updates. The tracked account, game history, puzzle progress, lessons, and reviews are saved to `study.json` (with a `.bak` copy) in the app’s profile folder. The app refreshes older account data when it opens.

The Chess.com tab in **Stats** shows the tracked Chess.com profile, current and best game ratings, game results, the puzzle rating range, and Puzzle Rush scores where available. The Lichess tab shows the same for Lichess, with Puzzle Storm, Streak and Racer scores. It also shows your Mkhedari puzzle rating and study progress. Chess.com’s public stats usually report the puzzle rating range instead of the current puzzle rating.

**Analysis depth** in Settings sets how far Stockfish searches: Fast (a few seconds a game), Normal (about 10 seconds) or Deep (about half a minute) on a fast eight-core computer. Several Stockfish processes share the positions, using up to three quarters of the processor's threads at low priority. The engine scans every position with a node budget, then checks your moves that it rates below best, and any sacrifices, again much deeper. It returns up to five confirmed turning points. A move is brilliant when it is the engine’s choice, gives up material that cannot be safely taken, and you are not already lost, as on Chess.com. A move is great when it is the engine’s choice and every other move is clearly worse. Finding great moves adds a few seconds. Its themes are based on the engine lines and board state.

Puzzle placement starts near the applicable game rating plus 250 points, bounded to 400–2,600. A current Chess.com tactics rating, when available, adjusts that estimate by up to 75 points. The first ten distinct puzzles use a faster update rate. Chess.com and Mkhedari puzzle ratings remain separate.

## Checks

```powershell
corepack pnpm test
corepack pnpm build
corepack pnpm exec node scripts/smoke.mjs
corepack pnpm exec node scripts/motion-smoke.mjs
```

The desktop smoke test uses a temporary profile. Add `--live` to verify import against Chess.com’s public archive.

## License and sources

Mkhedari is licensed under GPL-3.0-only. See [LICENSE](LICENSE).

- [Chess.com Published Data API](https://www.chess.com/news/view/published-data-api) provides the public game archives.
- [Stockfish.js 19.0.1](https://github.com/nmrugg/stockfish.js/tree/v19.0.1) provides the GPLv3 Stockfish engine and its corresponding source. Mkhedari uses the single-threaded lite engine.
- [Lichess puzzle database](https://database.lichess.org/#puzzles) provides the bundled puzzles under CC0. Rebuild with `node scripts/build-puzzles.mjs <path to lichess_db_puzzle.csv.zst>` to pick a new set, or add `--easy` to keep the current puzzles and only add more easy ones. The current bundle starts around 400. Lessons on special moves can use related easy puzzles when the bundle lacks easy examples of that exact move.
- [Lichess chess-openings](https://github.com/lichess-org/chess-openings/tree/3ba6b20d31b2e6125cb0e6a2e792f400717d9d39) provides opening names and positions under CC0.
- [Cburnett chess pieces](https://github.com/lichess-org/lila/tree/5233cf9c6654dc1444ab298e67a9e87bd1a6e1e4/public/piece/cburnett) by Colin M. L. Burnett and [Merida chess pieces](https://github.com/lichess-org/lila/tree/5233cf9c6654dc1444ab298e67a9e87bd1a6e1e4/public/piece/merida) by Armando Hernandez Marroquin are redistributed under [GPLv2 or later](https://github.com/lichess-org/lila/blob/5233cf9c6654dc1444ab298e67a9e87bd1a6e1e4/COPYING.md).
- [Fantasy](https://github.com/lichess-org/lila/tree/5233cf9c6654dc1444ab298e67a9e87bd1a6e1e4/public/piece/fantasy), [Celtic](https://github.com/lichess-org/lila/tree/5233cf9c6654dc1444ab298e67a9e87bd1a6e1e4/public/piece/celtic), and [Spatial](https://github.com/lichess-org/lila/tree/5233cf9c6654dc1444ab298e67a9e87bd1a6e1e4/public/piece/spatial) by Maurizio Monge are distributed under the [MIT License](public/pieces/monge-MIT.txt).
- [RhosGFX chess pieces](https://github.com/lichess-org/lila/tree/5233cf9c6654dc1444ab298e67a9e87bd1a6e1e4/public/piece/rhosgfx) by RhosGFX are available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- [FiraGO](https://github.com/bBoxType/FiraGO/tree/5bbcb9d066ab563686ed1de1e6f62eec0148e82d) by bBox Type (Carrois Corporate and HERE Europe), version 1.001, is the Georgian interface font. The unmodified WOFF2 files in `src/fonts/` are distributed under the [SIL Open Font License 1.1](src/fonts/FiraGO-OFL.txt).
