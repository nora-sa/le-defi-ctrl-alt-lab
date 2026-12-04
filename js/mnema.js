// Jumeau numérique Mnema : capteur de conservation des souvenirs (défi Ctrl+Alt+Lab).
import { h } from './dom.js';
import * as Etat from './state.js';
import { annoncer, jouerSon } from './a11y.js';

const SEUILS = {
  souvenir: 35,
  lux: 150,
  humidite: 65,
  temperature: 24
};

const HISTO_MAX = 60;
const TICK_MS = 800;

function bruits(amp = 1) {
  return (Math.random() + Math.random() + Math.random() - 1.5) * amp;
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function etatSouvenir(v) {
  if (v >= 70) return { cle: 'stable', libelle: 'Stable' };
  if (v >= SEUILS.souvenir) return { cle: 'fragile', libelle: 'Fragile' };
  return { cle: 'effacement', libelle: 'Effacement en cours' };
}

function objetVitrine() {
  const obtenus = Etat.objetsObtenus();
  if (obtenus.length) return obtenus[obtenus.length - 1];
  return Etat.JOUABLES.find((e) => !e.final) || Etat.JOUABLES[0];
}

/**
 * Monte l'écran Mnema dans le conteneur. Renvoie une fonction de nettoyage.
 */
export function monterMnema(conteneur) {
  const t0 = performance.now();
  const objet = objetVitrine();

  const sim = {
    souvenir: 78 + bruits(4),
    lux: 42,
    humidite: 48,
    temperature: 19.5,
    autoLux: false,
    forceDepassement: 0,
    alerteActive: false
  };

  const histo = {
    souvenir: [],
    lux: [],
    humidite: [],
    temperature: []
  };

  const elIdentite = h('section', { class: 'mnema-identite panneau-verre' },
    h('p', { class: 'mnema-badge' }, 'Jumeau numérique · myDiL'),
    h('h2', {}, 'Mnema'),
    h('p', { class: 'mnema-tagline' },
      'Capteur de conservation des souvenirs, installé dans chaque vitrine du musée de 2046.'),
    h('dl', { class: 'mnema-fiche' },
      h('dt', {}, 'Mesure'),
      h('dd', {}, 'Indice de souvenir, lumière (lux), humidité et température'),
      h('dt', {}, 'Lieu'),
      h('dd', {}, 'Vitrines du Musée des Époques · machine temporelle du hall'),
      h('dt', {}, 'Utilité'),
      h('dd', {},
        'Protège les réussites de l\'Humanité avant qu\'elles s\'effacent : trop de lumière ou d\'humidité accélère l\'oubli.')));

  const elObjet = h('div', { class: 'mnema-objet' },
    h('span', { class: 'mnema-objet-icone', 'aria-hidden': 'true', text: objet.objet.icone }),
    h('div', {},
      h('p', { class: 'mnema-objet-nom', text: objet.objet.nom }),
      h('p', { class: 'meta' }, `${objet.annee} · ${objet.lieu}`)));

  const elStatut = h('p', {
    class: 'mnema-statut',
    id: 'mnema-statut',
    role: 'status',
    'aria-live': 'polite'
  }, 'Stable');

  const elAlerte = h('div', {
    class: 'mnema-alerte',
    id: 'mnema-alerte',
    role: 'alert',
    'aria-live': 'assertive',
    hidden: true
  });

  const jaugeSouvenir = creerJauge({
    id: 'souvenir',
    label: 'Indice de souvenir',
    unite: '%',
    min: 0,
    max: 100,
    seuil: SEUILS.souvenir,
    sens: 'bas'
  });

  const jaugeLux = creerJauge({
    id: 'lux',
    label: 'Éclairage vitrine',
    unite: ' lux',
    min: 0,
    max: 220,
    seuil: SEUILS.lux,
    sens: 'haut'
  });

  const jaugeHR = creerJauge({
    id: 'humidite',
    label: 'Humidité',
    unite: ' %',
    min: 20,
    max: 90,
    seuil: SEUILS.humidite,
    sens: 'haut'
  });

  const jaugeTemp = creerJauge({
    id: 'temperature',
    label: 'Température',
    unite: ' °C',
    min: 10,
    max: 32,
    seuil: SEUILS.temperature,
    sens: 'haut'
  });

  const canvas = h('canvas', {
    class: 'mnema-courbe',
    width: 640,
    height: 180,
    'aria-label': 'Courbe de l\'indice de souvenir sur les 60 dernières secondes'
  });

  const elJournal = h('ul', { class: 'mnema-journal', 'aria-label': 'Journal des événements' });

  const btnDepassement = h('button', {
    type: 'button',
    class: 'btn btn-prim btn-grand',
    id: 'btn-mnema-depasse'
  }, 'Simuler un dépassement');

  const btnRestaurer = h('button', {
    type: 'button',
    class: 'btn btn-sec',
    id: 'btn-mnema-restaurer'
  }, 'Restaurer le souvenir');

  const racine = h('div', { class: 'mnema', id: 'mnema-racine' },
    elIdentite,
    h('section', { class: 'mnema-live panneau-verre', 'aria-labelledby': 'mnema-live-titre' },
      h('div', { class: 'mnema-live-tete' },
        h('div', {},
          h('h2', { id: 'mnema-live-titre' }, 'Salle des vitrines'),
          h('p', { class: 'aide' }, 'Mesures simulées en direct · mise à jour toutes les 0,8 s')),
        elStatut),
      elObjet,
      elAlerte,
      h('div', { class: 'mnema-jauges' },
        jaugeSouvenir.el,
        h('div', { class: 'mnema-jauges-secondaires' },
          jaugeLux.el, jaugeHR.el, jaugeTemp.el)),
      h('div', { class: 'mnema-graph' },
        h('h3', {}, 'Indice de souvenir (60 s)'),
        canvas),
      h('div', { class: 'mnema-actions' },
        btnDepassement,
        btnRestaurer),
      h('div', { class: 'mnema-journal-wrap' },
        h('h3', {}, 'Journal'),
        elJournal)));

  conteneur.replaceChildren(racine);

  function journaliser(msg) {
    const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    elJournal.prepend(h('li', {}, h('time', {}, heure), ' ', msg));
    while (elJournal.children.length > 8) elJournal.lastChild.remove();
  }

  function pousserHisto() {
    histo.souvenir.push(sim.souvenir);
    histo.lux.push(sim.lux);
    histo.humidite.push(sim.humidite);
    histo.temperature.push(sim.temperature);
    for (const k of Object.keys(histo)) {
      if (histo[k].length > HISTO_MAX) histo[k].shift();
    }
  }

  function dessinerCourbe() {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 640;
    const h = 180;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Fond + seuil
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, w, h);
    const ySeuil = h - (SEUILS.souvenir / 100) * (h - 16) - 8;
    ctx.strokeStyle = 'rgba(255,180,162,0.55)';
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(0, ySeuil);
    ctx.lineTo(w, ySeuil);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,180,162,0.75)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`seuil ${SEUILS.souvenir} %`, 8, ySeuil - 6);

    const pts = histo.souvenir;
    if (pts.length < 2) return;
    const alerte = sim.souvenir < SEUILS.souvenir;
    ctx.strokeStyle = alerte ? '#ff8a70' : '#3ddc97';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    pts.forEach((v, i) => {
      const x = (i / (HISTO_MAX - 1)) * (w - 8) + 4;
      const y = h - (clamp(v, 0, 100) / 100) * (h - 16) - 8;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  function majUI() {
    const et = etatSouvenir(sim.souvenir);
    jaugeSouvenir.maj(sim.souvenir);
    jaugeLux.maj(sim.lux);
    jaugeHR.maj(sim.humidite);
    jaugeTemp.maj(sim.temperature);

    elStatut.textContent = et.libelle;
    elStatut.dataset.etat = et.cle;
    racine.dataset.etat = et.cle;
    elObjet.style.setProperty('--mnema-flou', String(clamp((100 - sim.souvenir) / 100, 0, 1)));

    const horsLux = sim.lux > SEUILS.lux;
    const horsHR = sim.humidite > SEUILS.humidite;
    const horsT = sim.temperature > SEUILS.temperature;
    const horsSouvenir = sim.souvenir < SEUILS.souvenir;
    const alerte = horsSouvenir || horsLux || horsHR || horsT;

    if (alerte && !sim.alerteActive) {
      sim.alerteActive = true;
      jouerSon('erreur');
      const motifs = [];
      if (horsSouvenir) motifs.push(`indice de souvenir à ${sim.souvenir.toFixed(0)} %`);
      if (horsLux) motifs.push(`lumière à ${sim.lux.toFixed(0)} lux`);
      if (horsHR) motifs.push(`humidité à ${sim.humidite.toFixed(0)} %`);
      if (horsT) motifs.push(`température à ${sim.temperature.toFixed(1)} °C`);
      const msg = `${objet.objet.nom} s'efface. ${motifs.join(' · ')}. Le conservateur baisse les lumières.`;
      elAlerte.hidden = false;
      elAlerte.replaceChildren(
        h('strong', {}, 'Alerte seuil'),
        h('p', {}, msg));
      annoncer(msg);
      journaliser(msg);
      // Action automatique : baisse de lumière
      sim.autoLux = true;
    } else if (!alerte && sim.alerteActive) {
      sim.alerteActive = false;
      elAlerte.hidden = true;
      elAlerte.replaceChildren();
      journaliser('Vitrine stabilisée. Conservation nominale.');
      annoncer('Vitrine stabilisée.');
    }

    dessinerCourbe();
  }

  function tick() {
    const t = (performance.now() - t0) / 1000;

    // Cycles lents + bruit (climatisation / jour-nuit accéléré)
    const luxBase = 38 + 18 * Math.sin(t / 18) + bruits(2.2);
    const hrBase = 50 + 4 * Math.sin(t / 25 + 1) + bruits(0.8);
    const tempBase = 19.4 + 1.1 * Math.sin(t / 30) + bruits(0.15);

    if (sim.forceDepassement > 0) {
      sim.forceDepassement -= TICK_MS;
      sim.lux = clamp(sim.lux + 28 + bruits(4), 0, 220);
      sim.humidite = clamp(sim.humidite + 1.2, 20, 90);
      sim.temperature = clamp(sim.temperature + 0.35, 10, 32);
    } else if (sim.autoLux) {
      // Conservateur : ramène la lumière sous le seuil
      sim.lux += (55 - sim.lux) * 0.18 + bruits(1);
      sim.humidite += (hrBase - sim.humidite) * 0.08;
      sim.temperature += (tempBase - sim.temperature) * 0.08;
      if (sim.lux < 90 && sim.souvenir >= SEUILS.souvenir + 5) sim.autoLux = false;
    } else {
      sim.lux += (luxBase - sim.lux) * 0.22;
      sim.humidite += (hrBase - sim.humidite) * 0.15;
      sim.temperature += (tempBase - sim.temperature) * 0.12;
    }

    sim.lux = clamp(sim.lux, 0, 220);
    sim.humidite = clamp(sim.humidite, 20, 90);
    sim.temperature = clamp(sim.temperature, 10, 32);

    // L'indice de souvenir dépend des conditions (couplage crédible)
    let derive = -0.12; // oubli lent naturel
    if (sim.lux > SEUILS.lux) derive -= (sim.lux - SEUILS.lux) / 40;
    else if (sim.lux > 100) derive -= 0.18;
    if (sim.humidite > SEUILS.humidite) derive -= (sim.humidite - SEUILS.humidite) / 25;
    if (sim.temperature > SEUILS.temperature) derive -= (sim.temperature - SEUILS.temperature) * 0.35;
    if (sim.lux < 70 && sim.humidite < 58 && sim.temperature < 22) derive += 0.35; // récupération lente

    if (sim.forceDepassement > 0) derive -= 4.5;

    sim.souvenir = clamp(sim.souvenir + derive + bruits(0.35), 0, 100);

    pousserHisto();
    majUI();
  }

  btnDepassement.addEventListener('click', () => {
    sim.forceDepassement = 4500;
    sim.souvenir = Math.min(sim.souvenir, 28);
    sim.lux = Math.max(sim.lux, 175);
    journaliser('Simulation de dépassement déclenchée (pic de lumière + chute du souvenir).');
    annoncer('Simulation de dépassement en cours.');
    tick();
  });

  btnRestaurer.addEventListener('click', () => {
    sim.forceDepassement = 0;
    sim.autoLux = true;
    sim.souvenir = clamp(sim.souvenir + 42, 0, 96);
    sim.lux = Math.min(sim.lux, 60);
    journaliser(`Souvenir « ${objet.objet.nom} » restauré. Indice remonté.`);
    jouerSon('succes');
    annoncer('Souvenir restauré.');
    tick();
  });

  // Amorçage de l'historique
  for (let i = 0; i < 12; i++) {
    pousserHisto();
  }
  journaliser(`Mnema en ligne · surveillance de « ${objet.objet.nom} ».`);
  majUI();

  const id = window.setInterval(tick, TICK_MS);
  return () => {
    window.clearInterval(id);
    conteneur.replaceChildren();
  };
}

function creerJauge({ id, label, unite, min, max, seuil, sens }) {
  const valeurEl = h('p', { class: 'mnema-jauge-valeur', id: `mnema-val-${id}` }, '—');
  const barre = h('div', { class: 'mnema-jauge-barre', role: 'presentation' },
    h('div', { class: 'mnema-jauge-remplissage' }));
  const el = h('div', {
    class: 'mnema-jauge',
    dataset: { id },
    role: 'meter',
    'aria-valuemin': String(min),
    'aria-valuemax': String(max),
    'aria-valuenow': String(min),
    'aria-label': label
  },
    h('p', { class: 'mnema-jauge-label' }, label),
    valeurEl,
    barre,
    h('p', { class: 'mnema-jauge-seuil aide' },
      sens === 'bas' ? `Alerte sous ${seuil}${unite}` : `Alerte au-dessus de ${seuil}${unite}`));

  const fill = barre.firstElementChild;

  return {
    el,
    maj(v) {
      const pct = ((v - min) / (max - min)) * 100;
      fill.style.width = `${clamp(pct, 0, 100)}%`;
      const texte = id === 'temperature' ? v.toFixed(1) : v.toFixed(0);
      valeurEl.textContent = `${texte}${unite}`;
      el.setAttribute('aria-valuenow', texte);
      const hors = sens === 'bas' ? v < seuil : v > seuil;
      el.dataset.alerte = hors ? '1' : '0';
      if (id === 'souvenir') {
        fill.style.width = `${clamp(v, 0, 100)}%`;
      }
    }
  };
}
