// Décors 100 % générés par code (SVG inline) : trois plans par époque,
// personnages et points d'intérêt. Style « flat design » rétro-futuriste.
// Aucune image externe, aucun logo, aucune ressemblance avec une personne réelle.

export const LARGEUR_MONDE = 2400;
export const HAUTEUR = 360;
const W = LARGEUR_MONDE;
const H = HAUTEUR;
const SOL = 300; // ligne de sol des plans éloignés

/* ---------- Générateur pseudo-aléatoire déterministe (le décor est stable) ---------- */
function alea(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Briques de base ---------- */

function colline(couleur, base, amplitude, pas, graine, opacite = 1) {
  const r = alea(graine);
  const pts = [];
  for (let x = -pas; x <= W + pas; x += pas) pts.push([x, base - r() * amplitude]);
  let d = `M${pts[0][0]},${H} L${pts[0][0]},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    d += ` Q${x0},${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)},${((y0 + y1) / 2).toFixed(1)}`;
  }
  d += ` L${pts[pts.length - 1][0]},${H} Z`;
  return `<path d="${d}" fill="${couleur}" opacity="${opacite}"/>`;
}

function nuage(x, y, s, c) {
  return `<g class="derive"><g transform="translate(${x} ${y}) scale(${s})" fill="${c}" opacity=".85">` +
    `<ellipse cx="0" cy="0" rx="46" ry="16"/><ellipse cx="-22" cy="-10" rx="24" ry="16"/><ellipse cx="14" cy="-14" rx="28" ry="20"/></g></g>`;
}

function etoiles(n, graine, couleur) {
  const r = alea(graine);
  let s = '';
  for (let i = 0; i < n; i++) {
    s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(10 + r() * 170).toFixed(0)}" r="${(1 + r() * 1.6).toFixed(1)}" fill="${couleur}" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`;
  }
  return s;
}

function immeuble(x, w, hauteur, couleur, fenetre, r, opt = {}) {
  const base = opt.base || SOL;
  const y = base - hauteur;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${hauteur}" fill="${couleur}"/>`;
  if (opt.toit === 'pointu') s += `<polygon points="${x - 4},${y} ${x + w / 2},${y - w * 0.36} ${x + w + 4},${y}" fill="${opt.toitCouleur || couleur}"/>`;
  if (opt.toit === 'mansarde') s += `<polygon points="${x - 6},${y} ${x + 10},${y - 28} ${x + w - 10},${y - 28} ${x + w + 6},${y}" fill="${opt.toitCouleur || couleur}"/>`;
  if (opt.toit === 'rond') s += `<path d="M${x},${y} Q${x + w / 2},${y - w * 0.7} ${x + w},${y} Z" fill="${couleur}"/>`;
  if (fenetre) {
    const cols = Math.max(1, Math.floor((w - 14) / 22));
    const rangs = Math.max(1, Math.floor((hauteur - 24) / 30));
    for (let j = 0; j < rangs; j++) {
      for (let i = 0; i < cols; i++) {
        if (r() > 0.25) s += `<rect x="${x + 10 + i * 22}" y="${y + 14 + j * 30}" width="10" height="16" rx="2" fill="${fenetre}"/>`;
      }
    }
  }
  return s;
}

/** Une rangée d'immeubles de x0 à x1. */
function rangee(x0, x1, graine, { largeur, haut, couleurs, fenetre, opt }) {
  const r = alea(graine);
  let s = '';
  let x = x0;
  while (x < x1) {
    const w = largeur[0] + r() * (largeur[1] - largeur[0]);
    const hh = haut[0] + r() * (haut[1] - haut[0]);
    s += immeuble(Math.round(x), Math.round(w), Math.round(hh), couleurs[Math.floor(r() * couleurs.length)], fenetre, r, opt);
    x += w + 4 + r() * 10;
  }
  return s;
}

function arbre(x, s, tronc, feuille, base = SOL) {
  return `<g transform="translate(${x} ${base}) scale(${s})"><rect x="-4" y="-50" width="8" height="50" fill="${tronc}"/>` +
    `<circle cx="0" cy="-70" r="28" fill="${feuille}"/><circle cx="-16" cy="-52" r="17" fill="${feuille}"/><circle cx="16" cy="-52" r="17" fill="${feuille}"/></g>`;
}

function palmier(x, s, tronc, feuille, base = SOL) {
  // Palmes : ellipses décalées puis tournées autour du sommet du tronc.
  let feuilles = '';
  for (const a of [-30, 10, 45, 150, 190, 222]) {
    feuilles += `<ellipse cx="28" cy="0" rx="28" ry="6" transform="rotate(${a})" fill="${feuille}"/>`;
  }
  return `<g transform="translate(${x} ${base}) scale(${s})"><path d="M-4,0 Q8,-50 0,-100 L6,-100 Q14,-50 4,0 Z" fill="${tronc}"/>` +
    `<g transform="translate(3 -100)">${feuilles}</g></g>`;
}

function lampadaire(x, couleur, lumiere, base = SOL) {
  return `<g transform="translate(${x} ${base})"><rect x="-3" y="-110" width="6" height="110" fill="${couleur}"/>` +
    `<rect x="-3" y="-110" width="26" height="5" fill="${couleur}"/><circle cx="21" cy="-100" r="8" fill="${lumiere}"/></g>`;
}

function banc(x, couleur, base = SOL) {
  return `<g transform="translate(${x} ${base})"><rect x="-30" y="-26" width="60" height="6" rx="2" fill="${couleur}"/>` +
    `<rect x="-30" y="-44" width="60" height="6" rx="2" fill="${couleur}"/><rect x="-26" y="-20" width="5" height="20" fill="${couleur}"/><rect x="21" y="-20" width="5" height="20" fill="${couleur}"/></g>`;
}

function notes(x, y, couleur) {
  return `<g class="derive"><g transform="translate(${x} ${y})" fill="${couleur}"><ellipse cx="0" cy="0" rx="9" ry="6.5" transform="rotate(-20)"/>` +
    `<rect x="7" y="-34" width="3.5" height="34"/><path d="M10,-34 Q26,-26 20,-10 Q24,-24 10,-26 Z"/></g></g>`;
}

function drone(x, y, couleur, lumiere) {
  return `<g class="flotte"><g transform="translate(${x} ${y})"><ellipse cx="0" cy="0" rx="16" ry="6" fill="${couleur}"/>` +
    `<rect x="-26" y="-9" width="22" height="3" rx="1.5" fill="${couleur}"/><rect x="4" y="-9" width="22" height="3" rx="1.5" fill="${couleur}"/>` +
    `<circle cx="0" cy="6" r="3" fill="${lumiere}"/></g></g>`;
}

function bateau(x, y, coque, cabine, drapeau) {
  return `<g class="flotte"><g transform="translate(${x} ${y})"><path d="M0,0 L120,0 L104,22 L16,22 Z" fill="${coque}"/>` +
    `<rect x="26" y="-26" width="60" height="26" rx="4" fill="${cabine}"/><rect x="34" y="-18" width="12" height="10" fill="${coque}"/><rect x="54" y="-18" width="12" height="10" fill="${coque}"/>` +
    `<rect x="96" y="-44" width="3" height="44" fill="${coque}"/><polygon points="99,-44 122,-37 99,-30" fill="${drapeau}"/></g></g>`;
}

function panneauxSolaires(x, y, n, couleur, ligne) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const px = x + i * 74;
    s += `<polygon points="${px},${y} ${px + 62},${y} ${px + 50},${y + 24} ${px - 12},${y + 24}" fill="${couleur}"/>` +
      `<line x1="${px + 31}" y1="${y}" x2="${px + 19}" y2="${y + 24}" stroke="${ligne}" stroke-width="1.5"/>` +
      `<line x1="${px - 6}" y1="${y + 12}" x2="${px + 56}" y2="${y + 12}" stroke="${ligne}" stroke-width="1.5"/>` +
      `<rect x="${px + 17}" y="${y + 24}" width="4" height="10" fill="${ligne}"/>`;
  }
  return s;
}

function reservoir(x, largeur, hauteur, couleur, bande) {
  const y = SOL - hauteur;
  return `<rect x="${x}" y="${y}" width="${largeur}" height="${hauteur}" rx="10" fill="${couleur}"/>` +
    `<rect x="${x}" y="${y + hauteur * 0.35}" width="${largeur}" height="8" fill="${bande}"/>` +
    `<ellipse cx="${x + largeur / 2}" cy="${y + 2}" rx="${largeur / 2}" ry="7" fill="${bande}" opacity=".5"/>`;
}

function soleil(cx, cy, r, couleur) {
  return `<circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="${couleur}" opacity=".25"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${couleur}"/>`;
}

/* ---------- Décors par époque ---------- */

const DECORS = {
  /* 2007 : ville côtière, pont suspendu générique, panneau d'écran */
  ville(p) {
    const r = alea(7);
    const cables = `<path d="M1300,246 Q1440,250 1505,152 M1505,152 Q1705,292 1905,152 M1905,152 Q1970,250 2100,246" stroke="${p.moyen}" stroke-width="4" fill="none"/>`;
    const loin = nuage(300, 70, 1.2, '#fff') + nuage(1500, 50, 1, '#fff') + nuage(2100, 90, 1.3, '#fff') + soleil(1900, 80, 34, p.accent) +
      colline(p.loin, 262, 80, 160, 7, 0.7) +
      `<rect x="1300" y="246" width="800" height="9" fill="${p.moyen}"/><rect x="1500" y="150" width="11" height="110" fill="${p.moyen}"/><rect x="1900" y="150" width="11" height="110" fill="${p.moyen}"/>` + cables;
    const moyen = rangee(-20, W, 11, { largeur: [60, 110], haut: [90, 230], couleurs: [p.moyen, p.moyen2, p.loin], fenetre: p.clair, opt: { toit: 'pointu', toitCouleur: p.sombre } });
    const proche = `<rect x="0" y="${SOL - 4}" width="${W}" height="${H - SOL + 4}" fill="${p.sol}"/><rect x="0" y="${SOL - 4}" width="${W}" height="8" fill="${p.moyen}"/>` +
      `<g stroke="${p.clair}" stroke-width="6" opacity=".35">${Array.from({ length: 30 }, (_, i) => `<line x1="${60 + i * 80}" y1="345" x2="${100 + i * 80}" y2="345"/>`).join('')}</g>` +
      [260, 640, 1040, 1520, 1960].map((x) => lampadaire(x, p.sombre, p.accent, SOL + 14)).join('') +
      `<g transform="translate(780 ${SOL + 14})"><rect x="-4" y="-150" width="8" height="150" fill="${p.sombre}"/><rect x="-80" y="-230" width="160" height="92" rx="10" fill="${p.sombre}"/>` +
      Array.from({ length: 8 }, (_, i) => `<rect x="${-66 + (i % 4) * 34}" y="${-216 + Math.floor(i / 4) * 42}" width="26" height="30" rx="7" fill="${[p.accent, p.clair, p.loin, p.moyen2][(i + Math.floor(r() * 2)) % 4]}"/>`).join('') + '</g>' +
      arbre(1300, 0.9, p.sombre, '#4e8f5a', SOL + 14);
    return { loin, moyen, proche };
  },

  /* 2015 : salle de concert aux formes courbes dans un parc */
  salle(p) {
    const loin = nuage(260, 80, 1.1, '#fff') + nuage(1300, 60, 1.3, '#fff') + soleil(2000, 90, 32, p.accent) +
      colline(p.loin, 255, 70, 170, 21, 0.8) + colline(p.moyen2, 275, 50, 140, 22, 0.55);
    const salle = `<path d="M880,${SOL} L880,175 Q1060,80 1260,150 Q1480,225 1700,120 L1700,${SOL} Z" fill="${p.moyen}"/>` +
      `<path d="M880,175 Q1060,80 1260,150 L1260,${SOL} L880,${SOL} Z" fill="${p.moyen2}" opacity=".7"/>` +
      `<polygon points="1260,150 1480,225 1480,${SOL} 1260,${SOL}" fill="${p.sombre}" opacity=".35"/>` +
      Array.from({ length: 12 }, (_, i) => `<rect x="${910 + i * 62}" y="${215 + (i % 3) * 8}" width="12" height="${SOL - 215 - (i % 3) * 8}" rx="3" fill="${p.clair}" opacity=".85"/>`).join('') +
      `<rect x="1700" y="190" width="220" height="${SOL - 190}" fill="${p.moyen2}"/><rect x="1730" y="215" width="160" height="14" rx="7" fill="${p.accent}"/>` +
      `<rect x="540" y="215" width="260" height="${SOL - 215}" fill="${p.moyen2}"/><rect x="565" y="240" width="210" height="14" rx="7" fill="${p.accent}"/>`;
    const moyen = salle + arbre(220, 1.1, p.sombre, p.loin) + arbre(420, 0.9, p.sombre, p.moyen2) + arbre(2100, 1.1, p.sombre, p.loin) + arbre(2280, 0.9, p.sombre, p.moyen2) +
      notes(1000, 120, p.accent) + notes(1500, 90, p.clair);
    const proche = `<rect x="0" y="${SOL - 4}" width="${W}" height="${H - SOL + 4}" fill="${p.sol}"/><rect x="0" y="${SOL - 4}" width="${W}" height="8" fill="${p.moyen2}"/>` +
      [340, 960, 1420, 2000].map((x) => banc(x, p.clair, SOL + 14)).join('') +
      Array.from({ length: 22 }, (_, i) => `<circle cx="${80 + i * 105}" cy="${338 + (i % 3) * 4}" r="6" fill="${[p.accent, p.clair, p.loin][i % 3]}"/>`).join('') +
      notes(700, 200, p.accent) + notes(1780, 210, p.clair) + lampadaire(620, p.clair, p.accent, SOL + 14) + lampadaire(1640, p.clair, p.accent, SOL + 14);
    return { loin, moyen, proche };
  },

  /* 2024 : fleuve, ponts, bateaux, silhouette de tour en treillis (générique) */
  seine(p) {
    const r = alea(24);
    const tour = `<polygon points="1020,300 1040,215 1044,150 1049,70 1051,70 1056,150 1060,215 1080,300 1066,300 1050,245 1034,300" fill="${p.moyen}"/>` +
      `<rect x="1030" y="212" width="40" height="6" fill="${p.moyen}"/><rect x="1041" y="146" width="18" height="5" fill="${p.moyen}"/>`;
    const loin = nuage(240, 70, 1.2, '#fff') + nuage(1500, 56, 1, '#fff') + nuage(2000, 100, 1.3, '#fff') + soleil(1750, 76, 30, p.accent) +
      colline(p.loin, 270, 60, 170, 24, 0.7) + tour;
    const quai = 262;
    const moyen = rangee(-20, W, 3, { largeur: [90, 130], haut: [90, 140], couleurs: [p.clair, '#e6dcc6'], fenetre: p.moyen, opt: { base: quai, toit: 'mansarde', toitCouleur: p.moyen } }) +
      `<rect x="0" y="${quai}" width="${W}" height="${SOL - quai + 4}" fill="${p.eau}"/>` +
      Array.from({ length: 40 }, (_, i) => `<path d="M${i * 62 + (i % 3) * 8},${quai + 12 + (i % 4) * 7} q10,-6 20,0" stroke="${p.clair}" stroke-width="2" fill="none" opacity=".5"/>`).join('') +
      `<rect x="180" y="${quai - 10}" width="700" height="12" fill="${p.clair}"/>` +
      Array.from({ length: 5 }, (_, i) => `<path d="M${200 + i * 140},${quai + 2} a50,26 0 0 1 100,0 Z" fill="${p.eau}"/>`).join('') +
      bateau(260, quai + 2, p.sombre, p.clair, p.accent) + bateau(1300, quai + 2, p.moyen, p.clair, '#2d6a4f') + bateau(1850, quai + 2, p.sombre, p.clair, '#f4a261');
    const proche = `<rect x="0" y="${SOL - 4}" width="${W}" height="${H - SOL + 4}" fill="${p.sol}"/>` +
      `<rect x="0" y="${SOL - 4}" width="${W}" height="10" fill="${p.moyen2}"/>` +
      Array.from({ length: 40 }, (_, i) => `<rect x="${i * 62}" y="${SOL + 6}" width="58" height="24" rx="3" fill="${p.moyen}" opacity=".5"/>`).join('') +
      `<rect x="0" y="${SOL - 30}" width="${W}" height="6" fill="${p.clair}"/>` +
      Array.from({ length: 60 }, (_, i) => `<rect x="${i * 40 + 6}" y="${SOL - 24}" width="5" height="22" fill="${p.clair}"/>`).join('') +
      [200, 700, 1180, 1660, 2150].map((x) => lampadaire(x, p.sombre, p.accent, SOL + 22)).join('') +
      arbre(480, 0.9, p.sombre, '#4e8f5a', SOL + 22) + arbre(1450, 0.9, p.sombre, '#4e8f5a', SOL + 22);
    void r;
    return { loin, moyen, proche };
  },

  /* 2030 (imaginé) : usine de dessalement solaire au bord de la mer */
  dessalement(p) {
    const loin = nuage(300, 70, 1.1, '#fff') + nuage(1700, 56, 1.2, '#fff') + soleil(1200, 150, 54, '#ffd166') +
      `<rect x="0" y="212" width="${W}" height="${H - 212}" fill="${p.eau}"/>` +
      Array.from({ length: 36 }, (_, i) => `<rect x="${i * 70 + (i % 2) * 20}" y="${222 + (i % 5) * 12}" width="${34 + (i % 3) * 12}" height="3" rx="1.5" fill="${p.clair}" opacity=".5"/>`).join('') +
      colline(p.loin, 262, 40, 190, 31, 0.9);
    const moyen = panneauxSolaires(120, 250, 8, p.sombre, p.clair) + panneauxSolaires(1560, 250, 9, p.sombre, p.clair) +
      reservoir(780, 70, 90, p.clair, p.accent) + reservoir(870, 70, 70, p.clair, p.accent) +
      `<rect x="980" y="120" width="26" height="${SOL - 120}" fill="${p.clair}"/><rect x="966" y="112" width="54" height="16" rx="6" fill="${p.accent}"/>` +
      `<rect x="1020" y="230" width="150" height="${SOL - 230}" fill="${p.moyen2}"/><rect x="1038" y="248" width="30" height="24" fill="${p.clair}"/><rect x="1090" y="248" width="30" height="24" fill="${p.clair}"/>` +
      `<rect x="780" y="${SOL - 14}" width="400" height="9" fill="${p.accent}"/>` +
      immeuble(2220, 70, 64, p.clair, null, alea(1), {}) + immeuble(2300, 80, 80, p.clair, null, alea(1), {}) +
      `<rect x="2236" y="${SOL - 40}" width="14" height="24" fill="${p.moyen2}"/><rect x="2328" y="${SOL - 44}" width="14" height="28" fill="${p.moyen2}"/>` +
      palmier(60, 0.9, p.sol, '#3f8f5f') + palmier(2150, 1, p.sol, '#3f8f5f');
    const proche = `<rect x="0" y="${SOL - 4}" width="${W}" height="${H - SOL + 4}" fill="${p.sol}"/><rect x="0" y="${SOL - 4}" width="${W}" height="8" fill="${p.moyen}"/>` +
      `<rect x="0" y="${SOL + 24}" width="${W}" height="10" fill="${p.accent}"/>` +
      Array.from({ length: 24 }, (_, i) => `<rect x="${i * 100 + 40}" y="${SOL + 21}" width="8" height="16" fill="${p.clair}"/>`).join('') +
      palmier(330, 1.2, p.sombre, '#2e7d52', SOL + 14) + palmier(1400, 1.1, p.sombre, '#2e7d52', SOL + 14) + palmier(2000, 1.2, p.sombre, '#2e7d52', SOL + 14) +
      Array.from({ length: 10 }, (_, i) => `<path d="M${200 + i * 230},${SOL + 10} q6,-12 12,0 q-6,10 -12,0 Z" fill="${p.accent}" opacity=".9"/>`).join('');
    return { loin, moyen, proche };
  },

  /* 2040 (imaginé) : ville nocturne, tours vertes, drones, clinique */
  medecin(p) {
    const r = alea(40);
    const loin = etoiles(70, 4, '#fff') + `<circle cx="1900" cy="80" r="34" fill="${p.accent}" opacity=".9"/><circle cx="1914" cy="72" r="30" fill="${p.ciel[0]}"/>` +
      rangee(-20, W, 41, { largeur: [50, 90], haut: [110, 230], couleurs: [p.loin], fenetre: null, opt: { base: SOL } }) + drone(500, 130, p.clair, p.accent) + drone(1600, 100, p.clair, p.accent);
    let tours = `<defs><linearGradient id="verre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.moyen2}"/><stop offset="1" stop-color="${p.moyen}"/></linearGradient></defs>`;
    let x = -10;
    while (x < W) {
      const w = 60 + r() * 60;
      const hh = 120 + r() * 150;
      tours += `<rect x="${x.toFixed(0)}" y="${SOL - hh}" width="${w.toFixed(0)}" height="${hh.toFixed(0)}" rx="10" fill="url(#verre)"/>`;
      for (let j = 0; j < Math.floor(hh / 36); j++) {
        tours += `<rect x="${(x + 8).toFixed(0)}" y="${(SOL - hh + 16 + j * 36).toFixed(0)}" width="${(w - 16).toFixed(0)}" height="5" rx="2.5" fill="${j % 3 === 0 ? p.accent : p.clair}" opacity=".6"/>`;
        if (j % 4 === 2) tours += `<rect x="${(x - 3).toFixed(0)}" y="${(SOL - hh + 26 + j * 36).toFixed(0)}" width="${(w * 0.5).toFixed(0)}" height="9" rx="4" fill="#2fbf71"/>`;
      }
      x += w + 8 + r() * 12;
    }
    const clinique = `<rect x="1060" y="190" width="240" height="${SOL - 190}" rx="14" fill="${p.clair}"/><rect x="1150" y="206" width="60" height="16" fill="${p.accent}"/><rect x="1172" y="184" width="16" height="60" fill="${p.accent}"/>` +
      `<rect x="1090" y="262" width="40" height="38" rx="6" fill="${p.moyen2}"/><rect x="1230" y="262" width="40" height="38" rx="6" fill="${p.moyen2}"/>`;
    const moyen = tours + clinique + drone(800, 150, p.clair, p.accent) + drone(1900, 170, p.clair, p.accent);
    const proche = `<rect x="0" y="${SOL - 4}" width="${W}" height="${H - SOL + 4}" fill="${p.sol}"/><rect x="0" y="${SOL - 4}" width="${W}" height="5" fill="${p.accent}"/>` +
      Array.from({ length: 20 }, (_, i) => `<rect x="${i * 130 + 30}" y="${SOL + 28}" width="70" height="4" rx="2" fill="${p.accent}" opacity=".5"/>`).join('') +
      [300, 900, 1500, 2100].map((x) => `<g transform="translate(${x} ${SOL + 14})"><rect x="-3" y="-100" width="6" height="100" fill="${p.clair}"/><circle cx="0" cy="-104" r="12" fill="none" stroke="${p.accent}" stroke-width="4"/></g>`).join('') +
      arbre(640, 0.9, p.clair, '#2fbf71', SOL + 14) + arbre(1720, 1, p.clair, '#2fbf71', SOL + 14) + banc(1000, p.accent, SOL + 14);
    return { loin, moyen, proche };
  },

  /* 2046 (imaginé) : ville connectée, réseau de liens lumineux, bus et feux */
  connectee(p) {
    const r = alea(46);
    let grille = '';
    for (let i = 0; i < 9; i++) grille += `<line x1="0" y1="${200 + i * 12}" x2="${W}" y2="${200 + i * 12}" stroke="${p.accent}" stroke-width="1" opacity="${(0.08 + i * 0.02).toFixed(2)}"/>`;
    const loin = etoiles(50, 6, '#fff') + `<circle cx="600" cy="110" r="64" fill="none" stroke="${p.accent}" stroke-width="3" opacity=".5"/><circle cx="600" cy="110" r="42" fill="none" stroke="${p.accent}" stroke-width="2" opacity=".5"/>` +
      grille + colline(p.loin, 266, 70, 150, 47, 0.8);
    let tours = '';
    const noeuds = [];
    let x = -10;
    while (x < W) {
      const w = 70 + r() * 70;
      const hh = 110 + r() * 150;
      tours += `<path d="M${x.toFixed(0)},${SOL} L${x.toFixed(0)},${(SOL - hh + 30).toFixed(0)} Q${x.toFixed(0)},${SOL - hh} ${(x + 30).toFixed(0)},${SOL - hh} L${(x + w - 30).toFixed(0)},${SOL - hh} Q${(x + w).toFixed(0)},${SOL - hh} ${(x + w).toFixed(0)},${(SOL - hh + 30).toFixed(0)} L${(x + w).toFixed(0)},${SOL} Z" fill="${r() > 0.5 ? p.moyen : p.moyen2}"/>`;
      for (let j = 0; j < Math.floor((hh - 40) / 28); j++) {
        tours += `<rect x="${(x + 12).toFixed(0)}" y="${(SOL - hh + 36 + j * 28).toFixed(0)}" width="${(w - 24).toFixed(0)}" height="6" rx="3" fill="${p.clair}" opacity="${j % 2 ? 0.35 : 0.65}"/>`;
      }
      noeuds.push([x + w / 2, SOL - hh - 6]);
      x += w + 10 + r() * 12;
    }
    let liens = '';
    for (let i = 0; i < noeuds.length - 1; i++) {
      liens += `<line class="flux" x1="${noeuds[i][0].toFixed(0)}" y1="${noeuds[i][1].toFixed(0)}" x2="${noeuds[i + 1][0].toFixed(0)}" y2="${noeuds[i + 1][1].toFixed(0)}" stroke="${p.accent}" stroke-width="2" stroke-dasharray="6 8"/>`;
      liens += `<circle cx="${noeuds[i][0].toFixed(0)}" cy="${noeuds[i][1].toFixed(0)}" r="6" fill="${p.accent}"/>`;
    }
    const bus = `<g class="flotte"><g transform="translate(1500 ${SOL - 44})"><rect x="0" y="0" width="150" height="40" rx="12" fill="${p.accent}"/>` +
      Array.from({ length: 5 }, (_, i) => `<rect x="${12 + i * 27}" y="8" width="20" height="14" rx="3" fill="${p.sombre}"/>`).join('') +
      `<circle cx="32" cy="42" r="9" fill="${p.sombre}"/><circle cx="118" cy="42" r="9" fill="${p.sombre}"/></g></g>`;
    const moyen = tours + liens + bus;
    const feu = (fx) => `<g transform="translate(${fx} ${SOL + 14})"><rect x="-3" y="-120" width="6" height="120" fill="${p.clair}"/><rect x="-12" y="-150" width="24" height="44" rx="8" fill="${p.sombre}"/>` +
      `<circle cx="0" cy="-138" r="5" fill="#ef476f"/><circle cx="0" cy="-124" r="5" fill="${p.accent}"/><circle cx="0" cy="-110" r="0.1" fill="#06d6a0"/>` +
      `<circle cx="0" cy="-150" r="22" fill="none" stroke="${p.accent}" stroke-width="2" stroke-dasharray="4 6" opacity=".7"/></g>`;
    const proche = `<rect x="0" y="${SOL - 4}" width="${W}" height="${H - SOL + 4}" fill="${p.sol}"/><rect x="0" y="${SOL - 4}" width="${W}" height="6" fill="${p.accent}" opacity=".7"/>` +
      Array.from({ length: 22 }, (_, i) => `<rect x="${i * 120 + 20}" y="${SOL + 36}" width="64" height="6" rx="3" fill="${p.clair}" opacity=".6"/>`).join('') +
      [260, 820, 1380, 1980].map(feu).join('') + lampadaire(560, p.clair, p.accent, SOL + 14) + lampadaire(1200, p.clair, p.accent, SOL + 14) +
      `<path d="M581,${SOL - 96} Q890,${SOL - 200} 1221,${SOL - 96}" stroke="${p.accent}" stroke-width="2" fill="none" stroke-dasharray="6 8" class="flux"/>`;
    return { loin, moyen, proche };
  }
};

/** Renvoie le contenu SVG des trois plans pour une époque. */
export function fabriquerDecor(cle, palette) {
  const f = DECORS[cle] || DECORS.ville;
  return f(palette);
}

/** Enveloppe un contenu dans un <svg> de la taille du monde. */
export function envelopperSVG(contenu) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" focusable="false">${contenu}</svg>`;
}

/* ---------- Personnages et points d'intérêt ---------- */

/** Personnage générique « flat design » (aucune ressemblance réelle). */
export function svgPersonnage({ peau, cheveux, haut, bas }, accent) {
  return `<svg viewBox="0 0 60 110" width="60" height="110" aria-hidden="true" focusable="false">` +
    `<ellipse cx="30" cy="106" rx="19" ry="4" fill="#000" opacity=".25"/>` +
    `<g class="jambe jambe-g"><rect x="21" y="68" width="8" height="34" rx="4" fill="${bas}"/><rect x="18" y="97" width="14" height="7" rx="3.5" fill="#1c1c28"/></g>` +
    `<g class="jambe jambe-d"><rect x="31" y="68" width="8" height="34" rx="4" fill="${bas}"/><rect x="29" y="97" width="14" height="7" rx="3.5" fill="#1c1c28"/></g>` +
    `<g class="bras bras-g"><rect x="9" y="38" width="8" height="32" rx="4" fill="${haut}"/><circle cx="13" cy="72" r="4.5" fill="${peau}"/></g>` +
    `<g class="bras bras-d"><rect x="43" y="38" width="8" height="32" rx="4" fill="${haut}"/><circle cx="47" cy="72" r="4.5" fill="${peau}"/></g>` +
    `<rect x="16" y="34" width="28" height="42" rx="11" fill="${haut}"/><rect x="16" y="60" width="28" height="6" fill="${accent}"/>` +
    `<circle cx="30" cy="20" r="13" fill="${peau}"/>` +
    `<path d="M17,20 Q17,5 31,6 Q44,6 43,20 Q38,12 30,13 Q22,13 17,20 Z" fill="${cheveux}"/>` +
    `<circle cx="26" cy="21" r="1.7" fill="#1c1c28"/><circle cx="34" cy="21" r="1.7" fill="#1c1c28"/>` +
    `<path d="M26,27 Q30,30.5 34,27" stroke="#1c1c28" fill="none" stroke-width="1.7" stroke-linecap="round"/></svg>`;
}

/** Borne d'information : pilier et écran lumineux. */
export function svgBorne(p) {
  return `<svg viewBox="0 0 80 130" width="80" height="130" aria-hidden="true" focusable="false">` +
    `<ellipse cx="40" cy="126" rx="30" ry="5" fill="#000" opacity=".25"/>` +
    `<rect x="30" y="60" width="20" height="62" rx="4" fill="${p.sombre}"/><rect x="16" y="116" width="48" height="8" rx="4" fill="${p.sombre}"/>` +
    `<rect x="6" y="8" width="68" height="58" rx="10" fill="${p.sombre}"/><rect x="13" y="15" width="54" height="44" rx="6" fill="${p.accent}"/>` +
    `<rect x="20" y="24" width="40" height="5" rx="2.5" fill="${p.sombre}" opacity=".75"/><rect x="20" y="35" width="32" height="5" rx="2.5" fill="${p.sombre}" opacity=".75"/><rect x="20" y="46" width="38" height="5" rx="2.5" fill="${p.sombre}" opacity=".75"/></svg>`;
}

/** Station de défi : piédestal et losange lumineux. */
export function svgDefi(p) {
  return `<svg viewBox="0 0 90 130" width="90" height="130" aria-hidden="true" focusable="false">` +
    `<ellipse cx="45" cy="124" rx="34" ry="6" fill="#000" opacity=".25"/>` +
    `<polygon points="20,122 70,122 62,70 28,70" fill="${p.sombre}"/><rect x="22" y="62" width="46" height="10" rx="5" fill="${p.moyen2}"/>` +
    `<ellipse cx="45" cy="58" rx="28" ry="8" fill="none" stroke="${p.accent}" stroke-width="3"/>` +
    `<polygon points="45,6 62,34 45,62 28,34" fill="${p.accent}" class="gemme"/><polygon points="45,6 62,34 45,34" fill="#fff" opacity=".35"/></svg>`;
}

/** Marqueur flottant au-dessus d'un point d'intérêt (forme + lettre, pas seulement une couleur). */
export function svgMarqueur(type) {
  const icones = {
    borne: '<rect x="22" y="21" width="4" height="13" rx="2" fill="#14183a"/><circle cx="24" cy="15" r="2.8" fill="#14183a"/>',
    perso: '<path d="M12,14 h24 a4,4 0 0 1 4,4 v10 a4,4 0 0 1 -4,4 h-14 l-8,7 v-7 h-2 a4,4 0 0 1 -4,-4 v-10 a4,4 0 0 1 4,-4 z" fill="#14183a" transform="translate(0 -2)"/>',
    defi: '<circle cx="24" cy="24" r="12" fill="none" stroke="#14183a" stroke-width="3"/><circle cx="24" cy="24" r="6" fill="none" stroke="#14183a" stroke-width="3"/><circle cx="24" cy="24" r="1.8" fill="#14183a"/>'
  };
  return `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#14183a" stroke-width="3"/>${icones[type]}</svg>`;
}
