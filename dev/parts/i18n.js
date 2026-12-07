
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
