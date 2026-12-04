// Scène d'époque : décor parallaxe sur 3 plans, personnage qui marche, 3 points d'intérêt.
// La boucle requestAnimationFrame ne tourne que pendant un déplacement et est détruite
// (avec tous les écouteurs) quand on quitte la scène.
import { h } from './dom.js';
import { fabriquerDecor, envelopperSVG, svgPersonnage, svgBorne, svgDefi, svgMarqueur, LARGEUR_MONDE } from './decors.js';
import { annoncer, getReglages, abonnerReglages, modalOuverte, lire } from './a11y.js';

const VITESSE = 240; // pixels par seconde
const PORTEE = 90; // distance d'interaction
const DEPART = 130;
const PARALLAXE = { loin: 0.25, moyen: 0.55, proche: 1 };

const POSITIONS = { borne: 420, perso: 1150, defi: 1850 };

function descriptionPoi(cle, epoque) {
  return {
    borne: { icone: 'ℹ️', court: 'Borne', bouton: 'Lire la borne d\'information', phrase: 'devant la borne d\'information' },
    perso: { icone: '💬', court: epoque.personnage.nom.split(',')[0], bouton: `Parler à ${epoque.personnage.nom}`, phrase: `près de ${epoque.personnage.nom}` },
    defi: { icone: '🎯', court: 'Défi', bouton: 'Relever le défi', phrase: 'devant la station de défi' }
  }[cle];
}

/**
 * Monte la scène dans le conteneur.
 * @param {HTMLElement} conteneur
 * @param {object} epoque données de l'époque
 * @param {{onInteragir:(poi:string)=>void}} rappels
 * @returns {{destroy:()=>void, marquerVu:(poi:string)=>void}}
 */
export function monterScene(conteneur, epoque, { onInteragir }) {
  const p = epoque.palette;
  const decor = fabriquerDecor(epoque.decor, p);
  const ctrl = new AbortController();
  const { signal } = ctrl;
  const vus = new Set();

  let x = DEPART;
  let direction = 1;
  let cible = null;
  let apres = null;
  let boutonDir = 0;
  const touches = new Set();
  let rafId = null;
  let dernier = 0;
  let proche = null;
  let detruit = false;

  /* ---------- DOM ---------- */
  const creerCouche = (classe, contenu) => {
    const div = h('div', { class: 'couche couche-' + classe });
    div.innerHTML = contenu; // contenu 100 % généré par decors.js (pas de saisie utilisateur)
    return div;
  };
  const coucheLoin = creerCouche('loin', envelopperSVG(decor.loin));
  const coucheMoyen = creerCouche('moyen', envelopperSVG(decor.moyen));
  const coucheProche = creerCouche('proche', envelopperSVG(decor.proche));

  const objets = {};
  for (const cle of ['borne', 'perso', 'defi']) {
    const d = descriptionPoi(cle, epoque);
    const el = h('div', { class: 'objet objet-' + cle, style: { left: POSITIONS[cle] - 45 + 'px' } });
    el.innerHTML =
      (cle === 'borne' ? svgBorne(p) : cle === 'defi' ? svgDefi(p) : svgPersonnage(epoque.personnage, p.accent)) +
      `<div class="marqueur" aria-hidden="true">${svgMarqueur(cle)}<span class="puce">${d.court}</span></div>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      allerA(cle);
    }, { signal });
    objets[cle] = el;
    coucheProche.append(el);
  }
  // Le personnage-indice regarde vers la gauche (vers le joueur qui arrive).
  objets.perso.firstElementChild.style.transform = 'scaleX(-1)';

  const joueurInterne = h('div', { class: 'joueur-interne' });
  joueurInterne.innerHTML = svgPersonnage({ peau: '#f2b88c', cheveux: '#4a2c17', haut: p.accent, bas: p.sombre }, p.clair);
  const joueur = h('div', { class: 'joueur' }, joueurInterne);
  coucheProche.append(joueur);

  const vue = h('div', {
    class: 'scene-vue', tabindex: '0', role: 'group',
    'aria-label': `Scène de l'époque ${epoque.annee}. Marche avec les flèches gauche et droite ou les touches Q et D, puis appuie sur Entrée près d'un point d'intérêt.`,
    style: { background: `linear-gradient(180deg, ${p.ciel[0]}, ${p.ciel[1]})` }
  }, coucheLoin, coucheMoyen, coucheProche);

  const proximite = h('p', { class: 'scene-proximite', 'aria-live': 'polite' });

  const btnGauche = h('button', { type: 'button', class: 'btn btn-marche', 'aria-label': 'Marcher vers la gauche' }, h('span', { 'aria-hidden': 'true', text: '◀' }));
  const btnDroite = h('button', { type: 'button', class: 'btn btn-marche', 'aria-label': 'Marcher vers la droite' }, h('span', { 'aria-hidden': 'true', text: '▶' }));
  const btnInteragir = h('button', { type: 'button', class: 'btn btn-prim', onclick: () => interagir() }, 'Interagir');

  const liste = h('ul', { class: 'poi-liste' });
  const boutonsPoi = {};
  for (const cle of ['borne', 'perso', 'defi']) {
    const d = descriptionPoi(cle, epoque);
    const vuEl = h('span', { class: 'poi-vu', 'aria-hidden': 'true' });
    const b = h('button', { type: 'button', class: 'btn btn-sec poi-btn', onclick: () => allerA(cle) },
      h('span', { 'aria-hidden': 'true', text: d.icone }), h('span', { text: d.bouton }), vuEl);
    boutonsPoi[cle] = { b, vuEl };
    liste.append(h('li', {}, b));
  }

  const titre = h('h1', { id: 'titre-scene', tabindex: '-1' }, `${epoque.annee} : ${epoque.titre}`);
  const entete = h('header', { class: 'scene-entete' },
    h('div', {},
      titre,
      h('p', { class: 'scene-lieu' }, '📍 ', epoque.lieu, epoque.imagine ? h('span', { class: 'badge' }, '✦ Innovation imaginée') : null)),
    h('button', { type: 'button', class: 'btn btn-sec', onclick: () => lire(`${epoque.annee}. ${epoque.titre}. ${epoque.lieu}. ${epoque.fait}`) },
      h('span', { 'aria-hidden': 'true', text: '🔊' }), ' Lire à voix haute'));

  conteneur.replaceChildren(
    entete,
    h('p', { class: 'aide' }, 'Marche avec les flèches ◀ ▶ (ou Q et D), clique dans la scène ou utilise les boutons. Trois points d\'intérêt t\'attendent : une borne, un personnage et un défi.'),
    vue,
    proximite,
    h('div', { class: 'scene-controles' }, btnGauche, btnInteragir, btnDroite),
    h('nav', { 'aria-label': 'Points d\'intérêt' }, liste)
  );

  /* ---------- Géométrie ---------- */
  const largeurVue = () => vue.clientWidth || 360;
  const camera = () => Math.max(0, Math.min(LARGEUR_MONDE - largeurVue(), x - largeurVue() / 2));

  function appliquer() {
    const cam = camera();
    coucheLoin.style.transform = `translate3d(${-cam * PARALLAXE.loin}px,0,0)`;
    coucheMoyen.style.transform = `translate3d(${-cam * PARALLAXE.moyen}px,0,0)`;
    coucheProche.style.transform = `translate3d(${-cam * PARALLAXE.proche}px,0,0)`;
    joueur.style.transform = `translate3d(${x - 30}px,0,0)`;
    joueurInterne.style.transform = `scaleX(${direction})`;
  }

  function deplacer(dx) {
    x = Math.max(40, Math.min(LARGEUR_MONDE - 40, x + dx));
    if (dx !== 0) direction = dx > 0 ? 1 : -1;
  }

  function pocheDe() {
    let meilleur = null;
    let distMin = PORTEE + 1;
    for (const cle of Object.keys(POSITIONS)) {
      const dist = Math.abs(x - POSITIONS[cle]);
      if (dist <= PORTEE && dist < distMin) {
        meilleur = cle;
        distMin = dist;
      }
    }
    return meilleur;
  }

  function majProximite() {
    const nouveau = pocheDe();
    if (nouveau === proche) return;
    proche = nouveau;
    for (const cle of Object.keys(objets)) objets[cle].classList.toggle('actif', cle === proche);
    if (proche) {
      const d = descriptionPoi(proche, epoque);
      btnInteragir.textContent = `${d.icone} ${d.bouton}`;
      proximite.textContent = `Tu es ${d.phrase}. Appuie sur Entrée ou sur le bouton « ${d.bouton} ».`;
    } else {
      btnInteragir.textContent = 'Interagir';
      proximite.textContent = '';
    }
  }

  /* ---------- Boucle d'animation ---------- */
  function marche(actif) {
    joueur.classList.toggle('marche', actif);
  }

  function tick(t) {
    rafId = null;
    if (detruit) return;
    const dt = Math.min(0.05, Math.max(0, (t - dernier) / 1000));
    dernier = t;
    let dir = boutonDir;
    if (touches.has('g')) dir -= 1;
    if (touches.has('d')) dir += 1;
    dir = Math.max(-1, Math.min(1, dir));
    let enMouvement = false;
    if (dir !== 0) {
      cible = null;
      apres = null;
      deplacer(dir * VITESSE * dt);
      enMouvement = true;
    } else if (cible !== null) {
      const delta = cible - x;
      const pas = VITESSE * 1.3 * dt;
      if (Math.abs(delta) <= pas) {
        deplacer(delta);
        cible = null;
        const suite = apres;
        apres = null;
        appliquer();
        majProximite();
        marche(false);
        if (suite) suite();
        return;
      }
      deplacer(Math.sign(delta) * pas);
      enMouvement = true;
    }
    appliquer();
    majProximite();
    marche(enMouvement);
    if (enMouvement) demarrer();
  }

  function demarrer() {
    if (rafId !== null || detruit) return;
    if (!dernier || performance.now() - dernier > 200) dernier = performance.now();
    rafId = window.requestAnimationFrame(tick);
  }

  /* ---------- Actions ---------- */
  function marquerVu(cle) {
    vus.add(cle);
    boutonsPoi[cle].vuEl.textContent = ' ✓';
    boutonsPoi[cle].b.setAttribute('aria-label', `${descriptionPoi(cle, epoque).bouton} (déjà consulté)`);
  }

  function activer(cle) {
    if (modalOuverte() || detruit) return;
    onInteragir(cle);
  }

  /** Marche jusqu'au point d'intérêt (ou s'y téléporte si les animations sont réduites), puis interagit. */
  function allerA(cle) {
    if (modalOuverte()) return;
    const cx = POSITIONS[cle];
    if (Math.abs(x - cx) <= PORTEE) {
      activer(cle);
      return;
    }
    if (getReglages().calme) {
      x = cx - Math.sign(cx - x) * 20;
      direction = cx > x ? 1 : -1;
      appliquer();
      majProximite();
      activer(cle);
      return;
    }
    cible = cx - Math.sign(cx - x) * 20;
    apres = () => activer(cle);
    demarrer();
  }

  function interagir() {
    if (proche) activer(proche);
    else annoncer('Rien à portée. Avance vers un point d\'intérêt, ou utilise la liste de boutons sous la scène.');
  }

  function marcherVers(cx) {
    apres = null;
    if (getReglages().calme) {
      x = Math.max(40, Math.min(LARGEUR_MONDE - 40, cx));
      appliquer();
      majProximite();
    } else {
      cible = Math.max(40, Math.min(LARGEUR_MONDE - 40, cx));
      demarrer();
    }
  }

  /* ---------- Écouteurs ---------- */
  document.addEventListener('keydown', (e) => {
    if (modalOuverte() || e.altKey || e.ctrlKey || e.metaKey) return;
    const cible0 = e.target;
    if (cible0 && /^(INPUT|SELECT|TEXTAREA)$/.test(cible0.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'q') touches.add('g');
    else if (k === 'arrowright' || k === 'd') touches.add('d');
    else return;
    e.preventDefault();
    cible = null;
    apres = null;
    demarrer();
  }, { signal });
  document.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'q') touches.delete('g');
    else if (k === 'arrowright' || k === 'd') touches.delete('d');
  }, { signal });
  window.addEventListener('blur', () => { touches.clear(); boutonDir = 0; }, { signal });

  vue.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      interagir();
    }
  }, { signal });

  vue.addEventListener('click', (e) => {
    const rect = vue.getBoundingClientRect();
    marcherVers(camera() + (e.clientX - rect.left));
  }, { signal });

  const brancherBouton = (btn, sens) => {
    const relacher = () => { boutonDir = 0; };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* sans conséquence */ }
      boutonDir = sens;
      cible = null;
      apres = null;
      demarrer();
    }, { signal });
    btn.addEventListener('pointerup', relacher, { signal });
    btn.addEventListener('pointercancel', relacher, { signal });
    btn.addEventListener('lostpointercapture', relacher, { signal });
    // Clavier / lecteur d'écran : un clic sans pointeur fait avancer d'un petit pas.
    btn.addEventListener('click', (e) => {
      if (e.detail === 0) marcherVers(x + sens * 140);
    }, { signal });
  };
  brancherBouton(btnGauche, -1);
  brancherBouton(btnDroite, 1);

  const observateur = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => appliquer()) : null;
  if (observateur) observateur.observe(vue);
  const desabonner = abonnerReglages(() => marche(false));

  appliquer();
  majProximite();

  return {
    marquerVu,
    destroy() {
      detruit = true;
      ctrl.abort();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      if (observateur) observateur.disconnect();
      desabonner();
      touches.clear();
    }
  };
}
