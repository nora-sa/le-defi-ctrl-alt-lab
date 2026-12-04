// Petits utilitaires DOM et typographie française (aucune dépendance).

const NBSP = '\u00a0';

/**
 * Applique la typographie française : espace insécable avant « : ; ! ? » %»,
 * après «, dans les nombres (2 400) et après « n° ».
 * La fonction est idempotente (on peut l'appeler plusieurs fois).
 */
export function fr(texte) {
  if (typeof texte !== 'string') return texte;
  return texte
    .replace(/[ \u202f\u00a0]+([:;!?»%])/g, NBSP + '$1')
    .replace(/«[ \u202f\u00a0]+/g, '«' + NBSP)
    .replace(/(\d)[ \u202f\u00a0](?=\d{3}(?!\d))/g, '$1' + NBSP)
    .replace(/n°[ \u202f\u00a0]?(?=\d)/g, 'n°' + NBSP);
}

/** Applique fr() à toutes les chaînes d'une structure (objets, tableaux). */
export function frProfond(valeur) {
  if (typeof valeur === 'string') return fr(valeur);
  if (Array.isArray(valeur)) return valeur.map(frProfond);
  if (valeur && typeof valeur === 'object') {
    const copie = {};
    for (const [k, v] of Object.entries(valeur)) copie[k] = frProfond(v);
    return copie;
  }
  return valeur;
}

/**
 * Crée un élément : h('button', { class: 'btn', onclick: fn }, 'Texte', enfant…)
 * - class, text, dataset, style (objet), onXxx (écouteurs), autres = attributs.
 */
export function h(tag, props, ...enfants) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = fr(v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) {
        if (p.startsWith('--')) el.style.setProperty(p, val);
        else el.style[p] = val;
      }
    } else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v);
    } else el.setAttribute(k, v === true ? '' : String(v));
  }
  ajouter(el, enfants);
  return el;
}

function ajouter(parent, enfants) {
  for (const e of enfants) {
    if (e === null || e === undefined || e === false) continue;
    if (Array.isArray(e)) ajouter(parent, e);
    else if (e instanceof Node) parent.append(e);
    else parent.append(document.createTextNode(fr(String(e))));
  }
}

/** Mélange de Fisher-Yates (renvoie une copie). */
export function melanger(tableau) {
  const t = tableau.slice();
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

/** Échappe le HTML (pour les infobulles du globe, qui acceptent du HTML). */
export function echapper(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Luminance relative WCAG d'une couleur #rrggbb. */
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const canaux = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * canaux[0] + 0.7152 * canaux[1] + 0.0722 * canaux[2];
}

/** Renvoie noir ou blanc selon le meilleur contraste sur le fond donné. */
export function texteSur(fond) {
  const l = luminance(fond);
  const contrasteNoir = (l + 0.05) / 0.05;
  const contrasteBlanc = 1.05 / (l + 0.05);
  return contrasteNoir >= contrasteBlanc ? '#111111' : '#ffffff';
}
