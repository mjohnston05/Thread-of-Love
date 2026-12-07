THE THREAD OF LOVE - BROWSER VERSION

A British Literature class project based on Mary Wroth's Sonnet 77.

PLAY LOCALLY
Double-click index.html. All artwork and scripts are included; no Python,
installation, paid hosting, or external font service is needed.

CONTROLS
WASD: move. E: interact with obstacles. F: pick up key / unlock door.
Q: pause / resume. Space: continue or respawn. 1, 2, 3: answer questions.
The compact pause menu includes Resume, Restart, and Showcase Mode.
Touch controls are shown on touch devices.

GITHUB PAGES UPLOAD
1. Open https://github.com/mjohnston05/Thread-of-Love/tree/root
2. Choose Add file > Upload files.
3. Drag the CONTENTS of this folder into GitHub: index.html, style.css,
   game-data.js, engine.js, game.js, favicon.ico, .nojekyll, README.txt,
   and the assets folder. Do not upload the ZIP itself or a parent folder.
4. Choose Commit changes and commit to the root branch.
5. In Settings > Pages, use Deploy from a branch, branch root, folder /(root).
6. Wait for GitHub's Pages deployment to complete. The site address is:
   https://mjohnston05.github.io/Thread-of-Love/

The repository README.md may remain. index.html is the website entry point.
The Python game is separate; only the browser folder contents are needed.

GAMEPLAY
Only one thread and one key spawn in normal play. Each new attempt randomly
chooses an exit/thread and one of four key spots. Death restores all obstacles
and starts another randomized attempt. Standing still fades the light to black
after the initial five-second grace period; movement restores it gradually.
Showcase Mode reveals all four routes and all four possible key locations.
Showcase markers are previews; one actual key and exit still control winning.

No accounts, analytics, or player data storage are used by this game.

The bottom-right exit/thread never spawns with the bottom-right key.
All other route/key combinations are allowed.
