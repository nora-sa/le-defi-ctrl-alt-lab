// Point d'entrée : navigation entre les écrans, hall (globe + roue), modales de la scène et récompense.
import * as Etat from './state.js';
import { h } from './dom.js';
import {
  initReglages, abonnerReglages, annoncer, ouvrirModale, fermerModale, arreterLecture,
  lire, lireSiAuto, jouerSon, getReglages
} from './a11y.js';
import * as Globe from './globe.js';
import { creerRoue } from './wheel.js';
import { monterScene } from './scene.js';
import { lancerDefi } from './games.js';
import { monterCollection, monterFin } from './collection.js';
import { monterMnema } from './mnema.js';

const $ = (id) => document.getElementById(id);
const ECRANS = ['intro', 'hall', 'scene', 'collection', 'mnema', 'fin'];
const NOM_APP = 'Musée des Époques';

let courant = null;
let nettoyage = null;
let roue = null;
let tirage = null; // époque tirée, en attente d'entrée
let tirageEnCours = false;
let minuteurIntro = null;

/* ====================== Navigation ====================== */

function titreEcran(nom, params) {
  return {
    intro: 'Bienvenue',
    hall: 'Hall du musée',
    scene: params && params.epoque ? `${params.epoque.annee} : ${params.epoque.titre}` : 'Époque',
    collection: 'Ma collection',
    mnema: 'Mnema · jumeau numérique',
    fin: 'Retour en 2026'
  }[nom];
}

function majNav() {
  if (courant === 'hall') $('nav-hall').setAttribute('aria-current', 'page');
  else $('nav-hall').removeAttribute('aria-current');
  if (courant === 'collection') $('nav-collection').setAttribute('aria-current', 'page');
  else $('nav-collection').removeAttribute('aria-current');
  if (courant === 'mnema') $('nav-mnema').setAttribute('aria-current', 'page');
  else $('nav-mnema').removeAttribute('aria-current');
  $('nav-collection').textContent = `Collection (${Etat.nbTerminees()})`;
}

/** Change d'écran : nettoie l'écran précédent (écouteurs, animations), puis monte le nouveau. */
function aller(nom, params = {}) {
  fermerModale({ restaurerFocus: false, silencieux: true });
  if (nettoyage) {
    nettoyage();
    nettoyage = null;
  }
  arreterLecture();
  if (minuteurIntro) {
    window.clearTimeout(minuteurIntro);
    minuteurIntro = null;
  }
  courant = nom;
  ECRANS.forEach((n) => { $('ecran-' + n).hidden = n !== nom; });
  const montage = {
    intro: monterIntro,
    hall: monterHall,
    scene: monterSceneEcran,
    collection: monterCollectionEcran,
    mnema: monterMnemaEcran,
    fin: monterFinEcran
  }[nom];
  nettoyage = montage(params) || null;
  document.title = `${titreEcran(nom, params)} · ${NOM_APP}`;
  majNav();
  window.scrollTo(0, 0);
  const titre = {
    intro: 'titre-intro',
    hall: 'titre-hall',
    scene: 'titre-scene',
    collection: 'titre-collection',
    mnema: 'titre-mnema',
    fin: 'titre-fin'
  }[nom];
  const el = $(titre);
  if (el) el.focus({ preventScroll: true });
}

/* ====================== 1. Intro ====================== */

function monterIntro() {
  const carte = document.querySelector('.intro-carte');
  carte.classList.remove('voyage');
  $('btn-entrer').disabled = false;
  $('btn-passer').disabled = false;
  $('intro-statut').textContent = '';
  return () => carte.classList.remove('voyage');
}

function entrerMachine() {
  $('btn-entrer').disabled = true;
  $('btn-passer').disabled = true;
  Etat.marquerIntroVue();
  if (getReglages().calme) {
    aller('hall');
    return;
  }
  document.querySelector('.intro-carte').classList.add('voyage');
  $('intro-statut').textContent = 'La machine s\'active… Accroche-toi, le voyage commence !';
  minuteurIntro = window.setTimeout(() => {
    minuteurIntro = null;
    aller('hall');
  }, 1800);
}

/* ====================== 2. Hall ====================== */

function monterHall() {
  rendreHall();
  Globe.reprendre();
  if (tirage) Globe.zoomer(tirage);
  return () => Globe.pause();
}

const LIBELLES_FRISE = {
  depart: 'Départ',
  terminee: 'Terminée',
  verrouillee: 'Verrouillée',
  'a-decouvrir': 'À découvrir'
};

function volerVersEpoque(e) {
  if (!e) return;
  if (e.lat !== undefined && e.lng !== undefined) {
    Globe.zoomer(e);
    selectionGlobe(e.annee);
  } else {
    Globe.reinitialiserVue();
    $('globe-info').textContent = `${e.annee} · ${e.lieu || 'Hall'} : ${LIBELLES_FRISE[Etat.statut(e)] || Etat.LIBELLES_STATUT[Etat.statut(e)]}`;
  }
}

function rendreListeVoyage() {
  const items = Etat.EPOQUES.map((e) => {
    const s = Etat.statut(e);
    const ici = !!(tirage && tirage.annee === e.annee);
    const revele = s === 'terminee' || s === 'depart' || ici;
    const etat = ici && s === 'a-decouvrir' ? 'Vous êtes ici' : (LIBELLES_FRISE[s] || Etat.LIBELLES_STATUT[s]);
    const accent = (e.palette && (e.palette.accent || e.palette.roue)) || '#ffc93c';
    const titreCourt = revele ? e.titre : 'À découvrir';
    const ds = { statut: s };
    if (ici) ds.ici = '1';
    return h('li', {
      class: 'frise-item',
      dataset: ds,
      style: { '--accent-epoque': accent }
    },
      h('button', {
        type: 'button',
        class: 'frise-btn',
        'aria-label': `${e.annee}, ${e.lieu || 'Hall'}, ${etat}. Afficher sur le globe.`,
        'aria-current': ici ? 'true' : undefined,
        onclick: () => volerVersEpoque(e)
      },
        h('span', { class: 'voyage-annee' }, String(e.annee)),
        h('span', { class: 'voyage-corps' },
          h('strong', {}, titreCourt),
          h('span', { class: 'voyage-lieu' }, e.lieu || '')),
        h('span', { class: 'voyage-etat' }, etat),
        e.imagine ? h('span', { class: 'badge' }, '✦ Imaginée') : null));
  });
  $('liste-voyage').replaceChildren(...items);
}

function majBoutonsRoue() {
  const reste = Etat.eligibles().length;
  const bloque = tirageEnCours || reste === 0;
  $('btn-roue').disabled = bloque;
  $('btn-rapide').disabled = bloque;
  if (reste === 0 && !tirageEnCours) $('roue-statut').textContent = 'Toutes les époques sont terminées.';
}

function rendreHall() {
  const total = Etat.JOUABLES.length;
  const n = Etat.nbTerminees();
  $('progression').textContent = `${n} / ${total} objets`;
  const barre = $('barre-progression');
  barre.max = total;
  barre.value = n;
  const final = Etat.JOUABLES.find((e) => e.final);
  $('note-final').textContent = !final ? '' : Etat.estTerminee(final.annee)
    ? 'Clé du Retour obtenue.'
    : Etat.estVerrouillee(final)
      ? `${final.annee} se débloque après les ${total - 1} autres objets.`
      : `${final.annee} est déverrouillée.`;
  rendreListeVoyage();
  roue.majSegments();
  Globe.majPoints();
  majBoutonsRoue();
  rendreArrivee();
  $('zone-revoir').hidden = !(Etat.estFini() && Etat.toutesTerminees());
}

function rendreArrivee() {
  const zone = $('arrivee');
  if (!tirage) {
    zone.hidden = true;
    zone.replaceChildren();
    return;
  }
  zone.hidden = false;
  zone.replaceChildren(
    h('h3', { text: `${tirage.annee}` }),
    h('p', {}, tirage.lieu, tirage.imagine ? h('span', { class: 'badge' }, '✦ Imaginée') : null),
    h('button', { type: 'button', id: 'btn-entrer-epoque', class: 'btn btn-prim btn-grand', onclick: () => aller('scene', { epoque: tirage }) },
      `Entrer en ${tirage.annee}`));
}

function lancerTirage(rapide) {
  if (roue.enCours() || tirageEnCours) return;
  const cible = Etat.tirer(); // le résultat est connu AVANT l'animation
  if (!cible) {
    $('roue-statut').textContent = 'Toutes les époques sont terminées.';
    return;
  }
  tirage = null;
  rendreArrivee();
  Globe.reinitialiserVue();
  tirageEnCours = true;
  majBoutonsRoue();
  $('roue-statut').textContent = rapide ? 'Tirage rapide en cours…' : 'La roue tourne…';
  roue.tourner(cible, { rapide }).then(() => {
    tirageEnCours = false;
    tirage = cible;
    $('roue-statut').textContent = `${cible.annee} · ${cible.lieu}${cible.imagine ? ' (imaginée)' : ''}`;
    jouerSon('succes');
    if (courant === 'hall') {
      Globe.zoomer(cible);
      rendreListeVoyage();
      majBoutonsRoue();
      rendreArrivee();
      const b = $('btn-entrer-epoque');
      if (b) b.focus();
    }
  });
}

function selectionGlobe(annee) {
  const e = Etat.epoqueParAnnee(annee);
  if (!e) return;
  const s = Etat.statut(e);
  const ici = tirage && tirage.annee === e.annee;
  const lib = ici && s === 'a-decouvrir' ? 'Vous êtes ici' : (LIBELLES_FRISE[s] || Etat.LIBELLES_STATUT[s]);
  $('globe-info').textContent = `${e.annee} · ${e.lieu} : ${lib}${e.imagine ? ' (imaginée)' : ''}`;
}

async function initialiserGlobe() {
  const ok = await Globe.initGlobe($('globe'), selectionGlobe);
  if (ok) {
    $('globe-message').textContent = 'Or = à découvrir · Vert = terminée · Gris = verrouillée · Violet = vous êtes ici. Même info sur la frise.';
    if (courant !== 'hall') Globe.pause();
    else Globe.majPoints();
  } else {
    $('globe').hidden = true;
    $('globe-message').textContent = 'Globe 3D indisponible. Utilise la frise et la roue.';
  }
}

/* ====================== 3. Scène et points d'intérêt ====================== */

function monterSceneEcran({ epoque }) {
  const scene = monterScene($('scene-contenu'), epoque, {
    onInteragir: (poi) => {
      if (poi === 'borne') ouvrirBorne(epoque, scene);
      else if (poi === 'perso') ouvrirPersonnage(epoque, scene);
      else ouvrirDefi(epoque, scene);
    }
  });
  annoncer(`Tu arrives en ${epoque.annee}, ${epoque.lieu}.${epoque.imagine ? ' Cette époque est une innovation imaginée.' : ''}`);
  return () => scene.destroy();
}

function pied(...boutons) {
  return h('div', { class: 'modal-pied' }, ...boutons);
}

function badgeImagine(epoque) {
  return epoque.imagine
    ? h('p', {}, h('span', { class: 'badge' }, '✦ Innovation imaginée'), ' ', h('span', { class: 'aide' }, 'Cet événement n\'a pas encore eu lieu : il s\'appuie sur une technologie réelle en développement.'))
    : null;
}

function ouvrirBorne(epoque, scene) {
  const texteLecture = `${epoque.borne} Pour aller plus loin. ${epoque.plus}`;
  const corps = h('div', { class: 'texte-modale' },
    badgeImagine(epoque),
    h('p', { class: 'lecture', text: epoque.borne }),
    h('h3', {}, 'Pour aller plus loin'),
    h('p', { text: epoque.plus }),
    h('p', { class: 'source' }, epoque.imagine ? 'Base réelle, source : ' : 'Source : ', epoque.source),
    pied(
      h('button', { type: 'button', class: 'btn btn-sec', onclick: () => lire(texteLecture) }, h('span', { 'aria-hidden': 'true', text: '🔊 ' }), 'Lire à voix haute'),
      h('button', { type: 'button', class: 'btn btn-prim', onclick: () => fermerModale() }, 'Fermer')));
  if (ouvrirModale({ titre: `Borne d'information, ${epoque.annee}`, corps, onClose: () => arreterLecture() })) {
    scene.marquerVu('borne');
    lireSiAuto(texteLecture);
  }
}

function ouvrirPersonnage(epoque, scene) {
  const p = epoque.personnage;
  const phrase = `${Etat.CONFIG.salut} ${p.indice}`;
  const corps = h('div', { class: 'texte-modale' },
    h('p', { class: 'locuteur' }, h('span', { 'aria-hidden': 'true', text: '💬 ' }), h('strong', {}, p.nom)),
    h('blockquote', { class: 'bulle' }, `« ${phrase} »`),
    pied(
      h('button', { type: 'button', class: 'btn btn-sec', onclick: () => lire(phrase) }, h('span', { 'aria-hidden': 'true', text: '🔊 ' }), 'Lire à voix haute'),
      h('button', { type: 'button', class: 'btn btn-prim', onclick: () => fermerModale() }, 'Merci, à tout à l\'heure !')));
  if (ouvrirModale({ titre: `Rencontre : ${p.nom}`, corps, onClose: () => arreterLecture() })) {
    scene.marquerVu('perso');
    lireSiAuto(phrase);
  }
}

function ouvrirDefi(epoque, scene) {
  let jeu = null;
  let reussi = false;
  let recompenseOuverte = false;
  const zone = h('div', { class: 'defi-zone' });
  const boiteIndice = h('p', { class: 'indice-boite', role: 'status', 'aria-live': 'polite' });
  const piedModale = h('div', { class: 'modal-pied' });
  const btnIndice = h('button', {
    type: 'button', class: 'btn btn-sec',
    onclick: () => {
      boiteIndice.replaceChildren(h('strong', {}, `💡 ${epoque.personnage.nom} te souffle : `), `« ${epoque.personnage.indice} »`);
      if (jeu) jeu.hint();
    }
  }, h('span', { 'aria-hidden': 'true', text: '💡 ' }), 'Indice');
  const btnFermer = h('button', { type: 'button', class: 'btn btn-sec', onclick: () => fermerModale() }, 'Fermer');
  piedModale.append(btnFermer);

  const corps = h('div', { class: 'texte-modale' },
    badgeImagine(epoque),
    zone,
    h('div', { class: 'indice-ligne' }, btnIndice, boiteIndice),
    h('p', { class: 'aide' }, 'Pas de chronomètre : prends tout ton temps.'),
    piedModale);

  const modale = ouvrirModale({
    titre: `Défi ${epoque.annee} : ${epoque.titre}`,
    corps,
    classe: 'modal-large',
    onClose: () => {
      if (jeu) jeu.destroy();
      if (reussi && !recompenseOuverte) {
        recompenseOuverte = true;
        ouvrirRecompense(epoque);
      }
    }
  });
  if (!modale) return;

  const succes = () => {
    if (reussi) return;
    reussi = true;
    Etat.terminer(epoque.annee);
    Globe.majPoints();
    majNav();
    scene.marquerVu('defi');
    const recuperer = h('button', {
      type: 'button', class: 'btn btn-prim btn-grand',
      onclick: () => {
        recompenseOuverte = true;
        fermerModale({ restaurerFocus: false, silencieux: true });
        if (jeu) jeu.destroy();
        ouvrirRecompense(epoque);
      }
    }, `Récupérer l'objet « ${epoque.objet.nom} »`);
    btnIndice.disabled = true;
    piedModale.replaceChildren(recuperer, btnFermer);
    recuperer.focus();
  };

  jeu = lancerDefi(epoque.defi.type, zone, epoque.defi, succes, { epoque, objets: Etat.objetsObtenus() });
}

/* ====================== 5. Récompense ====================== */

function ouvrirRecompense(epoque) {
  const o = epoque.objet;
  if (epoque.final) Etat.marquerFini();
  let destination = epoque.final ? 'fin' : 'hall';
  const choisir = (d) => () => {
    destination = d;
    fermerModale({ restaurerFocus: false });
  };
  const corps = h('div', { class: 'recompense texte-modale' },
    h('div', { class: 'recompense-objet' }, h('span', { class: 'objet-geant', role: 'img', 'aria-label': o.alt }, o.icone)),
    h('h3', { class: 'recompense-nom', text: o.nom }),
    h('p', { text: o.fiche }),
    h('p', { class: 'aide' }, epoque.final
      ? 'Tu as rapporté tous les objets. La Clé du Retour est prête : elle va te ramener en 2026.'
      : 'Cet objet rejoint ta collection : c\'est une nouvelle pièce de ton musée personnel.'),
    pied(
      h('button', { type: 'button', class: 'btn btn-prim btn-grand', onclick: choisir(epoque.final ? 'fin' : 'hall') }, epoque.final ? 'Utiliser la Clé du Retour' : 'Retour au hall'),
      epoque.final ? null : h('button', { type: 'button', class: 'btn btn-sec', onclick: choisir('collection') }, 'Voir ma collection')));
  const m = ouvrirModale({
    titre: `Objet obtenu : ${o.nom}`,
    corps,
    classe: 'modal-recompense',
    libelleFermer: epoque.final ? 'Fermer et retourner en 2026' : 'Fermer et retourner au hall',
    onClose: () => {
      tirage = null;
      Globe.reinitialiserVue();
      aller(destination);
    }
  });
  if (m) {
    jouerSon('succes');
    annoncer(`Objet obtenu : ${o.nom}. ${o.fiche}`);
    lireSiAuto(`Objet obtenu : ${o.nom}. ${o.fiche}`);
  }
}

/* ====================== 6 et 7. Collection et fin ====================== */

function monterCollectionEcran() {
  return monterCollection($('collection-contenu'));
}

function monterMnemaEcran() {
  return monterMnema($('mnema-contenu'));
}

function rejouer() {
  Etat.reinitialiser();
  tirage = null;
  tirageEnCours = false;
  $('roue-statut').textContent = '';
  Globe.reinitialiserVue();
  annoncer('Nouvelle partie : ta progression a été effacée.');
  aller('hall');
}

function monterFinEcran() {
  monterFin($('fin-contenu'), { onRejouer: rejouer, onCollection: () => aller('collection') });
}

function demanderRecommencer() {
  const corps = h('div', { class: 'texte-modale' },
    h('p', {}, 'Ta progression (objets, époques terminées) sera effacée. Tu repartiras du hall, au tout début du voyage.'),
    pied(
      h('button', { type: 'button', class: 'btn btn-sec', onclick: () => fermerModale() }, 'Annuler'),
      h('button', {
        type: 'button', class: 'btn btn-prim',
        onclick: () => {
          fermerModale({ restaurerFocus: false, silencieux: true });
          rejouer();
        }
      }, 'Oui, recommencer')));
  ouvrirModale({ titre: 'Recommencer le voyage ?', corps });
}

/* ====================== Démarrage ====================== */

function initialiser() {
  Etat.charger();
  Etat.testerStockage();
  if (!Etat.stockageOK) $('note-stockage').hidden = false;
  initReglages($('reglages'));

  // Panneau de réglages : toujours accessible, replié par défaut sur petit écran.
  const btnReg = $('btn-reglages');
  const panneau = $('reglages');
  const basculerPanneau = (ouvert) => {
    panneau.hidden = !ouvert;
    btnReg.setAttribute('aria-expanded', String(ouvert));
  };
  basculerPanneau(window.innerWidth >= 900);
  btnReg.addEventListener('click', () => basculerPanneau(panneau.hidden));

  roue = creerRoue($('roue'));

  $('nav-hall').addEventListener('click', () => {
    if (courant === 'hall') $('titre-hall').focus();
    else aller('hall');
  });
  $('nav-collection').addEventListener('click', () => {
    if (courant !== 'collection') aller('collection');
  });
  $('nav-mnema').addEventListener('click', () => {
    if (courant === 'mnema') $('titre-mnema').focus();
    else aller('mnema');
  });
  $('nav-recommencer').addEventListener('click', demanderRecommencer);
  $('btn-entrer').addEventListener('click', entrerMachine);
  $('btn-passer').addEventListener('click', () => {
    Etat.marquerIntroVue();
    aller('hall');
  });
  $('btn-roue').addEventListener('click', () => lancerTirage(false));
  $('btn-rapide').addEventListener('click', () => lancerTirage(true));
  $('btn-revoir-fin').addEventListener('click', () => aller('fin'));
  $('btn-hall-mnema').addEventListener('click', () => aller('mnema'));

  abonnerReglages((r) => Globe.appliquerCalme(r.calme));

  aller(Etat.introVue() ? 'hall' : 'intro');
  // Le globe se charge après l'affichage : la page est utilisable tout de suite.
  initialiserGlobe();
}

initialiser();
