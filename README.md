# Numa

A note-taking app for school, built for Android tablets. Notion-style notes, folders, annotatable PDFs, handwritten notes, flashcards, photo-to-note conversion and an AI assistant.

## Features

- **Notes**: rich editor with headings, lists, to-dos, callouts, tables, columns, colors, highlights, equations (MathJax), links, block drag and drop, `/` menu and Markdown shortcuts. Autosave.
- **Folders**: nested folders in a collapsible sidebar, move/rename/duplicate/delete with a long press, tree view and full-text search.
- **PDFs**: import, read in dark mode, annotate (pen, highlighter, eraser, lasso, text, shapes, images), export.
- **Handwritten notes**: notebook pages (blank, lined, Seyès, grid, dots) with stylus support.
- **Photo → note**: take pictures of handouts and Gemini rebuilds each one as an A4 page with the same layout, bold, highlights and added colors.
- **AI assistant**: organizes, rewrites, corrects, answers questions and adds colors in a note; on a PDF, answers questions or creates a revision sheet / summary as a new note.
- **Flashcards**: built automatically from `term : definition` lines, questions and headings.
- **French spell checker** with accent correction, PDF export with the Inter font, printing, sharing, weekly auto backup.

## Install

Download `Numa.apk` from the [Releases](https://github.com/Mnfinity/Numa/releases) page and open it on the tablet (allow installs from unknown sources). Updates install over the previous version without losing data.

## AI keys (free)

In the app: Paramètres (Settings) → Clés IA (AI keys), paste a Gemini key from https://aistudio.google.com/apikey.
- Key 1: photo → note.
- Key 2 (optional, create it in a **different Google project** so it has its own quota): AI assistant.

Without any key, the assistant falls back to a free keyless AI (slower, text only).

## Project layout

```
app/src/main/assets/www/   the app itself (WebView: HTML/CSS/JS)
  app.js, style.css        generated from dev/parts — do not edit directly
  lib/                     pdf.js, jsPDF, MathJax, perfect-freehand
  dict/                    French dictionary + word frequencies
  fonts/                   Inter (UI + PDF export)
app/src/main/java/...      Android bridge (files, printing, network, camera)
dev/parts/                 source of app.js / style.css
```

Rebuild `app.js` and `style.css` after editing `dev/parts`:

```
cd dev/parts
cat a.js i18n.js main.js ink.js boot.js > ../../app/src/main/assets/www/app.js
cat base.css ink.css end.css > ../../app/src/main/assets/www/style.css
```

## Build

Requires Gradle 8 and Android SDK 35.

```
gradle assembleRelease
```

The APK is signed with `app/cours.keystore`, which is not in the repository. Keep using the same key, otherwise updates will not install over the existing app.

## License

[MIT](LICENSE)
