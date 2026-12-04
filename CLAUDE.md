# Notes for Claude — Numa

Read this before touching the project. The user (Matthieu, GitHub `Mnfinity`) speaks casual French: reply in French, short and direct.

## GitHub repository

- Repo: `Mnfinity/Numa` — https://github.com/Mnfinity/Numa.git
- Branch: `main`
- If the folder is not a git repo yet:
  ```
  git init
  git add .
  git status            # check the list (see "Never commit")
  git commit -m "Numa 1.0"
  git branch -M main
  git remote add origin https://github.com/Mnfinity/Numa.git
  git push -u origin main
  ```
- After that: `git add .` → `git status` → `git commit -m "1.1: what changed"` → `git push`
- Never push or create a Release without the user's approval.
- Local folder on the user's PC: `D:\vibecode\Cours` (may be renamed `Numa`).

## Never commit

- `app/cours.keystore` (signing key), `*.apk`, `build/`, `.gradle/`, `local.properties`.
- No API keys (Gemini keys start with `AIza` or `AQ.`). Keys are entered in the app and stay on the tablet. Before every commit, `git grep -nE "AIza|AQ\.Ab" -- ':!CLAUDE.md'` must find nothing.

## Editing the app

- Source lives in `dev/parts/` (`a.js main.js ink.js boot.js`, `base.css ink.css end.css`).
- `app/src/main/assets/www/app.js` and `style.css` are generated: do not edit them by hand. Rebuild:
  ```
  cd dev/parts
  cat a.js main.js ink.js boot.js > ../../app/src/main/assets/www/app.js
  cat base.css ink.css end.css > ../../app/src/main/assets/www/style.css
  node --check ../../app/src/main/assets/www/app.js
  ```
- Android bridge: `app/src/main/java/com/matthieu/cours/MainActivity.java`.
- The UI is in French.

## Versioning and building

- In `app/build.gradle`, `versionCode` must ALWAYS go up by 1 for every APK, otherwise the update will not install. `versionName` is the displayed version, chosen by the user (currently `1.0`).
- Never change `applicationId` (`com.matthieu.cours`) or the signing key: the app would stop updating and the user would lose their notes.
- Build: `gradle assembleRelease` (Gradle 8, SDK 35) → `app/build/outputs/apk/release/app-release.apk`, rename it `Numa.apk`.
- Expected certificate SHA-256: `294c0be77b877b494b257d588e6730fa711f0d2ef8923be9f13f1aa912e0b9ca` (check with `apksigner verify --print-certs`).

## Publishing a Release

Tag `v` + versionName, attach the APK (users download `Numa.apk` from the Releases page):
```
gh release create v1.0 Numa.apk --title "Numa 1.0" --notes "..."
```
Without `gh`: github.com/Mnfinity/Numa → Releases → "Draft a new release" → tag `v1.0` (create on publish) → title → drag `Numa.apk` → Publish. The user is signed in to GitHub in Chrome on his tablet and his PC.
A new release tag must always be higher than the previous one.

## How it was done the first time (2026-12-04) — read this if you are a cloud agent

The project was built in a cloud sandbox, then copied to the user's Windows PC and pushed from there. What worked and what did not:

- **Copying files to the PC**: `device_commit_files` with `stagedPath` under `/mnt/user-data/outputs/...` → `devicePath` `D:\vibecode\Cours\...`. After rewriting a file in the outputs folder, WAIT a few seconds before committing it, then re-stage it with `device_stage_files` to check the PC really got the new version (once, a file rewritten just before the commit was sent in its old version).
- **No GitHub access from the sandbox**: no GitHub account is linked to Claude, `gh` in the sandbox has no valid token, and the built-in browser on the PC is not signed in to GitHub. The push has to happen on the PC, which already has the user's GitHub credentials (Git Credential Manager, account `Mnfinity`).
- **Computer use limits on the PC** (Windows, 3 monitors, main one "R27qe"): terminals (Git Bash, cmd, PowerShell) and File Explorer are click-only — no typing, so no shell commands and no moving/renaming folders. Do not try to get around this (e.g. the Wish/Tcl console or Git GUI custom "Tools" commands).
- **What worked: Git GUI** (full access):
  1. `computer_resolve_access` + `computer_request_access` for **"Git GUI"** AND **"wish.exe"** (the window belongs to `C:\Program Files\Git\ucrt64\bin\wish.exe`). Do NOT open the app named "Wish": that starts a bare Tcl console.
  2. `computer_open_application("Git GUI")`, then click its window to bring it forward (the desktop or the Nvidia overlay can be in front: call `open_application` again).
  3. First time: "Create New Repository" → Directory `D:/vibecode/Cours` → Create. Later: "Open Existing Repository".
  4. "Stage Changed" → confirm staging the untracked files → an "Index Error" dialog lists LF→CRLF warnings: harmless, click **Continue**.
  5. Check the staged list: no `cours.keystore`, no `.apk`.
  6. Commit message → **Commit**.
  7. First time only: Branch → Rename → `master` to `main`; Remote → Add → name `origin`, location `https://github.com/Mnfinity/Numa.git`, "Do Nothing Else Now" → Add.
  8. **Ctrl+P** (Push) → source `main`, remote `origin` → Push → green "Success".
  9. Verify from the sandbox: `git clone --depth 1 https://github.com/Mnfinity/Numa.git` (public repo), check `git log`, and that no keystore/APK/API key is in it.
  10. Call `computer_release_lock` when done.
- **Releases** cannot be created with Git GUI: ask the user to run the `gh release create` line in Git Bash in the project folder, or to create it on the website (see above).

## Good to know

- The app is a WebView (assets served from https://appassets.androidplatform.net); data is stored in IndexedDB on the tablet.
- User's tablet: Lenovo Tab K11 (Helio G88) — keep things light.
- AI: Gemini (key 1 = photo → note, key 2 = assistant), falls back to keyless Pollinations (1 reply / 45 s, text only, limited output).
