// Globe 3D (globe.gl, chargé à la demande). Si WebGL est absent ou si le chargement échoue,
// on renvoie false : le site reste 100 % utilisable grâce à la liste textuelle des époques.
import { JOUABLES, statut, LIBELLES_STATUT } from './state.js';
import { echapper } from './dom.js';
import { getReglages } from './a11y.js';

const TEXTURE = new URL('../assets/earth-day.jpg', import.meta.url).href;
const COULEURS = { 'a-decouvrir': '#ffc93c', terminee: '#3ddc97', verrouillee: '#8b93ad' };

let globe = null;
let conteneur = null;
let observateur = null;
let cible = null;

function webglDisponible() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

function donneesPoints() {
  return JOUABLES.map((e) => {
    const s = statut(e);
    const actif = cible && cible.annee === e.annee;
    return {
      lat: e.lat, lng: e.lng, annee: e.annee, titre: e.titre, lieu: e.lieu, statut: s,
      couleur: actif ? '#a98bff' : (COULEURS[s] || '#ffffff'),
      alt: s === 'terminee' ? 0.03 : actif ? 0.12 : 0.07,
      rayon: actif ? 0.9 : 0.6
    };
  });
}

/**
 * Initialise le globe. Renvoie true si le globe est opérationnel, false sinon.
 * @param {HTMLElement} el
 * @param {(annee:number)=>void} onSelection appelé au clic sur un point
 */
export async function initGlobe(el, onSelection) {
  conteneur = el;
  if (!webglDisponible()) return false;
  try {
    const module = await import('globe.gl');
    const Globe = module.default;
    globe = Globe({ animateIn: false })(el)
      .globeImageUrl(TEXTURE)
      .backgroundColor('rgba(0,0,0,0)')
      .showAtmosphere(true)
      .atmosphereColor('#a98bff')
      .atmosphereAltitude(0.2)
      .pointsData(donneesPoints())
      .pointLat('lat')
      .pointLng('lng')
      .pointColor('couleur')
      .pointAltitude('alt')
      .pointRadius('rayon')
      .pointResolution(16)
      .pointLabel((d) => `<div style="font:600 14px system-ui,sans-serif;padding:6px 10px;background:rgba(10,12,36,0.92);color:#f4f6ff;border:1px solid rgba(244,246,255,0.22);border-radius:12px">${echapper(d.annee)} · ${echapper(d.lieu)}<br><span style="font-weight:400;color:#c5cbe3">${echapper(LIBELLES_STATUT[d.statut])}</span></div>`)
      .onPointClick((d) => {
        zoomerSur(d.lat, d.lng, 1.4);
        if (onSelection) onSelection(d.annee);
      });
    const controles = globe.controls();
    controles.autoRotate = !getReglages().calme;
    controles.autoRotateSpeed = 0.7;
    controles.enableZoom = false; // évite de piéger le défilement de la page
    redimensionner();
    if (typeof ResizeObserver !== 'undefined') {
      observateur = new ResizeObserver(redimensionner);
      observateur.observe(el);
    }
    globe.pointOfView({ lat: 30, lng: 10, altitude: 2.4 }, 0);
    return true;
  } catch (e) {
    globe = null;
    return false;
  }
}

function redimensionner() {
  if (!globe || !conteneur) return;
  const w = conteneur.clientWidth;
  const h = conteneur.clientHeight;
  if (w > 0 && h > 0) globe.width(w).height(h);
}

function zoomerSur(lat, lng, altitude) {
  if (!globe) return;
  const duree = getReglages().calme ? 0 : 1800;
  globe.pointOfView({ lat, lng, altitude }, duree);
}

/** Met à jour les couleurs des points (après une progression). */
export function majPoints() {
  if (globe) globe.pointsData(donneesPoints());
}

/** Zoome sur le lieu de l'époque tirée et fait ressortir son point. */
export function zoomer(epoque) {
  cible = epoque;
  if (!globe) return;
  majPoints();
  if (epoque && epoque.lat !== undefined) {
    globe.controls().autoRotate = false;
    zoomerSur(epoque.lat, epoque.lng, 1.2);
  }
}

/** Revient à la vue d'ensemble. */
export function reinitialiserVue() {
  cible = null;
  if (!globe) return;
  majPoints();
  globe.controls().autoRotate = !getReglages().calme;
  zoomerSur(30, 10, 2.4);
}

/** Suspend le rendu quand le hall n'est pas affiché. */
export function pause() {
  if (globe) globe.pauseAnimation();
}

export function reprendre() {
  if (!globe) return;
  redimensionner();
  globe.resumeAnimation();
}

export function appliquerCalme(calme) {
  if (globe && !cible) globe.controls().autoRotate = !calme;
}
