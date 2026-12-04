// État du jeu, données et sauvegarde (localStorage protégé par try/catch).
import brut from '../data/epoques.json';
import { frProfond } from './dom.js';

const donnees = frProfond(brut);
export const CONFIG = donnees.config;
export const EPOQUES = donnees.epoques;
/** Époques jouables (tout sauf le hall de 2026). */
export const JOUABLES = EPOQUES.filter((e) => e.periode !== 'present');

const CLE = 'musee-des-epoques-2026-v1';

/** Progression courante. Reste en mémoire si le stockage est impossible. */
const etat = {
  introVue: false,
  terminees: [], // années des époques terminées
  restaure: {}, // année -> horodatage de la dernière restauration du souvenir
  fini: false
};

export let stockageOK = true;

export function epoqueParAnnee(annee) {
  return EPOQUES.find((e) => e.annee === Number(annee)) || null;
}

/* ---------- Sauvegarde ---------- */

export function charger() {
  try {
    const texte = window.localStorage.getItem(CLE);
    if (!texte) return;
    const s = JSON.parse(texte);
    etat.introVue = s.introVue === true;
    etat.fini = s.fini === true;
    etat.terminees = Array.isArray(s.terminees)
      ? s.terminees.filter((a) => JOUABLES.some((e) => e.annee === a))
      : [];
    etat.restaure = {};
    for (const a of etat.terminees) {
      const t = s.restaure && Number(s.restaure[a]);
      etat.restaure[a] = Number.isFinite(t) ? t : Date.now();
    }
  } catch (e) {
    stockageOK = false;
  }
}

function sauver() {
  try {
    window.localStorage.setItem(CLE, JSON.stringify(etat));
  } catch (e) {
    stockageOK = false;
  }
}

export function testerStockage() {
  try {
    const k = CLE + '-test';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
  } catch (e) {
    stockageOK = false;
  }
}

/* ---------- Lecture ---------- */

export const introVue = () => etat.introVue;
export const estFini = () => etat.fini;
export const estTerminee = (annee) => etat.terminees.includes(annee);
export const nbTerminees = () => etat.terminees.length;
export const toutesTerminees = () => JOUABLES.every((e) => estTerminee(e.annee));

/** Époques terminées, triées de la plus ancienne à la plus récente. */
export function objetsObtenus() {
  return JOUABLES.filter((e) => estTerminee(e.annee)).sort((a, b) => a.annee - b.annee);
}

/** L'époque finale n'est accessible que si toutes les autres sont terminées. */
export function estVerrouillee(e) {
  if (!e.final) return false;
  return !JOUABLES.filter((x) => !x.final).every((x) => estTerminee(x.annee));
}

/** 'depart' | 'terminee' | 'verrouillee' | 'a-decouvrir' */
export function statut(e) {
  if (e.periode === 'present') return 'depart';
  if (estTerminee(e.annee)) return 'terminee';
  if (estVerrouillee(e)) return 'verrouillee';
  return 'a-decouvrir';
}

export const LIBELLES_STATUT = {
  depart: 'Départ et arrivée',
  terminee: 'Terminée ✓',
  verrouillee: 'Verrouillée 🔒 : termine d\'abord les autres époques',
  'a-decouvrir': 'À découvrir'
};

/** Époques que la roue peut tirer : non terminées et non verrouillées. */
export function eligibles() {
  return JOUABLES.filter((e) => statut(e) === 'a-decouvrir');
}

/** Tire une époque AVANT toute animation. Renvoie null s'il n'en reste aucune. */
export function tirer() {
  const liste = eligibles();
  if (liste.length === 0) return null;
  return liste[Math.floor(Math.random() * liste.length)];
}

/* ---------- Écriture ---------- */

export function marquerIntroVue() {
  etat.introVue = true;
  sauver();
}

export function terminer(annee) {
  if (!estTerminee(annee)) etat.terminees.push(annee);
  etat.restaure[annee] = Date.now();
  sauver();
}

export function marquerFini() {
  etat.fini = true;
  sauver();
}

/** Niveau d'oubli de 0 (net) à 1 (très flou) pour l'objet d'une époque. */
export function flou(annee) {
  const t = etat.restaure[annee];
  if (!Number.isFinite(t)) return 0;
  return Math.min(1, Math.max(0, (Date.now() - t) / CONFIG.dureeEffacementMs));
}

/** Restauration complète (bonne réponse à la mini-question). */
export function restaurerTout(annee) {
  etat.restaure[annee] = Date.now();
  sauver();
}

/** Restauration partielle (relecture de la fiche) : le flou ne dépasse pas l'écart configuré. */
export function relire(annee) {
  if (flou(annee) > CONFIG.ecartRestauration) {
    etat.restaure[annee] = Date.now() - CONFIG.dureeEffacementMs * CONFIG.ecartRestauration;
    sauver();
  }
}

export function reinitialiser() {
  etat.terminees = [];
  etat.restaure = {};
  etat.fini = false;
  etat.introVue = true;
  sauver();
}
