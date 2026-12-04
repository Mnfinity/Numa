# Notes pour Claude — Numa

À lire avant de toucher au projet. L'utilisateur (Matthieu, GitHub `Mnfinity`) parle français, de façon familière : réponds pareil, court et direct.

## Dépôt GitHub

- Repo : `Mnfinity/Numa` — https://github.com/Mnfinity/Numa.git
- Branche : `main`
- Si le dossier n'est pas encore un repo git :
  ```
  git init
  git add .
  git status            # vérifier la liste (voir « Ne jamais envoyer »)
  git commit -m "Numa 1.0"
  git branch -M main
  git remote add origin https://github.com/Mnfinity/Numa.git
  git push -u origin main
  ```
- Ensuite : `git add .` → `git status` → `git commit -m "1.1 : ce qui a changé"` → `git push`
- Ne jamais pousser ni créer de Release sans l'accord de l'utilisateur.

## Ne jamais envoyer

- `app/cours.keystore` (clé de signature), `*.apk`, `build/`, `.gradle/`, `local.properties`.
- Aucune clé API (Gemini commence par `AIza` ou `AQ.`). Les clés sont saisies dans l'appli et restent sur la tablette. Avant chaque commit : `git grep -nE "AIza|AQ\.Ab" -- ':!CLAUDE.md'` doit ne rien trouver.

## Modifier l'appli

- Le code est dans `dev/parts/` (`a.js main.js ink.js boot.js`, `base.css ink.css end.css`).
- `app/src/main/assets/www/app.js` et `style.css` sont générés : ne pas les éditer à la main. Regénérer :
  ```
  cd dev/parts
  cat a.js main.js ink.js boot.js > ../../app/src/main/assets/www/app.js
  cat base.css ink.css end.css > ../../app/src/main/assets/www/style.css
  node --check ../../app/src/main/assets/www/app.js
  ```
- Pont Android : `app/src/main/java/com/matthieu/cours/MainActivity.java`.

## Version et compilation

- Dans `app/build.gradle` : `versionCode` doit TOUJOURS augmenter de 1 à chaque APK (sinon la mise à jour ne s'installe pas). `versionName` = version affichée, choisie par l'utilisateur (actuellement `1.0`).
- Ne jamais changer `applicationId` (`com.matthieu.cours`) ni la clé de signature : sinon l'appli ne se met plus à jour et l'utilisateur perd ses notes.
- Compiler : `gradle assembleRelease` (Gradle 8, SDK 35) → `app/build/outputs/apk/release/app-release.apk`, à renommer `Numa.apk`.
- Empreinte SHA-256 du certificat attendue : `294c0be77b877b494b257d588e6730fa711f0d2ef8923be9f13f1aa912e0b9ca` (vérifier avec `apksigner verify --print-certs`).

## Publier une version (Release)

Tag `v` + versionName, joindre l'APK :
```
gh release create v1.0 Numa.apk --title "Numa 1.0" --notes "..."
```

## À savoir

- Appli = WebView (assets servis via https://appassets.androidplatform.net), données en IndexedDB sur la tablette.
- Tablette de l'utilisateur : Lenovo Tab K11 (Helio G88) — rester léger.
- IA : Gemini (clé 1 = photos → note, clé 2 = assistant), repli sur Pollinations sans clé (1 réponse / 45 s, texte seulement, sortie limitée).
