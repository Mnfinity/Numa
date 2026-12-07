import {ICONS} from './icons.js';
import {getStroke} from './lib/freehand.mjs';
import * as pdfjsLib from './lib/pdf.min.mjs';
pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.mjs';

/* ================= utils ================= */
const $ = (s, r = document) => r.querySelector(s);
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const fmtDate = t => new Date(t).toLocaleDateString(LANG === 'en' ? 'en-GB' : 'fr-FR', {day:'numeric', month:'short', year:'numeric'});
const fmtSize = b => b < 1024 ? b + ' o' : b < 1048576 ? Math.round(b / 1024) + ' Ko' : (b / 1048576).toFixed(1) + ' Mo';
const extOf = n => ((n.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
const MIME = {pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',heic:'image/heic',txt:'text/plain',md:'text/markdown',csv:'text/csv',json:'application/json',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',odt:'application/vnd.oasis.opendocument.text',odp:'application/vnd.oasis.opendocument.presentation',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',zip:'application/zip'};
const LS = {get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }};
let toastT;
function toast(msg, ms = 2200) {
  let t = $('.toast'); if (!t) { t = h('<div class="toast glass"></div>'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

/* ================= base de données ================= */
const DB = {
  db: null,
  open() { return new Promise((res, rej) => { const r = indexedDB.open('cours', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('items', {keyPath:'id'}); d.createObjectStore('blobs'); d.createObjectStore('docs'); }; r.onsuccess = () => { this.db = r.result; res(); }; r.onerror = () => rej(r.error); }); },
  tx(store, mode, fn) { return new Promise((res, rej) => { const t = this.db.transaction(store, mode); const r = fn(t.objectStore(store)); let out; if (r) r.onsuccess = () => out = r.result; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  get(s, k) { return this.tx(s, 'readonly', o => o.get(k)); },
  put(s, v, k) { return this.tx(s, 'readwrite', o => k === undefined ? o.put(v) : o.put(v, k)); },
  del(s, k) { return this.tx(s, 'readwrite', o => o.delete(k)); },
  all(s) { return this.tx(s, 'readonly', o => o.getAll()); },
};

/* ================= modales ================= */
const Modal = {
  stack: [],
  open(el, {sheet = false, onClose} = {}) {
    const wrap = h(`<div class="modal-wrap ${sheet ? 'sheet' : ''}"><div class="modal-bg"></div></div>`);
    el.classList.add('modal', 'glass'); wrap.appendChild(el); $('#overlay').appendChild(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('show')));
    wrap.querySelector('.modal-bg').onclick = () => this.close();
    const m = {wrap, onClose}; this.stack.push(m); return m;
  },
  close() {
    const m = this.stack.pop(); if (!m) return false;
    m.wrap.classList.remove('show'); setTimeout(() => m.wrap.remove(), 220); m.onClose && m.onClose(); return true;
  },
};
function promptDlg(title, value = '', ok = 'OK') {
  return new Promise(res => {
    const el = h(`<div class="dlg"><h3>${esc(title)}</h3><input class="inp" value="${esc(value)}"><div class="row"><button class="btn ghost" data-a="c">Annuler</button><button class="btn pri" data-a="o">${esc(ok)}</button></div></div>`);
    let done = false; Modal.open(el, {onClose: () => { if (!done) res(null); }});
    const inp = el.querySelector('input'); setTimeout(() => { inp.focus(); inp.select(); }, 80);
    const fin = () => { done = true; res(inp.value.trim() || null); Modal.close(); };
    el.querySelector('[data-a=c]').onclick = () => Modal.close();
    el.querySelector('[data-a=o]').onclick = fin;
    inp.onkeydown = e => { if (e.key === 'Enter') fin(); };
  });
}
function confirmDlg(title, text, ok = 'Confirmer', danger = true) {
  return new Promise(res => {
    const el = h(`<div class="dlg"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row"><button class="btn ghost" data-a="c">Annuler</button><button class="btn ${danger ? 'danger' : 'pri'}" data-a="o">${esc(ok)}</button></div></div>`);
    let done = false; Modal.open(el, {onClose: () => { if (!done) res(false); }});
    el.querySelector('[data-a=c]').onclick = () => Modal.close();
    el.querySelector('[data-a=o]').onclick = () => { done = true; res(true); Modal.close(); };
  });
}
// acts: [{icon,label,fn,danger,toggle}]
function menuSheet(title, acts) {
  const el = h(`<div class="dlg">${title ? `<div class="sheet-title">${esc(title)}</div>` : ''}</div>`);
  acts.forEach(a => {
    if (!a) return;
    const b = h(`<button class="mi ${a.danger ? 'danger' : ''}">${ic(a.icon)}<span>${esc(a.label)}</span>${a.toggle !== undefined ? `<span class="tog ${a.toggle ? 'on' : ''}"></span>` : ''}</button>`);
    b.onclick = () => { if (a.toggle !== undefined) { a.toggle = !a.toggle; b.querySelector('.tog').classList.toggle('on', a.toggle); a.fn(a.toggle); return; } Modal.close(); setTimeout(() => a.fn(), 10); };
    el.appendChild(b);
  });
  Modal.open(el, {sheet: true});
}


/* ================= i18n (FR source → EN), DOM-level ================= */
const LANGS = [['auto', 'Automatique (langue de l\'appareil)'], ['fr', 'Français'], ['en', 'English']];
const deviceLang = () => (navigator.languages?.[0] || navigator.language || 'fr').slice(0, 2).toLowerCase();
const LANG = (() => { const l = LS.get('lang', 'auto'); return l === 'auto' ? (deviceLang() === 'fr' ? 'fr' : 'en') : l; })();
document.documentElement.lang = LANG;
const EN = {
  'Annuler': 'Cancel', 'Confirmer': 'Confirm', 'OK': 'OK', 'Ko': 'KB', 'Mo': 'MB',
  'Dossier': 'Folder', 'Note': 'Note', 'Note manuscrite': 'Handwritten note', 'Fichier': 'File', 'fichier': 'file',
  'Nouveau': 'New', 'Nom': 'Name', 'Type': 'Type', 'Modifié': 'Modified', 'Mes cours': 'My courses',
  'Rechercher…': 'Search…', 'Rechercher': 'Search', 'Résultats pour « § »': 'Results for “§”', 'Aucun résultat': 'No results',
  'Ce dossier est vide': 'This folder is empty', 'Appuie sur « Nouveau » pour créer une note, un dossier ou importer un PDF.': 'Tap “New” to create a note, a folder or import a PDF.',
  'Dossier vide': 'Empty folder', '§ élément§': '§ item§', 'Vide': 'Empty', 'Déplacé dans « § »': 'Moved to “§”',
  'Créer': 'Create', 'Nouvelle note': 'New note', 'Nouvelle note manuscrite': 'New handwritten note', 'Nouveau dossier': 'New folder',
  'Feuilles de cours en photo → note (IA)': 'Photos of handouts → note (AI)', 'Importer des fichiers (PDF…)': 'Import files (PDF…)',
  'Paramètres': 'Settings', 'Trier par nom': 'Sort by name', 'Trier par date de modification': 'Sort by date modified',
  'Clés IA (Gemini 1 & 2)': 'AI keys (Gemini 1 & 2)', 'Accueil en arborescence (dossiers dépliables)': 'Home as a tree (expandable folders)',
  'Stylet uniquement (le doigt fait défiler)': 'Stylus only (finger scrolls)', 'Correction automatique des fautes': 'Autocorrect (French)',
  'Souligner les fautes en rouge': 'Underline mistakes in red (French)', 'Sauvegarder tous mes cours': 'Back up all my courses',
  'Sauvegarde auto chaque semaine': 'Weekly auto backup', 'Sauvegarde auto chaque semaine (dernière : §)': 'Weekly auto backup (last: §)',
  'Restaurer une sauvegarde': 'Restore a backup', 'Mises à jour (version §)': 'Updates (version §)', 'Espace utilisé': 'Storage used',
  '§ utilisés': '§ used', 'Indisponible': 'Unavailable', 'Langue': 'Language', 'Langue : §': 'Language: §',
  'Automatique (langue de l\'appareil)': 'Automatic (device language)', 'Automatique': 'Automatic',
  'Ouvrir': 'Open', 'Ajouter des feuilles en photo (IA)': 'Add handouts from photos (AI)', 'Organiser les pages': 'Organize pages',
  'Réviser en fiches': 'Review with flashcards', 'Envoyer (PDF)': 'Send (PDF)', 'Envoyer': 'Send', 'Imprimer': 'Print',
  'Télécharger en PDF': 'Download as PDF', 'Télécharger': 'Download', 'Renommer': 'Rename', 'Déplacer vers…': 'Move to…',
  'Couleur du dossier': 'Folder color', 'Dupliquer': 'Duplicate', 'Ouvrir avec une autre app': 'Open with another app', 'Supprimer': 'Delete',
  'Couleur de « § »': 'Color of “§”', 'Déplacer « § »': 'Move “§”', 'Déplacer ici': 'Move here', 'Sans titre': 'Untitled',
  'Import de § fichier§…': 'Importing § file§…', 'Import terminé ✓': 'Import done ✓', 'Dupliqué': 'Duplicated',
  'Supprimer « § » ?': 'Delete “§”?', 'Le dossier et tout son contenu seront supprimés définitivement.': 'The folder and everything in it will be deleted permanently.',
  'Cette action est définitive.': 'This cannot be undone.', 'Supprimé': 'Deleted', 'Fichier introuvable': 'File not found',
  'Impression possible seulement pour les notes, PDF et images': 'Only notes, PDFs and images can be printed', 'Préparation du PDF…': 'Preparing the PDF…',
  'Erreur pendant la création du PDF': 'Error while creating the PDF', 'Accueil': 'Home', 'Mes dossiers': 'My folders', 'Importer': 'Import',
  'Fichiers (PDF, images…)': 'Files (PDF, images…)', 'Aucun élément': 'No items', 'Aucune note ouverte': 'No note open',
  'Choisis une note à gauche ou crée-en une.': 'Pick a note on the left or create one.',
  'Texte': 'Text', 'Paragraphe simple': 'Plain paragraph', 'Titre 1': 'Heading 1', 'Grand titre de section': 'Large section heading',
  'Titre 2': 'Heading 2', 'Titre moyen': 'Medium heading', 'Titre 3': 'Heading 3', 'Petit titre': 'Small heading',
  'Liste à puces': 'Bulleted list', 'Liste simple': 'Simple list', 'Liste numérotée': 'Numbered list', 'Liste 1, 2, 3': 'List 1, 2, 3',
  'Liste de tâches': 'To-do list', 'Cases à cocher': 'Checkboxes', 'Citation': 'Quote', 'Mettre en avant une citation': 'Highlight a quote',
  'Encadré': 'Callout', 'Bloc à retenir': 'Key-point box', 'Code': 'Code', 'Bloc de code': 'Code block', 'Séparateur': 'Divider',
  'Ligne de séparation': 'Separator line', 'Tableau': 'Table', 'Tableau à remplir': 'Table to fill in', 'Nouvelle page': 'New page',
  'Saut de page (mode pages)': 'Page break (page mode)', 'Équation': 'Equation', 'Formule de maths / physique': 'Math / physics formula',
  'Photo': 'Photo', 'Prendre le tableau en photo': 'Take a photo of the board', 'Image': 'Image', 'Importer une image de la galerie': 'Import an image from the gallery',
  'Dessin': 'Drawing', 'Zone pour écrire au stylet': 'Area to write with a stylus', 'Défaut': 'Default', 'Gris': 'Gray', 'Marron': 'Brown',
  'Orange': 'Orange', 'Jaune': 'Yellow', 'Vert': 'Green', 'Bleu': 'Blue', 'Violet': 'Purple', 'Rose': 'Pink', 'Rouge': 'Red',
  'Enregistré': 'Saved', 'Enregistrement…': 'Saving…', 'IA': 'AI', 'Photo d\'origine': 'Original photo',
  'Affichage en pages (comme LibreOffice)': 'Page view (like LibreOffice)', 'Envoyer en PDF': 'Send as PDF', 'Toucher pour dessiner': 'Tap to draw',
  'Erreur de sauvegarde': 'Save error', 'Image illisible': 'Unreadable image', 'Blocs': 'Blocks', 'Adresse du lien': 'Link address',
  'Couleur du texte': 'Text color', 'Surlignage': 'Highlight', 'Terminé': 'Done', 'Aucune suggestion': 'No suggestions', 'Ignorer': 'Ignore',
  'Ajouter au dico': 'Add to dictionary', 'Création de la sauvegarde…': 'Creating the backup…', 'Erreur pendant la sauvegarde': 'Error during backup',
  'Restauration…': 'Restoring…', '§ élément§ restauré§ ✓': '§ item§ restored ✓', 'Fichier de sauvegarde invalide': 'Invalid backup file',
  'Bloc supprimé — Ctrl+Z ou ↶ pour annuler': 'Block deleted — Ctrl+Z or ↶ to undo', 'La taille se change sur le texte et les titres': 'Size only applies to text and headings',
  'Bloc': 'Block', 'Ajouter une ligne': 'Add a row', 'Ajouter une colonne': 'Add a column', 'Supprimer la ligne': 'Delete row',
  'Supprimer la colonne': 'Delete column', 'Couleur du tableau': 'Table color', 'Couleur de l\'encadré': 'Callout color', 'Transformer en…': 'Turn into…',
  'Monter': 'Move up', 'Descendre': 'Move down', 'Supprimer le bloc': 'Delete block', 'Toucher pour écrire une formule': 'Tap to write a formula',
  'Aperçu': 'Preview', 'Micro refusé ou indisponible': 'Microphone denied or unavailable', 'Enregistrement en cours… garde l\'app ouverte': 'Recording… keep the app open',
  'Pause': 'Pause', 'Arrêter et insérer': 'Stop and insert', 'Annuler l\'enregistrement': 'Cancel recording', 'Enregistrement vide': 'Empty recording',
  'Audio ajouté ✓': 'Audio added ✓', 'Reprendre': 'Resume', 'Aucune fiche trouvée': 'No flashcards found',
  'Pour créer des fiches, écris dans tes notes :': 'To create flashcards, write in your notes:', 'mot = définition': 'word = definition',
  'mot : définition': 'word : definition', '• une': '• a', 'question ?': 'question?', 'puis la réponse à la ligne': 'then the answer on the next line',
  '• ou un': '• or a', 'titre': 'heading', 'suivi de son contenu': 'followed by its content', 'Révision': 'Review', 'Parfait, tout est su !': 'Perfect, you know everything!',
  '§ fiche§ à revoir': '§ card§ to review', 'Revoir les ratées': 'Review the missed ones', 'Tout recommencer': 'Start over', 'Fermer': 'Close',
  'Question': 'Question', 'Réponse': 'Answer', 'Touche la carte pour la retourner': 'Tap the card to flip it', 'À revoir': 'Review again', 'Je sais': 'I know it',
  'Fiches mélangées': 'Cards shuffled', 'Mélanger': 'Shuffle', 'Couleur': 'Color', 'Photo introuvable': 'Photo not found', 'Délai dépassé': 'Timed out',
  'Mises à jour disponibles seulement dans l\'appli Android': 'Updates are only available in the Android app', 'Recherche de mise à jour…': 'Checking for updates…',
  'Pas de connexion': 'No connection', 'Impossible de vérifier (§)': 'Could not check (§)', 'Numa est à jour (version §)': 'Numa is up to date (version §)',
  'Nouveautés': 'What\'s new', 'Chargement…': 'Loading…', 'Aucune version publiée.': 'No version published yet.', 'installée': 'installed', 'nouvelle': 'new',
  'Pas de notes.': 'No notes.', 'Impossible de charger (§).': 'Could not load (§).', 'Pas de connexion.': 'No connection.',
  'Numa § est disponible': 'Numa § is available', 'Photo illisible': 'Unreadable photo', 'Page § : photo illisible': 'Page §: unreadable photo', 'Reprends-la en photo.': 'Take it again.', '(§). Reprends-la en photo.': '(§). Take it again.', 'Tu as la version §. Tes notes ne bougent pas pendant la mise à jour.': 'You have version §. Your notes stay untouched during the update.',
  'Plus tard': 'Later', 'Mettre à jour': 'Update', 'Téléchargement…': 'Downloading…', 'Téléchargement… § %': 'Downloading… § %',
  'Échec du téléchargement : §': 'Download failed: §', 'Réessayer': 'Retry', 'Téléchargé ✓ Android va te demander de confirmer l\'installation.': 'Downloaded ✓ Android will ask you to confirm the installation.',
  'La première fois, autorise Numa à installer des applis, puis reviens.': 'The first time, allow Numa to install apps, then come back.', 'Installer': 'Install',
  'Réseau capricieux, nouvel essai…': 'Flaky network, retrying…',
  'La tablette n\'arrive pas à joindre Google (problème de réseau/DNS). Vérifie que le wifi marche (ouvre google.fr dans Chrome), désactive un éventuel « DNS privé » ou bloqueur de pub, ou essaie avec un autre wifi / le partage de connexion.': 'The tablet cannot reach Google (network/DNS problem). Check that Wi-Fi works (open google.com in Chrome), turn off any “Private DNS” or ad blocker, or try another Wi-Fi / hotspot.',
  'Ajoute ta clé Gemini dans Paramètres → Clés IA': 'Add your Gemini key in Settings → AI keys', 'Gemini indisponible': 'Gemini unavailable',
  'Gemini est surchargé, je réessaie dans quelques secondes…': 'Gemini is overloaded, retrying in a few seconds…', 'Essai avec §…': 'Trying §…',
  'Gemini réfléchit…': 'Gemini is thinking…', 'Pas de connexion internet': 'No internet connection', 'Connexion impossible : §': 'Cannot connect: §',
  'Limite Gemini atteinte, réessaie plus tard': 'Gemini limit reached, try again later', 'Limite Gemini atteinte sur les 2 clés, réessaie plus tard': 'Gemini limit reached on both keys, try again later',
  'Limite atteinte, je passe sur l\'autre clé…': 'Limit reached, switching to the other key…',
  'Gemini est surchargé en ce moment (chez Google), réessaie dans quelques minutes': 'Gemini is overloaded right now (on Google\'s side), try again in a few minutes',
  'Requête refusée': 'Request refused', 'Erreur': 'Error', 'Erreur §': 'Error §', 'Réponse vide': 'Empty response', 'Ajoute d\'abord une clé Gemini': 'Add a Gemini key first',
  'Feuilles de cours → note': 'Handouts → note', 'Prendre les pages en photo': 'Take photos of the pages', 'Choisir des photos dans la galerie': 'Pick photos from the gallery',
  '§ page§ prise§ ✓': '§ page§ taken ✓', 'Chaque photo deviendra une page de la note.': 'Each photo will become a page of the note.', 'Page suivante': 'Next page',
  'Convertir': 'Convert', 'Feuille du §': 'Handout of §', 'Conversion page §/§… § s': 'Converting page §/§… § s', 'Page § : §': 'Page §: §',
  'Conversion : §/§ page§… § s': 'Converting: §/§ page§… § s', 'Réseau coupé, nouvel essai… Conversion : §/§ page§… § s': 'Network lost, retrying… Converting: §/§ page§… § s',
  '§ page§ non convertie§': '§ page§ not converted', 'Les photos ratées sont gardées dans la note. Tu peux réessayer maintenant ou plus tard (menu ⋯ de la note → Réessayer la conversion).': 'The failed photos are kept in the note. You can retry now or later (note ⋯ menu → Retry conversion).',
  'Réessayer la conversion': 'Retry conversion', 'Reconversion…': 'Converting again…', '§ page§ reconvertie§ ✓': '§ page§ converted ✓', '§/§ page§ reconvertie§': '§/§ page§ converted', 'Aucune page ratée à reconvertir': 'No failed page to convert',
  'IA précise (photos et chat, plus lente)': 'Precise AI (photos and chat, slower)', 'Plus petit': 'Smaller', 'Plus grand': 'Bigger', 'Réseau capricieux, nouvel essai…': 'Unstable network, retrying…',
  'Conversion impossible': 'Conversion failed', '§ page§ convertie§ ✓': '§ page§ converted ✓', 'Aucune page convertie': 'No page converted',
  'Clés IA': 'AI keys', 'Mini guide': 'Quick guide', 'Chaque clé Gemini est': 'Each Gemini key is', 'gratuite': 'free',
  'mais a une limite par jour. Avec 2 clés, les photos et l\'assistant ont chacun leur propre limite.': 'but has a daily limit. With 2 keys, photos and the assistant each get their own limit.',
  'La limite compte par': 'The limit counts per', 'projet Google': 'Google project',
  ', pas par clé : 2 clés du même projet = même limite. Pour la clé 2, crée-la dans un': ', not per key: 2 keys in the same project = same limit. Create key 2 in a',
  'nouveau projet': 'new project', '(même compte, ça suffit).': '(same account is fine).',
  'Ouvre le lien → « Create API key » → pour la clé 2, choisis un': 'Open the link → “Create API key” → for key 2, choose a',
  '(pas celui de la clé 1) → copie → colle dans la bonne case → Enregistrer.': '(not key 1\'s) → copy → paste in the right box → Save.',
  'L\'assistant ✦ marche': 'The ✦ assistant works', 'sans aucune clé': 'without any key',
  '(IA gratuite intégrée, plus lente). Une clé Gemini le rend plus rapide et meilleur. Les': '(built-in free AI, slower). A Gemini key makes it faster and better. The',
  'photos de feuilles': 'handout photos', ', elles, ont besoin d\'au moins une clé.': 'need at least one key.',
  'Une seule clé ? Ça marche aussi, elle sert à tout. Si une clé est à bout, l\'appli passe toute seule sur l\'autre.': 'Just one key? That works too, it is used for everything. If a key runs out, the app switches to the other one on its own.',
  'Clé 1': 'Key 1', 'photos de feuilles → note': 'handout photos → note',
  'Clé Gemini de ton compte Google principal. Sert à transformer tes photos de feuilles en notes.': 'Gemini key from your main Google account. Used to turn your handout photos into notes.',
  'Créer la clé 1 (gratuit)': 'Create key 1 (free)', 'Clé 2': 'Key 2', 'assistant ✦ (facultatif)': '✦ assistant (optional)', 'Clé Gemini créée dans un': 'Gemini key created in a',
  '(même compte Google, ça suffit) pour que l\'assistant ne mange pas la limite des photos. Si un jour les 2 clés saturent en même temps, crée-la plutôt sur un autre compte Google.': '(same Google account is fine) so the assistant does not eat the photo limit. If both keys ever run out at the same time, create it on another Google account instead.',
  'Créer la clé 2 (gratuit)': 'Create key 2 (free)', 'Afficher les clés': 'Show keys', 'Tester mes clés': 'Test my keys', 'Enregistrer': 'Save',
  'Colle ta clé Gemini n°1': 'Paste your Gemini key #1', 'Colle ta clé Gemini n°2 (facultatif)': 'Paste your Gemini key #2 (optional)',
  'Clé § : vide': 'Key §: empty', 'Clé § : test en cours…': 'Key §: testing…', 'Clé § : ✓ marche': 'Key §: ✓ works',
  'Clé § : ✗ limite du jour atteinte (réessaie demain ou utilise une autre clé)': 'Key §: ✗ daily limit reached (try tomorrow or use another key)',
  'Clé § : ~ la clé est bonne mais Gemini est surchargé en ce moment': 'Key §: ~ the key is fine but Gemini is overloaded right now',
  'IA gratuite sans clé : test en cours…': 'Free AI (no key): testing…', 'IA gratuite sans clé : ✓ joignable': 'Free AI (no key): ✓ reachable',
  'Clés enregistrées ✓': 'Keys saved ✓', 'Il faut au moins 2 pages pour les organiser': 'You need at least 2 pages to organize them', 'Page vide': 'Empty page',
  'Page §': 'Page §', 'Pages réorganisées ✓': 'Pages reorganized ✓', 'Gemini indisponible (§), je passe sur l\'IA gratuite…': 'Gemini unavailable (§), switching to the free AI…',
  'L\'IA gratuite est occupée, je réessaie… (§)': 'The free AI is busy, retrying… (§)', 'IA gratuite : 1 réponse toutes les 45 s, j\'attends § s…': 'Free AI: 1 reply every 45 s, waiting § s…',
  'L\'IA gratuite est saturée en ce moment, réessaie dans quelques minutes': 'The free AI is overloaded right now, try again in a few minutes',
  'IA gratuite': 'Free AI', 'L\'IA réfléchit…': 'The AI is thinking…', 'C\'est fait.': 'Done.', 'Je n\'ai pas compris, reformule ?': 'I did not understand, can you rephrase?',
  'Je modifie la note : partie §/§…': 'Editing the note: part §/§…', 'Lecture du PDF : page §/§…': 'Reading the PDF: page §/§…', 'PDF trop lourd pour être lu en image': 'PDF too large to read as images',
  'Envoi du PDF à Gemini…': 'Sending the PDF to Gemini…', 'Gemini indisponible, je passe sur l\'IA gratuite…': 'Gemini unavailable, switching to the free AI…',
  'Ce PDF est scanné (pas de texte) : il faut une clé Gemini pour le lire (Paramètres → Clés IA).': 'This PDF is scanned (no text): a Gemini key is needed to read it (Settings → AI keys).',
  'La réponse était trop longue pour l\'IA gratuite, demande quelque chose de plus court (ou ajoute une clé Gemini).': 'The answer was too long for the free AI, ask for something shorter (or add a Gemini key).',
  'Fais une fiche de révision': 'Make a revision sheet', 'Résume ce PDF': 'Summarize this PDF', 'Explique-moi simplement': 'Explain it simply',
  'Fais des questions pour réviser': 'Make review questions', 'Fais un tableau récapitulatif': 'Make a summary table', 'Quels sont les mots-clés ?': 'What are the key words?',
  'Assistant': 'Assistant', 'Assistant IA': 'AI assistant',
  'Salut ! Pose-moi une question sur ce PDF, ou demande une fiche, un résumé, des questions… Je crée une nouvelle note avec, le PDF ne bouge pas.': 'Hi! Ask me a question about this PDF, or ask for a revision sheet, a summary, questions… I create a new note with it, the PDF stays as is.',
  'Fiche': 'Sheet', 'Résumé': 'Summary', 'Questions': 'Questions', 'Notes': 'Notes', 'Ouvrir « § »': 'Open “§”', 'Note créée à côté du PDF ✓': 'Note created next to the PDF ✓',
  'Je travaillerai sur le texte sélectionné.': 'I will work on the selected text.', 'Organise ma note': 'Organize my note', 'Réécris proprement': 'Rewrite it cleanly',
  'Corrige les fautes': 'Fix the mistakes', 'Mets des couleurs pour se repérer': 'Add colors to find my way', 'Réponds aux questions': 'Answer the questions',
  'Fais un résumé à la fin': 'Add a summary at the end',
  'Salut ! Dis-moi quoi faire dans ta note : organiser, réécrire, corriger, répondre aux questions, mettre des couleurs…': 'Hi! Tell me what to do in your note: organize, rewrite, correct, answer questions, add colors…',
  'Annuler la modification': 'Undo the change', 'Modification annulée': 'Change undone', 'Demande à l\'IA…': 'Ask the AI…',
  'Vierge': 'Blank', 'Lignes': 'Lines', 'Seyès': 'Seyès', 'Petits carreaux': 'Grid', 'Points': 'Dots', 'Stylo': 'Pen', 'Surligneur': 'Highlighter',
  'Gomme': 'Eraser', 'Lasso (sélection)': 'Lasso (select)', 'Formes': 'Shapes', 'Défiler': 'Scroll', 'Ouverture…': 'Opening…',
  'Impossible d\'ouvrir ce fichier': 'Cannot open this file', 'Touche la page à l\'endroit où placer l\'image': 'Tap the page where you want the image',
  'Annoter': 'Annotate', 'Taille du texte': 'Text size', 'Épaisseur': 'Thickness', 'Recolorer': 'Recolor', 'Couleur du stylo appliquée': 'Pen color applied',
  'Page § ajoutée': 'Page § added', 'Impossible : c\'est la seule page': 'Not possible: it is the only page', 'Supprimer la page § ?': 'Delete page §?',
  'Son contenu sera perdu.': 'Its content will be lost.', 'Modèle de page': 'Page template', 'Cette page (§)': 'This page (§)', 'Toutes les pages': 'All pages',
  'Papier': 'Paper', 'Clair': 'Light', 'Sombre': 'Dark', 'Modèle de page & papier': 'Page template & paper', 'Ajouter une page après celle-ci': 'Add a page after this one',
  'Supprimer cette page': 'Delete this page', 'Réinitialiser le zoom': 'Reset zoom', 'Fond noir (mode sombre)': 'Black background (dark mode)',
  'Ouvrir l\'original avec…': 'Open the original with…', 'Erreur de stockage : §': 'Storage error: §', 'Ajouter une page': 'Add a page', 'Ranger les outils': 'Hide tools',
  'Réglages': 'Settings', 'Agrandir la zone': 'Enlarge area', 'Rétablir': 'Redo', 'Déplacer le bloc': 'Move block', 'Fermer le panneau': 'Close panel',
  'Insérer un bloc': 'Insert a block', 'Panneau latéral': 'Side panel', 'Plus grand (Ctrl+↑)': 'Bigger (Ctrl+↑)', 'Plus petit (Ctrl+↓)': 'Smaller (Ctrl+↓)',
  'Stylet uniquement': 'Stylus only', 'Note manuscrite du §': 'Handwritten note of §', '(copie)': '(copy)', 'Mises à jour': 'Updates'
};
const TR = {exact: new Map(), pat: []};
if (LANG === 'en') for (const [fr, en] of Object.entries(EN)) {
  if (!fr.includes('§')) { TR.exact.set(fr, en); continue; }
  const rx = new RegExp('^' + fr.split('§').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*?)') + '$');
  TR.pat.push([rx, en]);
}
function t(s) {
  if (LANG === 'fr' || !s) return s;
  const k = s.trim(); if (!k) return s;
  let r = TR.exact.get(k);
  if (r == null) for (const [rx, en] of TR.pat) { const m = rx.exec(k); if (m) { let i = 0; r = en.replace(/§/g, () => m[++i] ?? ''); break; } }
  if (r == null) return s;
  return s.replace(k, r);
}
const NOTR = '[contenteditable="true"],.nb-body,.nb-path,.snm,.rname b,.vtitle,.ghost-drag,.ai-m.me,.clog-body,.upd-notes,.pthumb,.pinfo small,.pflow,.page,.crumb:not([data-nav="root"])';
function trNode(n) {
  if (n.nodeType === 3) { const p = n.parentElement; if (!p || p.closest(NOTR) || p.closest('script,style')) return; const v = t(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
  if (n.nodeType !== 1 || n.closest(NOTR)) return;
  for (const a of ['placeholder', 'title', 'aria-label']) if (n.hasAttribute(a)) { const v = t(n.getAttribute(a)); if (v !== n.getAttribute(a)) n.setAttribute(a, v); }
  const w = document.createTreeWalker(n, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {acceptNode: x => x.nodeType === 1 && x.matches(NOTR) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
  let x; while ((x = w.nextNode())) {
    if (x.nodeType === 3) { const v = t(x.nodeValue); if (v !== x.nodeValue) x.nodeValue = v; }
    else for (const a of ['placeholder', 'title', 'aria-label']) if (x.hasAttribute(a)) { const v = t(x.getAttribute(a)); if (v !== x.getAttribute(a)) x.setAttribute(a, v); }
  }
}
if (LANG !== 'fr') {
  new MutationObserver(recs => { for (const r of recs) { if (r.type === 'characterData') trNode(r.target); else r.addedNodes.forEach(trNode); } })
    .observe(document.body, {childList: true, subtree: true, characterData: true});
  trNode(document.body);
}
const AI_LANG = LANG === 'en' ? '\n\nIMPORTANT: the user\'s app is in English. Write "message" and any new text you create in English (keep existing note text in its language).' : '';
function langDialog() {
  const cur = LS.get('lang', 'auto');
  menuSheet(t('Langue'), LANGS.map(([k, label]) => ({icon: k === cur ? 'check' : 'type', label: k === 'auto' ? `${label} — ${deviceLang() === 'fr' ? 'Français' : 'English'}` : label,
    fn: () => { if (k === cur) return; LS.set('lang', k); try { flush(); rflush(); } catch {} setTimeout(() => location.reload(), 150); }})));
}

/* ================= état ================= */
const ROOT = 'root';
const S = {items: new Map(), cwd: ROOT, query: '', sort: LS.get('sort', 'name'), libScroll: {}, open: new Set(LS.get('openFolders', [])), side: LS.get('side', true), sideQ: '', cur: null, busy: false};
const FOLDER_COLORS = ['#a1a1aa', '#7c8aa5', '#60a5fa', '#818cf8', '#c084fc', '#f472b6', '#f87171', '#fb923c', '#facc15', '#4ade80', '#2dd4bf', '#e5e5e5'];
const kids = pid => [...S.items.values()].filter(i => i.parentId === pid);
const coll = new Intl.Collator('fr', {numeric: true, sensitivity: 'base'});
const isPdf = it => it.type === 'file' && it.mime === 'application/pdf';
const isImg = it => it.type === 'file' && (it.mime || '').startsWith('image/');
const narrow = () => innerWidth < 820;
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function sortItems(a) {
  const ord = {folder: 0, page: 1, note: 2, file: 3};
  return a.sort((x, y) => (x.type === 'folder' ? 0 : 1) - (y.type === 'folder' ? 0 : 1) || (S.sort === 'date' ? (y.updated || 0) - (x.updated || 0) : coll.compare(x.name, y.name)) || ord[x.type] - ord[y.type]);
}
function isDesc(id, anc) { let c = S.items.get(id); while (c) { if (c.parentId === anc) return true; c = S.items.get(c.parentId); } return false; }
function pathOf(id) { const p = []; let c = S.items.get(id); while (c) { p.unshift(c); c = S.items.get(c.parentId); } return p; }
async function saveItem(it) { S.items.set(it.id, it); await DB.put('items', it); }
function itemIcon(it) {
  if (it.type === 'folder') return `<span class="fic" style="color:${it.color || FOLDER_COLORS[0]}">${ic('folder')}</span>`;
  if (it.type === 'page') return ic('file-text');
  if (it.type === 'note') return ic('pen-line');
  if (isPdf(it)) return `<span class="pdfic">${ic('file-type')}</span>`;
  if (isImg(it)) return ic('file-image');
  return ic('file');
}
function typeLabel(it) {
  return {folder: 'Dossier', page: 'Note', note: 'Note manuscrite'}[it.type] || (extOf(it.name) || 'fichier').toUpperCase();
}
function refreshAll() { renderSide(); renderRows(); if (R) { const t = R.el.querySelector('.nb-title'); if (document.activeElement !== t) t.textContent = R.it.name; renderPath(); } }

/* ================= accueil (liste) ================= */
function renderLib() {
  let lib = $('#lib');
  if (!lib) {
    $('#app').innerHTML = '';
    lib = h(`<div id="lib" class="lib">
      <header class="lhead">
        <div class="lbrand">${ic('book-open')}<span>Numa</span></div>
        <label class="search">${ic('search')}<input placeholder="Rechercher…" enterkeyhint="search"></label>
        <button class="ibtn" data-a="log" title="Nouveautés">${ic('history')}</button>
        <button class="ibtn" data-a="more" title="Paramètres">${ic('settings')}</button>
        <button class="nbtn" data-a="new">${ic('plus')}<span>Nouveau</span></button>
      </header>
      <nav class="crumbs"></nav>
      <div class="lcols"><span></span><span>Nom</span><span>Type</span><span>Modifié</span><span></span></div>
      <main class="rows"></main>
    </div>`);
    $('#app').appendChild(lib);
    lib.addEventListener('click', e => {
      if (suppressClick) return;
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'new') return newMenu(S.cwd);
      if (a === 'more') return settingsMenu();
      if (a === 'log') return changelogDialog();
      const nav = e.target.closest('[data-nav]'); if (nav) return goFolder(nav.dataset.nav);
      const row = e.target.closest('.row'); if (!row) return;
      const it = S.items.get(row.dataset.id);
      if (e.target.closest('[data-more]')) return itemMenu(it);
      if (it.type === 'folder' && LS.get('libTree', false) && !S.query) { S.open.has(it.id) ? S.open.delete(it.id) : S.open.add(it.id); LS.set('openFolders', [...S.open]); renderRows(); return; }
      it.type === 'folder' ? goFolder(it.id) : openDoc(it);
    });
    attachDrag(lib, lib);
    const si = lib.querySelector('.search input');
    si.value = S.query; si.oninput = () => { S.query = si.value.trim(); renderRows(); };
  }
  renderRows();
}
function renderRows() {
  const lib = $('#lib'); if (!lib) return;
  const path = pathOf(S.cwd);
  let cr = `<button class="crumb" data-nav="${ROOT}" data-drop="${ROOT}">Mes cours</button>`;
  path.forEach(p => cr += `<span class="sep">/</span><button class="crumb" data-nav="${p.id}" data-drop="${p.id}">${esc(p.name)}</button>`);
  if (S.query) cr = `<span class="crumb">Résultats pour « ${esc(S.query)} »</span>`;
  lib.querySelector('.crumbs').innerHTML = cr;
  const tree = LS.get('libTree', false) && !S.query;
  let list;
  const nq = norm(S.query);
  if (S.query) list = sortItems([...S.items.values()].filter(i => matchItem(i, nq))).map(i => [i, 0]);
  else if (tree) { list = []; const walk = (pid, d) => { for (const it of sortItems(kids(pid))) { list.push([it, d]); if (it.type === 'folder' && S.open.has(it.id)) { if (kids(it.id).length) walk(it.id, d + 1); else list.push([null, d + 1]); } } }; walk(S.cwd, 0); }
  else list = sortItems(kids(S.cwd)).map(i => [i, 0]);
  const rows = lib.querySelector('.rows');
  rows.classList.toggle('treev', tree); lib.querySelector('.lcols').classList.toggle('treev', tree);
  if (!list.length) { rows.innerHTML = `<div class="empty">${ic(S.query ? 'search' : 'folder-open')}<b>${S.query ? 'Aucun résultat' : 'Ce dossier est vide'}</b>${S.query ? '' : 'Appuie sur « Nouveau » pour créer une note, un dossier ou importer un PDF.'}</div>`; return; }
  rows.innerHTML = list.map(([it, d]) => {
    if (!it) return `<div class="row rempty"><span class="rlead" style="padding-left:${d * 24 + 30}px"></span><span class="rname"><small>Dossier vide</small></span></div>`;
    const n = it.type === 'folder' ? kids(it.id).length : 0;
    const sub = S.query ? (pathOf(it.parentId).map(x => x.name).join(' / ') || 'Mes cours') : it.type === 'folder' ? (n ? `${n} élément${n > 1 ? 's' : ''}` : 'Vide') : it.type === 'file' ? fmtSize(it.size || 0) : '';
    const icon = it.thumb && it.type === 'file' ? `<img src="${it.thumb}">` : itemIcon(it);
    return `<div class="row" data-id="${it.id}" ${it.type === 'folder' ? `data-drop="${it.id}"` : ''}>
      <span class="rlead" style="padding-left:${tree ? d * 24 : 0}px">${tree ? `<span class="rchev ${S.open.has(it.id) ? 'open' : ''}">${it.type === 'folder' ? ic('chevron-right') : ''}</span>` : ''}<span class="ricon">${icon}</span></span>
      <span class="rname"><b>${esc(it.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${S.query && !norm(it.name).includes(nq) ? `<small class="snip">${snippetHTML(it, nq)}</small>` : ''}</span>
      <span class="rtype">${typeLabel(it)}</span>
      <span class="rdate">${fmtDate(it.updated || it.created)}</span>
      <button class="rmore" data-more>${ic('ellipsis')}</button>
    </div>`;
  }).join('');
}
function goFolder(id) {
  const lib = $('#lib'); if (lib) S.libScroll[S.cwd] = lib.scrollTop;
  S.cwd = id; S.query = ''; const si = $('#lib .search input'); if (si) { si.value = ''; si.blur(); }
  renderRows(); if (lib) lib.scrollTop = S.libScroll[id] || 0;
}

/* ================= glisser-déposer (appui long) ================= */
let suppressClick = false;
function attachDrag(container, scroller) {
  let LP = null;
  container.addEventListener('pointerdown', e => {
    const t = e.target.closest('[data-id]'); if (!t || e.target.closest('[data-more],[data-sadd],[data-tog]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    LP = {id: t.dataset.id, el: t, x: e.clientX, y: e.clientY, active: false, moved: false, target: null};
    LP.timer = setTimeout(() => {
      if (!LP) return; LP.active = true; navigator.vibrate?.(18);
      const it = S.items.get(LP.id);
      LP.ghost = h(`<div class="ghost-drag">${itemIcon(it)}<span>${esc(it.name)}</span></div>`);
      LP.ghost.style.left = LP.x + 'px'; LP.ghost.style.top = LP.y + 'px';
      document.body.appendChild(LP.ghost); t.classList.add('dragging');
    }, 420);
  });
  const end = e => {
    if (!LP) return; clearTimeout(LP.timer);
    if (LP.active) {
      suppressClick = true; setTimeout(() => suppressClick = false, 80);
      LP.ghost.remove(); LP.el.classList.remove('dragging');
      document.querySelectorAll('.drop').forEach(x => x.classList.remove('drop'));
      const it = S.items.get(LP.id);
      if (LP.moved && LP.target && e.type !== 'pointercancel') moveItem(it, LP.target);
      else if (!LP.moved) itemMenu(it);
    }
    LP = null;
  };
  window.addEventListener('pointermove', e => {
    if (!LP) return;
    if (!LP.active) { if (Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 10) { clearTimeout(LP.timer); LP = null; } return; }
    if (Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 8) LP.moved = true;
    LP.ghost.style.left = e.clientX + 'px'; LP.ghost.style.top = e.clientY + 'px';
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
    const tgt = under && canDrop(S.items.get(LP.id), under.dataset.drop) ? under : null;
    document.querySelectorAll('.drop').forEach(x => x !== tgt && x.classList.remove('drop'));
    if (tgt) tgt.classList.add('drop');
    LP.target = tgt ? tgt.dataset.drop : null;
    const r = scroller.getBoundingClientRect();
    if (e.clientY > r.bottom - 60) scroller.scrollTop += 10; else if (e.clientY < r.top + 60) scroller.scrollTop -= 10;
  });
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  container.addEventListener('touchmove', e => { if (LP && LP.active) e.preventDefault(); }, {passive: false});
}
function canDrop(it, target) {
  if (!it || target === it.id || target === it.parentId) return false;
  if (it.type === 'folder' && target !== ROOT && isDesc(target, it.id)) return false;
  return true;
}
async function moveItem(it, target) {
  if (!canDrop(it, target)) return;
  it.parentId = target; await saveItem(it); if (target !== ROOT) S.open.add(target); refreshAll();
  toast(`Déplacé dans « ${target === ROOT ? 'Mes cours' : S.items.get(target).name} »`);
}

/* ================= menus ================= */
function newMenu(parent) {
  menuSheet('Créer', [
    {icon: 'file-text', label: 'Nouvelle note', fn: () => newPage(parent)},
    {icon: 'pen-line', label: 'Nouvelle note manuscrite', fn: () => newInk(parent)},
    {icon: 'folder-plus', label: 'Nouveau dossier', fn: () => newFolder(parent)},
    {icon: 'camera', label: 'Feuilles de cours en photo → note (IA)', fn: () => scanSheets(parent)},
    {icon: 'upload', label: 'Importer des fichiers (PDF…)', fn: () => pickImport(parent)},
  ]);
}
function settingsMenu() {
  menuSheet('Paramètres', [
    {icon: 'arrow-down-a-z', label: 'Trier par nom', fn: () => { S.sort = 'name'; LS.set('sort', 'name'); refreshAll(); }},
    {icon: 'clock', label: 'Trier par date de modification', fn: () => { S.sort = 'date'; LS.set('sort', 'date'); refreshAll(); }},
    {icon: 'key-round', label: 'Clés IA (Gemini 1 & 2)', fn: keysDialog},
    {icon: 'list', label: 'Accueil en arborescence (dossiers dépliables)', toggle: LS.get('libTree', false), fn: v => { LS.set('libTree', v); if (v) S.cwd = ROOT; renderRows(); }},
    {icon: 'pencil', label: 'Stylet uniquement (le doigt fait défiler)', toggle: stylusOnly, fn: v => { stylusOnly = v; LS.set('stylusOnly', v); }},
    {icon: 'check', label: 'Correction automatique des fautes', toggle: SP.auto, fn: v => { SP.auto = v; LS.set('autoCorrect', v); }},
    {icon: 'underline', label: 'Souligner les fautes en rouge', toggle: SP.under, fn: v => { SP.under = v; LS.set('spellUnder', v); if (!v) { SP.ranges.clear(); spellPaint(); } else if (R) spellAll(); }},
    {icon: 'download', label: 'Sauvegarder tous mes cours', fn: () => exportBackup(false)},
    {icon: 'clock', label: `Sauvegarde auto chaque semaine${LS.get('lastAutoBackup', 0) ? ' (dernière : ' + fmtDate(LS.get('lastAutoBackup')) + ')' : ''}`, toggle: LS.get('autoBackup', true), fn: v => LS.set('autoBackup', v)},
    {icon: 'upload', label: 'Restaurer une sauvegarde', fn: importBackup},
    {icon: 'camera', label: 'IA précise (photos et chat, plus lente)', toggle: LS.get('scanQuality', 'fast') === 'precise', fn: v => LS.set('scanQuality', v ? 'precise' : 'fast')},
    {icon: 'type', label: `Langue : ${t(LS.get('lang', 'auto') === 'auto' ? 'Automatique' : LANGS.find(l => l[0] === LS.get('lang'))[1])}`, fn: langDialog},
    {icon: 'download', label: `Mises à jour (version ${appVer() || '?'})`, fn: () => checkUpdate(true)},
    {icon: 'settings', label: 'Espace utilisé', fn: async () => { const e = await navigator.storage?.estimate?.(); toast(e ? `${fmtSize(e.usage || 0)} utilisés` : 'Indisponible'); }},
  ]);
}
function itemMenu(it) {
  if (!it) return;
  const doc = it.type !== 'folder', canPdf = it.type === 'page' || it.type === 'note' || isPdf(it) || isImg(it);
  menuSheet(it.name, [
    {icon: 'folder-open', label: 'Ouvrir', fn: () => it.type === 'folder' ? ($('#lib') ? (LS.get('libTree', false) ? (S.open.add(it.id), renderRows()) : goFolder(it.id)) : (S.open.add(it.id), renderSide())) : openDoc(it)},
    it.type === 'page' ? {icon: 'camera', label: 'Ajouter des feuilles en photo (IA)', fn: () => scanSheets(it.parentId, it)} : null,
    it.type === 'page' ? {icon: 'arrow-up-down', label: 'Organiser les pages', fn: async () => { if (!R || R.it.id !== it.id) await openDoc(it); pagesDialog(); }} : null,
    it.type === 'page' || it.type === 'folder' ? {icon: 'layers', label: 'Réviser en fiches', fn: () => startReview([it])} : null,
    doc ? {icon: 'send', label: canPdf ? 'Envoyer (PDF)' : 'Envoyer', fn: () => doExport(it, 'send')} : null,
    canPdf ? {icon: 'printer', label: 'Imprimer', fn: () => doExport(it, 'print')} : null,
    doc ? {icon: 'download', label: canPdf ? 'Télécharger en PDF' : 'Télécharger', fn: () => doExport(it, 'save')} : null,
    {icon: 'pencil', label: 'Renommer', fn: async () => { const n = await promptDlg('Renommer', it.name, 'Renommer'); if (n) { if (R && R.it.id === it.id) await rflush(); it.name = n; it.updated = Date.now(); await saveItem(it); refreshAll(); if (E && E.it.id === it.id) $('.ed-title').value = n; } }},
    {icon: 'folder-input', label: 'Déplacer vers…', fn: () => movePicker(it)},
    it.type === 'folder' ? {icon: 'palette', label: 'Couleur du dossier', fn: () => folderColor(it)} : null,
    it.type === 'page' || it.type === 'note' ? {icon: 'copy', label: 'Dupliquer', fn: () => dupItem(it)} : null,
    it.type === 'file' && !isPdf(it) ? {icon: 'share-2', label: 'Ouvrir avec une autre app', fn: async () => output(await DB.get('blobs', it.id), it.name, it.mime, 'view')} : null,
    {icon: 'trash-2', label: 'Supprimer', danger: true, fn: () => delItem(it)},
  ]);
}
function folderColor(it) {
  const el = h(`<div class="dlg"><h3>Couleur de « ${esc(it.name)} »</h3><div class="colors">${FOLDER_COLORS.map(c => `<button class="cdot ${it.color === c ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}</div></div>`);
  el.onclick = async e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; it.color = c; await saveItem(it); refreshAll(); Modal.close(); };
  Modal.open(el, {sheet: true});
}
function movePicker(it) {
  let target = it.parentId;
  const el = h(`<div class="dlg"><h3>Déplacer « ${esc(it.name)} »</h3><div class="tree"></div><div class="row2"><button class="btn ghost" data-a="c">Annuler</button><button class="btn pri" data-a="o">Déplacer ici</button></div></div>`);
  const rows = [];
  const add = (id, name, d) => {
    const dis = id === it.id;
    rows.push(`<div class="node ${dis ? 'dis' : ''} ${id === target ? 'on' : ''}" data-id="${id}" style="padding-left:${10 + d * 20}px">${ic(id === ROOT ? 'book-open' : 'folder')}<span>${esc(name)}</span></div>`);
    if (!dis) sortItems(kids(id).filter(x => x.type === 'folder')).forEach(f => add(f.id, f.name, d + 1));
  };
  add(ROOT, 'Mes cours', 0);
  el.querySelector('.tree').innerHTML = rows.join('');
  el.querySelector('.tree').onclick = e => { const n = e.target.closest('.node'); if (!n) return; target = n.dataset.id; el.querySelectorAll('.node').forEach(x => x.classList.toggle('on', x === n)); };
  el.querySelector('[data-a=c]').onclick = () => Modal.close();
  el.querySelector('[data-a=o]').onclick = () => { Modal.close(); if (target !== it.parentId) moveItem(it, target); };
  Modal.open(el);
}

/* ================= création / suppression ================= */
async function newPage(parent) {
  if (R) await rflush();
  const it = {id: uid(), parentId: parent, type: 'page', name: t('Sans titre'), created: Date.now(), updated: Date.now()};
  await DB.put('docs', {html: '<p><br></p>', draws: {}, blobs: []}, it.id); await saveItem(it);
  if (parent !== ROOT) S.open.add(parent);
  await openDoc(it, true);
}
async function newInk(parent) {
  const it = {id: uid(), parentId: parent, type: 'note', name: t(`Note manuscrite du ${new Date().toLocaleDateString(LANG === 'en' ? 'en-GB' : 'fr-FR')}`), created: Date.now(), updated: Date.now()};
  await DB.put('docs', {paper: LS.get('paper', 'light'), pages: [newNotePage(LS.get('tpl', 'seyes'))]}, it.id); await saveItem(it);
  await openDoc(it);
}
async function newFolder(parent) {
  const n = await promptDlg('Nouveau dossier', '', 'Créer'); if (!n) return;
  await saveItem({id: uid(), parentId: parent, type: 'folder', name: n, created: Date.now(), updated: Date.now(), color: FOLDER_COLORS[0]});
  if (parent !== ROOT) S.open.add(parent); refreshAll();
}
function pickImport(parent) { const inp = $('#fileIn'); inp.value = ''; inp.onchange = () => importFiles([...inp.files], parent); inp.click(); }
async function importFiles(files, parent) {
  if (!files.length) return;
  toast(`Import de ${files.length} fichier${files.length > 1 ? 's' : ''}…`, 60000);
  for (const f of files) {
    const mime = f.type || MIME[extOf(f.name)] || 'application/octet-stream';
    const it = {id: uid(), parentId: parent, type: 'file', name: f.name, mime, size: f.size, created: Date.now(), updated: Date.now()};
    await DB.put('blobs', f, it.id);
    it.thumb = await makeThumb(f, mime);
    await saveItem(it);
  }
  if (parent !== ROOT) S.open.add(parent);
  refreshAll(); toast('Import terminé ✓');
}
async function makeThumb(blob, mime) {
  try {
    const c = document.createElement('canvas'); const ctx = c.getContext('2d');
    if (mime === 'application/pdf') {
      const pdf = await pdfjsLib.getDocument({data: new Uint8Array(await blob.arrayBuffer())}).promise;
      const pg = await pdf.getPage(1); const v = pg.getViewport({scale: 1}); const vp = pg.getViewport({scale: 120 / v.width});
      c.width = vp.width; c.height = vp.height; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await pg.render({canvasContext: ctx, viewport: vp}).promise; pdf.destroy();
      return c.toDataURL('image/jpeg', .8);
    }
    if (mime.startsWith('image/')) {
      const b = await createImageBitmap(blob); const s = 120 / Math.max(b.width, b.height);
      c.width = b.width * s; c.height = b.height * s; ctx.drawImage(b, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', .8);
    }
  } catch (e) { console.warn(e); }
  return null;
}
async function dupItem(it) {
  if (R && R.it.id === it.id) await rflush();
  if (E && E.it.id === it.id) await flush();
  const d = structuredClone(await DB.get('docs', it.id));
  const map = {};
  const copyBlob = async id => { const b = await DB.get('blobs', id); const nid = uid(); if (b) await DB.put('blobs', b, nid); map[id] = nid; return nid; };
  if (it.type === 'note') for (const p of d.pages) for (const im of p.imgs || []) im.blob = await copyBlob(im.blob);
  if (it.type === 'page') { d.blobs = await Promise.all((d.blobs || []).map(copyBlob)); for (const [o, n] of Object.entries(map)) d.html = d.html.split(`data-blob="${o}"`).join(`data-blob="${n}"`); }
  const n = {...it, id: uid(), name: it.name + ' ' + t('(copie)'), created: Date.now(), updated: Date.now()};
  await DB.put('docs', d, n.id); await saveItem(n); refreshAll(); toast('Dupliqué');
}
async function delItem(it) {
  const ok = await confirmDlg(`Supprimer « ${it.name} » ?`, it.type === 'folder' ? 'Le dossier et tout son contenu seront supprimés définitivement.' : 'Cette action est définitive.', 'Supprimer');
  if (!ok) return;
  const ids = []; const walk = id => { ids.push(id); kids(id).forEach(c => walk(c.id)); }; walk(it.id);
  if (S.cur && ids.includes(S.cur)) { if (R) R.dirty = false; if (E) E.dirty = false; await closeCurrent(); S.cur = null; emptyMain(); }
  for (const id of ids) {
    const d = await DB.get('docs', id);
    for (const p of d?.pages || []) for (const im of p?.imgs || []) await DB.del('blobs', im.blob);
    for (const b of d?.blobs || []) await DB.del('blobs', b);
    await DB.del('blobs', id); await DB.del('docs', id); await DB.del('items', id); S.items.delete(id);
  }
  refreshAll(); toast('Supprimé');
}

/* ================= export : envoyer / imprimer / télécharger ================= */
function blobToB64(blob) { return new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.readAsDataURL(blob); }); }
async function output(blob, name, mime, mode) {
  if (!blob) return toast('Fichier introuvable');
  if (window.Android) {
    const b = await blobToB64(blob);
    if (mode === 'print') Android.printFile(b, name);
    else if (mode === 'save') Android.saveFile(b, name, mime);
    else if (mode === 'saveAuto') Android.saveFileOverwrite(b, name, mime);
    else if (mode === 'view') Android.openFile(b, name, mime);
    else Android.shareFile(b, name, mime);
    toast('', 1);
  } else {
    const url = URL.createObjectURL(blob);
    if (mode === 'print' || mode === 'view') window.open(url, '_blank');
    else { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000); toast('', 1);
  }
}
const safeName = s => s.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Note';
async function pdfOf(it) {
  if (it.type === 'page') return richPdf(it);
  if (it.type === 'note' || isPdf(it)) {
    if (isPdf(it)) {
      const d = await DB.get('docs', it.id);
      const ann = d?.pages?.some(p => p && (p.strokes?.length || p.texts?.length || p.imgs?.length));
      if (!ann) return DB.get('blobs', it.id);
    }
    const ctx = await loadInk(it); try { return await inkPdfBlob(ctx); } finally { ctx.pdf?.destroy(); }
  }
  if (isImg(it)) {
    const b = await createImageBitmap(await DB.get('blobs', it.id)); const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').drawImage(b, 0, 0);
    const {jsPDF} = window.jspdf, W = 595.28, H = 841.89, s = Math.min((W - 60) / b.width, (H - 60) / b.height);
    const pdf = new jsPDF({unit: 'pt', format: 'a4'}); pdf.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', (W - b.width * s) / 2, 30, b.width * s, b.height * s);
    return pdf.output('blob');
  }
  return null;
}
async function doExport(it, mode) {
  if (R && R.it.id === it.id) await rflush();
  if (E && E.it.id === it.id) await flush();
  if (it.type === 'file' && !isPdf(it) && !isImg(it)) {
    if (mode === 'print') return toast('Impression possible seulement pour les notes, PDF et images');
    return output(await DB.get('blobs', it.id), it.name, it.mime, mode);
  }
  toast('Préparation du PDF…', 60000);
  try {
    const b = await pdfOf(it);
    const base = it.type === 'file' ? it.name.replace(/\.[a-z0-9]+$/i, '') : it.name;
    await output(b, safeName(base) + '.pdf', 'application/pdf', mode);
  } catch (e) { console.error(e); toast('Erreur pendant la création du PDF'); }
}

/* ---- PDF depuis une note texte ---- */
const TAGC = {blue: [37, 99, 235], green: [22, 150, 80], yellow: [202, 138, 4], orange: [234, 108, 20], red: [220, 50, 50], purple: [124, 58, 237], pink: [219, 39, 119], grey: [100, 110, 125]};
let FONTS = null;
function abToB64(ab) { let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
async function loadFonts() {
  if (FONTS) return FONTS; const f = {};
  for (const k of ['R', 'B', 'I', 'BI']) f[k] = abToB64(await (await fetch('fonts/' + k + '.ttf')).arrayBuffer());
  return FONTS = f;
}
const cvx = document.createElement('canvas').getContext('2d');
function parseColor(str) {
  if (!str) return null; cvx.fillStyle = '#000'; cvx.fillStyle = str; const v = cvx.fillStyle;
  if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 1];
  const m = v.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] !== undefined ? +m[3] : 1] : null;
}
async function richPdf(it) {
  const doc = await DB.get('docs', it.id) || {html: ''};
  const {jsPDF} = window.jspdf; const pdf = new jsPDF({unit: 'pt', format: 'a4', compress: true});
  const F = await loadFonts();
  [['R', 'normal'], ['B', 'bold'], ['I', 'italic'], ['BI', 'bolditalic']].forEach(([k, s]) => { pdf.addFileToVFS(k + '.ttf', F[k]); pdf.addFont(k + '.ttf', 'Inter', s); });
  const W = 595.28, H = 841.89, M = 56, CW = W - 2 * M, BASE = [40, 40, 40];
  let XO = 0, XR = 0, FK = 1, NOBREAK = false; const LX = () => M + XO, LW = () => CW - XO - XR;
  const lighten = (c, a) => c.map(v => Math.round(v + (255 - v) * a));
  let y = M;
  const ensure = hh => { if (!NOBREAK && y + hh > H - M) { pdf.addPage(); y = M; } };
  const setF = (r, fs) => { pdf.setFont('Inter', r.b && r.i ? 'bolditalic' : r.b ? 'bold' : r.i ? 'italic' : 'normal'); pdf.setFontSize(fs); };
  const runsOf = (node, sty = {}) => {
    const out = [];
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { out.push({...sty, t: c.data.replace(/ /g, ' ').replace(/\n/g, sty.pre ? '\n' : ' ')}); continue; }
      if (c.nodeType !== 1) continue;
      const n = c.nodeName;
      if (n === 'BR') { out.push({...sty, t: '\n'}); continue; }
      if (n === 'UL' || n === 'OL' || n === 'FIGURE') continue;
      const s = {...sty};
      if (n === 'B' || n === 'STRONG') s.b = 1; if (n === 'I' || n === 'EM') s.i = 1; if (n === 'U') s.u = 1;
      if (n === 'S' || n === 'STRIKE' || n === 'DEL') s.s = 1; if (n === 'CODE') s.code = 1;
      const cs = c.style;
      if (cs) {
        if (cs.fontWeight === 'bold' || +cs.fontWeight >= 600) s.b = 1; if (cs.fontStyle === 'italic') s.i = 1;
        const td = (cs.textDecorationLine || '') + (cs.textDecoration || ''); if (td.includes('underline')) s.u = 1; if (td.includes('line-through')) s.s = 1;
        if (cs.color) s.color = cs.color; if (cs.backgroundColor && cs.backgroundColor !== 'transparent') s.bg = cs.backgroundColor;
      }
      if (c.getAttribute('color')) s.color = c.getAttribute('color');
      if (n === 'A' && c.getAttribute('href')) { s.link = c.getAttribute('href'); s.color = '#2463c9'; s.u = 1; }
      const tg = c.classList && c.classList.contains('tag') ? (c.className.match(/tag-(\w+)/) || [])[1] : null;
      if (tg) { const tc = TAGC[tg] || TAGC.grey; s.bg = `rgb(${tc})`; s.color = '#ffffff'; s.b = 1; s.tag = 1; }
      out.push(...runsOf(c, s));
    }
    return out;
  };
  const layout = (runs, fs, maxW, pre) => {
    const lines = []; let line = [], x = 0;
    const push = () => { while (!pre && line.length && line[line.length - 1].t === ' ') line.pop(); lines.push(line); line = []; x = 0; };
    for (const r of runs) {
      for (const [k, chunk] of r.t.split('\n').entries()) {
        if (k > 0) push();
        for (const p of chunk.split(/(\s+)/)) {
          if (!p) continue; setF(r, fs);
          if (/^\s+$/.test(p)) { if (x === 0 && !pre) continue; const sw = pdf.getTextWidth(pre ? p : ' '); line.push({...r, t: pre ? p : ' ', x, w: sw}); x += sw; continue; }
          let pw = pdf.getTextWidth(p);
          if (x + pw > maxW && x > 0) push();
          if (pw > maxW) {
            let cur = '';
            for (const ch of p) { if (pdf.getTextWidth(cur + ch) > maxW - x && cur) { line.push({...r, t: cur, x, w: pdf.getTextWidth(cur)}); push(); cur = ch; } else cur += ch; }
            if (cur) { const cw = pdf.getTextWidth(cur); line.push({...r, t: cur, x, w: cw}); x += cw; }
            continue;
          }
          line.push({...r, t: p, x, w: pw}); x += pw;
        }
      }
    }
    push(); return lines;
  };
  const drawLines = (lines, {fs, x0, lh = 1.5, color = BASE, bgFn, mark}) => {
    lines.forEach((line, idx) => {
      const LH = fs * lh; ensure(LH);
      if (bgFn) bgFn(y, LH);
      if (idx === 0 && mark) mark(y, LH);
      const mid = y + LH / 2;
      for (const s of line) {
        setF(s, fs);
        if (s.bg || s.code) { const c = parseColor(s.bg || 'rgba(135,131,120,.18)'); if (c) { const a = c[3]; pdf.setFillColor(255 + (c[0] - 255) * a, 255 + (c[1] - 255) * a, 255 + (c[2] - 255) * a); pdf.rect(x0 + s.x - .5, mid - fs * .62, s.w + 1, fs * 1.24, 'F'); } }
        let col = s.code ? [205, 60, 60] : color;
        if (s.color && !s.code) { const c = parseColor(s.color); if (c && (s.tag || !(c[0] > 200 && c[1] > 200 && c[2] > 200))) col = c; }
        pdf.setTextColor(col[0], col[1], col[2]);
        if (s.t.trim()) pdf.text(s.t, x0 + s.x, mid, {baseline: 'middle'});
        if (s.link) pdf.link(x0 + s.x, mid - fs * .6, s.w, fs * 1.2, {url: s.link});
        if (s.u || s.s) { pdf.setDrawColor(col[0], col[1], col[2]); pdf.setLineWidth(fs * .06); const ly = s.u ? mid + fs * .45 : mid; pdf.line(x0 + s.x, ly, x0 + s.x + s.w, ly); }
      }
      y += LH;
    });
  };
  const para = (el, o) => {
    const own = el.style && el.style.color ? {color: el.style.color} : {};
    const runs = runsOf(el, {...(o.base || {}), ...own}); const fs = o.fs * FK;
    if (!runs.some(r => r.t.trim())) { y += fs * (o.emptyH ?? 1.2); return; }
    drawLines(layout(runs, fs, o.w ?? LW() - (o.ind || 0), o.pre), {fs, x0: o.x0 ?? LX() + (o.ind || 0), lh: o.lh, color: o.color, bgFn: o.bgFn, mark: o.mark});
  };
  const table = tb => {
    const rows = [...tb.querySelectorAll('tr')]; if (!rows.length) return;
    const span = c => +c.getAttribute('colspan') || 1;
    const ncol = Math.max(...rows.map(r => [...r.children].reduce((a, c) => a + span(c), 0)));
    const tc = TAGC[(tb.className.match(/t-(\w+)/) || [])[1]] || TAGC.grey;
    const wts = Array(ncol).fill(6);
    rows.forEach(r => { let ci = 0; for (const c of r.children) { if (span(c) === 1) wts[ci] = Math.max(wts[ci], Math.min(42, c.textContent.trim().length)); ci += span(c); } });
    const tot = wts.reduce((a, b) => a + b, 0), cw = wts.map(w => w * LW() / tot);
    const fs = 10.5 * FK, pad = 5 * FK; y += 4 * FK;
    for (const r of rows) {
      let ci = 0; const cells = [];
      for (const c of r.children) {
        const sp = span(c), w = cw.slice(ci, ci + sp).reduce((a, b) => a + b, 0), x = LX() + cw.slice(0, ci).reduce((a, b) => a + b, 0), th = c.nodeName === 'TH';
        cells.push({x, w, th, lines: layout(runsOf(c, th ? {b: 1} : {}), fs, w - 2 * pad)}); ci += sp;
      }
      const rh = Math.max(...cells.map(c => Math.max(1, c.lines.filter(l => l.length).length) * fs * 1.4)) + 2 * pad;
      ensure(rh);
      for (const c of cells) {
        if (c.th) { pdf.setFillColor(...lighten(tc, .8)); pdf.rect(c.x, y, c.w, rh, 'F'); }
        pdf.setDrawColor(170, 170, 170); pdf.setLineWidth(.6); pdf.rect(c.x, y, c.w, rh, 'S');
        const sy = y; y += pad; drawLines(c.lines.filter(l => l.length), {fs, x0: c.x + pad, lh: 1.4}); y = sy;
      }
      y += rh;
    }
    y += 8;
  };
  const addCanvas = async (c, maxW = CW) => {
    let w = Math.min(maxW, c.width * .75), hh = w * c.height / c.width;
    if (hh > H - 2 * M) { w *= (H - 2 * M) / hh; hh = H - 2 * M; }
    w = Math.min(w, LW()); hh = w * c.height / c.width; ensure(hh + 8); pdf.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', LX(), y, w, hh); y += hh + 10;
  };
  const list = (el, ind) => {
    let k = +el.getAttribute('start') || 1; const todo = el.classList.contains('todo'), ol = el.nodeName === 'OL';
    for (const li of el.children) {
      if (li.nodeName !== 'LI') continue;
      const done = todo && li.hasAttribute('data-done'), fs = 12;
      para(li, {fs, ind: ind + 20, base: done ? {s: 1} : {}, color: done ? [150, 150, 150] : BASE, emptyH: 1.5, mark: (yy, LH) => {
        const cx = LX() + ind + 6, cy = yy + LH / 2;
        pdf.setTextColor(...BASE); pdf.setDrawColor(90, 90, 90); pdf.setFillColor(...BASE);
        if (todo) { pdf.setLineWidth(.9); if (done) { pdf.setFillColor(35, 131, 226); pdf.rect(cx - 5, cy - 5, 10, 10, 'F'); pdf.setDrawColor(255, 255, 255); pdf.setLineWidth(1.3); pdf.line(cx - 3, cy, cx - .8, cy + 2.4); pdf.line(cx - .8, cy + 2.4, cx + 3.2, cy - 2.6); } else pdf.rect(cx - 5, cy - 5, 10, 10, 'S'); }
        else if (ol) { setF({}, fs * FK); pdf.text(k + '.', cx - 6, cy, {baseline: 'middle'}); }
        else { pdf.circle(cx, cy, 1.9, 'F'); }
      }});
      y += 2; k++;
      for (const sub of li.children) if (sub.nodeName === 'UL' || sub.nodeName === 'OL') list(sub, ind + 20);
    }
    y += 4;
  };
  const block = async (b, ind = 0) => {
    const n = b.nodeName;
    if (n === 'DIV' && b.classList.contains('sheet')) {
      if (y > M + 5) pdf.addPage();
      for (const sb of b.querySelectorAll(':scope > .sb')) {
        const L = parseFloat(sb.style.left) / 100 * W, T = parseFloat(sb.style.top) / 100 * H, Wd = parseFloat(sb.style.width) / 100 * W;
        FK = (parseFloat(sb.style.fontSize) || 1.75) / 100 * W / 13.5; XO = L - M; XR = (M + CW) - (L + Wd); y = T; NOBREAK = true;
        for (const c of [...sb.children]) await block(c);
      }
      XO = 0; XR = 0; FK = 1; NOBREAK = false; y = H; return;
    }
    if (n === 'H1') { y += 16; para(b, {fs: 21, base: {b: 1}, lh: 1.3, color: [20, 20, 20]}); y += 4; }
    else if (n === 'H2') { y += 12; para(b, {fs: 17, base: {b: 1}, lh: 1.3, color: [20, 20, 20]}); y += 3; }
    else if (n === 'H3') { y += 9; para(b, {fs: 14, base: {b: 1}, lh: 1.3, color: [20, 20, 20]}); y += 2; }
    else if (n === 'UL' || n === 'OL') list(b, ind);
    else if (n === 'BLOCKQUOTE') { y += 4; para(b, {fs: 12.5, ind: 16, bgFn: (yy, LH) => { pdf.setFillColor(40, 40, 40); pdf.rect(M, yy, 2.4, LH, 'F'); }}); y += 6; }
    else if (n === 'PRE') { y += 6; para(b, {fs: 10.5, x0: M + 14, w: CW - 28, pre: true, lh: 1.55, color: [50, 50, 50], base: {pre: 1}, bgFn: (yy, LH) => { pdf.setFillColor(246, 246, 244); pdf.rect(M, yy, CW, LH + .5, 'F'); }}); y += 8; }
    else if (n === 'HR') { y += 8; ensure(10); pdf.setDrawColor(215, 215, 215); pdf.setLineWidth(.8); pdf.line(LX(), y, LX() + LW(), y); y += 10; }
    else if (n === 'DIV' && b.classList.contains('pgbrk')) { if (y > M + 5) { pdf.addPage(); y = M; } }
    else if (n === 'DIV' && (b.classList.contains('cols') || b.classList.contains('col'))) { for (const c of [...b.children]) await block(c, ind); }
    else if (n === 'TABLE') table(b);
    else if (n === 'P' && b.classList.contains('ans') && !b.textContent.trim()) { ensure(22); pdf.setDrawColor(160, 160, 160); pdf.setLineWidth(.6); pdf.setLineDashPattern([1.5, 2], 0); pdf.line(LX(), y + 18, LX() + LW(), y + 18); pdf.setLineDashPattern([], 0); y += 22; }
    else if (n === 'DIV' && b.classList.contains('callout') && [...b.children].some(c => /^(P|UL|OL|TABLE|DIV|H1|H2|H3|BLOCKQUOTE|FIGURE|HR)$/.test(c.nodeName))) {
      const cc = TAGC[(b.className.match(/c-(\w+)/) || [])[1]] || TAGC.grey, y0 = y + 4, p0 = pdf.getNumberOfPages();
      y += 6; XO += 16; XR += 6; for (const c of [...b.children]) await block(c, 0); XO -= 16; XR -= 6;
      pdf.setFillColor(...cc); pdf.rect(LX() + 2, pdf.getNumberOfPages() === p0 ? y0 : M, 3, y - (pdf.getNumberOfPages() === p0 ? y0 : M), 'F'); y += 8;
    }
    else if (n === 'FIGURE' && b.classList.contains('img')) {
      try { const bm = await createImageBitmap(await DB.get('blobs', b.dataset.blob)); const s = Math.min(1, 1600 / bm.width); const c = document.createElement('canvas'); c.width = bm.width * s; c.height = bm.height * s; c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); y += 4; await addCanvas(c); } catch {}
    } else if (n === 'FIGURE' && b.classList.contains('drawblk')) {
      const d = doc.draws?.[b.dataset.id]; if (d) { const c = document.createElement('canvas'); c.width = 1400; c.height = d.h * 1400 / DW; paintDraw(c.getContext('2d'), d, 1400 / DW); y += 4; await addCanvas(c); }
    } else if (n === 'FIGURE' && b.classList.contains('eq')) {
      try { const e = await eqCanvas(b.dataset.tex || ''); let w = e.w * .82, hh = e.h * .82; if (w > CW) { hh *= CW / w; w = CW; } y += 6; ensure(hh + 8); pdf.addImage(e.c.toDataURL('image/png'), 'PNG', M + (CW - w) / 2, y, w, hh); y += hh + 10; } catch {}
    } else if (n === 'FIGURE' && b.classList.contains('audio')) {
      y += 4; ensure(26); pdf.setFillColor(242, 241, 238); pdf.rect(M, y, CW, 24, 'F'); pdf.setFillColor(220, 70, 70); pdf.circle(M + 14, y + 12, 4, 'F');
      setF({}, 11); pdf.setTextColor(70, 70, 70); pdf.text(`Enregistrement audio · ${fmtDur(+b.dataset.dur || 0)}${b.dataset.date ? ' · ' + fmtDate(+b.dataset.date) : ''}`, M + 26, y + 12, {baseline: 'middle'}); y += 32;
    } else if (n === 'DIV' && b.classList.contains('callout')) {
      const cm = (b.className.match(/c-(\w+)/) || [])[1], cc = TAGC[cm] || null, box = b.classList.contains('box');
      const indent = cc ? 14 : 38;
      y += 6 * FK; const lines = layout(runsOf(b), 12 * FK, LW() - indent - 14); const LH = 18 * FK; const top = y;
      ensure(LH * lines.length + 16);
      const y0 = y, bh = LH * Math.max(1, lines.length) + 16 * FK;
      if (box) { pdf.setDrawColor(...(cc || [120, 120, 120])); pdf.setLineWidth(1.2); pdf.rect(LX(), y0, LW(), bh, 'S'); }
      else { pdf.setFillColor(...(cc ? lighten(cc, .86) : [242, 241, 238])); pdf.rect(LX(), y0, LW(), bh, 'F'); }
      if (!cc) { pdf.setFillColor(232, 170, 40); pdf.circle(LX() + 20, y0 + 8 + LH / 2, 5, 'F'); }
      y += 8 * FK; drawLines(lines, {fs: 12 * FK, x0: LX() + indent, lh: 1.5}); y = Math.max(y, top) + 8 * FK;
    } else para(b, {fs: 12, emptyH: 1.1});
  };
  // titre
  const root = document.createElement('div'); root.innerHTML = doc.html || '';
  if (!root.firstElementChild?.classList.contains('sheet')) { pdf.setFont('Inter', 'bold'); drawLines(layout([{t: it.name, b: 1}], 26, CW), {fs: 26, x0: M, lh: 1.25, color: [20, 20, 20]}); y += 14; }
  for (const b of [...root.children]) await block(b);
  return pdf.output('blob');
}

/* ================= espace de travail : panneau latéral + contenu ================= */
function ensureWS() {
  let ws = $('#ws'); if (ws) return ws;
  $('#app').innerHTML = '';
  if (narrow()) S.side = false;
  ws = h(`<div id="ws" class="ws ${S.side ? 'side-open' : ''}">
    <aside id="side">
      <div class="s-top"><div class="s-brand">${ic('book-open')}<span>Numa</span></div><button class="ibtn sm" data-w="side" title="Fermer le panneau">${ic('panel-left')}</button></div>
      <label class="s-search">${ic('search')}<input placeholder="Rechercher"></label>
      <button class="s-nav" data-w="home">${ic('house')}<span>Accueil</span></button>
      <button class="s-nav" data-w="newpage">${ic('file-plus')}<span>Nouvelle note</span></button>
      <div class="s-sec"><span>Mes dossiers</span><button class="sbtn vis" data-w="secadd">${ic('plus')}</button></div>
      <div class="s-tree"></div>
      <div class="s-bottom">
        <button class="s-nav" data-w="import">${ic('upload')}<span>Importer</span></button>
        <button class="s-nav" data-w="settings">${ic('settings')}<span>Paramètres</span></button>
      </div>
    </aside>
    <div class="s-veil" data-w="side"></div>
    <section id="main"></section>
  </div>`);
  $('#app').appendChild(ws);
  const side = ws.querySelector('#side'), tree = ws.querySelector('.s-tree');
  side.addEventListener('click', async e => {
    if (suppressClick) return;
    const w = e.target.closest('[data-w]')?.dataset.w;
    const curParent = () => { const c = S.items.get(S.cur); return c ? c.parentId : ROOT; };
    if (w === 'side') return toggleSide(false);
    if (w === 'home') return goHome();
    if (w === 'newpage') return newPage(curParent());
    if (w === 'secadd') return newMenu(ROOT);
    if (w === 'import') return menuSheet('Importer', [{icon: 'camera', label: 'Feuilles de cours en photo → note (IA)', fn: () => scanSheets(curParent())}, {icon: 'upload', label: 'Fichiers (PDF, images…)', fn: () => pickImport(curParent())}]);
    if (w === 'settings') return settingsMenu();
    const row = e.target.closest('.srow'); if (!row) return;
    const it = S.items.get(row.dataset.id); if (!it) return;
    if (e.target.closest('[data-more]')) return itemMenu(it);
    if (e.target.closest('[data-sadd]')) return newMenu(it.id);
    if (it.type === 'folder' || e.target.closest('[data-tog]')) { S.open.has(it.id) ? S.open.delete(it.id) : S.open.add(it.id); LS.set('openFolders', [...S.open]); return renderSide(); }
    openDoc(it);
  });
  ws.querySelector('.s-veil').onclick = () => toggleSide(false);
  const sq = ws.querySelector('.s-search input'); sq.oninput = () => { S.sideQ = sq.value.trim(); renderSide(); };
  attachDrag(tree, tree);
  new ResizeObserver(() => {
    if (E) { clearTimeout(rzT); rzT = setTimeout(() => { if (E) { applyK(); scheduleRender(0); } }, 60); }
    if (R) { clearTimeout(rzT); rzT = setTimeout(() => R && R.body.querySelectorAll('figure.drawblk').forEach(renderDrawBlk), 120); }
  }).observe(ws.querySelector('#main'));
  renderSide();
  return ws;
}
function toggleSide(force) {
  S.side = force ?? !S.side; if (!narrow()) LS.set('side', S.side);
  $('#ws')?.classList.toggle('side-open', S.side);
}
function srowHTML(it, d) {
  const folder = it.type === 'folder', open = S.open.has(it.id);
  return `<div class="srow ${S.cur === it.id ? 'on' : ''}" data-id="${it.id}" ${folder ? `data-drop="${it.id}"` : ''} style="padding-left:${6 + d * 16}px">
    <span class="chev ${open ? 'open' : ''}" ${folder ? 'data-tog' : ''}>${folder ? ic('chevron-right') : ''}</span>
    <span class="sic">${itemIcon(it)}</span><span class="snm">${esc(it.name)}</span>
    ${folder ? `<button class="sbtn" data-sadd>${ic('plus')}</button>` : ''}<button class="sbtn" data-more>${ic('ellipsis')}</button></div>`;
}
function renderSide() {
  const t = $('.s-tree'); if (!t) return;
  let html = '';
  if (S.sideQ) {
    const q = norm(S.sideQ);
    sortItems([...S.items.values()].filter(i => matchItem(i, q))).forEach(it => html += srowHTML(it, 0));
  } else {
    const rows = (pid, d) => {
      for (const it of sortItems(kids(pid))) {
        html += srowHTML(it, d);
        if (it.type === 'folder' && S.open.has(it.id)) { if (kids(it.id).length) rows(it.id, d + 1); else html += `<div class="s-empty" style="padding-left:${38 + (d + 1) * 16}px">Vide</div>`; }
      }
    };
    rows(ROOT, 0);
  }
  t.innerHTML = html || '<div class="s-empty" style="padding-left:14px">Aucun élément</div>';
}
function emptyMain() {
  const m = $('#main'); if (!m) return;
  m.innerHTML = `<div class="nb"><div class="nb-top">${sideBtn()}</div><div class="empty">${ic('file-text')}<b>Aucune note ouverte</b>Choisis une note à gauche ou crée-en une.</div></div>`;
}
const sideBtn = () => `<button class="ibtn sm" data-side title="Panneau latéral">${ic('panel-left')}</button>`;
document.addEventListener('click', e => { if (e.target.closest('[data-side]')) toggleSide(); });

async function closeCurrent() { hideBM(); hideFB(); if (R) await closeRich(); if (E) await closeInk(); closeViewer(); }
async function openDoc(it, focusTitle) {
  if (S.busy) return; S.busy = true;
  try {
    const lib = $('#lib'); if (lib) S.libScroll[S.cwd] = lib.scrollTop;
    await closeCurrent(); ensureWS(); S.cur = it.id;
    let p = S.items.get(it.parentId); while (p) { S.open.add(p.id); p = S.items.get(p.parentId); }
    LS.set('openFolders', [...S.open]); renderSide();
    if (narrow()) toggleSide(false);
    if (it.type === 'page') await openRich(it, focusTitle);
    else if (it.type === 'note' || isPdf(it)) await openInk(it);
    else await openViewer(it);
  } finally { S.busy = false; }
}
async function goHome() {
  const it = S.items.get(S.cur); await closeCurrent(); S.cur = null;
  if (it) S.cwd = it.parentId; if (S.cwd !== ROOT && !S.items.has(S.cwd)) S.cwd = ROOT;
  renderLib(); const lib = $('#lib'); if (lib) lib.scrollTop = S.libScroll[S.cwd] || 0;
}

/* ================= visionneuse (autres fichiers) ================= */
let viewerEl = null;
async function openViewer(it) {
  const blob = await DB.get('blobs', it.id); if (!blob) return toast('Fichier introuvable');
  const url = URL.createObjectURL(blob); const m = it.mime || '';
  let body;
  if (m.startsWith('image/')) body = `<img src="${url}">`;
  else if (m.startsWith('video/')) body = `<video src="${url}" controls playsinline></video>`;
  else if (m.startsWith('audio/')) body = `<div class="other">${ic('file')}<b>${esc(it.name)}</b><audio src="${url}" controls></audio></div>`;
  else if (m.startsWith('text/') || m === 'application/json') body = `<pre>${esc(await blob.text())}</pre>`;
  else body = `<div class="other">${ic('file')}<b>${esc(it.name)}</b><button class="btn pri" data-v="ext">Ouvrir avec une autre app</button></div>`;
  viewerEl = h(`<div class="viewer"><header class="nb-top">${sideBtn()}<div class="vtitle">${esc(it.name)}</div><button class="ibtn sm" data-v="ext">${ic('share-2')}</button></header><div class="vbody">${body}</div></div>`);
  viewerEl.onclick = e => { if (e.target.closest('[data-v]')) output(blob, it.name, m, 'view'); };
  viewerEl._url = url; $('#main').innerHTML = ''; $('#main').appendChild(viewerEl);
}
function closeViewer() { if (!viewerEl) return false; URL.revokeObjectURL(viewerEl._url); viewerEl.remove(); viewerEl = null; return true; }

/* ================= éditeur de notes (style Notion) ================= */
let R = null;
const DW = 800;
const BLOCKS = [
  ['p', 'text', 'Texte', 'Paragraphe simple'], ['h1', 'heading-1', 'Titre 1', 'Grand titre de section'], ['h2', 'heading-2', 'Titre 2', 'Titre moyen'], ['h3', 'heading-3', 'Titre 3', 'Petit titre'],
  ['ul', 'list', 'Liste à puces', 'Liste simple'], ['ol', 'list-ordered', 'Liste numérotée', 'Liste 1, 2, 3'], ['todo', 'list-checks', 'Liste de tâches', 'Cases à cocher'],
  ['blockquote', 'quote', 'Citation', 'Mettre en avant une citation'], ['callout', 'lightbulb', 'Encadré', 'Bloc à retenir'], ['pre', 'code', 'Code', 'Bloc de code'],
  ['hr', 'separator-horizontal', 'Séparateur', 'Ligne de séparation'], ['table', 'layout-grid', 'Tableau', 'Tableau à remplir'], ['pagebreak', 'file-plus', 'Nouvelle page', 'Saut de page (mode pages)'], ['eq', 'sigma', 'Équation', 'Formule de maths / physique'],
  ['photo', 'camera', 'Photo', 'Prendre le tableau en photo'], ['img', 'image', 'Image', 'Importer une image de la galerie'], ['draw', 'pen-tool', 'Dessin', 'Zone pour écrire au stylet'],
];
const TCOL = [['Défaut', ''], ['Gris', '#9b9b9b'], ['Marron', '#ba856f'], ['Orange', '#d9822b'], ['Jaune', '#cb9b2a'], ['Vert', '#4f9768'], ['Bleu', '#4a87c8'], ['Violet', '#9a6dd7'], ['Rose', '#d15796'], ['Rouge', '#df5452']];
const BCOL = [['Défaut', 'transparent'], ['Gris', 'rgba(155,155,155,.25)'], ['Marron', 'rgba(186,133,111,.28)'], ['Orange', 'rgba(217,115,13,.28)'], ['Jaune', 'rgba(234,179,8,.3)'], ['Vert', 'rgba(68,160,97,.3)'], ['Bleu', 'rgba(51,126,209,.3)'], ['Violet', 'rgba(144,101,206,.3)'], ['Rose', 'rgba(213,76,148,.3)'], ['Rouge', 'rgba(222,76,71,.3)']];

function renderPath() {
  if (!R) return; const p = pathOf(R.it.parentId).map(x => esc(x.name));
  R.el.querySelector('.nb-path').innerHTML = [...p, `<b>${esc(R.it.name)}</b>`].join('<span class="sep">/</span>');
}
function setSaveState(t) { const s = R?.el.querySelector('.nb-save'); if (s) s.textContent = t; }
async function openRich(it, focusTitle) {
  const doc = await DB.get('docs', it.id) || {html: '<p><br></p>', draws: {}, blobs: []};
  doc.draws = doc.draws || {}; doc.blobs = doc.blobs || [];
  const el = h(`<div class="nb">
    <div class="nb-top">${sideBtn()}<div class="nb-path"></div><span class="nb-save">Enregistré</span><div class="sp"></div>
      <button class="ibtn sm" data-r="undo" title="Annuler">${ic('undo-2')}</button><button class="ibtn sm" data-r="redo" title="Rétablir">${ic('redo-2')}</button>
      <button class="ibtn sm" data-r="cards" title="Réviser en fiches">${ic('layers')}</button>
      <button class="ibtn sm" data-r="add" title="Insérer un bloc">${ic('plus')}</button><button class="ibtn sm" data-r="more">${ic('ellipsis')}</button></div>
    <button class="aibtn glass" data-r="ai">${ic('sparkles')}<span>IA</span></button>
    <div class="nb-scroll"><div class="nb-page">
      <h1 class="nb-title" contenteditable="true" spellcheck="false"></h1>
      <button class="src0" hidden>${ic('image')}Photo d'origine</button>
      <div class="nb-body" contenteditable="true" spellcheck="false" autocorrect="off"></div>
      <div class="pgbg"></div><button class="bhandle" title="Déplacer le bloc">${ic('grip-vertical')}</button><div class="bdrop"></div>
    </div></div>
  </div>`);
  $('#main').innerHTML = ''; $('#main').appendChild(el);
  const body = el.querySelector('.nb-body'), title = el.querySelector('.nb-title');
  R = {it, doc, el, body, title, urls: new Map(), dirty: false, composing: false};
  title.textContent = it.name === 'Sans titre' || it.name === t('Sans titre') ? '' : it.name;
  el.classList.toggle('paged', !!doc.paged);
  const s0 = el.querySelector('.src0'); if (doc.src0) { s0.hidden = false; s0.onclick = () => viewBlob(doc.src0); }
  body.innerHTML = doc.html || '<p><br></p>';
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch {}
  normalize(); hydrate(); renderPath(); placeholder(); histInit(); initHandle();
  body.addEventListener('compositionstart', () => R && (R.composing = true));
  body.addEventListener('compositionend', () => { if (!R) return; R.composing = false; const q = R.afterComp; R.afterComp = null; q && setTimeout(q, 0); });
  body.addEventListener('beforeinput', e => { if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); histGo(e.inputType === 'historyUndo' ? -1 : 1); } });
  title.addEventListener('input', () => { if (!title.textContent) title.innerHTML = ''; R.it.name = title.textContent.trim() || t('Sans titre'); renderPath(); renderSide(); rsave(); });
  title.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); caretTo(body.firstElementChild || body, 0); } });
  title.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
  body.addEventListener('input', onRichInput);
  body.addEventListener('keydown', onRichKey);
  body.addEventListener('paste', e => {
    const f = [...(e.clipboardData.files || [])].find(f => f.type.startsWith('image/'));
    e.preventDefault();
    if (f) return insertImage(f);
    histRecord(true);
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain') || '');
    linkify(curBlock()); histRecord(true); rsave();
  });
  body.addEventListener('click', e => {
    const ps = e.target.closest('.pgsrc'); if (ps) { e.preventDefault(); viewBlob(ps.dataset.src); return; }
    const a = e.target.closest('a[href]');
    if (a && getSelection().isCollapsed) { e.preventDefault(); openUrl(a.href); return; }
    setTimeout(spellTap, 0);
  });
  body.addEventListener('pointerdown', e => {
    const li = e.target.closest('ul.todo > li');
    if (li && e.target === li && e.clientX - li.getBoundingClientRect().left < 30) { e.preventDefault(); li.toggleAttribute('data-done'); rsave(); return; }
    const fig = e.target.closest('figure'); if (!fig) return;
    if (e.target.closest('audio')) return;
    e.preventDefault(); selectFig(fig);
    if (fig.classList.contains('drawblk')) openDrawPad(fig.dataset.id);
    else if (fig.classList.contains('eq')) openEqEditor(fig);
  });
  el.querySelector('.nb-scroll').addEventListener('pointerdown', e => {
    if (e.target.classList.contains('nb-scroll') || e.target.classList.contains('nb-page')) {
      const r = body.getBoundingClientRect(); if (e.clientY > r.bottom) { e.preventDefault(); const last = body.lastElementChild; if (last && !isEmptyBlock(last)) body.appendChild(h('<p><br></p>')); caretTo(body.lastElementChild, 0); }
    }
  });
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-r]')?.dataset.r; if (!a) return;
    if (a === 'undo' || a === 'redo') { histGo(a === 'undo' ? -1 : 1); return; }
    if (a === 'cards') { rflush().then(() => startReview([R.it])); return; }
    if (a === 'ai') { openAI(); return; }
    if (a === 'photo') { if (!body.contains(getSelection().anchorNode)) caretTo(body.lastElementChild, 0); setBlock('photo'); return; }
    if (a === 'add') { if (!body.contains(getSelection().anchorNode)) caretTo(body.lastElementChild, 0); const b = curBlock(); showBlockMenu((b || body).getBoundingClientRect(), null); return; }
    if (a === 'more') menuSheet(R.it.name, [
      {icon: 'camera', label: 'Ajouter des feuilles en photo (IA)', fn: () => scanSheets(R.it.parentId, R.it)},
      {icon: 'arrow-up-down', label: 'Organiser les pages', fn: pagesDialog},
      R.body.querySelector('.callout[data-fail]') ? {icon: 'rotate-ccw', label: 'Réessayer la conversion', fn: () => retryFailed(R.it)} : null,
      {icon: 'file-text', label: 'Affichage en pages (comme LibreOffice)', toggle: !!R.doc.paged, fn: v => setPaged(v)},
      {icon: 'layers', label: 'Réviser en fiches', fn: () => rflush().then(() => startReview([R.it]))},
      {icon: 'send', label: 'Envoyer en PDF', fn: () => doExport(R.it, 'send')},
      {icon: 'printer', label: 'Imprimer', fn: () => doExport(R.it, 'print')},
      {icon: 'download', label: 'Télécharger en PDF', fn: () => doExport(R.it, 'save')},
      {icon: 'folder-input', label: 'Déplacer vers…', fn: () => movePicker(R.it)},
      {icon: 'copy', label: 'Dupliquer', fn: () => dupItem(R.it)},
      {icon: 'trash-2', label: 'Supprimer', danger: true, fn: () => delItem(R.it)},
    ]);
  });
  if (focusTitle) setTimeout(() => title.focus(), 50);
  setTimeout(spellAll, 300);
}
function getOff(el) { const s = getSelection(); if (!s.rangeCount || !el.contains(s.anchorNode)) return 0; const r = document.createRange(); r.setStart(el, 0); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString().length; }
function setOff(el, off) { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (off <= n.length) return caretTo(n, off); off -= n.length; } caretTo(el, el.childNodes.length && el.lastChild.nodeName === 'BR' ? el.childNodes.length - 1 : el.childNodes.length); }
function caretTo(node, off) { const r = document.createRange(), s = getSelection(); try { r.setStart(node, off); } catch { r.selectNodeContents(node); r.collapse(true); } r.collapse(true); s.removeAllRanges(); s.addRange(r); }
const isEmptyBlock = b => !b.textContent.trim() && !b.querySelector('img,canvas,hr') && !['HR', 'FIGURE'].includes(b.nodeName);
function curBlock() {
  const s = getSelection(); if (!s.rangeCount || !R) return null; let n = s.anchorNode;
  if (!R.body.contains(n) || n === R.body) return n === R.body ? R.body.children[s.anchorOffset] || R.body.lastElementChild : null;
  while (n && n.parentNode !== R.body) n = n.parentNode; return n;
}
const closestIn = (sel) => { const s = getSelection(); if (!s.rangeCount) return null; const n = s.anchorNode; const el = n?.nodeType === 1 ? n : n?.parentElement; const x = el?.closest(sel); return x && R.body.contains(x) ? x : null; };
function normalize() {
  const body = R.body, s = getSelection(); const an = s.rangeCount ? s.anchorNode : null, ao = s.anchorOffset;
  let p = null; let changed = false;
  const BLK = /^(UL|OL|P|H1|H2|H3|BLOCKQUOTE|PRE|DIV|FIGURE|HR)$/;
  let bad;
  while ((bad = [...body.querySelectorAll(':scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > blockquote')].find(x => [...x.children].some(c => BLK.test(c.nodeName))))) {
    let cur = null;
    for (const n of [...bad.childNodes]) {
      if (n.nodeType === 1 && BLK.test(n.nodeName)) { cur = null; bad.before(n); }
      else { if (n.nodeType === 3 && !n.data.trim()) { n.remove(); continue; } if (!cur) { cur = document.createElement(bad.nodeName); bad.before(cur); } cur.appendChild(n); }
    }
    bad.remove(); changed = true;
  }
  for (const n of [...body.childNodes]) {
    const inline = n.nodeType === 3 || (n.nodeType === 1 && /^(B|I|U|S|SPAN|CODE|A|STRONG|EM|FONT|STRIKE|BR)$/.test(n.nodeName));
    if (inline) { if (n.nodeType === 3 && !n.data.trim() && !p) { n.remove(); continue; } if (!p) { p = document.createElement('p'); body.insertBefore(p, n); } p.appendChild(n); changed = true; }
    else p = null;
  }
  body.querySelectorAll(':scope > div:not(.callout):not(.cols):not(.pgbrk):not(.sheet)').forEach(d => { const np = document.createElement('p'); np.innerHTML = d.innerHTML || '<br>'; d.replaceWith(np); changed = true; });
  if (!body.firstElementChild) { body.innerHTML = '<p><br></p>'; changed = true; }
  const last = body.lastElementChild; if (last && (last.nodeName === 'FIGURE' || last.nodeName === 'HR' || last.classList.contains('sheet'))) body.appendChild(h('<p><br></p>'));
  const first = body.firstElementChild; if (first && (first.nodeName === 'FIGURE' || first.nodeName === 'HR')) body.insertBefore(h('<p><br></p>'), first);
  if (changed && an && body.contains(an)) caretTo(an, Math.min(ao, an.nodeType === 3 ? an.length : an.childNodes.length));
}
async function blobUrl(id) { if (R.urls.has(id)) return R.urls.get(id); const b = await DB.get('blobs', id); const u = b ? URL.createObjectURL(b) : ''; R.urls.set(id, u); return u; }
function figImg(id) { return h(`<figure class="img" contenteditable="false" data-blob="${id}"><img></figure>`); }
function figDraw(id) { return h(`<figure class="drawblk" contenteditable="false" data-id="${id}"><canvas></canvas><span class="dhint">${ic('pen-tool')}Toucher pour dessiner</span></figure>`); }
function figEq(tex) { const f = h(`<figure class="eq" contenteditable="false"><div class="eqr"></div></figure>`); f.dataset.tex = tex; return f; }
function figAudio(id, dur) { return h(`<figure class="audio" contenteditable="false" data-blob="${id}" data-dur="${dur}" data-date="${Date.now()}"><div class="aud">${ic('mic')}<audio controls preload="metadata"></audio><span class="adur">${fmtDur(dur)}</span></div></figure>`); }
const fmtDur = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function hydrate() {
  R.body.querySelectorAll('[spellcheck=true]').forEach(x => x.setAttribute('spellcheck', 'false'));
  R.body.querySelectorAll('figure .fdel').forEach(x => x.remove());
  R.body.querySelectorAll('figure.img').forEach(f => { const img = f.querySelector('img') || f.appendChild(document.createElement('img')); if (!img.src) blobUrl(f.dataset.blob).then(u => img.src = u); });
  R.body.querySelectorAll('figure.drawblk').forEach(f => { if (!f.querySelector('canvas')) f.replaceWith(f = figDraw(f.dataset.id)); renderDrawBlk(f); });
  R.body.querySelectorAll('figure.eq').forEach(renderEq);
  R.body.querySelectorAll('.pgbrk').forEach(p => { if (!p.querySelector('.pgl')) p.innerHTML = `<div class="pgl">${p.dataset.src ? `<button class="pgsrc" data-src="${p.dataset.src}">${ic('image')}Photo d'origine</button>` : ''}</div>`; });
  R.body.querySelectorAll('.sheet[data-src]').forEach(sh => { if (!sh.querySelector('.sheetsrc')) sh.insertAdjacentHTML('beforeend', `<button class="sheetsrc pgsrc" data-src="${sh.dataset.src}">${ic('image')}Photo d'origine</button>`); });
  R.body.querySelectorAll('img').forEach(i => { if (!i._lp) { i._lp = 1; i.addEventListener('load', () => schedPages()); } });
  schedPages();
  R.body.querySelectorAll('figure.audio').forEach(f => { if (!f.querySelector('audio')) { const n = figAudio(f.dataset.blob, +f.dataset.dur || 0); n.dataset.date = f.dataset.date || ''; f.replaceWith(f = n); } const a = f.querySelector('audio'); if (!a.src) blobUrl(f.dataset.blob).then(u => a.src = u); });
}
function serialize() {
  const c = R.body.cloneNode(true);
  c.querySelectorAll('figure.img img').forEach(i => i.removeAttribute('src'));
  c.querySelectorAll('figure .fdel, figure canvas, figure .dhint, figure.eq .eqr, figure.audio .aud').forEach(x => x.remove());
  c.querySelectorAll('.pgbrk').forEach(x => { x.innerHTML = ''; x.removeAttribute('style'); });
  c.querySelectorAll('.sheetsrc').forEach(x => x.remove());
  c.querySelectorAll('.fsel').forEach(x => x.classList.remove('fsel'));
  c.querySelectorAll('.ph').forEach(x => x.classList.remove('ph')); c.querySelectorAll('[class=""]').forEach(x => x.removeAttribute('class'));
  return c.innerHTML;
}
function rsave() { if (!R) return; R.dirty = true; setSaveState('Enregistrement…'); clearTimeout(R.st); R.st = setTimeout(rflush, 500); }
async function rflush() {
  if (!R || !R.dirty) return; R.dirty = false; clearTimeout(R.st);
  try { R.doc.html = serialize(); await DB.put('docs', R.doc, R.it.id); R.it.updated = Date.now(); await saveItem(R.it); indexDoc(R.it, R.doc); setSaveState('Enregistré'); }
  catch (e) { console.error(e); setSaveState('Erreur de sauvegarde'); }
}
async function closeRich() {
  if (!R) return; closeAI(); await rflush(); hideSpellPop(); SP.ranges.clear(); spellPaint();
  const html = R.doc.html || '';
  let ch = false;
  for (const id of Object.keys(R.doc.draws)) if (!html.includes(`data-id="${id}"`)) { delete R.doc.draws[id]; ch = true; }
  for (const b of [...R.doc.blobs]) if (!html.includes(b) && R.doc.src0 !== b) { R.doc.blobs = R.doc.blobs.filter(x => x !== b); DB.del('blobs', b); ch = true; }
  if (ch) await DB.put('docs', R.doc, R.it.id);
  R.urls.forEach(u => u && URL.revokeObjectURL(u)); R = null;
}
function placeholder() {
  if (!R) return;
  R.body.querySelectorAll('.ph').forEach(x => x.classList.remove('ph'));
  const b = curBlock();
  const target = document.activeElement === R.body && b && /^(P|H1|H2|H3|BLOCKQUOTE)$/.test(b.nodeName) ? b : (R.body.children.length === 1 ? R.body.firstElementChild : null);
  if (target && isEmptyBlock(target)) target.classList.add('ph');
}
function onRichInput(e) {
  normalize(); rsave(); spellOnInput(e); histRecord(); schedPages();
  if (e.inputType === 'insertText' && e.data === ' ') linkify(curBlock());
  if (e.inputType === 'insertParagraph') linkify(curBlock()?.previousElementSibling);
  const s = getSelection(); const node = s.anchorNode, off = s.anchorOffset;
  // menu "/"
  if (BM && BM.slash) {
    if (node !== BM.slash.node || off <= BM.slash.off || node.data?.[BM.slash.off] !== '/') hideBM();
    else { BM.q = node.data.slice(BM.slash.off + 1, off); if (BM.q.length > 24 || /\s\s/.test(BM.q)) hideBM(); else renderBM(); }
  } else if (node?.nodeType === 3 && off > 0 && node.data[off - 1] === '/' && (off === 1 || /\s/.test(node.data[off - 2])) && !node.parentElement.closest('.sb')) {
    const r = document.createRange(); r.setStart(node, off - 1); r.setEnd(node, off);
    showBlockMenu(r.getBoundingClientRect(), {node, off: off - 1});
  }
  // raccourcis markdown
  const b = curBlock();
  if (b && b.nodeName === 'P' && node?.nodeType === 3) {
    const pre = document.createRange(); pre.setStart(b, 0); pre.setEnd(node, off); const typed = pre.toString();
    const m = typed.match(/^(#{1,3}|[-*]|1\.|\[\]|>)[\s ]$/);
    if (m && b.textContent.startsWith(typed)) {
      const map = {'#': 'h1', '##': 'h2', '###': 'h3', '-': 'ul', '*': 'ul', '1.': 'ol', '[]': 'todo', '>': 'blockquote'};
      const rr = document.createRange(); rr.setStart(b, 0); rr.setEnd(node, off); rr.deleteContents();
      if (!b.textContent) b.innerHTML = '<br>'; caretTo(b, 0); hideBM(); setBlock(map[m[1]]); return;
    }
    if (b.textContent === '---') { b.innerHTML = '<br>'; caretTo(b, 0); setBlock('hr'); return; }
  }
  placeholder();
}
function onRichKey(e) {
  if (BM) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); BM.idx = (BM.idx + (e.key === 'ArrowDown' ? 1 : -1) + BM.list.length) % BM.list.length; renderBM(); return; }
    if (e.key === 'Enter') { e.preventDefault(); pickBlock(BM.list[BM.idx][0]); return; }
    if (e.key === 'Escape') { hideBM(); return; }
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && ['b', 'i', 'u'].includes(e.key)) { e.preventDefault(); document.execCommand({b: 'bold', i: 'italic', u: 'underline'}[e.key]); return; }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'y')) { e.preventDefault(); histGo(e.key === 'y' || e.shiftKey ? 1 : -1); return; }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); if (FB && !getSelection().isCollapsed) FB.querySelector(`[data-f=${e.key === 'ArrowUp' ? 'bigger' : 'smaller'}]`).click(); else resizeBlock(e.key === 'ArrowUp' ? 1 : -1); return; }
  if ((e.key === 'Backspace' || e.key === 'Delete') && R.body.querySelector('figure.fsel')) { e.preventDefault(); deleteBlock(R.body.querySelector('figure.fsel')); return; }
  if (e.key === 'Backspace') {
    const b = curBlock(), s = getSelection();
    if (b && s.isCollapsed && /^(H1|H2|H3|BLOCKQUOTE|PRE)$|callout/.test(b.nodeName + ' ' + b.className)) {
      const r = document.createRange(); r.setStart(b, 0); r.setEnd(s.anchorNode, s.anchorOffset);
      if (r.toString() === '' && !b.querySelector('br + *')) { e.preventDefault(); setBlock('p'); }
    }
  }
  if (e.key === 'Tab') {
    if (closestIn('li')) { e.preventDefault(); document.execCommand(e.shiftKey ? 'outdent' : 'indent'); }
  }
}
function setBlock(type) {
  const body = R.body; if (document.activeElement !== body) body.focus();
  histRecord(true);
  const li = closestIn('li');
  const unlist = () => { const l = closestIn('li'); if (l) document.execCommand(l.parentNode.nodeName === 'OL' ? 'insertOrderedList' : 'insertUnorderedList'); normalize(); };
  const after = node => { let b = curBlock(); if (!b) { body.appendChild(node); } else if (b.nodeName === 'P' && isEmptyBlock(b)) b.replaceWith(node); else b.after(node); let n = node.nextElementSibling; if (!n || !/^(P)$/.test(n.nodeName)) { n = h('<p><br></p>'); node.after(n); } caretTo(n, 0); };
  if (['p', 'h1', 'h2', 'h3', 'blockquote', 'pre'].includes(type)) { unlist(); document.execCommand('formatBlock', false, type === 'p' ? 'p' : type); }
  else if (type === 'ul' || type === 'ol' || type === 'todo') {
    const want = type === 'ol' ? 'OL' : 'UL';
    const l0 = closestIn('ul,ol');
    if (l0) {
      let l = l0;
      if (l.nodeName !== want) { const nl = document.createElement(want); for (const a of l.attributes) nl.setAttribute(a.name, a.value); const off = getOff(l); while (l.firstChild) nl.appendChild(l.firstChild); l.replaceWith(nl); l = nl; setOff(l, off); }
      l.classList.toggle('todo', type === 'todo');
    } else {
      let b = curBlock(); if (!b) { b = h('<p><br></p>'); body.appendChild(b); }
      const off = getOff(b); const l = document.createElement(want); if (type === 'todo') l.className = 'todo';
      const li = document.createElement('li'); while (b.firstChild) li.appendChild(b.firstChild); if (!li.firstChild) li.innerHTML = '<br>';
      l.appendChild(li); b.replaceWith(l); setOff(li, off);
    }
  }
  else if (type === 'callout') { unlist(); const b = curBlock(); if (b && !(b.nodeName === 'DIV')) { const off = getOff(b); const d = document.createElement('div'); d.className = 'callout'; while (b.firstChild) d.appendChild(b.firstChild); if (!d.firstChild) d.innerHTML = '<br>'; b.replaceWith(d); setOff(d, off); } }
  else if (type === 'hr') after(document.createElement('hr'));
  else if (type === 'img') { pickImage().then(f => f && insertImage(f)); }
  else if (type === 'draw') { const id = uid(); R.doc.draws[id] = {h: 420, strokes: []}; const f = figDraw(id); after(f); renderDrawBlk(f); rsave(); openDrawPad(id); }
  else if (type === 'photo') { pickPhoto().then(f => f && insertImage(f)); }
  else if (type === 'table') { const t = h(`<table class="t-blue"><tbody><tr><th><br></th><th><br></th><th><br></th></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table>`); after(t); caretTo(t.querySelector('th'), 0); }
  else if (type === 'pagebreak') { if (!R.doc.paged) setPaged(true); const pb = h('<div class="pgbrk" contenteditable="false"></div>'); after(pb); hydrate(); }
  else if (type === 'eq') { const f = figEq(''); after(f); renderEq(f); openEqEditor(f, true); }
  normalize(); placeholder(); rsave(); histRecord(true);
}
async function insertImage(file) {
  let blob = file;
  try {
    const b = await createImageBitmap(file); const m = Math.max(b.width, b.height);
    if (m > 2000 || file.size > 1.5e6) { const s = Math.min(1, 2000 / m); const c = document.createElement('canvas'); c.width = b.width * s; c.height = b.height * s; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)); }
  } catch { return toast('Image illisible'); }
  if (!R) return;
  const id = uid(); await DB.put('blobs', blob, id); R.doc.blobs.push(id);
  const f = figImg(id); const b = curBlock();
  if (!b) R.body.appendChild(f); else if (b.nodeName === 'P' && isEmptyBlock(b)) b.replaceWith(f); else b.after(f);
  let n = f.nextElementSibling; if (!n || n.nodeName !== 'P') { n = h('<p><br></p>'); f.after(n); }
  caretTo(n, 0); blobUrl(id).then(u => f.querySelector('img').src = u); rsave(); histRecord(true);
}

/* ---- menu des blocs ---- */
let BM = null;
function showBlockMenu(rect, slash) {
  hideBM(); const el = h('<div class="bmenu glass"></div>'); document.body.appendChild(el);
  BM = {el, slash, q: '', idx: 0, list: BLOCKS};
  el.addEventListener('pointerdown', e => e.preventDefault());
  el.addEventListener('click', e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) pickBlock(k); });
  renderBM();
  const mh = Math.min(380, el.offsetHeight), mw = el.offsetWidth;
  let top = rect.bottom + 6; if (top + mh > innerHeight - 10) top = Math.max(10, rect.top - mh - 6);
  el.style.left = clamp(rect.left, 8, innerWidth - mw - 8) + 'px'; el.style.top = top + 'px';
}
function renderBM() {
  const q = norm(BM.q);
  BM.list = BLOCKS.filter(b => !q || norm(b[2] + ' ' + b[0] + ' ' + b[3]).includes(q));
  if (!BM.list.length) { BM.el.innerHTML = '<div class="bm-h">Aucun résultat</div>'; return; }
  BM.idx = clamp(BM.idx, 0, BM.list.length - 1);
  BM.el.innerHTML = '<div class="bm-h">Blocs</div>' + BM.list.map((b, i) => `<button class="bm-i ${i === BM.idx ? 'on' : ''}" data-k="${b[0]}"><span class="bm-ic">${ic(b[1])}</span><span><b>${b[2]}</b><small>${b[3]}</small></span></button>`).join('');
  BM.el.querySelector('.on')?.scrollIntoView({block: 'nearest'});
}
function hideBM() { if (BM) { BM.el.remove(); BM = null; } }
function pickBlock(k) {
  if (!BM) return; const sl = BM.slash; hideBM();
  if (sl && sl.node.isConnected) { const s = getSelection(); const r = document.createRange(); r.setStart(sl.node, sl.off); r.setEnd(sl.node, s.anchorNode === sl.node ? Math.max(s.anchorOffset, sl.off + 1) : sl.off + 1); r.deleteContents(); const b = curBlock(); if (b && !b.textContent && !b.querySelector('br')) b.innerHTML = '<br>'; if (b && !b.textContent) caretTo(b, 0); }
  setBlock(k);
}

/* ---- barre de mise en forme ---- */
let FB = null;
function hideFB() { if (FB) { FB.remove(); FB = null; } }
function showFB(rect) {
  if (!FB) {
    FB = h(`<div class="fbar glass">
      <button data-f="turn" class="fb-t">${ic('pilcrow')}</button><span class="fdiv"></span>
      <button data-f="bold">${ic('bold')}</button><button data-f="italic">${ic('italic')}</button><button data-f="underline">${ic('underline')}</button><button data-f="strikeThrough">${ic('strikethrough')}</button><button data-f="code">${ic('code')}</button><span class="fdiv"></span>
      <button data-f="link">${ic('link')}</button><button data-f="color" class="fb-c">${ic('baseline')}</button><span class="fdiv"></span>
      <button data-f="smaller" title="Plus petit">${ic('arrow-down')}</button><button data-f="size" class="fb-sz" title="Taille du texte">100 %</button><button data-f="bigger" title="Plus grand">${ic('arrow-up')}</button>
    </div>`);
    document.body.appendChild(FB);
    FB.addEventListener('pointerdown', e => e.preventDefault());
    FB.addEventListener('click', e => {
      const f = e.target.closest('[data-f]')?.dataset.f, col = e.target.closest('[data-tc],[data-bc]'), fs = e.target.closest('[data-fs]');
      const st = selInfo();
      if (col) {
        histRecord(true);
        if (col.dataset.tc !== undefined) { const v = normCol(col.dataset.tc); if (!v || st?.color === v) clearInline('foreColor', 'color'); else execCSS('foreColor', col.dataset.tc); }
        else { const v = normCol(col.dataset.bc); if (!v || st?.bg === v) clearInline('hiliteColor', 'backgroundColor'); else execCSS('hiliteColor', col.dataset.bc); }
        histRecord(true); rsave(); updFB(); return;
      }
      if (fs) { histRecord(true); const n = +fs.dataset.fs; setSize(st?.size === n ? FS_DEF : n); histRecord(true); rsave(); updFB(); return; }
      if (!f) return;
      if (f === 'bigger' || f === 'smaller') { const up = f === 'bigger', cur = st ? (st.size ?? (up ? Math.max(...st.sizes) : Math.min(...st.sizes))) : FS_DEF; histRecord(true); setSize(clamp(cur + (up ? 1 : -1), 0, FS.length - 1)); histRecord(true); rsave(); updFB(); return; }
      if (f === 'size') { togPal('fsz', () => `<div class="fpal fsz"><div class="fpl">Taille du texte</div><div>${FS.map((v, i) => `<button data-fs="${i}" style="font-size:${Math.round(10 + v * 3)}px">${Math.round(v * 100)}</button>`).join('')}</div></div>`); return; }
      histRecord(true);
      if (f === 'link') { const s = getSelection(); const r = s.rangeCount ? s.getRangeAt(0).cloneRange() : null; const t = s.toString().trim(); promptDlg('Adresse du lien', /^(https?:\/\/|www\.)/.test(t) ? t : 'https://', 'OK').then(u => { if (!u || !r) return; R.body.focus(); s.removeAllRanges(); s.addRange(r); document.execCommand('createLink', false, /^www\./.test(u) ? 'https://' + u : u); histRecord(true); rsave(); }); return; }
      if (f === 'code') { const s = getSelection(); const t = s.toString(); if (t) document.execCommand('insertHTML', false, `<code>${esc(t)}</code>`); }
      else if (f === 'color') { togPal('fcol', () => `<div class="fpal fcol"><div class="fpl">Couleur du texte</div><div>${TCOL.map(([n, c]) => `<button data-tc="${c}" title="${n}" style="color:${c || '#e8e8e8'}">A</button>`).join('')}</div><div class="fpl">Surlignage</div><div>${BCOL.map(([n, c]) => `<button data-bc="${c}" title="${n}" style="background:${c === 'transparent' ? 'transparent' : c}">A</button>`).join('')}</div></div>`); return; }
      else if (f === 'turn') { const r = FB.getBoundingClientRect(); showBlockMenu(r, null); return; }
      else if (FMT[f]) { const want = !(st && st[FMT[f]]); document.execCommand(f); const n = selInfo(); if (n && n[FMT[f]] !== want) document.execCommand(f); }
      else document.execCommand(f);
      rsave(); histRecord(true); updFB();
    });
  }
  FB._rect = rect; updFB(); placeFB();
}
const FS = [.7, .8, .9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.4], FS_DEF = 3;
const FMT = {bold: 'bold', italic: 'italic', underline: 'under', strikeThrough: 'strike'};
const normCol = c => { if (!c || c === 'transparent') return ''; const d = document.createElement('i'); d.style.color = c; return d.style.color.replace(/\s/g, ''); };
const fsLevel = v => { const m = /^([\d.]+)em$/.exec(v || ''); if (!m) return FS_DEF; const x = +m[1]; let b = 0; FS.forEach((f, i) => { if (Math.abs(f - x) < Math.abs(FS[b] - x)) b = i; }); return b; };
function selNodes() {
  const s = getSelection(); if (!R || !s.rangeCount || s.isCollapsed || !R.body.contains(s.anchorNode)) return null;
  const r = s.getRangeAt(0), ca = r.commonAncestorContainer, out = [];
  if (ca.nodeType === 3) return ca.data.trim() ? [ca] : [];
  const w = document.createTreeWalker(ca, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!r.intersectsNode(n) || !n.data.trim()) continue;
    if (n === r.endContainer && r.endOffset === 0) continue;
    if (n === r.startContainer && r.startOffset >= n.data.length) continue;
    out.push(n);
  }
  return out;
}
function selInfo() {
  const ns = selNodes(); if (!ns || !ns.length) return null;
  const v = ns.map(n => {
    const p = n.parentElement, cs = getComputedStyle(p); let color = null, bg = null, size = null, under = false, strike = false;
    for (let e = p; e && e !== R.body; e = e.parentElement) {
      if (color === null && e.style?.color) color = normCol(e.style.color);
      if (bg === null && e.style?.backgroundColor && !/transparent|rgba\(0, 0, 0, 0\)/.test(e.style.backgroundColor)) bg = normCol(e.style.backgroundColor);
      if (size === null && /em$/.test(e.style?.fontSize || '')) size = fsLevel(e.style.fontSize);
      const dl = getComputedStyle(e).textDecorationLine; if (/underline/.test(dl)) under = true; if (/line-through/.test(dl)) strike = true;
    }
    return {bold: +cs.fontWeight >= 600, italic: cs.fontStyle === 'italic', under, strike, color: color || '', bg: bg || '', size: size ?? FS_DEF};
  });
  const uni = k => v.every(x => x[k] === v[0][k]) ? v[0][k] : null;
  return {bold: uni('bold') === true, italic: uni('italic') === true, under: uni('under') === true, strike: uni('strike') === true, color: uni('color'), bg: uni('bg'), size: uni('size'), sizes: v.map(x => x.size)};
}
function selSave() {
  const s = getSelection(); if (!s.rangeCount) return null; const r = s.getRangeAt(0);
  const off = (node, o) => { const pr = document.createRange(); pr.selectNodeContents(R.body); pr.setEnd(node, o); return pr.toString().length; };
  return [off(r.startContainer, r.startOffset), off(r.endContainer, r.endOffset)];
}
function selLoad(v) {
  if (!v) return; const w = document.createTreeWalker(R.body, NodeFilter.SHOW_TEXT); let n, acc = 0, a = null, b = null;
  while ((n = w.nextNode())) { const L = n.data.length; if (!a && v[0] <= acc + L && !(v[0] === acc + L && v[0] < v[1])) a = [n, v[0] - acc]; if (!b && v[1] <= acc + L) { b = [n, v[1] - acc]; break; } acc += L; }
  if (!a || !b) return; const r = document.createRange(); r.setStart(...a); r.setEnd(...b); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}
function execCSS(cmd, val) { document.execCommand('styleWithCSS', false, true); document.execCommand(cmd, false, val); document.execCommand('styleWithCSS', false, false); }
function unwrapEmpty(el) { if (el.nodeName === 'SPAN' && !el.getAttribute('style') && !el.className) el.replaceWith(...el.childNodes); }
function clearInline(cmd, prop) {
  const tag = cmd === 'foreColor' ? 'rgb(1, 2, 3)' : 'rgb(1, 2, 4)';
  const sv = selSave(); execCSS(cmd, tag);
  R.body.querySelectorAll('[style]').forEach(e => { if (e.style[prop] === tag) { e.style[prop] = ''; e.querySelectorAll('[style]').forEach(c => { c.style[prop] = ''; if (!c.getAttribute('style')) c.removeAttribute('style'); unwrapEmpty(c); }); if (!e.getAttribute('style')) e.removeAttribute('style'); unwrapEmpty(e); } });
  R.body.querySelectorAll('font[color="#010203"]').forEach(e => e.replaceWith(...e.childNodes));
  R.body.querySelectorAll('[style=""]').forEach(e => e.removeAttribute('style')); R.body.normalize(); selLoad(sv);
}
function setSize(n) {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return; const sv = selSave();
  execCSS('fontSize', '7');
  R.body.querySelectorAll('font[size="7"]').forEach(f => { const sp = document.createElement('span'); sp.style.fontSize = 'xxx-large'; while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp); });
  const big = e => /xxx-large/.test(e.style.fontSize);
  const hits = [...R.body.querySelectorAll('[style]')].filter(big);
  hits.forEach(e => {
    e.querySelectorAll('[style]').forEach(c => { if (c.style.fontSize) { c.style.fontSize = ''; if (!c.getAttribute('style')) c.removeAttribute('style'); unwrapEmpty(c); } });
    e.style.fontSize = n === FS_DEF ? '' : FS[n] + 'em';
    if (!e.getAttribute('style')) e.removeAttribute('style');
  });
  R.body.querySelectorAll('[style]').forEach(e => { if (/^(x-small|small|medium|large|x-large|xx-large)$/.test(e.style.fontSize)) e.style.fontSize = ''; });
  hits.forEach(unwrapEmpty); R.body.querySelectorAll('[style=""]').forEach(e => e.removeAttribute('style')); R.body.normalize(); selLoad(sv);
}
function togPal(cls, html) { const p = FB.querySelector('.fpal'); const same = p?.classList.contains(cls); p?.remove(); if (!same) { FB.appendChild(h(html())); updFB(); } placeFB(); }
function updFB() {
  if (!FB) return; const st = selInfo();
  for (const [f, k] of Object.entries(FMT)) FB.querySelector(`[data-f=${f}]`)?.classList.toggle('on', !!st?.[k]);
  const sz = FB.querySelector('.fb-sz'); if (sz) sz.textContent = st && st.size !== null ? Math.round(FS[st.size] * 100) + ' %' : '— %';
  FB.querySelector('[data-f=color]')?.classList.toggle('on', !!(st && (st.color || st.bg)));
  FB.querySelectorAll('[data-tc]').forEach(b => b.classList.toggle('on', !!st && st.color !== null && normCol(b.dataset.tc) === st.color));
  FB.querySelectorAll('[data-bc]').forEach(b => b.classList.toggle('on', !!st && st.bg !== null && normCol(b.dataset.bc) === st.bg));
  FB.querySelectorAll('[data-fs]').forEach(b => b.classList.toggle('on', !!st && st.size === +b.dataset.fs));
}
function placeFB() {
  if (!FB) return; const r = FB._rect, w = FB.offsetWidth, hh = FB.offsetHeight;
  let top = r.bottom + 46; if (top + hh > innerHeight - 8) top = Math.max(8, r.top - hh - 50);
  FB.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px'; FB.style.top = top + 'px';
}
document.addEventListener('selectionchange', () => {
  if (!R) return; placeholder(); updHandle(); const lc = closestIn('td,th'); if (lc) R.lastCell = lc;
  const s0 = getSelection(); R.body.querySelectorAll('figure.fsel').forEach(f => { if (!s0.rangeCount || !s0.getRangeAt(0).intersectsNode(f) || s0.isCollapsed) f.classList.remove('fsel'); });
  const s = getSelection();
  if (R.body.querySelector('figure.fsel')) { hideFB(); return; }
  if (!s.rangeCount || s.isCollapsed || !R.body.contains(s.anchorNode)) { if (!FB?.matches(':hover')) hideFB(); return; }
  const r = s.getRangeAt(0).getBoundingClientRect(); if (r.width || r.height) showFB(r);
});

/* ---- blocs de dessin ---- */
function paintDraw(ctx, d, sc) {
  ctx.setTransform(sc, 0, 0, sc, 0, 0); ctx.fillStyle = '#fbfbf9'; ctx.fillRect(0, 0, DW, d.h);
  for (const s of d.strokes) if (s.t === 'hl') drawStroke(ctx, s);
  for (const s of d.strokes) if (s.t !== 'hl') drawStroke(ctx, s);
}
function renderDrawBlk(f) {
  if (!R) return; const d = R.doc.draws[f.dataset.id]; const c = f.querySelector('canvas'); if (!d || !c) return;
  const w = f.clientWidth || 600, dpr = Math.min(devicePixelRatio || 1, 2), sc = w / DW;
  c.style.width = w + 'px'; c.style.height = d.h * sc + 'px'; c.width = w * dpr; c.height = d.h * sc * dpr;
  paintDraw(c.getContext('2d'), d, sc * dpr);
  f.classList.toggle('blank', !d.strokes.length);
}
let DP = null;
function openDrawPad(id) {
  const d = R.doc.draws[id] = R.doc.draws[id] || {h: 420, strokes: []};
  const el = h(`<div class="dpad">
    <header class="dp-head glass">
      <div class="dp-tools"></div>
      <div class="sp"></div>
      <button class="ibtn sm" data-d="undo">${ic('undo-2')}</button><button class="ibtn sm" data-d="redo">${ic('redo-2')}</button>
      <button class="ibtn sm" data-d="grow" title="Agrandir la zone">${ic('maximize-2')}</button>
      <button class="nbtn" data-d="done">${ic('check')}<span>Terminé</span></button>
    </header>
    <div class="dp-scroll"><canvas class="dp-c"></canvas></div>
  </div>`);
  document.body.appendChild(el);
  const cv = el.querySelector('canvas'), area = el.querySelector('.dp-scroll');
  DP = {el, d, id, tool: 'pen', undo: [], redo: [], cur: null, sc: 1, ptr: null, penDown: false};
  const tb = () => {
    const t = DP.tool, o = tools[t] || tools.pen, pal = t === 'hl' ? HL_COLORS : PEN_COLORS;
    el.querySelector('.dp-tools').innerHTML = [['pen', 'pen-line'], ['hl', 'highlighter'], ['eraser', 'eraser']].map(([k, i]) => `<button class="ibtn sm ${t === k ? 'on' : ''}" data-t="${k}">${ic(i)}</button>`).join('') +
      (t !== 'eraser' ? '<span class="fdiv"></span>' + pal.slice(0, 6).map(c => `<button class="sw ${o.c === c ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('') : '') +
      `<input type="range" min="${t === 'hl' ? 8 : t === 'eraser' ? 6 : 1}" max="${t === 'hl' ? 60 : t === 'eraser' ? 90 : 20}" value="${o.w}" class="dp-w">`;
    el.querySelector('.dp-w').oninput = e => { (tools[DP.tool]).w = +e.target.value; saveTools(); };
  };
  const size = () => { const w = Math.min(area.clientWidth - 24, 1100), dpr = Math.min(devicePixelRatio || 1, 2.5); DP.sc = w / DW; DP.dpr = dpr; cv.style.width = w + 'px'; cv.style.height = d.h * DP.sc + 'px'; cv.width = w * dpr; cv.height = d.h * DP.sc * dpr; redraw(); };
  const redraw = () => { const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); paintDraw(c, d, DP.sc * DP.dpr); if (DP.cur) drawStroke(c, DP.cur, true); };
  const snapH = () => { DP.undo.push(structuredClone(d)); DP.redo = []; };
  const pt = e => { const r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) / DP.sc, y: (e.clientY - r.top) / DP.sc}; };
  const erase = p => { const r = tools.eraser.w / 2; let hit = false; for (let i = d.strokes.length - 1; i >= 0; i--) if (hitStroke(d.strokes[i], p.x, p.y, r)) { if (!DP.erased) { snapH(); DP.erased = true; } d.strokes.splice(i, 1); hit = true; } if (hit) redraw(); };
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && DP.penDown) return;
    if (DP.ptr !== null) return;
    cv.setPointerCapture(e.pointerId); DP.ptr = e.pointerId;
    if (e.pointerType === 'touch' && stylusOnly) { DP.pan = {y: e.clientY}; return; }
    if (e.pointerType === 'pen') DP.penDown = true;
    const p = pt(e), tool = e.pointerType === 'pen' && (e.buttons & 34) ? 'eraser' : DP.tool;
    if (tool === 'eraser') { DP.erasing = true; DP.erased = false; erase(p); return; }
    const o = tools[tool]; DP.cur = {t: tool, c: o.c, w: o.w, pr: e.pointerType === 'pen', p: [r2(p.x), r2(p.y), r2(pressure(e))]}; redraw();
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== DP.ptr) return;
    if (DP.pan) { area.scrollTop -= e.clientY - DP.pan.y; DP.pan.y = e.clientY; return; }
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (DP.erasing) { for (const ev of evs.length ? evs : [e]) erase(pt(ev)); return; }
    if (!DP.cur) return; for (const ev of evs.length ? evs : [e]) { const p = pt(ev); DP.cur.p.push(r2(p.x), r2(p.y), r2(pressure(ev))); } redraw();
  });
  const up = e => {
    if (e.pointerId !== DP.ptr) return; DP.ptr = null; if (e.pointerType === 'pen') DP.penDown = false;
    if (DP.pan) { DP.pan = null; return; }
    if (DP.erasing) { DP.erasing = false; return; }
    if (DP.cur) { snapH(); d.strokes.push(DP.cur); DP.cur = null; redraw(); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-t]')?.dataset.t; if (t) { DP.tool = t; tb(); return; }
    const c = e.target.closest('[data-c]')?.dataset.c; if (c) { tools[DP.tool].c = c; saveTools(); tb(); return; }
    const a = e.target.closest('[data-d]')?.dataset.d;
    if (a === 'undo' || a === 'redo') { const from = a === 'undo' ? DP.undo : DP.redo, to = a === 'undo' ? DP.redo : DP.undo; const x = from.pop(); if (x) { to.push(structuredClone(d)); d.h = x.h; d.strokes = x.strokes; size(); } }
    if (a === 'grow') { snapH(); d.h += 300; size(); area.scrollTop = area.scrollHeight; }
    if (a === 'done') closeDrawPad();
  });
  tb(); size();
}
function closeDrawPad() {
  if (!DP) return; const {el, id} = DP; el.remove(); DP = null;
  if (R) { const f = R.body.querySelector(`figure.drawblk[data-id="${id}"]`); if (f) renderDrawBlk(f); rsave(); }
}

/* ================= correcteur orthographique (dictionnaire intégré) ================= */
const SP = {ok: false, ranges: new Map(), ignore: new Set(LS.get('spellIgnore', [])), auto: LS.get('autoCorrect', LANG === 'fr'), under: LS.get('spellUnder', LANG === 'fr'), t: 0};
let spellHL = null; try { spellHL = new Highlight(); CSS.highlights.set('spell', spellHL); } catch {}
const DICT = {set: null, freq: new Map(), byNorm: new Map(), ready: null};
function loadDict() {
  if (DICT.ready) return DICT.ready;
  DICT.ready = (async () => {
    const [w, f] = await Promise.all([fetch('dict/fr_words.txt').then(r => r.text()), fetch('dict/fr_freq.txt').then(r => r.text())]);
    const words = w.split('\n'); DICT.set = new Set(words);
    for (const l of f.split('\n')) { const i = l.indexOf(' '); if (i > 0) DICT.freq.set(l.slice(0, i), +l.slice(i + 1)); }
    for (const x of words) { const n = norm(x); if (n !== x) { const a = DICT.byNorm.get(n); a ? a.push(x) : DICT.byNorm.set(n, [x]); } }
    SP.ok = true;
  })().catch(e => { console.warn('dico', e); });
  return DICT.ready;
}
const ALPHA = 'abcdefghijklmnopqrstuvwxyzàâäçéèêëîïôöùûüÿœ';
const freqOf = w => DICT.freq.get(w) || 0;
function isValid(w) {
  const lw = w.toLowerCase(); if (COMMON[lw]) return false;
  if (DICT.set.has(lw) || SP.ignore.has(lw)) return true;
  if (lw.includes('-')) return lw.split('-').every(p => p.length < 2 || DICT.set.has(p) || SP.ignore.has(p));
  return false;
}
function edits1(w) {
  const out = new Set();
  for (let i = 0; i <= w.length; i++) {
    const a = w.slice(0, i), b = w.slice(i);
    if (b) out.add(a + b.slice(1));
    if (b.length > 1) out.add(a + b[1] + b[0] + b.slice(2));
    for (const c of ALPHA) { if (b) out.add(a + c + b.slice(1)); out.add(a + c + b); }
  }
  out.delete(w); return out;
}
function suggest(word, deep = true) {
  const lw = word.toLowerCase(), res = [], seen = new Set();
  const add = (x, kind) => { if (!seen.has(x)) { seen.add(x); res.push({w: x, f: freqOf(x), kind}); } };
  const acc = (DICT.byNorm.get(norm(lw)) || []).filter(x => x !== lw);
  if (DICT.set.has(norm(lw)) && norm(lw) !== lw) acc.push(norm(lw));
  acc.sort((x, y) => freqOf(y) - freqOf(x)).forEach(x => add(x, 'acc'));
  const e1 = [...edits1(lw)].filter(x => DICT.set.has(x)).sort((x, y) => freqOf(y) - freqOf(x));
  e1.forEach(x => add(x, 'e1'));
  if (deep && !e1.length && lw.length >= 5 && lw.length <= 16) {
    const e2 = new Set(); for (const x of edits1(lw)) for (const y of edits1(x)) if (DICT.set.has(y) && !seen.has(y)) e2.add(y);
    [...e2].sort((x, y) => freqOf(y) - freqOf(x)).slice(0, 5).forEach(x => add(x, 'e2'));
  }
  return res;
}
const variant = (a, b) => a === b + 's' || b === a + 's' || a === b + 'e' || b === a + 'e' || a === b + 'es' || b === a + 'es';
const COMMON = {parceque: 'parce que', quelquechose: 'quelque chose', ajourdhui: "aujourd'hui", aujourdhui: "aujourd'hui", apart: 'à part', entrain: 'en train'};
function autoPick(word) {
  if (COMMON[word.toLowerCase()]) return COMMON[word.toLowerCase()];
  const sug = suggest(word, word.length >= 7); if (!sug.length) return null;
  const top = sug[0], rivals = sug.filter((x, i) => i > 0 && x.kind === top.kind && !variant(x.w, top.w));
  const second = rivals[0];
  if (top.kind === 'acc') return !second || top.f >= 3 * second.f ? top.w : null;
  if (!/[aeiouyàâäéèêëîïôöùûü]/i.test(word) || word.length < 4) return null;
  if (top.kind === 'e1') return top.f >= 30 && (!second || top.f >= 6 * second.f) ? top.w : null;
  if (top.kind === 'e2') return word.length >= 7 && top.f >= 50 && (!second || top.f >= 10 * second.f) ? top.w : null;
  return null;
}
const matchCase = (orig, w) => /^\p{Lu}/u.test(orig) ? w[0].toUpperCase() + w.slice(1) : w;
function sentenceStart(text, idx) { const before = text.slice(0, idx).trimEnd(); return !before || /[.!?:»"]$/.test(before); }
function skipWord(word, text, idx, under) {
  if (under && /^\p{Lu}/u.test(word)) return true;
  if (text[idx - 1] === '.' || (text[idx + word.length] === '.' && /\p{L}/u.test(text[idx + word.length + 1] || ''))) return true;
  if (word.length < 2 || /\d/.test(word)) return true;
  if (!/[aeiouyàâäéèêëîïôöùûü]/i.test(word) && !COMMON[word.toLowerCase()]) return true;
  if (word.length > 1 && word === word.toUpperCase()) return true;
  if (/\p{Lu}/u.test(word.slice(1))) return true;
  if (/^\p{Lu}/u.test(word) && !sentenceStart(text, idx)) return true;
  if (/['’]$/.test(text.slice(idx + word.length, idx + word.length + 1)) && word.length <= 6 && DICT.set.has(word.toLowerCase() + 'e')) return true;
  return false;
}
const spellable = b => b && /^(P|H1|H2|H3|UL|OL|BLOCKQUOTE|DIV|TABLE)$/.test(b.nodeName) && !b.classList.contains('pgbrk');
function spellPaint() { if (!spellHL) return; spellHL.clear(); if (!SP.under) return; for (const rs of SP.ranges.values()) for (const r of rs) if (!r.collapsed) spellHL.add(r); }
const WORD_RE = /[\p{L}]+(?:-[\p{L}]+)*/gu;
function spellBlock(b) {
  if (!SP.ok || !SP.under || !R || !spellable(b) || !b.isConnected) return;
  const rs = [];
  const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    if (n.parentElement.closest('a,code,pre,sup,sub,.tag')) continue;
    const t = n.data; WORD_RE.lastIndex = 0; let m;
    while ((m = WORD_RE.exec(t))) {
      const word = m[0];
      if (skipWord(word, t, m.index, true) || isValid(word)) continue;
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + word.length); rs.push(r);
    }
  }
  SP.ranges.set(b, rs); spellPaint();
}
async function spellAll() { await loadDict(); if (!R) return; for (const b of [...R.body.children]) spellBlock(b); }
function spellOnInput(e) {
  if (!SP.ok) return;
  clearTimeout(SP.t); const b = curBlock(); SP.t = setTimeout(() => spellBlock(b), 600);
  if (!SP.auto || e.inputType !== 'insertText' || !e.data || !/^[\s.,;:!?)»]$/.test(e.data)) return;
  const s = getSelection(), node = s.anchorNode; if (node?.nodeType !== 3) return;
  if (node.parentElement.closest('a,code,pre')) return;
  const end = s.anchorOffset - e.data.length; if (end < 2) return;
  const m = node.data.slice(0, end).match(/(^|[^\p{L}-])([\p{L}]+(?:-[\p{L}]+)*)$/u); if (!m) return;
  const word = m[2], start = end - word.length;
  if (skipWord(word, node.data, start) || isValid(word)) return;
  const pick = autoPick(word);
  if (!pick) return;
  const fix = matchCase(word, pick);
  const apply = () => {
    if (!R || !node.isConnected || node.data.substr(start, word.length) !== word) return;
    if (R.composing) { R.afterComp = apply; return; }
    const blk = curBlock(), sel = getSelection(), inNode = sel.anchorNode === node, co = sel.anchorOffset, bo = blk ? getOff(blk) : 0;
    const r = document.createRange(); r.setStart(node, start); r.setEnd(node, start + word.length);
    histRecord(true);
    sel.removeAllRanges(); sel.addRange(r); document.execCommand('insertText', false, fix);
    if (blk && blk.isConnected) setOff(blk, bo + (inNode && co >= start + word.length ? fix.length - word.length : 0));
    histRecord(true); rsave(); spellChip(word, fix); spellBlock(blk);
  };
  apply();
}
function spellChip(word, sug) {
  $('.schip')?.remove();
  const c = h(`<div class="schip glass"><span><s>${esc(word)}</s> → <b>${esc(sug)}</b></span><button>Annuler</button></div>`);
  document.body.appendChild(c);
  c.querySelector('button').onpointerdown = e => { e.preventDefault(); histGo(-1); SP.ignore.add(word.toLowerCase()); LS.set('spellIgnore', [...SP.ignore]); c.remove(); };
  setTimeout(() => c.remove(), 3500);
}
let spellPopEl = null;
function hideSpellPop() { spellPopEl?.remove(); spellPopEl = null; }
function spellTap() {
  hideSpellPop(); if (!R) return; const s = getSelection(); if (!s.isCollapsed || !s.rangeCount) return;
  const b = curBlock(); const rs = SP.ranges.get(b); if (!rs) return;
  const r = rs.find(x => !x.collapsed && x.isPointInRange(s.anchorNode, s.anchorOffset)); if (!r) return;
  const word = r.toString(), rect = r.getBoundingClientRect(); r._sug = suggest(word).slice(0, 5).map(x => matchCase(word, x.w));
  const el = h(`<div class="spop glass">${r._sug.length ? r._sug.slice(0, 5).map(w => `<button class="sp-s">${esc(w)}</button>`).join('') : '<span class="sp-n">Aucune suggestion</span>'}<span class="fdiv"></span><button class="sp-i" data-i="1">Ignorer</button><button class="sp-i" data-i="2">Ajouter au dico</button></div>`);
  document.body.appendChild(el); spellPopEl = el;
  el.style.left = clamp(rect.left, 8, innerWidth - el.offsetWidth - 8) + 'px';
  el.style.top = (rect.bottom + 8 + el.offsetHeight > innerHeight ? rect.top - el.offsetHeight - 8 : rect.bottom + 8) + 'px';
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); const t = e.target.closest('button'); if (!t) return;
    if (t.classList.contains('sp-s')) { histRecord(true); const ss = getSelection(); ss.removeAllRanges(); ss.addRange(r); document.execCommand('insertText', false, t.textContent); histRecord(true); rsave(); }
    else { SP.ignore.add(word.toLowerCase()); if (t.dataset.i === '2') LS.set('spellIgnore', [...SP.ignore]); }
    hideSpellPop(); spellBlock(b);
  });
}
document.addEventListener('pointerdown', e => { if (spellPopEl && !e.target.closest('.spop')) hideSpellPop(); }, true);

/* ================= sauvegarde / restauration ================= */
async function exportBackup(auto) {
  await rflush(); await flush(); if (!auto) toast('Création de la sauvegarde…', 120000);
  try {
    const items = [...S.items.values()], docs = {}, blobs = {};
    const addBlob = async id => { if (blobs[id]) return; const b = await DB.get('blobs', id); if (b) blobs[id] = {t: b.type, d: await blobToB64(b)}; };
    for (const it of items) {
      const d = await DB.get('docs', it.id); if (d) docs[it.id] = d;
      if (it.type === 'file') await addBlob(it.id);
      for (const p of d?.pages || []) for (const im of p?.imgs || []) await addBlob(im.blob);
      for (const id of d?.blobs || []) await addBlob(id);
    }
    const name = auto ? 'Numa-sauvegarde-auto.json' : `Sauvegarde-numa-${new Date().toISOString().slice(0, 10)}.json`;
    await output(new Blob([JSON.stringify({app: 'cours', v: 1, date: Date.now(), items, docs, blobs})], {type: 'application/json'}), name, 'application/json', auto ? 'saveAuto' : 'save');
    if (auto) LS.set('lastAutoBackup', Date.now());
  } catch (e) { console.error(e); toast('Erreur pendant la sauvegarde'); }
}
function importBackup() {
  const inp = $('#fileIn'); inp.value = ''; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    inp.accept = ''; const f = inp.files[0]; if (!f) return;
    toast('Restauration…', 120000);
    try {
      const data = JSON.parse(await f.text()); if (data.app !== 'cours') throw new Error('format');
      let n = 0;
      for (const [id, b] of Object.entries(data.blobs || {})) if (!(await DB.get('blobs', id))) { const bin = atob(b.d), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await DB.put('blobs', new Blob([u], {type: b.t}), id); }
      for (const [id, d] of Object.entries(data.docs || {})) if (!(await DB.get('docs', id))) await DB.put('docs', d, id);
      for (const it of data.items || []) if (!S.items.has(it.id)) { await saveItem(it); n++; }
      refreshAll(); toast(`${n} élément${n > 1 ? 's' : ''} restauré${n > 1 ? 's' : ''} ✓`);
    } catch (e) { console.error(e); toast('Fichier de sauvegarde invalide'); }
  };
  inp.click();
}

/* ================= historique (annuler / rétablir) ================= */
function histState() { const b = curBlock(); return {html: serialize(), idx: b ? [...R.body.children].indexOf(b) : -1, off: b ? getOff(b) : 0}; }
function histInit() { R.hist = [histState()]; R.hi = 0; }
function histRecord(now) {
  if (!R || !R.hist) return; clearTimeout(R.ht);
  const f = () => {
    if (!R) return; const s = histState(), top = R.hist[R.hi];
    if (top && top.html === s.html) { top.idx = s.idx; top.off = s.off; return; }
    R.hist = R.hist.slice(0, R.hi + 1); R.hist.push(s); if (R.hist.length > 300) R.hist.shift(); R.hi = R.hist.length - 1;
  };
  now ? f() : (R.ht = setTimeout(f, 450));
}
function histGo(d) {
  if (!R) return; histRecord(true); const ni = R.hi + d; if (ni < 0 || ni >= R.hist.length) return;
  R.hi = ni; const s = R.hist[ni]; hideBM(); hideFB();
  R.body.innerHTML = s.html; hydrate(); normalize();
  const b = R.body.children[s.idx] || R.body.lastElementChild; R.body.focus({preventScroll: true}); if (b) setOff(b, s.off);
  placeholder(); rsave(); SP.ranges.clear(); spellPaint(); spellAll();
}

/* ================= blocs : sélection, poignée, taille ================= */
function selectFig(fig) {
  R.body.querySelectorAll('figure.fsel').forEach(f => f.classList.remove('fsel'));
  R.body.focus({preventScroll: true});
  const r = document.createRange(); r.selectNode(fig); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  fig.classList.add('fsel'); showHandle(fig); hideFB();
}
function deleteBlock(b) {
  if (!b || !b.isConnected) return; histRecord(true);
  const next = b.nextElementSibling || b.previousElementSibling; b.remove(); normalize();
  const t = next && next.isConnected ? next : R.body.lastElementChild; if (t && t.nodeName !== 'FIGURE') setOff(t, 0);
  histRecord(true); rsave(); R.hd.style.display = 'none'; toast('Bloc supprimé — Ctrl+Z ou ↶ pour annuler');
}
function resizeBlock(d) {
  const b = curBlock(); if (!b) return; const L = ['P', 'H3', 'H2', 'H1'], i = L.indexOf(b.nodeName);
  if (i < 0) return toast('La taille se change sur le texte et les titres');
  const ni = clamp(i + d, 0, 3); if (ni === i) return;
  histRecord(true); const off = getOff(b), n = document.createElement(L[ni]);
  while (b.firstChild) n.appendChild(b.firstChild); if (!n.firstChild) n.innerHTML = '<br>';
  b.replaceWith(n); setOff(n, off); histRecord(true); rsave(); placeholder(); updHandle();
  toast({P: 'Texte', H3: 'Titre 3', H2: 'Titre 2', H1: 'Titre 1'}[L[ni]], 900);
}
function showHandle(b) {
  if (!R || !b || b.parentNode !== R.body) return; R.hb = b;
  const lh = /^H/.test(b.nodeName) ? Math.min(b.offsetHeight, 44) : Math.min(b.offsetHeight, 32);
  R.hd.style.display = 'grid'; R.hd.style.top = (R.body.offsetTop + b.offsetTop + Math.max(0, lh / 2 - 15)) + 'px';
  R.hd.style.left = Math.max(0, R.body.offsetLeft - 34) + 'px';
}
function updHandle() { if (!R || !R.hd) return; const b = curBlock(); if (b && R.body.contains(b) && document.activeElement === R.body) showHandle(b); }
function initHandle() {
  R.hd = R.el.querySelector('.bhandle'); R.drop = R.el.querySelector('.bdrop');
  R.body.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; let n = e.target; while (n && n.parentNode !== R.body) n = n.parentNode; if (n) showHandle(n); });
  const hd = R.hd;
  hd.addEventListener('pointerdown', e => {
    e.preventDefault(); const b = R.hb; if (!b) return; hd.setPointerCapture(e.pointerId);
    const y0 = e.clientY, page = R.el.querySelector('.nb-page'), sc = R.el.querySelector('.nb-scroll'); let moved = false, target = null;
    const mv = ev => {
      if (Math.abs(ev.clientY - y0) > 6) moved = true; if (!moved) return; b.classList.add('bdrag');
      const kids = [...R.body.children]; let idx = kids.length;
      for (let i = 0; i < kids.length; i++) { const r = kids[i].getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { idx = i; break; } }
      target = idx; const ref = kids[idx], pr = page.getBoundingClientRect();
      const y = ref ? ref.getBoundingClientRect().top - 2 : kids[kids.length - 1].getBoundingClientRect().bottom + 1;
      Object.assign(R.drop.style, {display: 'block', top: (y - pr.top) + 'px', left: R.body.offsetLeft + 'px', width: R.body.offsetWidth + 'px'});
      const sr = sc.getBoundingClientRect(); if (ev.clientY < sr.top + 90) sc.scrollTop -= 14; else if (ev.clientY > sr.bottom - 70) sc.scrollTop += 14;
    };
    const up = () => {
      hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up);
      R.drop.style.display = 'none'; b.classList.remove('bdrag');
      if (moved && target !== null) { const ref = [...R.body.children][target]; if (ref !== b && ref !== b.nextElementSibling) { histRecord(true); R.body.insertBefore(b, ref || null); normalize(); histRecord(true); rsave(); showHandle(b); } }
      else if (!moved) blockMenu(b);
    };
    hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
  });
}
function blockMenu(b) {
  const fig = b.nodeName === 'FIGURE';
  const cell = R.lastCell && b.contains(R.lastCell) ? R.lastCell : b.querySelector('td,th');
  menuSheet('Bloc', [
    b.nodeName === 'TABLE' ? {icon: 'plus', label: 'Ajouter une ligne', fn: () => tableOp(b, cell, 'row+')} : null,
    b.nodeName === 'TABLE' ? {icon: 'plus', label: 'Ajouter une colonne', fn: () => tableOp(b, cell, 'col+')} : null,
    b.nodeName === 'TABLE' ? {icon: 'minus', label: 'Supprimer la ligne', fn: () => tableOp(b, cell, 'row-')} : null,
    b.nodeName === 'TABLE' ? {icon: 'minus', label: 'Supprimer la colonne', fn: () => tableOp(b, cell, 'col-')} : null,
    b.nodeName === 'TABLE' ? {icon: 'palette', label: 'Couleur du tableau', fn: () => colorPick(b, 't-')} : null,
    b.nodeName === 'DIV' && b.classList.contains('callout') ? {icon: 'palette', label: "Couleur de l'encadré", fn: () => colorPick(b, 'c-')} : null,
    !fig && b.nodeName !== 'TABLE' ? {icon: 'pilcrow', label: 'Transformer en…', fn: () => { R.body.focus(); setOff(b, 0); showBlockMenu(b.getBoundingClientRect(), null); }} : null,
    {icon: 'arrow-up', label: 'Monter', fn: () => { const p = b.previousElementSibling; if (p) { histRecord(true); p.before(b); histRecord(true); rsave(); showHandle(b); } }},
    {icon: 'arrow-down', label: 'Descendre', fn: () => { const n = b.nextElementSibling; if (n) { histRecord(true); n.after(b); normalize(); histRecord(true); rsave(); showHandle(b); } }},
    {icon: 'copy', label: 'Dupliquer', fn: () => { histRecord(true); const c = b.cloneNode(true); if (c.classList.contains('drawblk')) { const id = uid(); R.doc.draws[id] = structuredClone(R.doc.draws[b.dataset.id] || {h: 420, strokes: []}); c.dataset.id = id; } c.classList.remove('fsel'); b.after(c); hydrate(); histRecord(true); rsave(); }},
    {icon: 'trash-2', label: 'Supprimer le bloc', danger: true, fn: () => deleteBlock(b)},
  ]);
}

/* ================= liens ================= */
const URL_RE = /((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?)\]'"»])/gi;
function linkify(b) {
  if (!R || !b || b.nodeType !== 1 || /^(FIGURE|PRE|HR)$/.test(b.nodeName)) return;
  const hasCaret = b.contains(getSelection().anchorNode), off = hasCaret ? getOff(b) : 0;
  const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); const nodes = []; let n;
  while ((n = w.nextNode())) if (!n.parentElement.closest('a,code,pre')) nodes.push(n);
  let ch = false;
  for (const t of nodes) {
    const str = t.data; URL_RE.lastIndex = 0; let m, last = 0; const frag = document.createDocumentFragment();
    while ((m = URL_RE.exec(str))) {
      if (m.index > last) frag.appendChild(document.createTextNode(str.slice(last, m.index)));
      const a = document.createElement('a'); a.href = /^www\./i.test(m[1]) ? 'https://' + m[1] : m[1]; a.textContent = m[1]; frag.appendChild(a);
      last = m.index + m[1].length;
    }
    if (!last) continue; if (last < str.length) frag.appendChild(document.createTextNode(str.slice(last)));
    t.replaceWith(frag); ch = true;
  }
  if (ch) { if (hasCaret) setOff(b, off); histRecord(true); rsave(); }
}
function openUrl(u) { if (window.Android?.openUrl) Android.openUrl(u); else window.open(u, '_blank'); }

/* ================= équations (MathJax) ================= */
let MJP = null;
function loadMJ() {
  if (MJP) return MJP;
  window.MathJax = {startup: {typeset: false}, svg: {fontCache: 'none'}, options: {enableMenu: false}};
  MJP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'lib/mathjax.js'; s.onload = () => MathJax.startup.promise.then(res, rej); s.onerror = rej; document.head.appendChild(s); });
  return MJP;
}
async function texToSvg(tex) { await loadMJ(); return MathJax.tex2svg(tex, {display: true}).querySelector('svg'); }
async function renderEq(f) {
  let r = f.querySelector('.eqr'); if (!r) { r = document.createElement('div'); r.className = 'eqr'; f.appendChild(r); }
  const tex = f.dataset.tex || '';
  if (!tex.trim()) { r.innerHTML = '<span class="eqph">Toucher pour écrire une formule</span>'; return; }
  try { const svg = await texToSvg(tex); r.innerHTML = ''; r.appendChild(svg); } catch { r.textContent = tex; }
}
const EQB = [['a/b', '\\frac{a}{b}'], ['x²', '^{2}'], ['xₙ', '_{n}'], ['√', '\\sqrt{x}'], ['ⁿ√', '\\sqrt[n]{x}'], ['×', '\\times '], ['÷', '\\div '], ['±', '\\pm '], ['≈', '\\approx '], ['≠', '\\neq '], ['≤', '\\leq '], ['≥', '\\geq '], ['→', '\\rightarrow '], ['⇒', '\\Rightarrow '], ['∞', '\\infty '], ['π', '\\pi '], ['Δ', '\\Delta '], ['α', '\\alpha '], ['β', '\\beta '], ['θ', '\\theta '], ['λ', '\\lambda '], ['μ', '\\mu '], ['ρ', '\\rho '], ['Ω', '\\Omega '], ['°', '^{\\circ}'], ['vect', '\\vec{u}'], ['( )', '\\left( x \\right)'], ['Σ', '\\sum_{i=1}^{n} '], ['∫', '\\int_{a}^{b} '], ['lim', '\\lim_{x \\to 0} '], ['système', '\\begin{cases} x = 1 \\\\ y = 2 \\end{cases}'], ['texte', '\\text{ m/s}']];
function openEqEditor(f, isNew) {
  const el = h(`<div class="dlg eqdlg"><h3>Équation</h3><div class="eqprev"></div>
    <textarea class="inp eqin" rows="2" spellcheck="false" autocapitalize="off" placeholder="ex : E = mc^2   ou   v = \\frac{d}{t}"></textarea>
    <div class="eqbtns">${EQB.map(([l], i) => `<button data-i="${i}">${esc(l)}</button>`).join('')}</div>
    <div class="row2">${isNew ? '' : '<button class="btn ghost dtxt" data-a="del">Supprimer</button><span class="sp"></span>'}<button class="btn ghost" data-a="c">Annuler</button><button class="btn pri" data-a="o">OK</button></div></div>`);
  const ta = el.querySelector('textarea'), prev = el.querySelector('.eqprev'); ta.value = f.dataset.tex || '';
  let t; const upd = () => { clearTimeout(t); t = setTimeout(async () => { if (!ta.value.trim()) { prev.innerHTML = '<span class="eqph">Aperçu</span>'; return; } try { const s = await texToSvg(ta.value); prev.innerHTML = ''; prev.appendChild(s); } catch {} }, 120); };
  ta.oninput = upd; upd();
  el.querySelector('.eqbtns').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault();
    const ins = EQB[+b.dataset.i][1], s0 = ta.selectionStart; ta.setRangeText(ins, s0, ta.selectionEnd, 'end');
    const m = ins.match(/\{([a-z])\}/); if (m) { const p = s0 + m.index + 1; ta.setSelectionRange(p, p + 1); }
    ta.focus(); upd();
  });
  let done = false;
  Modal.open(el, {onClose: () => { if (!done && isNew && !f.dataset.tex && R) { f.remove(); normalize(); } }});
  el.querySelector('[data-a=c]').onclick = () => Modal.close();
  el.querySelector('[data-a=o]').onclick = () => { done = true; histRecord(true); f.dataset.tex = ta.value.trim(); if (!f.dataset.tex) { f.remove(); normalize(); } else renderEq(f); histRecord(true); rsave(); Modal.close(); };
  const del = el.querySelector('[data-a=del]'); if (del) del.onclick = () => { done = true; Modal.close(); deleteBlock(f); };
  setTimeout(() => ta.focus(), 120);
}
async function eqCanvas(tex) {
  const svg = await texToSvg(tex); const ex = 8;
  const w = parseFloat(svg.getAttribute('width')) * ex, hh = parseFloat(svg.getAttribute('height')) * ex;
  svg.setAttribute('width', w); svg.setAttribute('height', hh); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const str = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, '#1a1a1a');
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str); await img.decode();
  const k = 4, c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(hh * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return {c, w, h: hh};
}

/* ================= photo & audio ================= */
function pickPhoto() { return new Promise(res => { const inp = $('#camIn'); inp.value = ''; inp.onchange = () => res(inp.files[0] || null); inp.click(); }); }
function insertAfter(node, b) {
  if (!b || !b.isConnected) R.body.appendChild(node); else if (b.nodeName === 'P' && isEmptyBlock(b)) b.replaceWith(node); else b.after(node);
  let n = node.nextElementSibling; if (!n || n.nodeName !== 'P') { n = h('<p><br></p>'); node.after(n); } caretTo(n, 0);
}
async function recordAudio() {
  const anchor = curBlock(); let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (e) { toast('Micro refusé ou indisponible'); return; }
  const mt = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, mt ? {mimeType: mt} : {}); const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  let acc = 0, t0 = Date.now(), paused = false, finished = false;
  const dur = () => (acc + (paused ? 0 : Date.now() - t0)) / 1000;
  try { window.Android?.keepAwake?.(true); } catch {}
  const el = h(`<div class="dlg recdlg"><div class="recdot"></div><div class="rect">0:00</div><div class="recs">Enregistrement en cours… garde l'app ouverte</div>
    <div class="row2 rc"><button class="btn ghost" data-a="p">${ic('pause')}<span>Pause</span></button><button class="btn pri" data-a="s">${ic('circle-stop')}<span>Arrêter et insérer</span></button></div>
    <button class="btn ghost wide" data-a="x">Annuler l'enregistrement</button></div>`);
  const iv = setInterval(() => { el.querySelector('.rect').textContent = fmtDur(dur()); }, 250);
  const finish = async keep => {
    if (finished) return; finished = true; clearInterval(iv); const d = dur();
    await new Promise(r => { rec.onstop = r; try { rec.stop(); } catch { r(); } });
    stream.getTracks().forEach(t => t.stop()); try { window.Android?.keepAwake?.(false); } catch {}
    if (!keep || !R) return;
    const blob = new Blob(chunks, {type: rec.mimeType || mt || 'audio/webm'}); if (!blob.size) return toast('Enregistrement vide');
    const id = uid(); await DB.put('blobs', blob, id); R.doc.blobs.push(id);
    histRecord(true); const f = figAudio(id, d); insertAfter(f, anchor); hydrate(); histRecord(true); rsave(); toast('Audio ajouté ✓');
  };
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'p') { if (paused) { rec.resume(); t0 = Date.now(); paused = false; } else { rec.pause(); acc += Date.now() - t0; paused = true; } el.querySelector('[data-a=p] span').textContent = paused ? 'Reprendre' : 'Pause'; el.classList.toggle('paused', paused); }
    if (a === 's') { Modal.close(); }
    if (a === 'x') { finish(false); Modal.close(); }
  });
  rec.start(1000);
  Modal.open(el, {onClose: () => finish(true)});
}

/* ================= recherche dans le contenu ================= */
S.text = new Map();
function htmlText(html) { const d = document.createElement('div'); d.innerHTML = html || ''; d.querySelectorAll('p,li,h1,h2,h3,div,blockquote,pre').forEach(x => x.append(' ')); return d.textContent.replace(/\s+/g, ' ').trim(); }
function indexDoc(it, doc) {
  let t = '';
  if (it.type === 'page') t = htmlText(doc?.html);
  else if (doc?.pages) t = doc.pages.map(p => (p?.texts || []).map(x => x.text).join(' ')).join(' ');
  S.text.set(it.id, {raw: t, n: [...t].map(c => norm(c) || c).join('')});
}
async function buildIndex() { for (const it of S.items.values()) if (it.type === 'page' || it.type === 'note') indexDoc(it, await DB.get('docs', it.id)); }
const matchItem = (it, q) => norm(it.name).includes(q) || (S.text.get(it.id)?.n.includes(q) ?? false);
function snippetHTML(it, q) {
  const x = S.text.get(it.id); if (!x) return ''; const i = x.n.indexOf(q); if (i < 0) return '';
  const a = Math.max(0, i - 35), b = Math.min(x.raw.length, i + q.length + 60);
  return (a ? '…' : '') + esc(x.raw.slice(a, i)) + '<mark>' + esc(x.raw.slice(i, i + q.length)) + '</mark>' + esc(x.raw.slice(i + q.length, b)) + (b < x.raw.length ? '…' : '');
}

/* ================= fiches de révision ================= */
function cardsFromHtml(html, src) {
  const d = document.createElement('div'); d.innerHTML = html || ''; const cards = [];
  let head = null, acc = [], cnt = 0, pq = null;
  const SEP = /^([^=:→]{1,90}?)\s*(?:=|:|→|->|⇒)\s*(.{2,})$/;
  const endHead = () => { if (head && !cnt && acc.length) { const a = acc.join('\n'); if (a.length <= 700) cards.push({q: head, a, src}); } head = null; acc = []; cnt = 0; };
  const line = t => {
    t = t.replace(/\s+/g, ' ').trim(); if (!t) return;
    if (pq) { cards.push({q: pq, a: t, src}); pq = null; cnt++; acc.push(t); return; }
    const m = t.match(SEP);
    if (m && !/^(https?|www)$/i.test(m[1].trim()) && !/\. /.test(m[1])) { cards.push({q: m[1].trim(), a: m[2].trim(), src}); cnt++; }
    else if (/\?\s*$/.test(t)) pq = t;
    acc.push(t);
  };
  const flat = []; const walkB = el => { for (const b of el.children) { if (b.nodeName === 'DIV' && (b.classList.contains('cols') || b.classList.contains('col') || b.classList.contains('sheet') || b.classList.contains('sb') || (b.classList.contains('callout') && b.querySelector('p,ul,ol,h1,h2,h3')))) walkB(b); else if (!b.classList.contains('pgbrk')) flat.push(b); } }; walkB(d);
  for (const b of flat) {
    const n = b.nodeName;
    if (/^H[1-3]$/.test(n)) { pq = null; endHead(); head = b.textContent.trim() || null; continue; }
    if (n === 'UL' || n === 'OL') b.querySelectorAll('li').forEach(li => { const c = li.cloneNode(true); c.querySelectorAll('ul,ol').forEach(x => x.remove()); line(c.textContent); });
    else if (n !== 'FIGURE' && n !== 'HR') line(b.textContent);
  }
  endHead(); return cards;
}
async function startReview(items) {
  const pages = []; const walk = it => { if (it.type === 'page') pages.push(it); else if (it.type === 'folder') kids(it.id).forEach(walk); };
  items.forEach(walk);
  let cards = [];
  for (const p of pages) { const d = await DB.get('docs', p.id); cards.push(...cardsFromHtml(d?.html, p.name)); }
  if (!cards.length) {
    const el = h(`<div class="dlg"><h3>Aucune fiche trouvée</h3><p style="margin:0 6px 10px;line-height:1.55">Pour créer des fiches, écris dans tes notes :<br>• <b>mot = définition</b> ou <b>mot : définition</b><br>• une <b>question ?</b> puis la réponse à la ligne<br>• ou un <b>titre</b> suivi de son contenu</p><div class="row2"><button class="btn pri" data-a="o">OK</button></div></div>`);
    el.querySelector('[data-a=o]').onclick = () => Modal.close(); Modal.open(el); return;
  }
  reviewUI(cards, items.length === 1 ? items[0].name : 'Révision');
}
let REV = null;
function reviewUI(all, title) {
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let deck = shuffle(all), i = 0, ok = 0, miss = [];
  const el = h(`<div class="rev"><header class="rev-h"><button class="ibtn" data-v="x">${ic('x')}</button><div class="rev-t">${esc(title)}</div><button class="ibtn" data-v="shuf" title="Mélanger">${ic('shuffle')}</button></header>
    <div class="rev-bar"><div></div></div><div class="rev-body"></div></div>`);
  document.body.appendChild(el); REV = el;
  const body = el.querySelector('.rev-body'), bar = el.querySelector('.rev-bar div');
  const show = () => {
    bar.style.width = (i / deck.length * 100) + '%';
    if (i >= deck.length) {
      body.innerHTML = `<div class="rev-end"><div class="rev-score">${ok} / ${deck.length}</div><div class="rev-sub">${ok === deck.length ? 'Parfait, tout est su !' : `${miss.length} fiche${miss.length > 1 ? 's' : ''} à revoir`}</div>
        <div class="rev-btns">${miss.length ? `<button class="btn pri" data-v="miss">${ic('rotate-ccw')}Revoir les ratées</button>` : ''}<button class="btn ghost" data-v="again">Tout recommencer</button><button class="btn ghost" data-v="x">Fermer</button></div></div>`;
      return;
    }
    const c = deck[i];
    body.innerHTML = `<div class="rev-n">${i + 1} / ${deck.length} · ${esc(c.src || '')}</div>
      <div class="rev-stage"><div class="card3d"><div class="cf front"><span class="cl">Question</span><div>${esc(c.q)}</div></div><div class="cf back"><span class="cl">Réponse</span><div>${esc(c.a).replace(/\n/g, '<br>')}</div></div></div></div>
      <div class="rev-hint">Touche la carte pour la retourner</div>
      <div class="rev-btns"><button class="btn rv-no" data-v="no">${ic('x-circle')}À revoir</button><button class="btn rv-ok" data-v="ok">${ic('check-circle')}Je sais</button></div>`;
  };
  const answer = good => { if (i >= deck.length) return; if (good) ok++; else miss.push(deck[i]); i++; show(); };
  el.addEventListener('click', e => {
    if (e.target.closest('.card3d')) { el.querySelector('.card3d').classList.toggle('flip'); return; }
    const v = e.target.closest('[data-v]')?.dataset.v;
    if (v === 'x') closeReview();
    if (v === 'ok' || v === 'no') answer(v === 'ok');
    if (v === 'shuf') { deck = shuffle(deck.slice(i)); deck = [...deck]; i = 0; ok = 0; miss = []; show(); toast('Fiches mélangées', 1200); }
    if (v === 'miss') { deck = shuffle(miss); i = 0; ok = 0; miss = []; show(); }
    if (v === 'again') { deck = shuffle(all); i = 0; ok = 0; miss = []; show(); }
  });
  el._key = e => { if (e.key === ' ') { e.preventDefault(); el.querySelector('.card3d')?.classList.toggle('flip'); } if (e.key === 'ArrowRight') answer(true); if (e.key === 'ArrowLeft') answer(false); if (e.key === 'Escape') closeReview(); };
  document.addEventListener('keydown', el._key);
  show();
}
function closeReview() { if (!REV) return false; document.removeEventListener('keydown', REV._key); REV.remove(); REV = null; return true; }

/* ================= sauvegarde automatique hebdo ================= */
async function autoBackupCheck() {
  if (!window.Android?.saveFileOverwrite || !LS.get('autoBackup', true) || !S.items.size) return;
  try { if (Android.sdkInt() < 29) return; } catch { return; }
  if (Date.now() - LS.get('lastAutoBackup', 0) < 7 * 864e5) return;
  await exportBackup(true);
}

/* ================= mode pages (façon LibreOffice) ================= */
function setPaged(v) {
  if (!R) return; R.doc.paged = !!v; R.el.classList.toggle('paged', !!v);
  if (!v) { R.body.querySelectorAll('.pgbrk').forEach(p => p.style.height = ''); R.body.style.paddingBottom = ''; R.el.querySelector('.pgbg').innerHTML = ''; }
  rsave(); schedPages();
}
let pgRaf = 0;
function schedPages() { cancelAnimationFrame(pgRaf); pgRaf = requestAnimationFrame(layoutPages); }
function layoutPages() {
  if (!R || !R.doc.paged) return;
  const body = R.body, bg = R.el.querySelector('.pgbg'), kids = [...body.children];
  const PX = parseFloat(getComputedStyle(R.el).getPropertyValue('--padx')) || 56, PY = 48, GAP = 28;
  const pw = body.offsetWidth + 2 * PX, ph = pw * 297 / 210;
  const segs = [[]]; for (const k of kids) { if (k.classList.contains('pgbrk')) segs.push([k]); else segs[segs.length - 1].push(k); }
  const contentH = seg => { const els = seg.filter(e => !e.classList.contains('pgbrk')); if (!els.length) return 0; const a = els[0], z = els[els.length - 1]; return z.offsetTop + z.offsetHeight - a.offsetTop + parseFloat(getComputedStyle(a).marginTop || 0); };
  segs.forEach((seg, i) => {
    const onlySheets = seg.every(e => e.classList.contains('pgbrk') || e.classList.contains('sheet') || (e.nodeName === 'P' && isEmptyBlock(e)));
    const fill = onlySheets ? 0 : Math.max(0, ph - (contentH(seg) + 2 * PY));
    const next = segs[i + 1]; if (next) next[0].style.height = (fill + PY + GAP + PY) + 'px';
    else body.style.paddingBottom = (fill + PY) + 'px';
  });
  let html = '';
  segs.forEach((seg, i) => {
    const first = seg.find(e => !e.classList.contains('pgbrk')), brk = seg[0].classList.contains('pgbrk') ? seg[0] : null;
    const top = (brk ? body.offsetTop + brk.offsetTop + brk.offsetHeight - PY : body.offsetTop - PY);
    const h = Math.max(ph, contentH(seg) + 2 * PY);
    if (seg.every(e => e.classList.contains('pgbrk') || e.classList.contains('sheet') || (e.nodeName === 'P' && isEmptyBlock(e)))) return;
    html += `<div style="top:${top}px;left:${body.offsetLeft - PX}px;width:${pw}px;height:${h}px"><span>${i + 1} / ${segs.length}</span></div>`;
  });
  bg.innerHTML = html;
}
window.addEventListener('resize', schedPages);

/* ================= tableaux ================= */
function tableOp(tb, cell, op) {
  histRecord(true);
  const rows = [...tb.querySelectorAll('tr')]; const tr = cell ? cell.parentNode : rows[rows.length - 1];
  const ci = cell ? [...tr.children].indexOf(cell) : tr.children.length - 1;
  if (op === 'row+') { const n = tr.cloneNode(true); [...n.children].forEach(c => { const td = document.createElement('td'); td.innerHTML = '<br>'; if (c.colSpan > 1) td.colSpan = c.colSpan; c.replaceWith(td); }); tr.after(n); }
  if (op === 'row-' && rows.length > 1) tr.remove();
  if (op === 'col+') rows.forEach(r => { const ref = r.children[Math.min(ci, r.children.length - 1)]; const c = document.createElement(ref && ref.nodeName === 'TH' ? 'th' : 'td'); c.innerHTML = '<br>'; ref ? ref.after(c) : r.appendChild(c); });
  if (op === 'col-' && tr.children.length > 1) rows.forEach(r => r.children[Math.min(ci, r.children.length - 1)]?.remove());
  histRecord(true); rsave(); schedPages();
}
function colorPick(el, prefix) {
  const cols = ['blue', 'green', 'yellow', 'orange', 'red', 'purple', 'pink', 'grey'];
  const d = h(`<div class="dlg"><h3>Couleur</h3><div class="colors">${cols.map(c => `<button class="cdot" data-c="${c}" style="background:rgb(${TAGC[c]})"></button>`).join('')}</div></div>`);
  d.onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; histRecord(true); [...el.classList].filter(x => x.startsWith(prefix)).forEach(x => el.classList.remove(x)); el.classList.add(prefix + c); histRecord(true); rsave(); Modal.close(); };
  Modal.open(d, {sheet: true});
}
async function viewBlob(id) {
  const b = await DB.get('blobs', id); if (!b) return toast('Photo introuvable'); const u = URL.createObjectURL(b);
  const el = h(`<div class="dlg photoview"><img src="${u}"><div class="row2"><button class="btn ghost" data-a="c">Fermer</button></div></div>`);
  el.querySelector('[data-a=c]').onclick = () => Modal.close(); Modal.open(el, {onClose: () => URL.revokeObjectURL(u)});
}

/* ================= feuilles photo → note (Gemini) ================= */
const GEM_MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-flash-lite-latest'];
let GEM_STATUS = null;
const GEM_PROMPT = `Tu reproduis la photo d'une feuille de cours (souvent photocopiée en noir et blanc) en une page numérique IDENTIQUE dans sa mise en page, mais en couleur, pour un élève.

Découpe la feuille en blocs visuels (titre, encadré, paragraphe ou groupe de paragraphes, colonne de texte, tableau, liste de questions, image…). Pour CHAQUE bloc, rends :
<div class="sb" data-box="ymin,xmin,ymax,xmax">contenu HTML du bloc</div>
où data-box est la position du bloc SUR LA FEUILLE DE PAPIER (coin haut-gauche de la feuille = 0,0 ; coin bas-droit = 1000,1000), en ignorant le décor autour. Les blocs ne doivent pas se chevaucher et doivent couvrir tout le contenu de la feuille, chacun exactement à sa place.

Rends UNIQUEMENT ces blocs, l'un après l'autre (pas de \`\`\`, pas de commentaire). N'utilise AUCUN attribut style sauf color et background-color. Dans les blocs, utilise SEULEMENT :
- <h1>, <h2>, <h3>, <p>, <ul>/<ol start="N">/<li>, <blockquote>, <hr>, <b>, <i>, <u>, <s>, <sup>, <sub>, <br>.
- Couleur : <span style="color:#HEX">. Surlignage : <span style="background-color:rgba(R,G,B,0.3)">.
- Étiquette (« Doc 1 », « Exercice 2 », « Atelier »…) : <span class="tag tag-COULEUR">texte</span>.
- Encadré à fond léger : <div class="callout c-COULEUR">…</div>. Cadre à bordure : <div class="callout box c-COULEUR">…</div>. (Si tout le bloc est un encadré, mets l'encadré dans le bloc.)
- Tableau : <table class="t-COULEUR"><tr><th>…</th></tr><tr><td>…</td></tr></table>.
- Formule : <figure class="eq" data-tex="LaTeX"></figure>.
- Image/graphique/schéma/carte de la feuille : <figure class="crop" data-pbox="ymin,xmin,ymax,xmax"></figure> où data-pbox est la zone dans la PHOTO entière (0 à 1000).
- Zone de réponse (lignes vides, pointillés) : <p class="ans"></p> par ligne.
COULEUR ∈ blue, green, yellow, orange, red, purple, pink, grey.

Règles :
1. Recopie TOUT le texte mot pour mot. Ne résume pas, n'invente rien.
2. Garde le gras, l'italique, le souligné, les numéros, et ce qui est surligné/grisé (en surlignage coloré).
3. La feuille est en noir et blanc : AJOUTE des couleurs cohérentes et sobres, comme si c'était l'original en couleur : titre principal et sous-titres TOUJOURS en couleur (<span style="color:#HEX">), une couleur d'étiquette différente par document/partie, encadrés et en-têtes de tableau colorés, mots-clés importants en gras coloré. Texte courant en couleur normale, lisible sur fond blanc.
4. Ignore ce qui n'est pas la feuille (doigts, table, décor).`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let HID = 0; const HP = new Map();
window.onHttp = (id, st, txt) => { const r = HP.get(id); if (r) { HP.delete(id); r({status: st, text: txt}); } };
function httpReq(method, url, headers, body, timeout = 240000) {
  if (window.Android?.http) return new Promise(res => { const id = ++HID; HP.set(id, res); Android.http(id, method, url, JSON.stringify(headers || {}), body || ''); setTimeout(() => { if (HP.has(id)) { HP.delete(id); res({status: 0, text: 'Délai dépassé'}); } }, timeout); });
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout);
  return fetch(url, {method, headers, body: body || undefined, signal: ac.signal}).then(async r => ({status: r.status, text: await r.text()})).catch(e => ({status: 0, text: String(e.message || e)})).finally(() => clearTimeout(t));
}
/* ================= mises à jour (GitHub Releases) ================= */
const UPD_API = 'https://api.github.com/repos/Mnfinity/Numa/releases/latest';
const appVer = () => { try { return window.Android?.appVersion?.() || ''; } catch { return ''; } };
const verNum = v => String(v || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
const newer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
let UPD_BUSY = false;
async function checkUpdate(manual) {
  const cur = appVer();
  if (!cur || !window.Android?.downloadUpdate) { if (manual) toast('Mises à jour disponibles seulement dans l\'appli Android'); return; }
  if (!manual && Date.now() - LS.get('updCheck', 0) < 5 * 60e3) return;
  if (UPD_BUSY) return;
  if (manual) toast('Recherche de mise à jour…');
  const r = await httpReq('GET', UPD_API, {'Accept': 'application/vnd.github+json', 'User-Agent': 'Numa'}, '', 20000);
  if (r.status !== 200) { if (manual) toast(r.status === 0 ? 'Pas de connexion' : 'Impossible de vérifier (' + r.status + ')'); return; }
  LS.set('updCheck', Date.now());
  let j; try { j = JSON.parse(r.text); } catch { return; }
  const tag = j.tag_name, apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
  if (!tag || !apk || !newer(tag, cur)) { if (manual) toast(`Numa est à jour (version ${cur})`); return; }
  if (!manual && LS.get('updSkip', '') === tag) return;
  if (!manual && Modal.stack.length) { LS.set('updCheck', 0); setTimeout(() => checkUpdate(false), 20000); return; }
  updateDialog(tag.replace(/^v/i, ''), cur, j.body || '', apk.browser_download_url, tag);
}
function mdLite(t) {
  return esc(t.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>')
    .split(/\r?\n/).map(l => /^\s*[-*] /.test(l) ? '<li>' + l.replace(/^\s*[-*] /, '') + '</li>' : l).join('\n')
    .replace(/(<li>.*<\/li>\n?)+/g, m => '<ul>' + m.replace(/\n/g, '') + '</ul>').replace(/\n/g, '<br>');
}
async function changelogDialog() {
  const cur = appVer();
  const el = h(`<div class="dlg clog"><h3>${ic('history')} Nouveautés</h3><div class="clog-list"><div class="clog-load">Chargement…</div></div><div class="row2"><button class="btn ghost" data-a="up" hidden>${ic('download')} Mettre à jour</button><button class="btn pri" data-a="o">OK</button></div></div>`);
  el.querySelector('[data-a=o]').onclick = () => Modal.close();
  el.querySelector('[data-a=up]').onclick = () => { Modal.close(); LS.set('updSkip', ''); LS.set('updCheck', 0); setTimeout(() => checkUpdate(true), 200); };
  Modal.open(el);
  const list = el.querySelector('.clog-list');
  const show = rels => {
    if (!rels.length) { list.innerHTML = '<div class="clog-load">Aucune version publiée.</div>'; return; }
    const top = rels[0], nv = cur && newer(top.tag, cur);
    const ub = el.querySelector('[data-a=up]'); if (ub) ub.hidden = !nv;
    list.innerHTML = rels.map(r => {
      const v = r.tag.replace(/^v/i, ''), inst = cur && !newer(v, cur) && !newer(cur, v);
      return `<div class="clog-item"><div class="clog-h"><b>${esc(r.name || 'Numa ' + v)}</b>${inst ? '<span class="clog-tag">installée</span>' : cur && newer(v, cur) ? '<span class="clog-tag new">nouvelle</span>' : ''}<small>${r.date ? fmtDate(Date.parse(r.date)) : ''}</small></div><div class="clog-body">${r.body ? mdLite(r.body) : '<i>Pas de notes.</i>'}</div></div>`;
    }).join('');
  };
  const cached = LS.get('changelog', null); if (cached) show(cached.slice().sort((a, b) => newer(a.tag, b.tag) ? -1 : newer(b.tag, a.tag) ? 1 : 0));
  const r = await httpReq('GET', 'https://api.github.com/repos/Mnfinity/Numa/releases?per_page=30', {'Accept': 'application/vnd.github+json', 'User-Agent': 'Numa'}, '', 20000);
  if (r.status === 200) {
    try { const rels = JSON.parse(r.text).filter(x => !x.draft).map(x => ({tag: x.tag_name, name: x.name, date: x.published_at, body: x.body || ''})).sort((a, b) => newer(a.tag, b.tag) ? -1 : newer(b.tag, a.tag) ? 1 : 0); LS.set('changelog', rels); show(rels); } catch {}
  } else if (!cached) list.innerHTML = `<div class="clog-load">${r.status === 0 ? 'Pas de connexion' : 'Impossible de charger (' + r.status + ')'}.</div>`;
}
function updateDialog(ver, cur, notes, url, tag) {
  const el = h(`<div class="dlg upd"><h3>${ic('download')} Numa V${esc(ver)} est disponible</h3>
    <p class="upd-sub">Tu as la version ${esc(cur)}. Tes notes ne bougent pas pendant la mise à jour.</p>
    ${notes.trim() ? `<div class="upd-notes">${esc(notes.trim().slice(0, 1200)).replace(/\n/g, '<br>')}</div>` : ''}
    <div class="upd-bar" hidden><div></div></div><p class="upd-st" hidden></p>
    <div class="row2"><button class="btn ghost" data-a="later">Plus tard</button><button class="btn pri" data-a="go">Mettre à jour</button></div></div>`);
  const st = el.querySelector('.upd-st'), bar = el.querySelector('.upd-bar'), go = el.querySelector('[data-a=go]');
  el.querySelector('[data-a=later]').onclick = () => { LS.set('updSkip', tag); Modal.close(); };
  go.onclick = () => {
    if (UPD_BUSY) return; UPD_BUSY = true; go.disabled = true;
    bar.hidden = false; st.hidden = false; st.textContent = 'Téléchargement…';
    window.onUpd = p => { bar.firstElementChild.style.width = (p < 0 ? 50 : p) + '%'; st.textContent = p < 0 ? 'Téléchargement…' : `Téléchargement… ${p} %`; };
    window.onUpdDone = (ok, msg) => {
      UPD_BUSY = false;
      if (!ok) { st.textContent = 'Échec du téléchargement : ' + msg; go.disabled = false; go.textContent = 'Réessayer'; return; }
      st.innerHTML = 'Téléchargé ✓ Android va te demander de confirmer l\'installation.<br><small>La première fois, autorise Numa à installer des applis, puis reviens.</small>';
      go.disabled = false; go.textContent = 'Installer'; go.onclick = () => Android.installUpdate();
      Android.installUpdate();
    };
    Android.downloadUpdate(url);
  };
  Modal.open(el);
}
function gemKeys(pref) {
  const k1 = LS.get('geminiKey', ''), k2 = LS.get('geminiKey2', '');
  return [...new Set((pref === 2 ? [k2, k1] : [k1, k2]).filter(Boolean))];
}
function fetchReq(method, url, headers, body, timeout) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout);
  return fetch(url, {method, headers, body: body || undefined, signal: ac.signal}).then(async r => ({status: r.status, text: await r.text()})).catch(e => ({status: 0, text: String(e.message || e)})).finally(() => clearTimeout(t));
}
async function gemPost(url, headers, body, timeout = 120000) {
  let r = await httpReq('POST', url, headers, body, timeout);
  if (r.status === 0 && /resolve host|hostname|UnknownHost|unreachable|ENETUNREACH/i.test(r.text)) {
    GEM_STATUS?.('Réseau capricieux, nouvel essai…'); await sleep(2000);
    r = await fetchReq('POST', url, headers, body, timeout);
    if (r.status === 0) { await sleep(3000); r = await httpReq('POST', url, headers, body, timeout); }
    if (r.status === 0) throw Object.assign(new Error('La tablette n\'arrive pas à joindre Google (problème de réseau/DNS). Vérifie que le wifi marche (ouvre google.fr dans Chrome), désactive un éventuel « DNS privé » ou bloqueur de pub, ou essaie avec un autre wifi / le partage de connexion.'), {net: true});
  }
  return r;
}
const isLite = m => /lite/.test(m);
async function geminiCall(body, pref = 1, opts = {}) {
  const keys = gemKeys(pref); if (!keys.length) throw Object.assign(new Error('Ajoute ta clé Gemini dans Paramètres → Clés IA'), {fatal: true});
  const models = opts.models || GEM_MODELS, timeout = opts.timeout || 120000;
  let last = new Error('Gemini indisponible');
  for (const [ki, key] of keys.entries()) {
    const kn = keys.length > 1 ? ` (clé ${(pref === 2) === (ki === 0) ? 2 : 1})` : '';
    let quota = false;
    rounds: for (let round = 0; round < (opts.rounds || 2); round++) {
      if (round) { GEM_STATUS?.('Gemini est surchargé, je réessaie dans quelques secondes…'); await sleep(4000); }
      for (const [mi, m] of models.entries()) {
        GEM_STATUS?.(mi || round ? `Essai avec ${m}${kn}…` : 'Gemini réfléchit…');
        let think = !isLite(m) && !body.generationConfig?.thinkingConfig;
        for (let tt = 0; tt < 2; tt++) {
          const b2 = think ? {...body, generationConfig: {...(body.generationConfig || {}), thinkingConfig: {thinkingLevel: 'low'}}} : body;
          const r = await gemPost(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {'Content-Type': 'application/json', 'x-goog-api-key': key}, JSON.stringify(b2), timeout);
          if (r.status === 0) { last = Object.assign(new Error(navigator.onLine === false ? 'Pas de connexion internet' : 'Connexion impossible : ' + r.text), {net: navigator.onLine === false}); break; }
          let j = {}; try { j = JSON.parse(r.text); } catch {}
          if (r.status === 400 && think && /think/i.test(r.text)) { think = false; continue; }
          if (r.status === 429) { quota = true; last = new Error('Limite Gemini atteinte' + (keys.length > 1 ? ' sur les 2 clés' : '') + ', réessaie plus tard'); if (ki < keys.length - 1) { GEM_STATUS?.('Limite atteinte, je passe sur l\'autre clé…'); break rounds; } break; }
          if ([500, 502, 503, 504].includes(r.status)) { last = new Error('Gemini est surchargé en ce moment (chez Google), réessaie dans quelques minutes'); break; }
          if (r.status === 400 || r.status === 401 || r.status === 403) { if (r.status === 400 && !/key|API_KEY|permission/i.test(r.text)) { last = new Error(j.error?.message || 'Requête refusée'); break; } last = Object.assign(new Error('Clé Gemini' + kn + ' refusée : ' + (j.error?.message || r.status)), {fatal: true}); if (ki < keys.length - 1) break rounds; throw last; }
          if (r.status >= 300) { last = new Error(j.error?.message || 'Erreur ' + r.status); break; }
          const txt = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
          if (!txt.trim()) { last = new Error('Réponse vide'); break; }
          return txt;
        }
      }
    }
    if (!quota && !last.fatal) break;
  }
  throw last;
}
const aiPrecise = () => LS.get('scanQuality', 'fast') === 'precise';
async function gemChat(body) {
  const o = {models: aiPrecise() ? SCAN_MODELS.precise : SCAN_MODELS.fast, timeout: 60000, rounds: 1};
  try { return await geminiCall(body, 2, o); }
  catch (e) { if (!e.net && !/surchargé|Connexion/.test(e.message)) throw e; GEM_STATUS?.('Réseau capricieux, nouvel essai…'); await sleep(3000); return geminiCall(body, 2, o); }
}
const SCAN_MODELS = {fast: ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.8-flash'], precise: ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-flash-lite-latest']};
async function geminiHtml(b64, pref = 1) {
  const txt = await geminiCall({contents: [{parts: [{inline_data: {mime_type: 'image/jpeg', data: b64}}, {text: GEM_PROMPT}]}], generationConfig: {temperature: 0.2}}, pref, {models: SCAN_MODELS[LS.get('scanQuality', 'fast')] || SCAN_MODELS.fast, timeout: 75000});
  return txt.replace(/^\s*```(?:html)?\s*/i, '').replace(/```\s*$/, '');
}
const OK_TAGS = new Set(['H1', 'H2', 'H3', 'P', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'HR', 'B', 'I', 'U', 'S', 'SUP', 'SUB', 'BR', 'SPAN', 'DIV', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TH', 'TD', 'FIGURE']);
const OK_CLASS = /^(tag|tag-\w+|callout|box|c-\w+|cols|col|t-\w+|ans|eq|crop|sb)$/;
function cleanColor(v) { v = (v || '').trim(); return /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i.test(v) ? v : ''; }
function sanitizeGem(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html'); const root = doc.body.firstElementChild;
  const walk = el => {
    for (const c of [...el.children]) {
      let n = c.nodeName;
      if (n === 'STRONG' || n === 'EM') { const r = doc.createElement(n === 'STRONG' ? 'b' : 'i'); r.innerHTML = c.innerHTML; c.replaceWith(r); walk(r); continue; }
      if (!OK_TAGS.has(n)) { if (/^(SCRIPT|STYLE|IFRAME|OBJECT|IMG|SVG)$/.test(n)) c.remove(); else { walk(c); c.replaceWith(...c.childNodes); } continue; }
      const cls = [...c.classList].filter(x => OK_CLASS.test(x)), col = cleanColor(c.style.color), bgc = cleanColor(c.style.backgroundColor);
      const keep = {start: c.getAttribute('start'), colspan: c.getAttribute('colspan'), rowspan: c.getAttribute('rowspan'), tex: c.getAttribute('data-tex'), box: c.getAttribute('data-box'), pbox: c.getAttribute('data-pbox')};
      for (const a of [...c.attributes]) c.removeAttribute(a.name);
      if (cls.length) c.className = cls.join(' ');
      if (col && n !== 'DIV' && n !== 'TABLE') c.style.color = col; if (bgc && (n === 'SPAN' || n === 'TD' || n === 'TH')) c.style.backgroundColor = bgc;
      if (n === 'OL' && keep.start && /^\d+$/.test(keep.start)) c.setAttribute('start', keep.start);
      if ((n === 'TD' || n === 'TH') && keep.colspan) c.setAttribute('colspan', keep.colspan);
      if ((n === 'TD' || n === 'TH') && keep.rowspan) c.setAttribute('rowspan', keep.rowspan);
      if (n === 'FIGURE') { if (c.classList.contains('eq') && keep.tex) c.dataset.tex = keep.tex; else if (c.classList.contains('crop') && (keep.pbox || keep.box)) c.dataset.box = keep.pbox || keep.box; else { c.remove(); continue; } c.innerHTML = ''; continue; }
      if (n === 'DIV' && cls.includes('sb') && keep.box) c.dataset.box = keep.box;
      if (n === 'DIV' && !cls.some(x => /^(callout|cols|col|sb)$/.test(x))) { walk(c); c.replaceWith(...c.childNodes); continue; }
      walk(c);
    }
  };
  walk(root);
  root.querySelectorAll('p.ans').forEach(p => { if (!p.textContent.trim()) p.innerHTML = '<br>'; });
  root.querySelectorAll('td,th').forEach(td => { if (!td.innerHTML.trim()) td.innerHTML = '<br>'; });
  root.querySelectorAll('figure.eq').forEach(f => f.setAttribute('contenteditable', 'false'));
  return root;
}
function compressPhoto(file, max = 1600) {
  return createImageBitmap(file).then(b => { const s = Math.min(1, max / Math.max(b.width, b.height)); const c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(x => r({blob: x, canvas: c}), 'image/jpeg', .86)); });
}
async function cropFigures(root, canvas, blobs) {
  for (const f of [...root.querySelectorAll('figure.crop')]) {
    const v = (f.dataset.box || '').split(',').map(Number);
    if (v.length !== 4 || v.some(isNaN)) { f.remove(); continue; }
    const [y0, x0, y1, x1] = v, W = canvas.width, H = canvas.height, pad = 8;
    const sx = Math.max(0, x0 / 1000 * W - pad), sy = Math.max(0, y0 / 1000 * H - pad), sw = Math.min(W - sx, (x1 - x0) / 1000 * W + 2 * pad), sh = Math.min(H - sy, (y1 - y0) / 1000 * H + 2 * pad);
    if (sw < 20 || sh < 20) { f.remove(); continue; }
    const c = document.createElement('canvas'); c.width = sw; c.height = sh; c.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)); const id = uid(); await DB.put('blobs', b, id); blobs.push(id);
    const n = document.createElement('figure'); n.className = 'img'; n.setAttribute('contenteditable', 'false'); n.dataset.blob = id; n.appendChild(document.createElement('img')); f.replaceWith(n);
  }
}
async function scanSheets(parent, target) {
  if (!gemKeys(1).length) { toast('Ajoute d\'abord une clé Gemini'); keysDialog(); return; }
  const files = [];
  const pickMode = () => new Promise(res => menuSheet('Feuilles de cours → note', [
    {icon: 'camera', label: 'Prendre les pages en photo', fn: () => res('cam')},
    {icon: 'image', label: 'Choisir des photos dans la galerie', fn: () => res('gal')},
  ]));
  const mode = await pickMode();
  if (mode === 'gal') {
    const inp = $('#fileIn'); inp.value = ''; inp.accept = 'image/*';
    const got = await new Promise(r => { inp.onchange = () => r([...inp.files]); inp.click(); }); inp.accept = '';
    files.push(...got);
  } else {
    while (true) {
      const f = await pickPhoto(); if (!f) break;
      try { files.push(new File([await f.arrayBuffer()], f.name || 'photo.jpg', {type: f.type || 'image/jpeg'})); } catch { toast('Photo illisible'); }
      const more = await new Promise(res => {
        const el = h(`<div class="dlg"><h3>${files.length} page${files.length > 1 ? 's' : ''} prise${files.length > 1 ? 's' : ''} ✓</h3><p style="margin:0 6px 4px">Chaque photo deviendra une page de la note.</p><div class="row2"><button class="btn ghost" data-a="m">${ic('camera')} Page suivante</button><button class="btn pri" data-a="o">Convertir</button></div></div>`);
        let done = false; Modal.open(el, {onClose: () => { if (!done) res(false); }});
        el.querySelector('[data-a=m]').onclick = () => { done = true; res(true); Modal.close(); };
        el.querySelector('[data-a=o]').onclick = () => { done = true; res(false); Modal.close(); };
      });
      if (!more) break;
    }
  }
  if (!files.length) return;
  let it = target;
  if (!it) {
    it = {id: uid(), parentId: parent, type: 'page', name: t(`Feuille du ${new Date().toLocaleDateString(LANG === 'en' ? 'en-GB' : 'fr-FR')}`), created: Date.now(), updated: Date.now()};
    await DB.put('docs', {html: '', draws: {}, blobs: [], paged: true}, it.id); await saveItem(it);
    if (parent !== ROOT) S.open.add(parent);
  }
  if (!R || R.it.id !== it.id) await openDoc(it);
  let named = !!target;
  const bar = h(`<div class="convbar glass"><div class="spin sm"></div><span class="ct"></span></div>`); document.body.appendChild(bar);
  try { window.Android?.keepAwake?.(true); } catch {}
  const t0 = Date.now(), N = files.length, res = new Array(N), state = {done: 0, net: 0};
  const tick = () => bar.querySelector('.ct').textContent = (state.net ? 'Réseau coupé, nouvel essai… ' : '') + `Conversion : ${state.done}/${N} page${N > 1 ? 's' : ''}… ${Math.round((Date.now() - t0) / 1000)} s`;
  const iv = setInterval(tick, 500); tick();
  const two = gemKeys(1).length > 1;
  const one = async i => {
    const blobs = []; let srcId = null, canvas = null;
    try { const c = await compressPhoto(files[i]); canvas = c.canvas; srcId = uid(); await DB.put('blobs', c.blob, srcId); blobs.push(srcId); var b64 = await blobToB64(c.blob); }
    catch (e) { return {frag: `<div class="callout c-red"><b>Page ${i + 1} : photo illisible</b> (${esc(e.message)}). Reprends-la en photo.</div>`, srcId: null, blobs, err: e}; }
    for (let a = 0; ; a++) {
      try {
        const root = sanitizeGem(await geminiHtml(b64, two && i % 2 ? 2 : 1)); await cropFigures(root, canvas, blobs);
        return {frag: buildSheet(root, srcId), srcId, blobs, title: root.querySelector('h1,h2')?.textContent.trim()};
      } catch (e) {
        if (e.net && a < 3) { state.net++; await sleep([3000, 8000, 15000][a]); state.net--; continue; }
        return {frag: failFrag(srcId, e), srcId, blobs, err: e};
      }
    }
  };
  let next = 0, flushed = 0, stop = false;
  const flush = async () => { while (flushed < N && res[flushed]) { const r = res[flushed]; if (!named && r.title) { it.name = r.title.slice(0, 80); named = true; } await appendPage(it, r.frag, r.srcId, r.blobs); flushed++; } };
  let chain = Promise.resolve();
  const worker = async () => { while (!stop && next < N) { const i = next++; res[i] = await one(i); state.done++; if (res[i].err?.fatal) stop = true; chain = chain.then(flush); await chain; } };
  await Promise.all(Array.from({length: Math.min(3, N)}, worker));
  await chain; clearInterval(iv); bar.remove();
  try { window.Android?.keepAwake?.(false); } catch {}
  await saveItem(it); refreshAll(); if (R && R.it.id === it.id) renderPath();
  const okN = res.filter(r => r && !r.err).length, failed = res.map((r, i) => r && r.err && r.srcId ? i : -1).filter(i => i >= 0);
  if (stop) toast(res.find(r => r?.err?.fatal).err.message, 6000);
  else if (failed.length) retryDialog(it, failed.map(i => res[i].srcId), okN);
  else toast(okN ? `${okN} page${okN > 1 ? 's' : ''} convertie${okN > 1 ? 's' : ''} ✓` : 'Aucune page convertie', 3000);
}
function failFrag(srcId, e) { return `<div class="callout c-red" data-fail="${srcId}"><b>Conversion impossible</b> (${esc(e.message)}). La photo est ajoutée telle quelle.</div><figure class="img" contenteditable="false" data-blob="${srcId}"><img></figure>`; }
function retryDialog(it, ids, okN) {
  const el = h(`<div class="dlg"><h3>${ids.length} page${ids.length > 1 ? 's' : ''} non convertie${ids.length > 1 ? 's' : ''}</h3><p class="upd-sub">Les photos ratées sont gardées dans la note. Tu peux réessayer maintenant ou plus tard (menu ⋯ de la note → Réessayer la conversion).</p>
    <div class="row2"><button class="btn ghost" data-a="l">Plus tard</button><button class="btn pri" data-a="r">Réessayer</button></div></div>`);
  el.querySelector('[data-a=l]').onclick = () => Modal.close();
  el.querySelector('[data-a=r]').onclick = () => { Modal.close(); retryFailed(it); };
  Modal.open(el);
}
async function retryFailed(it) {
  if (!R || R.it.id !== it.id) await openDoc(it);
  const figs = [...R.body.querySelectorAll('.callout[data-fail]')].map(c => ({c, id: c.dataset.fail, f: c.nextElementSibling?.matches?.(`figure[data-blob="${c.dataset.fail}"]`) ? c.nextElementSibling : null})).filter(x => x.f);
  if (!figs.length) { toast('Aucune page ratée à reconvertir'); return; }
  const bar = h(`<div class="convbar glass"><div class="spin sm"></div><span class="ct">Reconversion…</span></div>`); document.body.appendChild(bar);
  try { window.Android?.keepAwake?.(true); } catch {}
  let ok = 0; const two = gemKeys(1).length > 1;
  await Promise.all(figs.map(async (x, k) => {
    try {
      const blob = await DB.get('blobs', x.id); const {canvas} = await compressPhoto(blob); const blobs = [];
      const root = sanitizeGem(await geminiHtml(await blobToB64(blob), two && k % 2 ? 2 : 1)); await cropFigures(root, canvas, blobs);
      const w = document.createElement('div'); w.innerHTML = buildSheet(root, x.id);
      histRecord(true); x.f.replaceWith(...w.childNodes); x.c.remove(); R.doc.blobs.push(...blobs); ok++;
    } catch (e) { x.c.querySelector('b') && (x.c.lastChild.textContent = ` (${e.message}). La photo est ajoutée telle quelle.`); }
  }));
  bar.remove(); try { window.Android?.keepAwake?.(false); } catch {}
  normalize(); hydrate(); histRecord(true); rsave();
  toast(ok === figs.length ? `${ok} page${ok > 1 ? 's' : ''} reconvertie${ok > 1 ? 's' : ''} ✓` : `${ok}/${figs.length} page${figs.length > 1 ? 's' : ''} reconvertie${figs.length > 1 ? 's' : ''}`, 4000);
}
async function appendPage(it, frag, srcId, blobs) {
  if (R && R.it.id === it.id) {
    histRecord(true);
    if (R.body.children.length === 1 && isEmptyBlock(R.body.firstElementChild)) R.body.innerHTML = '';
    const last = R.body.lastElementChild; if (last && last.nodeName === 'P' && isEmptyBlock(last)) last.remove();
    const wrap = document.createElement('div'); wrap.innerHTML = frag; R.body.append(...wrap.childNodes); R.doc.blobs.push(...blobs);
    normalize(); hydrate(); histRecord(true); rsave(); spellAll();
  } else {
    const d = await DB.get('docs', it.id) || {html: '', draws: {}, blobs: []};
    d.html = d.html.replace(/<p><br><\/p>\s*$/, '') + frag; d.blobs = [...(d.blobs || []), ...blobs]; d.paged = true;
    await DB.put('docs', d, it.id);
  }
}
function buildSheet(root, srcId) {
  const bl = [...root.children].filter(b => b.classList.contains('sb'));
  if (!bl.length) return root.innerHTML;
  const bx = bl.map(b => (b.dataset.box || '').split(',').map(Number)).map(v => v.length === 4 && !v.some(isNaN) && v[2] > v[0] && v[3] > v[1] ? v : null);
  const ok = bx.filter(Boolean); if (!ok.length) return root.innerHTML;
  const y0 = Math.min(...ok.map(v => v[0])), x0 = Math.min(...ok.map(v => v[1])), y1 = Math.max(...ok.map(v => v[2])), x1 = Math.max(...ok.map(v => v[3]));
  const sx = 880 / Math.max(1, x1 - x0), sy = Math.min(910 / Math.max(1, y1 - y0), sx * 1.6);
  const sheet = document.createElement('div'); sheet.className = 'sheet'; sheet.setAttribute('contenteditable', 'false'); if (srcId) sheet.dataset.src = srcId;
  let lastBottom = 50;
  bl.forEach((b, i) => {
    let v = bx[i]; if (!v) v = [lastBottom, x0, lastBottom + 60, x1];
    const top = 45 + (v[0] - y0) * sy, left = 60 + (v[1] - x0) * sx, bottom = 45 + (v[2] - y0) * sy, right = 60 + (v[3] - x0) * sx;
    lastBottom = v[2];
    const sb = document.createElement('div'); sb.className = 'sb'; sb.setAttribute('contenteditable', 'true'); sb.setAttribute('spellcheck', 'false');
    sb.style.cssText = `left:${(left / 10).toFixed(2)}%;top:${(top / 10).toFixed(2)}%;width:${((right - left) / 10).toFixed(2)}%;height:${((bottom - top) / 10).toFixed(2)}%`;
    sb.innerHTML = b.innerHTML; sheet.appendChild(sb);
  });
  fitSheet(sheet);
  return sheet.outerHTML;
}
function fitSheet(sheet) {
  const host = h('<div class="nb paged fithost"><div class="nb-body"></div></div>'); host.firstChild.appendChild(sheet); document.body.appendChild(host);
  const sbs = [...sheet.querySelectorAll('.sb')], fits = [];
  for (const sb of sbs) {
    let f = 1.75; sb.style.fontSize = f + 'cqw';
    while (sb.scrollHeight > sb.clientHeight + 1 && f > .75) { f *= .94; sb.style.fontSize = f.toFixed(3) + 'cqw'; }
    fits.push(f);
  }
  const textual = fits.filter((f, i) => sbs[i].textContent.trim().length > 80).sort((a, b) => a - b);
  const med = textual.length ? textual[Math.floor(textual.length / 2)] : 1.75;
  sbs.forEach((sb, i) => { const f = Math.min(fits[i], Math.max(med, 1.0)); sb.style.fontSize = f.toFixed(3) + 'cqw'; sb.style.minHeight = sb.style.height; sb.style.height = ''; });
  sheet.remove(); host.remove();
}

/* ================= clés IA ================= */
function keysDialog() {
  const el = h(`<div class="dlg keys"><h3>Clés IA</h3>
    <div class="kguide"><b>${ic('lightbulb')} Mini guide</b>
      <ol><li>Chaque clé Gemini est <b>gratuite</b> mais a une limite par jour. Avec 2 clés, les photos et l'assistant ont chacun leur propre limite.</li>
      <li>La limite compte par <b>projet Google</b>, pas par clé : 2 clés du même projet = même limite. Pour la clé 2, crée-la dans un <b>nouveau projet</b> (même compte, ça suffit).</li>
      <li>Ouvre le lien → « Create API key » → pour la clé 2, choisis un <b>nouveau projet</b> (pas celui de la clé 1) → copie → colle dans la bonne case → Enregistrer.</li>
      <li>L'assistant ✦ marche <b>sans aucune clé</b> (IA gratuite intégrée, plus lente). Une clé Gemini le rend plus rapide et meilleur. Les <b>photos de feuilles</b>, elles, ont besoin d'au moins une clé.</li>
      <li>Une seule clé ? Ça marche aussi, elle sert à tout. Si une clé est à bout, l'appli passe toute seule sur l'autre.</li></ol></div>
    <div class="kf"><div class="kl"><b>Clé 1</b> <span class="km">photos de feuilles → note</span><button class="ibtn sm kinfo" data-i="g">${ic('info')}</button></div>
      <div class="khelp" data-h="g" hidden>Clé Gemini de ton compte Google principal. Sert à transformer tes photos de feuilles en notes.<br><button class="klink" data-u="https://aistudio.google.com/apikey">${ic('external-link')}aistudio.google.com/apikey</button></div>
      <input class="inp" data-k="geminiKey" type="password" placeholder="Colle ta clé Gemini n°1" autocomplete="off"><button class="klink kdirect" data-u="https://aistudio.google.com/apikey">${ic('external-link')}Créer la clé 1 (gratuit)</button></div>
    <div class="kf"><div class="kl"><b>Clé 2</b> <span class="km">assistant ✦ (facultatif)</span><button class="ibtn sm kinfo" data-i="g2">${ic('info')}</button></div>
      <div class="khelp" data-h="g2" hidden>Clé Gemini créée dans un <b>nouveau projet</b> (même compte Google, ça suffit) pour que l'assistant ne mange pas la limite des photos. Si un jour les 2 clés saturent en même temps, crée-la plutôt sur un autre compte Google.<br><button class="klink" data-u="https://aistudio.google.com/apikey">${ic('external-link')}aistudio.google.com/apikey</button></div>
      <input class="inp" data-k="geminiKey2" type="password" placeholder="Colle ta clé Gemini n°2 (facultatif)" autocomplete="off"><button class="klink kdirect" data-u="https://aistudio.google.com/apikey">${ic('external-link')}Créer la clé 2 (gratuit)</button></div>
    <label class="kshow"><input type="checkbox"> Afficher les clés</label>
    <button class="btn ghost ktest">${ic('check-circle')}Tester mes clés</button><div class="kres" hidden></div>
    <div class="row2"><button class="btn ghost" data-a="c">Annuler</button><button class="btn pri" data-a="o">Enregistrer</button></div></div>`);
  el.querySelectorAll('[data-k]').forEach(i => i.value = LS.get(i.dataset.k, ''));
  el.addEventListener('click', e => {
    const inf = e.target.closest('[data-i]'); if (inf) { const hp = el.querySelector(`[data-h="${inf.dataset.i}"]`); hp.hidden = !hp.hidden; return; }
    const u = e.target.closest('[data-u]'); if (u) { openUrl(u.dataset.u); return; }
  });
  el.querySelector('.ktest').onclick = async () => {
    const out = el.querySelector('.kres'); out.hidden = false; out.innerHTML = '';
    const line = (t, ok) => { const d = h(`<div class="${ok === true ? 'ok' : ok === false ? 'ko' : ''}"></div>`); d.textContent = t; out.appendChild(d); return d; };
    const items = [...el.querySelectorAll('[data-k]')].map((i, n) => [n + 1, i.value.trim()]);
    for (const [n, k] of items) {
      if (!k) { line(`Clé ${n} : vide`); continue; }
      const d = line(`Clé ${n} : test en cours…`);
      try {
        const r = await gemPost('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent', {'Content-Type': 'application/json', 'x-goog-api-key': k}, JSON.stringify({contents: [{parts: [{text: 'Réponds juste OK'}]}]}));
        let j = {}; try { j = JSON.parse(r.text); } catch {}
        const t = r.status === 200 ? ['✓ marche', true] : r.status === 429 ? ['✗ limite du jour atteinte (réessaie demain ou utilise une autre clé)', false] : [400, 401, 403].includes(r.status) ? ['✗ clé refusée : ' + (j.error?.message || r.status) + ' — vérifie qu\'elle est bien copiée en entier', false] : r.status >= 500 ? ['~ la clé est bonne mais Gemini est surchargé en ce moment', null] : r.status === 0 ? ['✗ pas de réseau : ' + r.text, false] : ['✗ erreur ' + r.status + ' : ' + (j.error?.message || ''), false];
        d.textContent = `Clé ${n} : ${t[0]}`; d.className = t[1] === true ? 'ok' : t[1] === false ? 'ko' : '';
      } catch (e) { d.textContent = `Clé ${n} : ✗ ${e.message}`; d.className = 'ko'; }
    }
    const p = line('IA gratuite sans clé : test en cours…');
    const r = await httpReq('GET', 'https://text.pollinations.ai/models', {}, '', 20000);
    p.textContent = 'IA gratuite sans clé : ' + (r.status === 200 ? '✓ joignable' : '✗ injoignable (' + (r.status || r.text) + ')'); p.className = r.status === 200 ? 'ok' : 'ko';
  };
  el.querySelector('.kshow input').onchange = e => el.querySelectorAll('[data-k]').forEach(i => i.type = e.target.checked ? 'text' : 'password');
  el.querySelector('[data-a=c]').onclick = () => Modal.close();
  el.querySelector('[data-a=o]').onclick = () => { el.querySelectorAll('[data-k]').forEach(i => { const v = i.value.trim(); if (v !== LS.get(i.dataset.k, '')) LS.set(i.dataset.k.replace('Key', 'Model'), ''); LS.set(i.dataset.k, v); }); Modal.close(); toast('Clés enregistrées ✓'); updAIBtn(); };
  Modal.open(el);
}

/* ================= organiser les pages ================= */
function notePages() {
  const pages = []; let cur = null;
  for (const n of [...R.body.children]) {
    if (n.classList.contains('sheet')) { pages.push({sheet: n, nodes: [n]}); cur = null; continue; }
    if (n.classList.contains('pgbrk')) { cur = {nodes: [], brk: n}; pages.push(cur); continue; }
    if (!cur) { if (n.nodeName === 'P' && isEmptyBlock(n) && pages.length && pages[pages.length - 1].sheet) { pages[pages.length - 1].nodes.push(n); continue; } cur = {nodes: []}; pages.push(cur); }
    cur.nodes.push(n);
  }
  return pages.filter(p => p.sheet || p.nodes.some(n => !(n.nodeName === 'P' && isEmptyBlock(n))));
}
function pagesDialog() {
  if (!R) return; let pages = notePages();
  if (pages.length < 2) return toast('Il faut au moins 2 pages pour les organiser');
  const el = h(`<div class="dlg pagesdlg"><h3>Organiser les pages</h3><div class="plist"></div><div class="row2"><button class="btn ghost" data-a="c">Annuler</button><button class="btn pri" data-a="o">OK</button></div></div>`);
  const list = el.querySelector('.plist');
  const label = p => { const src = p.sheet ? [...p.sheet.querySelectorAll('.sb')].find(b => b.textContent.trim()) || p.sheet.querySelector('h1,h2,h3') : p.nodes.find(n => n.textContent.trim()) || p.nodes[0]; const t = src?.textContent.trim().replace(/\s+/g, ' ') || 'Page vide'; return t.slice(0, 70); };
  const render = () => {
    list.innerHTML = '';
    pages.forEach((p, i) => {
      const row = h(`<div class="prow"><div class="pthumb"></div><div class="pinfo"><b>Page ${i + 1}</b><small>${esc(label(p))}</small></div>
        <button class="ibtn sm" data-m="up" ${i === 0 ? 'disabled' : ''}>${ic('arrow-up')}</button><button class="ibtn sm" data-m="down" ${i === pages.length - 1 ? 'disabled' : ''}>${ic('arrow-down')}</button><button class="ibtn sm" data-m="del">${ic('trash-2')}</button></div>`);
      const th = row.querySelector('.pthumb');
      if (p.sheet) { const c = p.sheet.cloneNode(true); c.querySelectorAll('[contenteditable]').forEach(x => x.removeAttribute('contenteditable')); c.querySelector('.sheetsrc')?.remove(); th.appendChild(c); } else th.innerHTML = `<div class="pflow">${esc(label(p))}</div>`;
      row.onclick = e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return;
        if (m === 'up' && i > 0) [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]];
        if (m === 'down' && i < pages.length - 1) [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]];
        if (m === 'del') pages.splice(i, 1);
        render(); };
      list.appendChild(row);
    });
  };
  render();
  el.querySelector('[data-a=c]').onclick = () => Modal.close();
  el.querySelector('[data-a=o]').onclick = () => {
    histRecord(true);
    const out = [];
    pages.forEach((p, i) => {
      if (p.sheet) { out.push(...p.nodes); return; }
      const prev = out[out.length - 1];
      if (i > 0 && !(prev && prev.classList?.contains('sheet'))) { const b = p.brk || h('<div class="pgbrk" contenteditable="false"></div>'); out.push(b); }
      out.push(...p.nodes);
    });
    R.body.replaceChildren(...out); normalize(); hydrate(); histRecord(true); rsave(); Modal.close(); toast('Pages réorganisées ✓');
  };
  Modal.open(el);
}

/* ================= assistant IA (Gemini) ================= */
const AI_SYS = `Tu es l'assistant intégré à une appli de prise de notes de cours pour un lycéen français. Tu reçois le HTML de sa note et sa demande, et tu peux MODIFIER la note (organiser, réécrire, corriger, résumer, répondre aux questions, mettre des couleurs, créer des tableaux, etc.).

Réponds TOUJOURS avec un objet JSON : {"message": "réponse courte en français, ton naturel", "html": "NOUVEAU HTML COMPLET de la note" ou null}.
- Mets "html" à null si la demande ne demande pas de modifier la note (simple question, explication) : réponds alors dans "message".
- Si tu modifies, renvoie la note ENTIÈRE modifiée (pas seulement un extrait). Garde tout le contenu existant sauf si l'élève demande de l'enlever.
- Si une SÉLECTION est fournie, ne modifie que cette partie de la note.
- Quand tu ajoutes des réponses aux questions de la note, place chaque réponse juste sous sa question, en couleur verte (<span style="color:#15803d">) pour qu'on la distingue.

Format HTML autorisé (rien d'autre, pas de <html>, pas de script, pas d'autre attribut style que color/background-color) :
<h1> <h2> <h3> <p> <ul>/<ol start="N">/<li> <ul class="todo"> (li data-done si cochée) <blockquote> <hr> <b> <i> <u> <s> <sup> <sub> <br> <a href> <code> <pre>
<span style="color:#HEX"> (couleur) ; <span style="background-color:rgba(R,G,B,0.3)"> (surlignage)
<span class="tag tag-COULEUR">Étiquette</span> ; <div class="callout c-COULEUR">encadré</div> ; <div class="callout box c-COULEUR">cadre</div> ; <div class="callout">encadré 💡</div>
<div class="cols"><div class="col">…</div><div class="col">…</div></div> ; <table class="t-COULEUR"><tr><th>…</th></tr><tr><td>…</td></tr></table> ; <p class="ans"></p> (ligne de réponse)
COULEUR ∈ blue, green, yellow, orange, red, purple, pink, grey.
Éléments spéciaux à RECOPIER TELS QUELS (mêmes attributs, ne pas les inventer) : <figure ...> (images, dessins, formules, audio), <div class="pgbrk" ...> (saut de page), <div class="sheet" ...> et ses <div class="sb" style="..."> (feuille photo reproduite : garde exactement les attributs style de position des blocs sb ; tu peux modifier le contenu à l'intérieur des sb).`;
let AIP = null;
function parseAIJson(txt) {
  txt = txt.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(txt); } catch {}
  const a = txt.indexOf('{'), b = txt.lastIndexOf('}'); if (a >= 0 && b > a) { try { return JSON.parse(txt.slice(a, b + 1)); } catch {} }
  return {message: txt, html: null};
}
function updAIBtn() { const b = document.querySelector('.aibtn span'); if (b) b.textContent = 'IA'; }
function aiUserMsg(c, html) { return `TITRE DE LA NOTE : ${c.title}\n\nHTML ACTUEL DE LA NOTE :\n${html}\n\n${c.sel ? `SÉLECTION (ne modifie que cette partie) :\n${c.sel}\n\n` : ''}DEMANDE DE L'ÉLÈVE : ${c.txt}${AI_LANG}`; }
async function aiAsk(history, c) {
  if (gemKeys(2).length) {
    try {
      const contents = [...history.map(m => ({role: m.role === 'ai' ? 'model' : 'user', parts: [{text: m.text}]})), {role: 'user', parts: [{text: aiUserMsg(c, c.note)}]}];
      const txt = await gemChat({systemInstruction: {parts: [{text: AI_SYS}]}, contents, generationConfig: {temperature: 0.3, responseMimeType: 'application/json'}});
      return {...parseAIJson(txt), by: 'Gemini'};
    } catch (e) { GEM_STATUS?.('Gemini indisponible (' + (e.message || '').slice(0, 60) + '), je passe sur l\'IA gratuite…'); await sleep(1200); }
  }
  return pollAsk(history, c);
}
/* IA gratuite sans clé (Pollinations Classic) : sortie limitée → découpage */
const POLL_URL = 'https://text.pollinations.ai/openai';
const KEEP_RULE = `\nLes balises <keep id="N"></keep> remplacent des images/feuilles/sauts de page : recopie-les EXACTEMENT, à leur place, sans les modifier ni les supprimer.`;
async function pollChat(sys, history, user) {
  const body = JSON.stringify({model: 'openai-fast', temperature: 0.3, response_format: {type: 'json_object'}, messages: [{role: 'system', content: sys}, ...history.map(m => ({role: m.role === 'ai' ? 'assistant' : 'user', content: m.text})), {role: 'user', content: user}]});
  const hd = {'Content-Type': 'application/json'};
  for (let a = 0; a < 12; a++) {
    let r = await httpReq('POST', POLL_URL, hd, body, 150000);
    if (r.status === 0) r = await fetchReq('POST', POLL_URL, hd, body, 150000);
    if (r.status === 0 || r.status === 429 || r.status >= 500) {
      if (r.status === 0 && a >= 2) throw new Error(navigator.onLine === false ? 'Pas de connexion internet' : 'La tablette n\'arrive pas à joindre l\'IA (réseau) : ' + r.text);
      GEM_STATUS?.(`L'IA gratuite est occupée, je réessaie… (${a + 1})`); await sleep(r.status === 0 ? 3000 : 11000); continue;
    }
    let j = {}; try { j = JSON.parse(r.text); } catch {}
    const ra = /retry after (\d+)\s*s/i.exec(r.text);
    if (r.status >= 300 && ra && a < 11) { for (let w = +ra[1] + 1; w > 0; w--) { GEM_STATUS?.(`IA gratuite : 1 réponse toutes les 45 s, j'attends ${w} s…`); await sleep(1000); } continue; }
    if (r.status >= 300) throw new Error('IA gratuite : ' + (j.error?.message || r.status));
    const ch = j.choices?.[0] || {};
    return {txt: ch.message?.content || '', cut: ch.finish_reason === 'length'};
  }
  throw new Error('L\'IA gratuite est saturée en ce moment, réessaie dans quelques minutes');
}
function maskNote(html) {
  const t = document.createElement('template'); t.innerHTML = html; const keeps = [];
  t.content.querySelectorAll('figure, div.sheet, .pgbrk').forEach(e => { if (e.parentElement?.closest('figure, div.sheet')) return; const k = document.createElement('keep'); k.id = String(keeps.length); keeps.push(e.outerHTML); e.replaceWith(k); });
  return {html: t.innerHTML, keeps};
}
function unmask(html, keeps) {
  const used = new Set();
  html = html.replace(/<keep\b[^>]*?id=["']?(\d+)["']?[^>]*>(?:\s*<\/keep>)?/gi, (m, i) => { if (keeps[i] == null || used.has(i)) return ''; used.add(i); return keeps[i]; });
  keeps.forEach((k, i) => { if (!used.has(String(i))) html += k; });
  return html;
}
function splitBlocks(html, max) {
  const t = document.createElement('template'); t.innerHTML = html; const out = []; let cur = '';
  for (const n of t.content.childNodes) {
    const s = n.nodeType === 1 ? n.outerHTML : n.nodeType === 3 ? esc(n.textContent) : ''; if (!s.trim()) continue;
    if (cur && cur.length + s.length > max) { out.push(cur); cur = ''; }
    cur += s;
  }
  if (cur) out.push(cur);
  return out;
}
async function pollAsk(history, c) {
  const {html, keeps} = maskNote(c.note); const by = 'IA gratuite';
  GEM_STATUS?.('L\'IA réfléchit…');
  if (html.length <= 2600) {
    const r = await pollChat(AI_SYS + KEEP_RULE, history, aiUserMsg(c, html));
    const p = parseAIJson(r.txt);
    if (!r.cut && (p.html == null || typeof p.html === 'string')) return {message: p.message, html: p.html ? unmask(p.html, keeps) : null, by};
  }
  const txt = (() => { const d = document.createElement('div'); d.innerHTML = html; return d.innerText || d.textContent || ''; })().slice(0, 9000);
  const isEdit = /organi[sz]|r[ée][ée]cri|rewrite|corrig|correct|fix|couleur|colou?r|r[ée]sum|summar|tableau|table|r[ée]pon[ds].*question|answer|ajoute|add |mets |met |put |range|compl[èe]te|complete|transforme|transform|reformule|rephrase|surligne|highlight|souligne|underline|titre|heading/i.test(c.txt);
  const cls = isEdit ? {edit: true, message: 'C\'est fait.'} : parseAIJson((await pollChat(`Tu es l'assistant d'une appli de notes de cours pour un lycéen français. On te donne le texte d'une note et une demande. Réponds toujours en JSON.
Si la demande est une question, une explication ou un conseil (pas besoin de toucher à la note), réponds {"edit": false, "message": "ta réponse complète en français"}.
Si la demande demande de MODIFIER la note (organiser, corriger, réécrire, colorer, compléter, ajouter un résumé/tableau, répondre aux questions DANS la note…), réponds {"edit": true, "message": "une phrase courte qui dit ce que tu as fait"}.`, history, `TITRE : ${c.title}\n\nTEXTE DE LA NOTE :\n${txt}\n\n${c.sel ? 'SÉLECTION : ' + c.sel + '\n\n' : ''}DEMANDE : ${c.txt}${AI_LANG}`)).txt);
  if (!cls.edit) return {message: cls.message || 'Je n\'ai pas compris, reformule ?', html: null, by};
  const parts = splitBlocks(html, 2000), out = []; let skipped = 0;
  for (const [i, part] of parts.entries()) {
    GEM_STATUS?.(`Je modifie la note : partie ${i + 1}/${parts.length}…`);
    const sys = AI_SYS + KEEP_RULE + `\n\nIMPORTANT : tu reçois seulement la PARTIE ${i + 1} sur ${parts.length} de la note. Dans "html", renvoie UNIQUEMENT cette partie modifiée (pas le reste de la note), ou null si elle n'a pas besoin de changer.${i === parts.length - 1 ? ' C\'est la DERNIÈRE partie : si l\'élève veut un ajout à la fin (résumé, tableau récap…), mets-le ici en t\'aidant du contexte.' : ' Ce n\'est PAS la dernière partie : n\'ajoute pas de résumé ou de tableau final ici.'}${c.sel ? ' S\'il y a une sélection et qu\'elle n\'est pas dans cette partie, renvoie null.' : ''}`;
    const ctx = i === parts.length - 1 ? `CONTEXTE (texte de toute la note, à ne pas renvoyer) :\n${txt.slice(0, 6000)}\n\n` : '';
    const r = await pollChat(sys, [], ctx + aiUserMsg(c, part));
    const p = parseAIJson(r.txt);
    if (r.cut || (p.html != null && typeof p.html !== 'string') || (p.html == null && p.message === r.txt)) { out.push(part); skipped++; } else out.push(p.html || part);
  }
  return {message: (cls.message || 'C\'est fait.') + (skipped ? `\n(${skipped} partie${skipped > 1 ? 's' : ''} trop longue${skipped > 1 ? 's' : ''} laissée${skipped > 1 ? 's' : ''} telle${skipped > 1 ? 's' : ''} quelle${skipped > 1 ? 's' : ''}.)` : ''), html: unmask(out.join(''), keeps), by};
}
const KEEP_STYLE = {sb: ['left', 'top', 'width', 'min-height', 'height', 'font-size']};
function sanitizeNote(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html'); const root = doc.body.firstElementChild;
  const TAGS = new Set([...OK_TAGS, 'A', 'CODE', 'PRE']);
  const CLS = /^(tag|tag-\w+|callout|box|c-\w+|cols|col|t-\w+|ans|todo|img|drawblk|eq|audio|pgbrk|sheet|sb)$/;
  const walk = el => {
    for (const c of [...el.children]) {
      const n = c.nodeName;
      if (n === 'STRONG' || n === 'EM') { const r = doc.createElement(n === 'STRONG' ? 'b' : 'i'); r.innerHTML = c.innerHTML; c.replaceWith(r); walk(r); continue; }
      if (!TAGS.has(n)) { if (/^(SCRIPT|STYLE|IFRAME|OBJECT|SVG|IMG)$/.test(n)) c.remove(); else { walk(c); c.replaceWith(...c.childNodes); } continue; }
      if (n === 'FIGURE') { continue; }
      const cls = [...c.classList].filter(x => CLS.test(x));
      const keepA = {}; for (const a of ['href', 'start', 'colspan', 'rowspan', 'data-done', 'data-src', 'data-fail', 'contenteditable', 'spellcheck']) if (c.hasAttribute(a)) keepA[a] = c.getAttribute(a);
      const col = cleanColor(c.style.color), bg = cleanColor(c.style.backgroundColor), fsz = /^(0?\.\d+|[12](\.\d+)?)em$/.test(c.style.fontSize) ? c.style.fontSize : '';
      const pos = cls.includes('sb') ? KEEP_STYLE.sb.map(p => [p, c.style.getPropertyValue(p)]).filter(x => x[1]) : [];
      for (const a of [...c.attributes]) c.removeAttribute(a.name);
      if (cls.length) c.className = cls.join(' ');
      for (const [k, v] of Object.entries(keepA)) { if (k === 'href' && !/^(https?:|mailto:)/i.test(v)) continue; if (k === 'contenteditable' && !cls.some(x => /^(sheet|sb|pgbrk)$/.test(x))) continue; c.setAttribute(k, v); }
      if (col) c.style.color = col; if (bg && /^(SPAN|TD|TH)$/.test(n)) c.style.backgroundColor = bg; if (fsz && n === 'SPAN') c.style.fontSize = fsz;
      for (const [p, v] of pos) c.style.setProperty(p, v);
      if (cls.includes('sheet')) c.setAttribute('contenteditable', 'false'); if (cls.includes('sb')) c.setAttribute('contenteditable', 'true'); if (cls.includes('pgbrk')) { c.setAttribute('contenteditable', 'false'); c.innerHTML = ''; continue; }
      if (n === 'DIV' && !cls.some(x => /^(callout|cols|col|sheet|sb|pgbrk)$/.test(x))) { walk(c); c.replaceWith(...c.childNodes); continue; }
      walk(c);
    }
  };
  walk(root);
  root.querySelectorAll('figure').forEach(f => { const ok = (f.classList.contains('img') || f.classList.contains('audio')) && f.dataset.blob || f.classList.contains('drawblk') && f.dataset.id || f.classList.contains('eq'); if (!ok) { f.remove(); return; } const keep = {}; for (const a of ['class', 'data-blob', 'data-id', 'data-tex', 'data-dur', 'data-date']) if (f.hasAttribute(a)) keep[a] = f.getAttribute(a); for (const a of [...f.attributes]) f.removeAttribute(a.name); for (const [k, v] of Object.entries(keep)) f.setAttribute(k, v); f.setAttribute('contenteditable', 'false'); f.innerHTML = f.classList.contains('img') ? '<img>' : ''; });
  return root.innerHTML;
}
const PDF_SYS = `Tu es l'assistant intégré à une appli de cours pour un lycéen français. Tu reçois le contenu d'un PDF de cours (texte extrait ou le PDF lui-même) et la demande de l'élève. Le PDF ne peut pas être modifié.

Réponds TOUJOURS avec un objet JSON : {"message": "réponse en français, ton naturel", "html": "HTML d'une NOUVELLE note" ou null}.
- Question, explication, aide à comprendre → "html": null, et tu réponds dans "message" (clair, avec des exemples si utile, sauts de ligne autorisés).
- Si l'élève demande une fiche de révision, un résumé, des notes, des questions pour réviser, un tableau, un plan… → mets le contenu dans "html" (il deviendra une nouvelle note), et "message" = une phrase courte qui dit ce que tu as fait.
- Pour les fiches : titres, listes courtes, mots-clés en gras, définitions en encadrés, couleurs pour se repérer, tableaux quand c'est utile. Pas de blabla.
- Base-toi sur le contenu du PDF ; si une info n'y est pas, dis-le.

` + AI_SYS.slice(AI_SYS.indexOf('Format HTML autorisé'), AI_SYS.indexOf('Éléments spéciaux')).trim();
async function pdfText() {
  if (E.ptxt != null) return E.ptxt;
  let out = '';
  for (let i = 1; i <= E.pdf.numPages && out.length < 150000; i++) {
    GEM_STATUS?.(`Lecture du PDF : page ${i}/${E.pdf.numPages}…`);
    const tc = await (await E.pdf.getPage(i)).getTextContent();
    out += `\n--- Page ${i} ---\n` + tc.items.map(t => t.str + (t.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+/g, ' ');
  }
  return E.ptxt = out;
}
const b64 = buf => { let s = '', a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
async function pdfAsk(history, c) {
  const text = await pdfText(), scanned = text.replace(/--- Page \d+ ---|\s/g, '').length < 150 * Math.min(E.pdf.numPages, 3);
  if (gemKeys(2).length) {
    try {
      let parts;
      if (scanned) {
        const blob = await DB.get('blobs', E.it.id);
        if (blob.size > 18e6) throw new Error('PDF trop lourd pour être lu en image');
        GEM_STATUS?.('Envoi du PDF à Gemini…');
        parts = [{inline_data: {mime_type: 'application/pdf', data: b64(await blob.arrayBuffer())}}, {text: `PDF : ${c.title}\n\nDEMANDE DE L'ÉLÈVE : ${c.txt}${AI_LANG}`}];
      } else parts = [{text: `PDF : ${c.title}\n\nCONTENU DU PDF :\n${text.slice(0, 120000)}\n\nDEMANDE DE L'ÉLÈVE : ${c.txt}${AI_LANG}`}];
      const contents = [...history.map(m => ({role: m.role === 'ai' ? 'model' : 'user', parts: [{text: m.text}]})), {role: 'user', parts}];
      const txt = await gemChat({systemInstruction: {parts: [{text: PDF_SYS}]}, contents, generationConfig: {temperature: 0.3, responseMimeType: 'application/json'}});
      return {...parseAIJson(txt), by: 'Gemini'};
    } catch (e) { if (scanned) throw new Error('Ce PDF est scanné (images) : ' + (e.message || e)); GEM_STATUS?.('Gemini indisponible, je passe sur l\'IA gratuite…'); await sleep(1200); }
  }
  if (scanned) throw new Error('Ce PDF est scanné (pas de texte) : il faut une clé Gemini pour le lire (Paramètres → Clés IA).');
  const r = await pollChat(PDF_SYS + '\nSois concis : "html" fait au maximum 3000 caractères.', history, `PDF : ${c.title}\n\nCONTENU DU PDF${text.length > 9000 ? ' (début, le PDF est long)' : ''} :\n${text.slice(0, 9000)}\n\nDEMANDE DE L'ÉLÈVE : ${c.txt}${AI_LANG}`);
  const p = parseAIJson(r.txt);
  if (r.cut && p.message === r.txt) return {message: 'La réponse était trop longue pour l\'IA gratuite, demande quelque chose de plus court (ou ajoute une clé Gemini).', html: null, by: 'IA gratuite'};
  return {...p, by: 'IA gratuite'};
}
async function noteFromAI(html, name) {
  const it = {id: uid(), parentId: E?.it.parentId ?? ROOT, type: 'page', name, created: Date.now(), updated: Date.now()};
  const doc = {html: sanitizeNote(html), draws: {}, blobs: []};
  await DB.put('docs', doc, it.id); await saveItem(it); try { indexDoc(it, doc); } catch {}
  renderSide(); return it;
}
function openPdfAI() {
  if (!E || E.kind !== 'pdf') return; if (AIP) { AIP.el.querySelector('textarea').focus(); return; }
  const who = gemKeys(2).length ? 'Gemini' : 'IA gratuite';
  const chips = ['Fais une fiche de révision', 'Résume ce PDF', 'Explique-moi simplement', 'Fais des questions pour réviser', 'Fais un tableau récapitulatif', 'Quels sont les mots-clés ?'];
  const el = h(`<div class="aipanel glass">
    <header class="ai-h">${ic('sparkles')}<b>Assistant</b><small>${esc(who)} · PDF</small><div class="sp"></div><button class="ibtn sm" data-x="close">${ic('x')}</button></header>
    <div class="ai-msgs"><div class="ai-m ai">Salut ! Pose-moi une question sur ce PDF, ou demande une fiche, un résumé, des questions… Je crée une nouvelle note avec, le PDF ne bouge pas.</div></div>
    <div class="ai-chips">${chips.map(c => `<button data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div class="ai-in"><textarea rows="1" placeholder="Demande à l'IA…"></textarea><button class="ibtn" data-x="send">${ic('send-horizontal')}</button></div></div>`);
  document.body.appendChild(el);
  AIP = {el, hist: [], busy: false};
  const ta = el.querySelector('textarea'), msgs = el.querySelector('.ai-msgs');
  const add = (role, html) => { const d = h(`<div class="ai-m ${role}"></div>`); d.innerHTML = html; msgs.appendChild(d); msgs.scrollTop = 1e6; return d; };
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  const send = async (txt) => {
    txt = (txt ?? ta.value).trim(); if (!txt || AIP.busy || !E) return;
    ta.value = ''; ta.oninput(); add('me', esc(txt)); AIP.busy = true;
    const wait = add('ai wait', '<span class="dots"><i></i><i></i><i></i></span><small class="ai-st"></small>');
    GEM_STATUS = t => { const st = wait.querySelector('.ai-st'); if (st) st.textContent = t; };
    try {
      const pdfName = E.it.name.replace(/\.pdf$/i, '');
      const res = await pdfAsk(AIP.hist, {title: pdfName, txt});
      if (!AIP) return;
      AIP.hist.push({role: 'user', text: txt}, {role: 'ai', text: res.message || ''}); if (AIP.hist.length > 12) AIP.hist = AIP.hist.slice(-12);
      wait.remove();
      const d = add('ai', esc(res.message || 'C\'est fait.').replace(/\n/g, '<br>'));
      if (res.html && typeof res.html === 'string' && res.html.trim()) {
        const kind = t(/fiche|sheet/i.test(txt) ? 'Fiche' : /r[ée]sum|summar/i.test(txt) ? 'Résumé' : /question/i.test(txt) ? 'Questions' : /tableau|table/i.test(txt) ? 'Tableau' : 'Notes');
        const it = await noteFromAI(res.html, `${kind} – ${pdfName}`);
        const b = h(`<button class="ai-undo">${ic('file-text')}Ouvrir « ${esc(it.name)} »</button>`); b.onclick = () => openDoc(it); d.appendChild(b);
        toast('Note créée à côté du PDF ✓');
      }
    } catch (e) { wait.remove(); add('ai err', esc(e.message || String(e))); }
    GEM_STATUS = null;
    if (AIP) AIP.busy = false;
  };
  el.addEventListener('click', e => {
    const x = e.target.closest('[data-x]')?.dataset.x; if (x === 'close') closeAI(); if (x === 'send') send();
    const c = e.target.closest('[data-c]')?.dataset.c; if (c) send(t(c));
  });
  setTimeout(() => ta.focus(), 50);
}
function closeAI() { if (AIP) { AIP.el.remove(); AIP = null; } }
function openAI() {
  if (!R) return; if (AIP) { AIP.el.querySelector('textarea').focus(); return; }
  const who = gemKeys(2).length ? 'Gemini' : 'IA gratuite';
    const sel = getSelection(); const selText = sel.rangeCount && R.body.contains(sel.anchorNode) ? sel.toString().trim() : '';
  const el = h(`<div class="aipanel glass">
    <header class="ai-h">${ic('sparkles')}<b>Assistant</b><small>${esc(who)}</small><div class="sp"></div><button class="ibtn sm" data-x="close">${ic('x')}</button></header>
    <div class="ai-msgs"><div class="ai-m ai">Salut ! Dis-moi quoi faire dans ta note : organiser, réécrire, corriger, répondre aux questions, mettre des couleurs…${selText ? '<br><i>Je travaillerai sur le texte sélectionné.</i>' : ''}</div></div>
    <div class="ai-chips">${['Organise ma note', 'Réécris proprement', 'Corrige les fautes', 'Mets des couleurs pour se repérer', 'Réponds aux questions', 'Fais un résumé à la fin', 'Fais un tableau récapitulatif'].map(c => `<button data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div class="ai-in"><textarea rows="1" placeholder="Demande à l'IA…"></textarea><button class="ibtn" data-x="send">${ic('send-horizontal')}</button></div></div>`);
  document.body.appendChild(el);
  AIP = {el, hist: [], busy: false, selText};
  const ta = el.querySelector('textarea'), msgs = el.querySelector('.ai-msgs');
  const add = (role, html) => { const d = h(`<div class="ai-m ${role}"></div>`); d.innerHTML = html; msgs.appendChild(d); msgs.scrollTop = 1e6; return d; };
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  const send = async (txt) => {
    txt = (txt ?? ta.value).trim(); if (!txt || AIP.busy || !R) return;
    ta.value = ''; ta.oninput(); add('me', esc(txt)); AIP.busy = true;
    const wait = add('ai wait', '<span class="dots"><i></i><i></i><i></i></span><small class="ai-st"></small>');
    GEM_STATUS = t => { const st = wait.querySelector('.ai-st'); if (st) st.textContent = t; };
    try {
      await rflush();
      const note = serialize();
      const res = await aiAsk(AIP.hist, {title: R.it.name, note, sel: AIP.selText, txt});
      if (!AIP) return;
      AIP.hist.push({role: 'user', text: txt}, {role: 'ai', text: res.message || ''}); if (AIP.hist.length > 12) AIP.hist = AIP.hist.slice(-12);
      wait.remove();
      const d = add('ai', esc(res.message || 'C\'est fait.').replace(/\n/g, '<br>'));
      if (res.html && typeof res.html === 'string' && res.html.trim() && R) {
        histRecord(true);
        R.body.innerHTML = sanitizeNote(res.html); normalize(); hydrate(); histRecord(true); rsave(); spellAll();
        AIP.selText = '';
        const u = h(`<button class="ai-undo">${ic('undo-2')}Annuler la modification</button>`); u.onclick = () => { histGo(-1); u.remove(); toast('Modification annulée'); }; d.appendChild(u);
      }
    } catch (e) { wait.remove(); add('ai err', esc(e.message || String(e))); }
    GEM_STATUS = null;
    if (AIP) AIP.busy = false;
  };
  el.addEventListener('click', e => {
    const x = e.target.closest('[data-x]')?.dataset.x; if (x === 'close') closeAI(); if (x === 'send') send();
    const c = e.target.closest('[data-c]')?.dataset.c; if (c) send(t(c));
  });
  setTimeout(() => ta.focus(), 50);
}
/* ================= éditeur ================= */
const PW = 794, PH = 1123, MM = PW / 210;
const PAPER = {
  light: {bg: '#fbfbf9', line: 'rgba(90,120,190,.28)', line2: 'rgba(120,90,190,.55)', margin: 'rgba(220,70,70,.55)', dot: 'rgba(60,60,75,.38)', pno: 'rgba(0,0,0,.3)'},
  dark: {bg: '#2a2b2f', line: 'rgba(255,255,255,.08)', line2: 'rgba(255,255,255,.18)', margin: 'rgba(240,110,110,.45)', dot: 'rgba(255,255,255,.22)', pno: 'rgba(255,255,255,.3)'},
};
const TEMPLATES = [['blank', 'Vierge'], ['lines', 'Lignes'], ['seyes', 'Seyès'], ['grid', 'Petits carreaux'], ['dots', 'Points']];
const PEN_COLORS = ['#1f2023', '#2563eb', '#dc2626', '#16a34a', '#9333ea', '#ea580c', '#0891b2', '#db2777', '#78716c', '#ececee'];
const HL_COLORS = ['#facc15', '#4ade80', '#f472b6', '#60a5fa', '#fb923c', '#c084fc', '#2dd4bf'];
const TOOLS = [['pen', 'pen-line', 'Stylo'], ['hl', 'highlighter', 'Surligneur'], ['eraser', 'eraser', 'Gomme'], ['lasso', 'lasso', 'Lasso (sélection)'], ['text', 'type', 'Texte'], ['shape', 'square', 'Formes'], ['image', 'image', 'Image'], ['hand', 'hand', 'Défiler']];
const SHAPES = [['line', 'minus'], ['arrow', 'move-up-right'], ['rect', 'square'], ['ellipse', 'circle']];
const tools = Object.assign({pen: {c: '#1f2023', w: 3}, hl: {c: '#facc15', w: 20}, eraser: {w: 18}, text: {c: '#1f2023', s: 22}, shape: {c: '#2563eb', w: 3, k: 'rect'}}, LS.get('tools', {}));
let stylusOnly = LS.get('stylusOnly', false);
const newNotePage = bg => ({bg, strokes: [], texts: [], imgs: []});
const pathCache = new WeakMap();
let E = null;

function drawTemplate(ctx, kind, w, h, pp) {
  ctx.fillStyle = pp.bg; ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = 1;
  if (kind === 'lines') {
    ctx.strokeStyle = pp.line; ctx.beginPath();
    for (let y = 120; y < h - 40; y += 32) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke(); ctx.strokeStyle = pp.margin; ctx.beginPath(); ctx.moveTo(90, 0); ctx.lineTo(90, h); ctx.stroke();
  } else if (kind === 'grid') {
    const s = 5 * MM; ctx.strokeStyle = pp.line; ctx.lineWidth = .8; ctx.beginPath();
    for (let x = s; x < w; x += s) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = s; y < h; y += s) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  } else if (kind === 'dots') {
    ctx.fillStyle = pp.dot; const s = 6 * MM;
    for (let x = s; x < w; x += s) for (let y = s; y < h; y += s) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.283); ctx.fill(); }
  } else if (kind === 'seyes') {
    const sm = 2 * MM, big = 8 * MM, y0 = 22 * MM, mx = 32 * MM;
    for (let i = 0, y = y0; y < h - 8 * MM; i++, y += sm) {
      ctx.strokeStyle = i % 4 === 0 ? pp.line2 : pp.line; ctx.lineWidth = i % 4 === 0 ? 1 : .7;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = pp.line2; ctx.lineWidth = .7; ctx.beginPath();
    for (let x = mx + big; x < w; x += big) { ctx.moveTo(x, y0); ctx.lineTo(x, h - 8 * MM - sm); }
    ctx.stroke(); ctx.strokeStyle = pp.margin; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, h); ctx.stroke();
  }
}
function outlineToPath(o) {
  if (!o.length) return new Path2D();
  let d = `M${o[0][0].toFixed(2)},${o[0][1].toFixed(2)}Q`;
  for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; d += `${a[0].toFixed(2)},${a[1].toFixed(2)} ${((a[0] + b[0]) / 2).toFixed(2)},${((a[1] + b[1]) / 2).toFixed(2)} `; }
  return new Path2D(d + 'Z');
}
function penOutline(s, last) {
  const pts = []; const a = s.p; for (let i = 0; i < a.length; i += 3) pts.push([a[i], a[i + 1], a[i + 2]]);
  return getStroke(pts, {size: s.w, thinning: s.pr ? .6 : .5, smoothing: .55, streamline: .42, simulatePressure: !s.pr, last, start: {cap: true}, end: {cap: true}});
}
function polyPath(s) {
  const P = new Path2D(), a = s.p;
  P.moveTo(a[0], a[1]);
  if (a.length <= 3) { P.lineTo(a[0] + .1, a[1]); return P; }
  for (let i = 3; i < a.length - 3; i += 3) P.quadraticCurveTo(a[i], a[i + 1], (a[i] + a[i + 3]) / 2, (a[i + 1] + a[i + 4]) / 2);
  P.lineTo(a[a.length - 3], a[a.length - 2]); return P;
}
function shapePath(s) {
  const P = new Path2D(), {x1, y1, x2, y2} = s;
  if (s.k === 'line' || s.k === 'arrow') {
    P.moveTo(x1, y1); P.lineTo(x2, y2);
    if (s.k === 'arrow') { const a = Math.atan2(y2 - y1, x2 - x1), L = Math.max(12, s.w * 4.5); P.moveTo(x2 - L * Math.cos(a - .42), y2 - L * Math.sin(a - .42)); P.lineTo(x2, y2); P.lineTo(x2 - L * Math.cos(a + .42), y2 - L * Math.sin(a + .42)); }
  } else if (s.k === 'rect') P.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  else P.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
  return P;
}
function drawStroke(ctx, s, live) {
  if (s.t === 'hl') { ctx.save(); ctx.globalAlpha = .36; ctx.strokeStyle = s.c; ctx.lineWidth = s.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(polyPath(s)); ctx.restore(); return; }
  if (s.t === 'shape') { ctx.save(); ctx.strokeStyle = s.c; ctx.lineWidth = s.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(shapePath(s)); ctx.restore(); return; }
  let P = live ? null : pathCache.get(s);
  if (!P) { P = outlineToPath(penOutline(s, !live)); if (!live) pathCache.set(s, P); }
  ctx.fillStyle = s.c; ctx.fill(P);
}
function strokePts(s) {
  if (s.t !== 'shape') { const o = []; for (let i = 0; i < s.p.length; i += 3) o.push(s.p[i], s.p[i + 1]); return o; }
  const {x1, y1, x2, y2} = s, o = [];
  if (s.k === 'ellipse') { for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; o.push((x1 + x2) / 2 + Math.cos(a) * Math.abs(x2 - x1) / 2, (y1 + y2) / 2 + Math.sin(a) * Math.abs(y2 - y1) / 2); } }
  else if (s.k === 'rect') { const c = [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]]; for (let k = 0; k < 4; k++) for (let i = 0; i < 10; i++) { const t = i / 10; o.push(c[k][0] + (c[k + 1][0] - c[k][0]) * t, c[k][1] + (c[k + 1][1] - c[k][1]) * t); } }
  else for (let i = 0; i <= 20; i++) o.push(x1 + (x2 - x1) * i / 20, y1 + (y2 - y1) * i / 20);
  return o;
}
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
function hitStroke(s, x, y, r) {
  const p = strokePts(s), rr = r + (s.w || 2) / 2;
  if (p.length === 2) return Math.hypot(p[0] - x, p[1] - y) < rr;
  for (let i = 0; i < p.length - 2; i += 2) if (segDist(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) < rr) return true;
  return false;
}
function pip(x, y, poly) { let c = false; for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) { const xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function moveStroke(s, dx, dy) {
  if (s.t === 'shape') { s.x1 += dx; s.x2 += dx; s.y1 += dy; s.y2 += dy; }
  else for (let i = 0; i < s.p.length; i += 3) { s.p[i] = r2(s.p[i] + dx); s.p[i + 1] = r2(s.p[i + 1] + dy); }
  pathCache.delete(s);
}

async function loadInk(it) {
  const kind = it.type === 'note' ? 'note' : 'pdf';
  let doc = await DB.get('docs', it.id), pdf = null, sizes = [], u = 1;
  if (kind === 'pdf') {
    const blob = await DB.get('blobs', it.id);
    pdf = await pdfjsLib.getDocument({data: new Uint8Array(await blob.arrayBuffer())}).promise;
    const vps = await Promise.all(Array.from({length: pdf.numPages}, (_, i) => pdf.getPage(i + 1).then(p => p.getViewport({scale: 1}))));
    u = PW / vps[0].width; sizes = vps.map(v => ({w: v.width * u, h: v.height * u}));
    if (!doc) doc = {pages: []};
    for (let i = 0; i < pdf.numPages; i++) doc.pages[i] = doc.pages[i] || {strokes: [], texts: [], imgs: []};
  } else {
    if (!doc) doc = {paper: 'light', pages: [newNotePage('seyes')]};
    sizes = doc.pages.map(() => ({w: PW, h: PH}));
  }
  return {it, doc, kind, pdf, u, sizes, pages: sizes.map((z, i) => ({w: z.w, h: z.h, data: doc.pages[i]}))};
}
async function openInk(it) {
  $('#main').innerHTML = `<div class="ed"><div class="loading"><div><div class="spin"></div>Ouverture…</div></div></div>`;
  let ctx;
  try { ctx = await loadInk(it); } catch (e) { console.error(e); toast('Impossible d\'ouvrir ce fichier'); $('#main').innerHTML = ''; return; }
  E = {...ctx, pages: [], zoom: 1, K: 1, undo: [], redo: [], tool: LS.get('tool', 'pen'), sel: null, urls: new Map(), visible: new Set()};
  if (E.tool === 'image') E.tool = 'pen';
  E.col = LS.get('tbCol_' + E.kind, E.kind === 'pdf'); if (E.col) E.tool = 'hand';
  buildEditor();
}
function buildEditor() {
  const ed = h(`<div class="ed" id="ed">
    <div id="scroller"><div id="pages"></div></div>
    <header class="ed-head glass">
      <button class="ibtn" data-a="back">${ic('panel-left')}</button>
      <input class="ed-title" value="${esc(E.it.name)}" enterkeyhint="done">
      <button class="ibtn" data-a="undo">${ic('undo-2')}</button>
      <button class="ibtn" data-a="redo">${ic('redo-2')}</button>
      ${E.kind === 'note' ? `<button class="ibtn" data-a="addpage" title="Ajouter une page">${ic('file-plus')}</button>` : ''}
      ${E.kind === 'pdf' ? `<button class="ibtn edai" data-a="ai" title="Assistant IA">${ic('sparkles')}</button>` : ''}
      <button class="ibtn" data-a="more">${ic('ellipsis-vertical')}</button>
    </header>
    <div class="toolbar glass"></div>
    <div class="zoom-ind glass"></div>
    <div class="selbar glass hidden">
      <button data-s="dup">${ic('copy')}Dupliquer</button>
      <button data-s="color">${ic('palette')}Recolorer</button>
      <button data-s="del" class="danger">${ic('trash-2')}Supprimer</button>
    </div>
  </div>`);
  $('#main').innerHTML = ''; $('#main').appendChild(ed);
  const title = ed.querySelector('.ed-title');
  title.onchange = async () => { const n = title.value.trim(); if (n) { E.it.name = n; await saveItem(E.it); } else title.value = E.it.name; };
  title.onkeydown = e => { if (e.key === 'Enter') title.blur(); };
  ed.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'back') return toggleSide();
    if (a === 'undo') return undo();
    if (a === 'redo') return redo();
    if (a === 'addpage') return addPage();
    if (a === 'more') return editorMenu();
    if (a === 'ai') return openPdfAI();
    if (a === 'tbcol') return setCol(true);
    if (a === 'tbexp') return setCol(false);
    if (a === 'opts') return toolOpts();
    const t = e.target.closest('[data-tool]')?.dataset.tool;
    if (t) { if (t === E.tool && ['pen', 'hl', 'eraser', 'text', 'shape'].includes(t)) return toolOpts(); return setTool(t); }
    const c = e.target.closest('[data-c]')?.dataset.c;
    if (c && e.target.closest('.toolbar')) { tools[E.tool].c = c; saveTools(); renderToolbar(); return; }
    const sk = e.target.closest('[data-shape]')?.dataset.shape;
    if (sk) { tools.shape.k = sk; saveTools(); renderToolbar(); return; }
    const s = e.target.closest('[data-s]')?.dataset.s;
    if (s) selAction(s);
  });
  renderToolbar(); updUndo(); buildPages();
  const sc = $('#scroller');
  sc.addEventListener('pointerdown', onDown);
  sc.addEventListener('pointermove', onMove);
  sc.addEventListener('pointerup', onUp);
  sc.addEventListener('pointercancel', onUp);
  sc.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoomAt(E.zoom * Math.exp(-e.deltaY / 250), e.clientX, e.clientY); scheduleRender(); } }, {passive: false});
}
function saveTools() { LS.set('tools', tools); }
function setCol(v) { clearSel(); E.col = v; LS.set('tbCol_' + E.kind, v); E.tool = v ? 'hand' : (LS.get('tool', 'pen') === 'hand' ? 'pen' : LS.get('tool', 'pen')); renderToolbar(); }
const pdfDark = () => LS.get('pdfDark', true);
function setTool(t) {
  clearSel(); document.activeElement?.blur?.();
  E.tool = t; if (t !== 'image') LS.set('tool', t); renderToolbar();
  if (t === 'image') toast('Touche la page à l\'endroit où placer l\'image');
}
function renderToolbar() {
  const t = E.tool, o = tools[t], tb = $('.toolbar');
  $('#ed').className = 'ed mode-' + t + (E.kind === 'pdf' && pdfDark() ? ' pdfdark' : '') + (E.col ? ' tbcol' : '');
  if (E.col) { tb.innerHTML = `<button class="tbopen" data-a="tbexp">${ic('pen-line')}<span>Annoter</span></button>`; return; }
  let html = TOOLS.map(([k, i, l]) => `<button class="ibtn ${t === k ? 'on' : ''}" data-tool="${k}" title="${l}">${ic(i)}</button>`).join('');
  if (['pen', 'hl', 'text', 'shape'].includes(t)) {
    html += '<span class="div"></span>';
    if (t === 'shape') html += SHAPES.map(([k, i]) => `<button class="ibtn ${o.k === k ? 'on' : ''}" data-shape="${k}">${ic(i)}</button>`).join('') + '<span class="div"></span>';
    const pal = t === 'hl' ? HL_COLORS : PEN_COLORS;
    let shown = pal.slice(0, 4); if (!shown.includes(o.c)) shown = [o.c, ...shown.slice(0, -1)];
    html += shown.map(c => `<button class="sw ${o.c === c ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('');
  }
  if (o && (o.w || o.s)) {
    const d = clamp(o.w * (t === 'hl' ? .4 : t === 'eraser' ? .35 : 1.1), 3, 18);
    const inner = t === 'text' ? `<span class="wtxt">${o.s}</span>` : `<span class="wdot" style="width:${d}px;height:${d}px;color:${o.c || '#cfcfd3'}"></span>`;
    html += `<button class="wbtn" data-a="opts" title="Réglages">${inner}</button>`;
  }
  html += `<span class="div"></span><button class="ibtn" data-a="tbcol" title="Ranger les outils">${ic('chevron-down')}</button>`;
  tb.innerHTML = html;
}
function toolOpts() {
  const t = E.tool, o = tools[t]; if (!o) return;
  const range = {pen: [1, 24], hl: [8, 60], eraser: [6, 90], shape: [1, 20], text: [10, 72]}[t];
  const key = t === 'text' ? 's' : 'w';
  const pal = t === 'hl' ? HL_COLORS : PEN_COLORS;
  const name = {pen: 'Stylo', hl: 'Surligneur', eraser: 'Gomme', shape: 'Formes', text: 'Texte'}[t];
  const el = h(`<div class="dlg"><h3>${name}</h3>
    <div class="lbl"><span>${t === 'text' ? 'Taille du texte' : 'Épaisseur'}</span><span class="val">${o[key]}</span></div>
    <input type="range" min="${range[0]}" max="${range[1]}" step="1" value="${o[key]}">
    ${o.c ? `<div class="lbl"><span>Couleur</span></div><div class="colors">${pal.map(c => `<button class="cdot ${o.c === c ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}<label class="cdot cpick"><input type="color" value="${o.c}"></label></div>` : ''}
  </div>`);
  const rg = el.querySelector('input[type=range]');
  rg.oninput = () => { o[key] = +rg.value; el.querySelector('.val').textContent = rg.value; saveTools(); renderToolbar(); };
  el.onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (c) { o.c = c; el.querySelectorAll('.cdot').forEach(x => x.classList.toggle('on', x.dataset.c === c)); saveTools(); renderToolbar(); } };
  const cp = el.querySelector('input[type=color]'); if (cp) cp.oninput = () => { o.c = cp.value; saveTools(); renderToolbar(); };
  Modal.open(el, {sheet: true});
}
function buildPages() {
  E.io?.disconnect();
  const box = $('#pages'); box.innerHTML = ''; E.pages = []; E.visible.clear();
  E.doc.pages.forEach((data, i) => {
    const el = h(`<div class="page" data-i="${i}"><canvas class="bg"></canvas><div class="layer"></div><canvas class="ink"></canvas><canvas class="live"></canvas><div class="pno">${i + 1}${E.doc.pages.length > 1 ? ' / ' + E.doc.pages.length : ''}</div></div>`);
    const sz = E.sizes[i] || {w: PW, h: PH};
    const p = {i, el, data, w: sz.w, h: sz.h, bg: el.querySelector('.bg'), ink: el.querySelector('.ink'), live: el.querySelector('.live'), layer: el.querySelector('.layer'), sc: 0, rK: 0};
    el.style.background = E.kind === 'note' ? PAPER[E.doc.paper || 'light'].bg : '#fff';
    el.querySelector('.pno').style.color = E.kind === 'note' ? PAPER[E.doc.paper || 'light'].pno : 'rgba(0,0,0,.3)';
    box.appendChild(el); E.pages.push(p); buildLayer(p);
  });
  applyK();
  const sc = $('#scroller');
  E.io = new IntersectionObserver(ents => {
    for (const en of ents) {
      const i = +en.target.dataset.i;
      if (en.isIntersecting) E.visible.add(i);
      else { E.visible.delete(i); const p = E.pages[i]; if (p && E.kind === 'pdf' && E.pages.length > 6 && p.sc) { p.task?.cancel(); [p.bg, p.ink, p.live].forEach(c => { c.width = 0; c.height = 0; }); p.sc = 0; p.rK = 0; } }
    }
    scheduleRender(30);
  }, {root: sc, rootMargin: '700px 0px'});
  E.pages.forEach(p => E.io.observe(p.el));
}
const fitW = () => Math.min($('#scroller').clientWidth - 32, 1000);
function applyK() {
  E.K = fitW() / PW * E.zoom;
  for (const p of E.pages) { p.el.style.width = p.w * E.K + 'px'; p.el.style.height = p.h * E.K + 'px'; layoutLayer(p); }
}
function scheduleRender(ms = 160) { clearTimeout(E.rt); E.rt = setTimeout(renderVisible, ms); }
async function renderVisible() {
  if (!E) return; if (E.rendering) { E.again = true; return; }
  E.rendering = true;
  for (const i of [...E.visible].sort((a, b) => a - b)) { const p = E.pages[i]; if (p && p.rK !== E.K) { try { await renderPage(p); } catch (e) { console.warn(e); } } if (!E) return; }
  E.rendering = false; if (E.again) { E.again = false; renderVisible(); }
}
async function renderPage(p) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  let sc = E.K * dpr; const maxPx = 4800; if (p.w * sc > maxPx) sc = maxPx / p.w; if (p.h * sc > maxPx * 1.5) sc = maxPx * 1.5 / p.h;
  const W = Math.round(p.w * sc), H = Math.round(p.h * sc);
  p.task?.cancel();
  const K = E.K;
  if (E.kind === 'pdf') {
    // rendu hors écran pour éviter le flash
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const octx = off.getContext('2d'); octx.fillStyle = '#fff'; octx.fillRect(0, 0, W, H);
    const pg = await E.pdf.getPage(p.i + 1);
    p.task = pg.render({canvasContext: octx, viewport: pg.getViewport({scale: E.u * sc})});
    try { await p.task.promise; } catch { return; }
    if (!E || E.K !== K) return;
    p.bg.width = W; p.bg.height = H; p.bg.getContext('2d').drawImage(off, 0, 0);
  } else {
    p.bg.width = W; p.bg.height = H;
    const ctx = p.bg.getContext('2d'); ctx.setTransform(sc, 0, 0, sc, 0, 0); drawTemplate(ctx, p.data.bg, p.w, p.h, PAPER[E.doc.paper || 'light']);
  }
  p.ink.width = W; p.ink.height = H; p.live.width = W; p.live.height = H;
  p.sc = sc; p.rK = K; drawInk(p); if (E.sel && E.sel.p === p) drawSel();
}
function drawInk(p, excl) {
  const c = p.ink, ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
  if (!p.sc) return; ctx.setTransform(p.sc, 0, 0, p.sc, 0, 0);
  for (const s of p.data.strokes) if (s.t === 'hl' && !(excl && excl.has(s))) drawStroke(ctx, s);
  for (const s of p.data.strokes) if (s.t !== 'hl' && !(excl && excl.has(s))) drawStroke(ctx, s);
}
function liveCtx(p) { const ctx = p.live.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, p.live.width, p.live.height); ctx.setTransform(p.sc, 0, 0, p.sc, 0, 0); return ctx; }
function clearLive(p) { if (p) { const ctx = p.live.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, p.live.width, p.live.height); } }

/* ---- calque texte & images ---- */
function buildLayer(p) {
  p.layer.innerHTML = '';
  for (const im of p.data.imgs || []) p.layer.appendChild(mkImg(p, im));
  for (const t of p.data.texts || []) p.layer.appendChild(mkText(p, t));
  layoutLayer(p);
}
function layoutLayer(p) {
  const K = E.K;
  for (const el of p.layer.children) {
    const o = el._o; el.style.left = o.x * K + 'px'; el.style.top = o.y * K + 'px'; el.style.width = o.w * K + 'px';
    if (el._t === 'text') el.style.fontSize = o.s * K + 'px'; else el.style.height = o.h * K + 'px';
  }
}
function dragHandle(node, p, onStart, onMove) {
  node.addEventListener('pointerdown', e => {
    e.stopPropagation(); e.preventDefault(); node.setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY; onStart && onStart();
    const mv = ev => { onMove((ev.clientX - sx) / E.K, (ev.clientY - sy) / E.K); layoutLayer(p); };
    const up = () => { node.removeEventListener('pointermove', mv); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); save(); };
    node.addEventListener('pointermove', mv); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
  });
}
function mkText(p, t) {
  const el = h(`<div class="tbox"><div class="tx" contenteditable="true" spellcheck="false"></div><div class="tgrip">${ic('hand')}</div><div class="tres"></div></div>`);
  el._o = t; el._t = 'text';
  const tx = el.querySelector('.tx'); tx.innerText = t.text; tx.style.color = t.c;
  tx.onfocus = () => { pushUndo(p); el.classList.add('on'); };
  tx.oninput = () => { t.text = tx.innerText.replace(/\n$/, ''); save(); };
  tx.onblur = () => { el.classList.remove('on'); if (!t.text.trim()) { p.data.texts = p.data.texts.filter(x => x !== t); el.remove(); save(); } };
  let o0;
  dragHandle(el.querySelector('.tgrip'), p, () => { o0 = {x: t.x, y: t.y}; }, (dx, dy) => { t.x = o0.x + dx; t.y = o0.y + dy; });
  dragHandle(el.querySelector('.tres'), p, () => { o0 = {w: t.w}; }, dx => { t.w = Math.max(40, o0.w + dx); });
  return el;
}
async function imgUrl(id) { if (E.urls.has(id)) return E.urls.get(id); const b = await DB.get('blobs', id); const u = b ? URL.createObjectURL(b) : ''; E.urls.set(id, u); return u; }
function mkImg(p, im) {
  const el = h(`<div class="imgbox"><img draggable="false"><button class="idel">${ic('x')}</button><div class="ires"></div></div>`);
  el._o = im; el._t = 'img';
  imgUrl(im.blob).then(u => el.querySelector('img').src = u);
  let o0;
  dragHandle(el, p, () => { pushUndo(p); o0 = {x: im.x, y: im.y}; }, (dx, dy) => { im.x = o0.x + dx; im.y = o0.y + dy; });
  dragHandle(el.querySelector('.ires'), p, () => { pushUndo(p); o0 = {w: im.w, r: im.h / im.w}; }, dx => { im.w = Math.max(30, o0.w + dx); im.h = im.w * o0.r; });
  el.querySelector('.idel').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); pushUndo(p); p.data.imgs = p.data.imgs.filter(x => x !== im); el.remove(); save(); });
  return el;
}
function pickImage() { return new Promise(res => { const inp = $('#imgIn'); inp.value = ''; inp.onchange = () => res(inp.files[0] || null); inp.click(); }); }
async function placeImage(p, pt) {
  const f = await pickImage(); if (!f || !E) return;
  let blob = f, bw, bh;
  try {
    const b = await createImageBitmap(f); bw = b.width; bh = b.height;
    const m = Math.max(bw, bh); if (m > 2200 || f.size > 1.5e6) { const s = Math.min(1, 2200 / m); const c = document.createElement('canvas'); c.width = bw * s; c.height = bh * s; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)); }
  } catch { return toast('Image illisible'); }
  const id = uid(); await DB.put('blobs', blob, id);
  const w = Math.min(380, p.w * .6), hh = w * bh / bw;
  pushUndo(p);
  const im = {blob: id, x: clamp(pt.x - w / 2, 0, p.w - w), y: clamp(pt.y - hh / 2, 0, Math.max(0, p.h - hh)), w, h: hh};
  (p.data.imgs = p.data.imgs || []).push(im); p.layer.prepend(mkImg(p, im)); layoutLayer(p); save();
  setTool('lasso');
}
function createText(p, pt) {
  const o = tools.text;
  const t = {x: pt.x - 4, y: pt.y - o.s * .75, w: Math.max(120, Math.min(420, p.w - pt.x - 16)), s: o.s, c: o.c, text: ''};
  p.data.texts.push(t); const el = mkText(p, t); p.layer.appendChild(el); layoutLayer(p);
  el.querySelector('.tx').focus();
}

/* ---- annuler / rétablir ---- */
const snap = p => structuredClone({bg: p.data.bg, strokes: p.data.strokes, texts: p.data.texts, imgs: p.data.imgs || []});
function pushUndo(p) { E.undo.push({i: p.i, d: snap(p)}); if (E.undo.length > 100) E.undo.shift(); E.redo = []; updUndo(); }
function updUndo() { const u = $('[data-a=undo]'), r = $('[data-a=redo]'); if (u) u.disabled = !E.undo.length; if (r) r.disabled = !E.redo.length; }
function restore(from, to) {
  const x = from.pop(); if (!x) return; const p = E.pages[x.i]; if (!p) return;
  to.push({i: x.i, d: snap(p)}); const bgChanged = p.data.bg !== x.d.bg; Object.assign(p.data, x.d);
  clearSel(); buildLayer(p); drawInk(p); if (bgChanged) { p.rK = 0; scheduleRender(0); } save(); updUndo();
}
const undo = () => { document.activeElement?.blur?.(); restore(E.undo, E.redo); };
const redo = () => restore(E.redo, E.undo);

/* ---- sauvegarde ---- */
function save() { if (!E) return; E.dirty = true; clearTimeout(E.st); E.st = setTimeout(flush, 700); }
async function flush() {
  if (!E || !E.dirty) return; E.dirty = false; clearTimeout(E.st);
  try { await DB.put('docs', E.doc, E.it.id); E.it.updated = Date.now(); await saveItem(E.it); } catch (e) { toast('Erreur de sauvegarde'); console.error(e); }
}

/* ---- gestes ---- */
const G = {ptrs: new Map(), mode: null, d: null, penDown: false, inertia: 0};
function toPage(e, p) { const r = p.el.getBoundingClientRect(); return {x: (e.clientX - r.left) / E.K, y: (e.clientY - r.top) / E.K}; }
const pressure = e => e.pointerType === 'pen' ? (e.pressure || .5) : .5;
function onDown(e) {
  if (Modal.stack.length) return;
  if (e.target.closest('.tbox,.imgbox')) return;
  const isTouch = e.pointerType === 'touch';
  if (isTouch && G.penDown) return; // anti-paume
  if (document.activeElement && document.activeElement.classList?.contains('tx') && E.tool !== 'text') document.activeElement.blur();
  G.ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY, type: e.pointerType});
  try { $('#scroller').setPointerCapture(e.pointerId); } catch {}
  cancelAnimationFrame(G.inertia);
  if (isTouch && G.ptrs.size >= 2) { if (G.mode && G.mode !== 'pan' && G.mode !== 'pinch') cancelDraw(); startPinch(); return; }
  const wantsDraw = e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0) || (isTouch && !stylusOnly);
  const pageEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('.page');
  if (E.tool === 'hand' || !wantsDraw || !pageEl) return startPan(e);
  if (e.pointerType === 'pen') G.penDown = true;
  startTool(e, E.pages[+pageEl.dataset.i]);
}
function startPan(e) { G.mode = 'pan'; G.d = {x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0, id: e.pointerId}; }
function startPinch() {
  const [a, b] = [...G.ptrs.values()];
  G.mode = 'pinch'; G.d = {d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: E.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2};
}
function cancelDraw() { if (G.d?.p) { clearLive(G.d.p); if (G.mode === 'selmove') drawInk(G.d.p); } G.mode = null; G.d = null; }
function startTool(e, p) {
  if (!p.sc) { p.rK = 0; renderPage(p); }
  const pt = toPage(e, p);
  let tool = E.tool;
  if (e.pointerType === 'pen' && (e.buttons & 32 || e.buttons & 2)) tool = 'eraser'; // bouton du stylet = gomme
  const id = e.pointerId;
  if (tool === 'pen' || tool === 'hl') {
    const o = tools[tool]; G.mode = 'draw';
    G.d = {p, id, s: {t: tool, c: o.c, w: o.w, pr: e.pointerType === 'pen', p: [r2(pt.x), r2(pt.y), r2(pressure(e))]}};
    drawLive();
  } else if (tool === 'eraser') { G.mode = 'erase'; G.d = {p, id, pushed: false}; eraseAt(p, pt); }
  else if (tool === 'shape') { const o = tools.shape; G.mode = 'shape'; G.d = {p, id, s: {t: 'shape', k: o.k, c: o.c, w: o.w, x1: r2(pt.x), y1: r2(pt.y), x2: r2(pt.x), y2: r2(pt.y)}}; }
  else if (tool === 'lasso') {
    if (E.sel && E.sel.p === p && inBox(pt, E.sel.box)) { G.mode = 'selmove'; G.d = {p, id, sx: pt.x, sy: pt.y, dx: 0, dy: 0}; drawInk(p, E.sel.strokes); drawSelLive(0, 0); }
    else { clearSel(); G.mode = 'lasso'; G.d = {p, id, poly: [pt.x, pt.y]}; }
  } else if (tool === 'text') { G.mode = 'tap'; G.d = {p, id, pt, kind: 'text', x: e.clientX, y: e.clientY}; }
  else if (tool === 'image') { G.mode = 'tap'; G.d = {p, id, pt, kind: 'image', x: e.clientX, y: e.clientY}; }
}
function onMove(e) {
  const P = G.ptrs.get(e.pointerId); if (!P) return;
  P.x = e.clientX; P.y = e.clientY;
  if (!G.mode) return;
  const sc = $('#scroller');
  if (G.mode === 'pinch') {
    const v = [...G.ptrs.values()]; if (v.length < 2) return;
    const [a, b] = v, d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    sc.scrollLeft -= mx - G.d.mx; sc.scrollTop -= my - G.d.my; G.d.mx = mx; G.d.my = my;
    zoomAt(G.d.z0 * d / G.d.d0, mx, my); return;
  }
  if (G.mode === 'pan') {
    if (e.pointerId !== G.d.id) return;
    const now = performance.now(), dt = Math.max(1, now - G.d.t), dx = e.clientX - G.d.x, dy = e.clientY - G.d.y;
    sc.scrollLeft -= dx; sc.scrollTop -= dy;
    G.d.vx = .8 * (dx / dt) + .2 * G.d.vx; G.d.vy = .8 * (dy / dt) + .2 * G.d.vy; G.d.x = e.clientX; G.d.y = e.clientY; G.d.t = now; return;
  }
  if (e.pointerId !== G.d.id) return;
  const p = G.d.p, evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  if (G.mode === 'draw') {
    const a = G.d.s.p, min = .5 / E.K;
    for (const ev of evs.length ? evs : [e]) { const pt = toPage(ev, p); const lx = a[a.length - 3], ly = a[a.length - 2]; if (Math.hypot(pt.x - lx, pt.y - ly) < min) continue; a.push(r2(pt.x), r2(pt.y), r2(pressure(ev))); }
    drawLive();
  } else if (G.mode === 'erase') { for (const ev of evs.length ? evs : [e]) eraseAt(p, toPage(ev, p)); }
  else if (G.mode === 'shape') {
    const pt = toPage(e, p), s = G.d.s; s.x2 = r2(pt.x); s.y2 = r2(pt.y);
    if (e.shiftKey && (s.k === 'rect' || s.k === 'ellipse')) { const m = Math.max(Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1)); s.x2 = s.x1 + Math.sign(s.x2 - s.x1) * m; s.y2 = s.y1 + Math.sign(s.y2 - s.y1) * m; }
    const ctx = liveCtx(p); drawStroke(ctx, s);
  } else if (G.mode === 'lasso') {
    const pt = toPage(e, p); G.d.poly.push(pt.x, pt.y);
    const ctx = liveCtx(p), q = G.d.poly; ctx.beginPath(); ctx.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) ctx.lineTo(q[i], q[i + 1]);
    ctx.closePath(); ctx.fillStyle = 'rgba(91,124,250,.07)'; ctx.fill(); ctx.setLineDash([6, 5]); ctx.strokeStyle = '#5b7cfa'; ctx.lineWidth = 1.5 / E.K; ctx.stroke();
  } else if (G.mode === 'selmove') {
    const pt = toPage(e, p); G.d.dx = pt.x - G.d.sx; G.d.dy = pt.y - G.d.sy; drawSelLive(G.d.dx, G.d.dy);
  }
}
function onUp(e) {
  if (e.pointerType === 'pen') G.penDown = false;
  if (!G.ptrs.has(e.pointerId)) return;
  G.ptrs.delete(e.pointerId);
  const sc = $('#scroller');
  if (G.mode === 'pinch') { if (G.ptrs.size < 2) { G.mode = null; G.d = null; scheduleRender(); } return; }
  if (G.mode === 'pan') {
    if (e.pointerId !== G.d.id) return;
    let {vx, vy} = G.d; G.mode = null; G.d = null;
    if (performance.now() - (G.lastMoveT || 0) > 0 && Math.hypot(vx, vy) > .15) {
      let last = performance.now();
      const step = now => { const dt = now - last; last = now; sc.scrollLeft -= vx * dt; sc.scrollTop -= vy * dt; const f = Math.pow(.94, dt / 16); vx *= f; vy *= f; if (Math.hypot(vx, vy) > .02) G.inertia = requestAnimationFrame(step); };
      G.inertia = requestAnimationFrame(step);
    }
    return;
  }
  if (!G.mode || e.pointerId !== G.d.id) return;
  const p = G.d.p, mode = G.mode, d = G.d; G.mode = null; G.d = null;
  if (mode === 'draw') { pushUndo(p); p.data.strokes.push(d.s); clearLive(p); drawInk(p); save(); }
  else if (mode === 'erase') { clearLive(p); if (d.pushed) save(); }
  else if (mode === 'shape') { clearLive(p); const s = d.s; if (Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 3) { pushUndo(p); p.data.strokes.push(s); drawInk(p); save(); } }
  else if (mode === 'lasso') finishLasso(p, d.poly);
  else if (mode === 'selmove') {
    const {dx, dy} = d;
    if (Math.abs(dx) + Math.abs(dy) > .5) {
      pushUndo(p);
      E.sel.strokes.forEach(s => moveStroke(s, dx, dy));
      E.sel.objs.forEach(o => { o.x += dx; o.y += dy; });
      const b = E.sel.box; b.x1 += dx; b.x2 += dx; b.y1 += dy; b.y2 += dy; save();
    }
    p.layer.querySelectorAll('.tbox,.imgbox').forEach(el => el.style.transform = '');
    layoutLayer(p); drawInk(p); drawSel();
  } else if (mode === 'tap') {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
    if (d.kind === 'text') createText(p, d.pt); else placeImage(p, d.pt);
  }
}
function zoomAt(z, cx, cy) {
  z = clamp(z, .4, 5); if (Math.abs(z - E.zoom) < 1e-4) return;
  const sc = $('#scroller'), r = sc.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
  const oldK = E.K, ccx = sc.scrollLeft + px, ccy = sc.scrollTop + py;
  E.zoom = z; applyK(); const ratio = E.K / oldK;
  sc.scrollLeft = ccx * ratio - px; sc.scrollTop = ccy * ratio - py;
  const zi = $('.zoom-ind'); zi.textContent = Math.round(z * 100) + ' %'; zi.classList.add('show'); clearTimeout(zi._t); zi._t = setTimeout(() => zi.classList.remove('show'), 900);
}
function drawLive() {
  const {p, s} = G.d; const ctx = liveCtx(p); drawStroke(ctx, s, true);
}
function eraseAt(p, pt) {
  const r = tools.eraser.w / 2, arr = p.data.strokes; let hit = false;
  for (let i = arr.length - 1; i >= 0; i--) if (hitStroke(arr[i], pt.x, pt.y, r)) { if (!G.d.pushed) { pushUndo(p); G.d.pushed = true; } arr.splice(i, 1); hit = true; }
  if (hit) drawInk(p);
  const ctx = liveCtx(p); ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, 6.283); ctx.fillStyle = 'rgba(128,128,128,.15)'; ctx.fill(); ctx.strokeStyle = 'rgba(110,110,120,.8)'; ctx.lineWidth = 1 / E.K; ctx.stroke();
}

/* ---- sélection lasso ---- */
const inBox = (pt, b) => pt.x >= b.x1 - 10 && pt.x <= b.x2 + 10 && pt.y >= b.y1 - 10 && pt.y <= b.y2 + 10;
function objH(p, o) { if (o.h) return o.h; const el = [...p.layer.children].find(x => x._o === o); return el ? el.offsetHeight / E.K : o.s * 1.5; }
function finishLasso(p, poly) {
  clearLive(p);
  if (poly.length < 8) return;
  const strokes = new Set(), objs = [];
  for (const s of p.data.strokes) { const q = strokePts(s); let n = 0, k = 0; for (let i = 0; i < q.length; i += 2) { n++; if (pip(q[i], q[i + 1], poly)) k++; } if (n && k / n > .5) strokes.add(s); }
  for (const o of [...(p.data.imgs || []), ...p.data.texts]) { const cx = o.x + o.w / 2, cy = o.y + objH(p, o) / 2; if (pip(cx, cy, poly)) objs.push(o); }
  if (!strokes.size && !objs.length) return;
  E.sel = {p, strokes, objs, box: null}; computeBox(); drawSel(); $('.selbar').classList.remove('hidden');
}
function computeBox() {
  const {p, strokes, objs} = E.sel; let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  for (const s of strokes) { const q = strokePts(s), w = (s.w || 2) / 2; for (let i = 0; i < q.length; i += 2) { x1 = Math.min(x1, q[i] - w); x2 = Math.max(x2, q[i] + w); y1 = Math.min(y1, q[i + 1] - w); y2 = Math.max(y2, q[i + 1] + w); } }
  for (const o of objs) { x1 = Math.min(x1, o.x); y1 = Math.min(y1, o.y); x2 = Math.max(x2, o.x + o.w); y2 = Math.max(y2, o.y + objH(p, o)); }
  E.sel.box = {x1, y1, x2, y2};
}
function drawBox(ctx, b, dx, dy) {
  ctx.save(); ctx.setLineDash([7, 5]); ctx.strokeStyle = '#5b7cfa'; ctx.lineWidth = 1.6 / E.K; ctx.fillStyle = 'rgba(91,124,250,.06)';
  ctx.beginPath(); ctx.rect(b.x1 - 8 + dx, b.y1 - 8 + dy, b.x2 - b.x1 + 16, b.y2 - b.y1 + 16); ctx.fill(); ctx.stroke(); ctx.restore();
}
function drawSel() { if (!E.sel) return; const ctx = liveCtx(E.sel.p); drawBox(ctx, E.sel.box, 0, 0); }
function drawSelLive(dx, dy) {
  const {p, strokes, objs, box} = E.sel; const ctx = liveCtx(p);
  ctx.save(); ctx.translate(dx, dy); for (const s of strokes) drawStroke(ctx, s); ctx.restore(); drawBox(ctx, box, dx, dy);
  p.layer.querySelectorAll('.tbox,.imgbox').forEach(el => { if (objs.includes(el._o)) el.style.transform = `translate(${dx * E.K}px,${dy * E.K}px)`; });
}
function clearSel() { if (!E || !E.sel) return; clearLive(E.sel.p); E.sel = null; $('.selbar')?.classList.add('hidden'); }
function selAction(a) {
  if (!E.sel) return; const {p} = E.sel; pushUndo(p);
  if (a === 'del') {
    p.data.strokes = p.data.strokes.filter(s => !E.sel.strokes.has(s));
    p.data.texts = p.data.texts.filter(o => !E.sel.objs.includes(o)); p.data.imgs = (p.data.imgs || []).filter(o => !E.sel.objs.includes(o));
    clearSel(); buildLayer(p); drawInk(p); save(); return;
  }
  if (a === 'color') {
    E.sel.strokes.forEach(s => { if (s.t !== 'hl') { s.c = tools.pen.c; } });
    E.sel.objs.forEach(o => { if (o.text !== undefined) o.c = tools.pen.c; });
    buildLayer(p); drawInk(p); drawSel(); save(); toast('Couleur du stylo appliquée'); return;
  }
  if (a === 'dup') {
    const ns = new Set(), no = [];
    E.sel.strokes.forEach(s => { const c = structuredClone(s); moveStroke(c, 24, 24); p.data.strokes.push(c); ns.add(c); });
    E.sel.objs.forEach(o => { const c = {...o, x: o.x + 24, y: o.y + 24}; (o.text !== undefined ? p.data.texts : p.data.imgs).push(c); no.push(c); });
    E.sel.strokes = ns; E.sel.objs = no; computeBox(); buildLayer(p); drawInk(p); drawSel(); save();
  }
}

/* ---- pages & menu ---- */
function curPage() {
  const sc = $('#scroller'), r = sc.getBoundingClientRect(), mid = r.top + r.height / 2; let best = 0, bd = 1e9;
  E.pages.forEach((p, i) => { const q = p.el.getBoundingClientRect(); const d = mid < q.top ? q.top - mid : mid > q.bottom ? mid - q.bottom : 0; if (d < bd) { bd = d; best = i; } });
  return best;
}
function scrollToPage(i) { const p = E.pages[i]; if (!p) return; const sc = $('#scroller'); sc.scrollTop = p.el.offsetTop - 130; }
function addPage(at) {
  if (E.kind !== 'note') return;
  const i = at ?? curPage(); const bg = E.doc.pages[i]?.bg || 'seyes';
  E.doc.pages.splice(i + 1, 0, newNotePage(bg)); E.sizes.splice(i + 1, 0, {w: PW, h: PH});
  E.undo = []; E.redo = []; updUndo(); clearSel(); buildPages(); save(); scrollToPage(i + 1); toast(`Page ${i + 2} ajoutée`);
}
async function delPage() {
  if (E.doc.pages.length <= 1) return toast('Impossible : c\'est la seule page');
  const i = curPage(); if (!await confirmDlg(`Supprimer la page ${i + 1} ?`, 'Son contenu sera perdu.', 'Supprimer')) return;
  for (const im of E.doc.pages[i].imgs || []) DB.del('blobs', im.blob);
  E.doc.pages.splice(i, 1); E.sizes.splice(i, 1); E.undo = []; E.redo = []; updUndo(); clearSel(); buildPages(); save(); scrollToPage(Math.max(0, i - 1));
}
function templatePicker() {
  const i = curPage(); let all = false; const pp = PAPER[E.doc.paper || 'light'];
  const el = h(`<div class="dlg"><h3>Modèle de page</h3>
    <div class="seg"><button class="on" data-m="one">Cette page (${i + 1})</button><button data-m="all">Toutes les pages</button></div>
    <div class="tpl">${TEMPLATES.map(([k, l]) => `<button data-t="${k}" class="${E.doc.pages[i].bg === k ? 'on' : ''}"><canvas width="144" height="200"></canvas>${l}</button>`).join('')}</div>
    <div class="lbl"><span>Papier</span></div>
    <div class="seg"><button data-p="light" class="${(E.doc.paper || 'light') === 'light' ? 'on' : ''}">Clair</button><button data-p="dark" class="${E.doc.paper === 'dark' ? 'on' : ''}">Sombre</button></div>
  </div>`);
  el.querySelectorAll('.tpl canvas').forEach((c, k) => { const ctx = c.getContext('2d'); const s = 144 / PW; ctx.scale(s, s); drawTemplate(ctx, TEMPLATES[k][0], PW, PH, pp); });
  el.onclick = e => {
    const m = e.target.closest('[data-m]'); if (m) { all = m.dataset.m === 'all'; el.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === m)); return; }
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t) { if (all) { E.doc.pages.forEach(pg => pg.bg = t); E.undo = []; E.redo = []; updUndo(); } else { pushUndo(E.pages[i]); E.doc.pages[i].bg = t; } LS.set('tpl', t); E.pages.forEach(p => p.rK = 0); scheduleRender(0); save(); Modal.close(); return; }
    const pa = e.target.closest('[data-p]')?.dataset.p;
    if (pa) {
      E.doc.paper = pa; LS.set('paper', pa);
      const dflt = pa === 'dark' ? '#ececee' : '#1f2023'; if (['#1f2023', '#ececee'].includes(tools.pen.c)) { tools.pen.c = dflt; tools.text.c = dflt; saveTools(); renderToolbar(); }
      buildPages(); scheduleRender(0); save(); Modal.close();
    }
  };
  Modal.open(el, {sheet: true});
}
function editorMenu() {
  const note = E.kind === 'note';
  menuSheet(E.it.name, [
    {icon: 'pencil', label: 'Stylet uniquement (le doigt fait défiler)', toggle: stylusOnly, fn: v => { stylusOnly = v; LS.set('stylusOnly', v); }},
    note ? {icon: 'layout-grid', label: 'Modèle de page & papier', fn: templatePicker} : null,
    note ? {icon: 'file-plus', label: 'Ajouter une page après celle-ci', fn: () => addPage()} : null,
    note ? {icon: 'trash-2', label: 'Supprimer cette page', fn: delPage} : null,
    {icon: 'zoom-in', label: 'Réinitialiser le zoom', fn: () => { const sc = $('#scroller'), r = sc.getBoundingClientRect(); zoomAt(1, r.left + r.width / 2, r.top + r.height / 2); scheduleRender(0); }},
    {icon: 'send', label: 'Envoyer en PDF', fn: exportPDF},
    {icon: 'printer', label: 'Imprimer', fn: async () => { await flush(); doExport(E.it, 'print'); }},
    {icon: 'download', label: 'Télécharger en PDF', fn: async () => { await flush(); doExport(E.it, 'save'); }},
    !note ? {icon: 'palette', label: 'Fond noir (mode sombre)', toggle: pdfDark(), fn: v => { LS.set('pdfDark', v); renderToolbar(); }} : null,
    !note ? {icon: 'share-2', label: 'Ouvrir l\'original avec…', fn: async () => output(await DB.get('blobs', E.it.id), E.it.name, E.it.mime, 'view')} : null,
  ]);
}
async function paintPage(E, i, sc, extras = true) {
  const p = E.pages[i], c = document.createElement('canvas'); c.width = Math.round(p.w * sc); c.height = Math.round(p.h * sc);
  const ctx = c.getContext('2d');
  if (E.kind === 'note') { ctx.setTransform(sc, 0, 0, sc, 0, 0); drawTemplate(ctx, p.data.bg, p.w, p.h, PAPER[E.doc.paper || 'light']); }
  else { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); const pg = await E.pdf.getPage(i + 1); await pg.render({canvasContext: ctx, viewport: pg.getViewport({scale: E.u * sc})}).promise; }
  ctx.setTransform(sc, 0, 0, sc, 0, 0);
  if (extras) for (const im of p.data.imgs || []) { try { const b = await createImageBitmap(await DB.get('blobs', im.blob)); ctx.drawImage(b, im.x, im.y, im.w, im.h); } catch {} }
  if (extras) for (const t of p.data.texts) drawTextBox(ctx, t);
  for (const s of p.data.strokes) if (s.t === 'hl') drawStroke(ctx, s);
  for (const s of p.data.strokes) if (s.t !== 'hl') drawStroke(ctx, s);
  return c;
}
function drawTextBox(ctx, t) {
  ctx.fillStyle = t.c; ctx.font = `${t.s}px Inter, sans-serif`; ctx.textBaseline = 'top';
  const lh = t.s * 1.35, px = t.s * .25, maxW = t.w - px * 2; let y = t.y + t.s * .15 + (lh - t.s) / 2;
  for (const para of t.text.split('\n')) {
    let line = '';
    for (const w of para.split(/(\s+)/)) { const test = line + w; if (ctx.measureText(test).width > maxW && line.trim()) { ctx.fillText(line, t.x + px, y); y += lh; line = w.trimStart(); } else line = test; }
    ctx.fillText(line, t.x + px, y); y += lh;
  }
}
async function inkPdfBlob(E) {
  const {jsPDF} = window.jspdf; let pdf;
  for (let i = 0; i < E.pages.length; i++) {
    const p = E.pages[i], c = await paintPage(E, i, 2), W = p.w * .75, H = p.h * .75, o = W > H ? 'l' : 'p';
    if (!pdf) pdf = new jsPDF({orientation: o, unit: 'pt', format: [W, H], compress: true}); else pdf.addPage([W, H], o);
    pdf.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, W, H);
  }
  return pdf.output('blob');
}
async function exportPDF() { await flush(); doExport(E.it, 'send'); }
async function closeInk() {
  if (!E) return; document.activeElement?.blur?.(); await new Promise(r => setTimeout(r, 0));
  await flush();
  if (E.kind === 'note') { try { const c = await paintPage(E, 0, 300 / PW, false); E.it.thumb = c.toDataURL('image/jpeg', .75); await saveItem(E.it); } catch {} }
  E.io?.disconnect(); E.pdf?.destroy(); E.urls.forEach(u => u && URL.revokeObjectURL(u));
  closeAI(); E = null; G.ptrs.clear(); G.mode = null;
}

/* ================= démarrage ================= */
let rzT;
window.appBack = () => {
  if (Modal.close()) return true;
  if (closeReview()) return true;
  if (AIP) { closeAI(); return true; }
  if (DP) { closeDrawPad(); return true; }
  if (BM) { hideBM(); return true; }
  if (FB) { hideFB(); getSelection().removeAllRanges(); return true; }
  if ($('#ws')) {
    if (narrow() && S.side) { toggleSide(false); return true; }
    if (E && E.sel) { clearSel(); return true; }
    goHome(); return true;
  }
  if (S.query) { S.query = ''; const si = $('#lib .search input'); if (si) { si.value = ''; si.blur(); } renderRows(); return true; }
  if (S.cwd !== ROOT) { goFolder(S.items.get(S.cwd)?.parentId || ROOT); return true; }
  return false;
};
window.appFlush = () => { flush(); rflush(); };
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,.tx,textarea,pre,[contenteditable]')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(); rflush(); } });
document.addEventListener('keydown', e => {
  if (!E || e.target.closest('input,.tx,[contenteditable]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && E.sel) selAction('del');
});
window.addEventListener('resize', () => { if (narrow() && S.side && $('#ws') && !$('#ws').classList.contains('side-open')) S.side = false; placeFB(); });

(async function boot() {
  try {
    await DB.open();
    (await DB.all('items')).forEach(i => S.items.set(i.id, i));
    navigator.storage?.persist?.();
  } catch (e) { document.body.innerHTML = '<p style="padding:30px">Erreur de stockage : ' + esc(e.message) + '</p>'; return; }
  renderLib();
  buildIndex().then(() => { if (S.query) renderRows(); });
  setTimeout(autoBackupCheck, 6000);
  setTimeout(() => checkUpdate(false), 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => checkUpdate(false), 1500); });
})();
