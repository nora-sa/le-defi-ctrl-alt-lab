// Roue des époques (SVG). Le résultat est tiré AVANT l'animation par state.tirer() ;
// la roue calcule ensuite l'angle exact pour s'arrêter au centre du segment tiré.
import { h, texteSur } from './dom.js';
import { JOUABLES, CONFIG, statut } from './state.js';
import { getReglages, jouerSon } from './a11y.js';

const NS = 'http://www.w3.org/2000/svg';
const C = 160; // centre du viewBox 320 × 320
const R = 148;

/** Point sur le cercle ; l'angle est en degrés, mesuré depuis le haut dans le sens horaire. */
function point(angle, rayon) {
  const a = (angle * Math.PI) / 180;
  return [C + rayon * Math.sin(a), C - rayon * Math.cos(a)];
}

function chemin(a0, a1) {
  const [x0, y0] = point(a0, R);
  const [x1, y1] = point(a1, R);
  const grand = a1 - a0 > 180 ? 1 : 0;
  return `M${C},${C} L${x0.toFixed(2)},${y0.toFixed(2)} A${R},${R} 0 ${grand} 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z`;
}

function el(nom, attrs, texte) {
  const e = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/**
 * Crée la roue dans le conteneur.
 * @returns {{majSegments:()=>void, tourner:(cible:object, opts?:{rapide?:boolean})=>Promise<void>, enCours:()=>boolean, destroy:()=>void}}
 */
export function creerRoue(conteneur) {
  const segments = JOUABLES; // l'ordre des segments est fixe (chronologique)
  const n = segments.length;
  const largeur = 360 / n;
  let rotation = 0;
  let enCours = false;
  let minuteur = null;
  let raf = 0;

  function annulerAnim() {
    if (minuteur) {
      window.clearTimeout(minuteur);
      minuteur = null;
    }
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  /** Courbe proche de cubic-bezier(0.17, 0.67, 0.12, 1) : départ vif, freinage long. */
  function easeRoue(t) {
    const u = 1 - t;
    return 1 - u * u * u * u;
  }

  const svg = el('svg', { viewBox: '0 0 320 320', class: 'roue-svg', 'aria-hidden': 'true', focusable: 'false' });
  const groupe = el('g');
  svg.append(groupe);
  const rotor = h('div', { class: 'roue-rotor' }, svg);
  const pointeur = h('div', { class: 'roue-pointeur', 'aria-hidden': 'true' });
  pointeur.innerHTML = '<svg viewBox="0 0 40 48" width="40" height="48" focusable="false"><path d="M20,46 L4,8 Q20,-2 36,8 Z" fill="#ffc93c" stroke="#1a1030" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="14" r="4" fill="#1a1030"/></svg>';
  const moyeu = h('div', { class: 'roue-moyeu', 'aria-hidden': 'true' }, '⏳');
  conteneur.replaceChildren(h('div', { class: 'roue-cadre' }, rotor, pointeur, moyeu));

  /** Redessine les segments selon l'état (terminée, verrouillée, à découvrir). */
  function majSegments() {
    groupe.replaceChildren();
    segments.forEach((e, i) => {
      const s = statut(e);
      const a0 = i * largeur;
      const a1 = (i + 1) * largeur;
      const fond = s === 'terminee' ? '#3ddc97' : s === 'verrouillee' ? '#8b93ad' : e.palette.roue;
      const encre = texteSur(fond);
      groupe.append(el('path', { d: chemin(a0, a1 - 0.0001), fill: fond, stroke: 'rgba(244,246,255,0.35)', 'stroke-width': '2' }));
      const marque = s === 'terminee' ? '✓ ' : s === 'verrouillee' ? '🔒 ' : '';
      const [tx, ty] = point(a0 + largeur / 2, R * 0.66);
      const t = el('text', {
        x: tx.toFixed(1), y: ty.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'middle',
        fill: encre, 'font-size': '25', 'font-weight': '700', 'font-family': 'system-ui, sans-serif',
        transform: `rotate(${(a0 + largeur / 2).toFixed(2)} ${tx.toFixed(1)} ${ty.toFixed(1)})`
      }, marque + e.annee);
      groupe.append(t);
    });
    groupe.append(el('circle', { cx: C, cy: C, r: R, fill: 'none', stroke: 'rgba(244,246,255,0.45)', 'stroke-width': '3' }));
    groupe.append(el('circle', { cx: C, cy: C, r: 42, fill: 'rgba(6,9,24,0.55)', stroke: 'rgba(255,201,60,0.35)', 'stroke-width': '2' }));
  }

  /** Index du segment situé sous le pointeur (en haut) pour une rotation donnée. */
  function indexSousPointeur(rot) {
    const local = (((-rot) % 360) + 360) % 360;
    return Math.floor(local / largeur) % n;
  }

  /**
   * Calcul d'angle : le segment k occupe [k·l, (k+1)·l[ dans le repère de la roue.
   * Après une rotation R (sens horaire), l'angle local sous le pointeur est (−R mod 360).
   * On veut (−R) ≡ centre + décalage (décalage < l/2 pour rester dans le segment).
   */
  function rotationFinale(k, avecDecalage = true) {
    const decalage = avecDecalage ? (Math.random() - 0.5) * largeur * 0.5 : 0;
    const voulu = (((-(k * largeur + largeur / 2 + decalage)) % 360) + 360) % 360;
    const actuel = ((rotation % 360) + 360) % 360;
    const delta = (((voulu - actuel) % 360) + 360) % 360;
    const tours = getReglages().calme ? 0 : 4 + Math.floor(Math.random() * 3);
    return rotation + 360 * tours + delta;
  }

  function appliquerRotation(deg) {
    rotor.style.transition = 'none';
    rotor.style.transform = `rotate(${deg}deg)`;
  }

  function tourner(cible, { rapide = false } = {}) {
    return new Promise((resolve) => {
      if (enCours) { resolve(); return; }
      const k = segments.findIndex((e) => e.annee === cible.annee);
      if (k < 0) { resolve(); return; }
      annulerAnim();
      enCours = true;
      moyeu.textContent = '⏳';
      let cibleRot = rotationFinale(k);
      // Garde-fou : on vérifie que l'angle calculé pointe bien le segment tiré.
      if (indexSousPointeur(cibleRot) !== k) cibleRot = rotationFinale(k, false);

      const fin = () => {
        annulerAnim();
        rotation = cibleRot;
        appliquerRotation(rotation);
        enCours = false;
        moyeu.textContent = '★';
        resolve();
      };

      // Tirage rapide ou mode calme : résultat immédiat. Sinon la roue tourne (~4 s).
      const sansAnimation = rapide || getReglages().calme;
      if (sansAnimation) {
        fin();
        return;
      }

      jouerSon('roue');
      const debut = rotation;
      const delta = cibleRot - debut;
      const duree = CONFIG.dureeRoueMs;
      const t0 = performance.now();

      // Animation pilotée en JS (pas de transition CSS) : visible même si
      // prefers-reduced-motion coupe les transitions, tant que le réglage « calme » est off.
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / duree);
        rotation = debut + delta * easeRoue(p);
        appliquerRotation(rotation);
        if (p < 1) raf = window.requestAnimationFrame(tick);
        else fin();
      };
      raf = window.requestAnimationFrame(tick);
    });
  }

  majSegments();
  return {
    majSegments,
    tourner,
    enCours: () => enCours,
    indexSousPointeur: () => indexSousPointeur(rotation),
    destroy() {
      annulerAnim();
    }
  };
}
