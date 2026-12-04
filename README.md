# Musée des Époques : le musée des réussites de l'Humanité

Projet pour la **Nuit de l'Info 2026** (20e édition). Un musée virtuel accessible des inventions et innovations de 2006 à 2046.
Le visiteur remonte le temps grâce à une roue, visite six époques, rapporte six objets et reconstitue sa mémoire pour revenir en 2026.
Les fiches de sa collection s'effacent peu à peu (floues) : il les restaure en répondant à une mini-question.

## Lancement

Le site est écrit en HTML, CSS et JavaScript vanilla (modules ES). Aucun framework.

- **Développement** : `npm install` puis `npm run dev`, puis ouvrir l'adresse affichée.
- **Version à présenter** : `npm run build` produit **un seul fichier autonome `dist/index.html`** (JavaScript, CSS, globe, texture de la Terre et polices sont intégrés). Il s'ouvre par double-clic, sans réseau.
- **Hébergement statique** (GitHub Pages, Netlify) : déposer le contenu de `dist/` (un seul fichier). Netlify : dossier de publication `dist`, commande `npm run build`. GitHub Pages : publier `dist/` (par exemple avec une action ou la branche `gh-pages`).

> Remarque : la bibliothèque `globe.gl` (et `three`) est installée avec npm, puis intégrée au fichier final par la compilation. Il n'y a donc **aucun appel à un CDN** pendant la démo. La texture de la Terre est dans `assets/earth-day.jpg`, la police dans `assets/fonts/`. Le dossier `/vendor` n'est pas utilisé : le dossier `node_modules` joue ce rôle au moment de la compilation.

## Structure du code

```
index.html            Page unique (écrans, réglages, régions aria-live)
css/style.css         Thèmes sombre / clair, contraste élevé, tailles, animations
data/epoques.json     TOUTES les données : textes, palettes, défis, objets, quiz, configuration
assets/               Texture de la Terre, polices Atkinson Hyperlegible (auto-hébergées)
js/main.js            Navigation entre écrans, hall, modales (borne, personnage, défi, récompense)
js/state.js           Données, progression, tirage de la roue, niveau d'oubli, localStorage protégé
js/a11y.js            Réglages mémorisés, annonces, modales accessibles, voix (fr-FR), sons Web Audio
js/globe.js           Globe 3D (chargé à la demande) et repli propre
js/wheel.js           Roue SVG : tirage avant l'animation, calcul d'angle exact
js/scene.js           Scène : parallaxe 3 plans, marche (clavier, clic, boutons tactiles), points d'intérêt
js/decors.js          Décors, personnages et marqueurs dessinés en SVG par code
js/games.js           Les 4 mécaniques de défi (+ ordre_final) et leur registre
js/collection.js      Ma collection (souvenirs qui s'effacent) et écran de fin
js/dom.js             Utilitaires : création d'éléments, typographie française, mélange
```

## Ajouter une époque (5 étapes)

1. Ouvrir `data/epoques.json` et copier un bloc d'époque dans `epoques` (garder l'ordre chronologique).
2. Remplir les textes : `titre`, `lieu`, `lat`/`lng`, `fait`, `borne` (3 à 4 phrases), `plus` (2 phrases), `source`, `personnage` (`nom`, `indice`, couleurs).
3. Choisir `decor` (`ville`, `salle`, `seine`, `dessalement`, `medecin`, `connectee`) et une `palette`. Pour un nouveau décor, ajouter une fonction dans `js/decors.js`.
4. Choisir le défi : `defi.type` parmi `choix`, `melodie`, `ordre`, `equilibrer`, `ordre_final`, avec ses données (voir les exemples du fichier). Compléter `objet` et `quiz` (mini-question de restauration).
5. Si l'événement est imaginé, mettre `"imagine": true` (le badge « Innovation imaginée » apparaît partout). Mettre à jour `max` de la barre de progression si besoin : il se calcule tout seul.

Aucune ligne de logique ne change. Pour un nouveau type de défi : écrire `monDefi(conteneur, donnees, onSuccess, ctx)` dans `js/games.js` (il renvoie `{ destroy, hint }`) et l'ajouter à `DEFIS`.

## Accessibilité

- Navigation 100 % clavier, focus épais toujours visible, focus piégé dans les modales puis rendu au déclencheur, `Échap` pour fermer, lien d'évitement.
- Sémantique : `header`, `nav`, `main`, `section`, `footer`, un seul `h1` visible par écran, `role="dialog"` + `aria-modal` + `aria-labelledby`, `aria-live` pour tous les retours.
- Barre de réglages permanente (repliable) : taille du texte (3 niveaux), police Atkinson Hyperlegible (dyslexie), contraste élevé, réduction des animations, sons (coupés par défaut), lecture épurée, lecture à voix haute automatique (`fr-FR`), désactivation de l'effacement visuel. Réglages mémorisés.
- `prefers-reduced-motion`, `prefers-color-scheme` respectés.
- Le globe est décoratif (`aria-hidden`) : la liste « Voyage » donne les mêmes informations. Sans WebGL ni réseau, tout fonctionne.
- Information jamais portée par la couleur seule (icônes ✔ ✖, textes, lettres et formes sur les touches de musique).
- Aucun chronomètre, aucun flash rapide (la mélodie joue une note toutes les 0,9 s).
- Les souvenirs flous restent lisibles par les lecteurs d'écran : seul l'affichage est flouté.

## Crédits et licences

- **globe.gl**, **three-globe**, **three.js** : licence MIT.
- **Texture de la Terre** : image « Blue Marble » de la NASA (domaine public), distribuée avec three-globe (MIT). Fichier : `assets/earth-day.jpg`.
- **Police Atkinson Hyperlegible** (Braille Institute) : licence SIL OFL 1.1, copie dans `assets/fonts/`.
- Décors, personnages et icônes de scène : dessinés par code, sans logo ni marque. Les objets utilisent des emojis (avec alternative texte).

## Limites connues

- Les événements de 2030, 2040 et 2046 sont **imaginés** : ils s'appuient sur des technologies réelles mais ne sont pas des faits.
- Le globe 3D demande WebGL ; sans WebGL, un message l'explique et la liste prend le relais.
- La synthèse vocale dépend des voix installées sur l'appareil.
- Le glisser-déposer du défi « ordre » fonctionne à la souris ; au tactile et au clavier, on utilise les boutons ▲ ▼.
- Le texte de la fin et les durées d'oubli (`dureeEffacementMs`) se règlent dans `data/epoques.json`.

## CHECKLIST DE TEST

- [ ] Parcours complet des 6 époques (roue ou tirage rapide), puis écran « Retour en 2026 »
- [ ] 2046 absente de la roue (🔒) tant que les 5 autres ne sont pas terminées, puis seule tirée
- [ ] Clavier seul : Tab, Maj+Tab, Entrée, Espace, flèches, Q/D dans la scène, Échap dans les modales
- [ ] Focus rendu au bouton d'origine après fermeture d'une modale
- [ ] Mobile 360 px : boutons ◀ ▶ maintenus au doigt, cibles de 44 px, pas de défilement horizontal
- [ ] Zoom 200 % et texte « A++ » : rien ne se chevauche
- [ ] Sans réseau (mode avion, fichier `dist/index.html` ouvert directement)
- [ ] Sans WebGL (désactiver l'accélération matérielle) : message + liste « Voyage » + roue
- [ ] `prefers-reduced-motion` activé : roue instantanée, scène sans animation de marche
- [ ] Lecteur d'écran (NVDA ou VoiceOver) : annonces de la roue, des notes, des bilans, des modales
- [ ] Son activé : notes audibles ; son coupé : tout reste compréhensible
- [ ] Rechargement en milieu de partie : progression conservée
- [ ] Bouton « Recommencer » (confirmation, puis retour au hall à 0 objet)
- [ ] Collection : les fiches deviennent floues (environ 2 min 30), restauration par question ou relecture, réglage « Désactiver l'effacement visuel »
- [ ] Contraste élevé et thème clair : textes lisibles
- [ ] Console : aucune erreur ni avertissement pendant un parcours complet

## SCRIPT DE DÉMO (3 minutes)

1. **0:00 : Intro (20 s).** « En 2026, on a tapé n'importe quoi dans une IA et on a vu 20 ans dans le futur. Nos souvenirs s'effacent : voici le Musée des Époques. » Cliquer sur « Entrer dans la machine ».
2. **0:20 : Hall (30 s).** Montrer le globe et ses points, la liste « Voyage » (alternative textuelle), puis la barre de réglages. Activer la police dyslexie et le texte A+ en direct. Lancer la roue : elle s'arrête sur une époque, le globe zoome. « Entrer en 2015 ».
3. **0:50 : Scène (40 s).** Marcher avec les flèches (parallaxe), lire la borne, parler au personnage, montrer le bouton 🔊. Ouvrir le défi musical : écouter, puis noter que chaque note est aussi écrite et colorée (accessibilité pour les personnes sourdes). Réussir, récupérer l'objet.
4. **1:30 : Autre défi (30 s).** « Tirage rapide » : défi d'ordre au clavier avec ▲ ▼ et retour « n éléments bien placés ». Montrer le bouton 💡 Indice.
5. **2:00 : Collection (30 s).** Ouvrir « Ma collection » : fiches qui deviennent floues (souvenirs qui s'effacent), restaurer l'une d'elles par la mini-question. Montrer que le texte reste lisible et que l'effacement se désactive.
6. **2:30 : Final (30 s).** (Préparer une partie quasi terminée avant la démo.) Défi de 2046 : reconstituer la mémoire, utiliser la Clé du Retour, écran « Retour en 2026 ». Conclure : « Le visiteur a construit le musée en le visitant. »
