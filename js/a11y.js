// Accessibilité : réglages mémorisés, annonces, fenêtres modales, voix et sons.
import { h, fr } from './dom.js';

/* ====================== Réglages ====================== */

const CLE_REGLAGES = 'musee-des-epoques-reglages-v1';
const DEFAUT = {
  taille: 0, // 0 normal, 1 grand, 2 très grand
  dys: false,
  contraste: false,
  calme: false, // réduire les animations
  son: false, // coupé par défaut
  epure: false,
  voix: false, // lecture automatique à voix haute
  sansOubli: false // désactiver l'effacement visuel
};

let reglages = { ...DEFAUT };
const abonnes = new Set();

function chargerReglages() {
  let sauvegarde = null;
  try {
    sauvegarde = JSON.parse(window.localStorage.getItem(CLE_REGLAGES) || 'null');
  } catch (e) {
    sauvegarde = null;
  }
  if (sauvegarde && typeof sauvegarde === 'object') {
    for (const cle of Object.keys(DEFAUT)) {
      if (typeof sauvegarde[cle] === typeof DEFAUT[cle]) reglages[cle] = sauvegarde[cle];
    }
    if (![0, 1, 2].includes(reglages.taille)) reglages.taille = 0;
  } else if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Aucune préférence enregistrée : on respecte celle du système.
    reglages.calme = true;
  }
}

function enregistrerReglages() {
  try {
    window.localStorage.setItem(CLE_REGLAGES, JSON.stringify(reglages));
  } catch (e) {
    /* stockage indisponible : les réglages restent en mémoire */
  }
}

function appliquerReglages() {
  const r = document.documentElement;
  r.dataset.taille = String(reglages.taille);
  r.classList.toggle('dys', reglages.dys);
  r.classList.toggle('contraste', reglages.contraste);
  r.classList.toggle('calme', reglages.calme);
  r.classList.toggle('epure', reglages.epure);
  r.classList.toggle('sans-oubli', reglages.sansOubli);
}

export const getReglages = () => reglages;

export function setReglage(cle, valeur) {
  if (!(cle in DEFAUT)) return;
  reglages = { ...reglages, [cle]: valeur };
  appliquerReglages();
  enregistrerReglages();
  abonnes.forEach((fn) => {
    try {
      fn(reglages);
    } catch (e) {
      /* un abonné défaillant ne doit pas bloquer les autres */
    }
  });
}

/** S'abonne aux changements de réglages. Renvoie la fonction de désabonnement. */
export function abonnerReglages(fn) {
  abonnes.add(fn);
  return () => abonnes.delete(fn);
}

/** Construit la barre de réglages dans le conteneur donné. */
export function initReglages(conteneur) {
  chargerReglages();
  appliquerReglages();

  const bascules = [
    { cle: 'dys', icone: 'Aa', label: 'Police dyslexie' },
    { cle: 'contraste', icone: '◐', label: 'Contraste élevé' },
    { cle: 'calme', icone: '⏸', label: 'Réduire les animations' },
    { cle: 'son', icone: '♪', label: 'Sons du jeu' },
    { cle: 'epure', icone: '☰', label: 'Lecture épurée' },
    { cle: 'voix', icone: '🗣', label: 'Lecture à voix haute automatique' },
    { cle: 'sansOubli', icone: '◎', label: 'Désactiver l\'effacement visuel' }
  ];
  const niveaux = [
    { v: 0, court: 'A', label: 'Texte de taille normale' },
    { v: 1, court: 'A+', label: 'Texte grand' },
    { v: 2, court: 'A++', label: 'Texte très grand' }
  ];

  const boutonsTaille = niveaux.map((n) =>
    h('button', {
      type: 'button', class: 'reg-btn reg-taille', 'aria-label': n.label, dataset: { niveau: n.v },
      onclick: () => setReglage('taille', n.v)
    }, n.court)
  );
  const boutonsBascule = bascules.map((b) =>
    h('button', {
      type: 'button', class: 'reg-btn', dataset: { cle: b.cle },
      onclick: () => setReglage(b.cle, !reglages[b.cle])
    }, h('span', { 'aria-hidden': 'true', class: 'reg-icone' }, b.icone), h('span', { text: b.label }))
  );

  conteneur.replaceChildren(
    h('div', { class: 'reg-groupe', role: 'group', 'aria-label': 'Taille du texte' },
      h('span', { class: 'reg-titre', text: 'Taille du texte' }), ...boutonsTaille),
    h('div', { class: 'reg-groupe reg-bascules', role: 'group', 'aria-label': 'Options d\'accessibilité' }, ...boutonsBascule)
  );

  const rafraichir = () => {
    boutonsTaille.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.niveau) === reglages.taille)));
    boutonsBascule.forEach((b) => b.setAttribute('aria-pressed', String(!!reglages[b.dataset.cle])));
  };
  rafraichir();
  abonnerReglages(rafraichir);
}

/* ====================== Annonces ====================== */

let zoneLive = null;

/** Annonce un message aux lecteurs d'écran (région aria-live polie). */
export function annoncer(message) {
  if (!zoneLive) zoneLive = document.getElementById('annonces');
  if (!zoneLive) return;
  zoneLive.textContent = '';
  window.setTimeout(() => {
    zoneLive.textContent = fr(message);
  }, 60);
}

/* ====================== Voix (SpeechSynthesis) ====================== */

let voixFr = null;

export function voixDisponible() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

function choisirVoix() {
  try {
    voixFr = window.speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith('fr')) || null;
  } catch (e) {
    voixFr = null;
  }
}

/** Lit un texte à voix haute en français. Renvoie false si impossible. */
export function lire(texte) {
  if (!voixDisponible()) {
    annoncer('La lecture à voix haute n\'est pas disponible sur ce navigateur. Tu peux lire le texte à l\'écran.');
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texte);
    u.lang = 'fr-FR';
    u.rate = 0.95;
    if (!voixFr) choisirVoix();
    if (voixFr) u.voice = voixFr;
    u.onerror = (ev) => {
      if (ev.error && ev.error !== 'canceled' && ev.error !== 'interrupted') {
        annoncer('La lecture à voix haute a rencontré un problème. Tu peux lire le texte à l\'écran.');
      }
    };
    window.speechSynthesis.speak(u);
    return true;
  } catch (e) {
    annoncer('La lecture à voix haute a rencontré un problème. Tu peux lire le texte à l\'écran.');
    return false;
  }
}

export function arreterLecture() {
  try {
    if (voixDisponible()) window.speechSynthesis.cancel();
  } catch (e) {
    /* rien à faire */
  }
}

/** Lit le texte seulement si la lecture automatique est activée. */
export function lireSiAuto(texte) {
  if (reglages.voix) lire(texte);
}

/* ====================== Sons (Web Audio) ====================== */

let ctxAudio = null;

function contexteAudio() {
  if (ctxAudio) return ctxAudio;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctxAudio = AC ? new AC() : null;
  } catch (e) {
    ctxAudio = null;
  }
  return ctxAudio;
}

/** Joue une courte tonalité si les sons sont activés. */
export function tonalite(freq, duree = 0.35, type = 'sine', volume = 0.12, delai = 0) {
  if (!reglages.son) return;
  try {
    const c = contexteAudio();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    const t0 = c.currentTime + delai;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duree + 0.05);
  } catch (e) {
    /* audio indisponible : repli silencieux, l'information reste visuelle */
  }
}

const FREQ_NOTES = { Do: 261.63, 'Ré': 293.66, Mi: 329.63, Sol: 392.0 };

export function jouerNote(nom) {
  tonalite(FREQ_NOTES[nom] || 440, 0.5, 'triangle', 0.15);
}

export function jouerSon(nom) {
  if (nom === 'clic') tonalite(520, 0.08, 'sine', 0.06);
  else if (nom === 'succes') {
    tonalite(523.25, 0.25, 'sine', 0.1);
    tonalite(659.25, 0.25, 'sine', 0.1, 0.14);
    tonalite(783.99, 0.4, 'sine', 0.1, 0.28);
  } else if (nom === 'erreur') tonalite(220, 0.25, 'sine', 0.07);
  else if (nom === 'roue') tonalite(440, 0.2, 'triangle', 0.08);
}

/* ====================== Fenêtres modales ====================== */

let modale = null;
const FOCALISABLES =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export const modalOuverte = () => modale !== null;

function elementsFocalisables(dialog) {
  return [...dialog.querySelectorAll(FOCALISABLES)].filter((el) => el.offsetParent !== null || el === document.activeElement);
}

/**
 * Ouvre une modale accessible (role=dialog, aria-modal, focus piégé).
 * Une seule modale à la fois : renvoie null si une autre est déjà ouverte.
 */
export function ouvrirModale({ titre, corps, classe = '', onClose = null, libelleFermer = 'Fermer' }) {
  if (modale) return null;
  const declencheur = document.activeElement;
  const dialog = h('div', {
    class: 'modal ' + classe, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'modal-titre', tabindex: '-1'
  },
  h('div', { class: 'modal-tete' },
    h('h2', { id: 'modal-titre', text: titre }),
    h('button', { class: 'btn-fermer', type: 'button', 'aria-label': libelleFermer, onclick: () => fermerModale({ raison: 'bouton' }) }, '✕')),
  h('div', { class: 'modal-corps' }, corps));
  const fond = h('div', { class: 'modal-fond', onmousedown: (e) => { if (e.target === fond) fermerModale({ raison: 'fond' }); } }, dialog);

  const clavier = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      fermerModale({ raison: 'echap' });
    } else if (e.key === 'Tab') {
      const liste = elementsFocalisables(dialog);
      if (liste.length === 0) { e.preventDefault(); dialog.focus(); return; }
      const premier = liste[0];
      const dernier = liste[liste.length - 1];
      const actif = document.activeElement;
      if (!dialog.contains(actif)) { e.preventDefault(); premier.focus(); }
      else if (e.shiftKey && (actif === premier || actif === dialog)) { e.preventDefault(); dernier.focus(); }
      else if (!e.shiftKey && actif === dernier) { e.preventDefault(); premier.focus(); }
    }
  };

  modale = { fond, declencheur, onClose, clavier };
  document.getElementById('racine-modale').append(fond);
  document.addEventListener('keydown', clavier, true);
  const coque = document.getElementById('coque');
  if (coque) coque.inert = true;
  document.body.classList.add('modale-ouverte');
  dialog.focus();
  return { fermer: fermerModale, el: dialog };
}

/** Ferme la modale. restaurerFocus : rend le focus au déclencheur. silencieux : n'appelle pas onClose. */
export function fermerModale({ restaurerFocus = true, silencieux = false, raison = 'api' } = {}) {
  if (!modale) return;
  const m = modale;
  modale = null;
  document.removeEventListener('keydown', m.clavier, true);
  m.fond.remove();
  const coque = document.getElementById('coque');
  if (coque) coque.inert = false;
  document.body.classList.remove('modale-ouverte');
  if (restaurerFocus && m.declencheur && document.contains(m.declencheur) && typeof m.declencheur.focus === 'function') {
    m.declencheur.focus();
  }
  if (!silencieux && m.onClose) m.onClose(raison);
}
