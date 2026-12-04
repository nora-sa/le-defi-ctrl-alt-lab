// Les 4 mécaniques de défi (+ la variante « ordre_final »).
// Chaque défi est une fonction indépendante : defi(conteneur, donnees, onSuccess, ctx)
// qui renvoie { destroy(), hint() }. Ajouter une époque ne demande que des données.
import { h, melanger, texteSur } from './dom.js';
import { jouerNote, jouerSon, getReglages, setReglage, annoncer } from './a11y.js';

/** Zone de retour (aria-live) avec une icône : l'information n'est jamais transmise par la couleur seule. */
function creerRetour() {
  const el = h('p', { class: 'retour', role: 'status', 'aria-live': 'polite' });
  return {
    el,
    dire(message, type = 'info') {
      const icones = { ok: '✔', info: 'ℹ', aide: '💡', erreur: '↻' };
      el.className = 'retour retour-' + type;
      el.replaceChildren(h('span', { class: 'retour-icone', 'aria-hidden': 'true' }, icones[type] || 'ℹ'), h('span', {}, message));
    }
  };
}

/* ====================== 1. CHOIX ====================== */

export function defiChoix(conteneur, donnees, onSuccess) {
  const retour = creerRetour();
  let fini = false;
  const options = melanger(donnees.options.map((texte, i) => ({ texte, bonne: i === donnees.bonne })));

  const boutons = options.map((opt) => {
    const marque = h('span', { class: 'choix-marque', 'aria-hidden': 'true' });
    const b = h('button', { type: 'button', class: 'btn btn-choix' }, marque, h('span', { text: opt.texte }));
    b.addEventListener('click', () => {
      if (fini || b.getAttribute('aria-disabled') === 'true') return;
      if (opt.bonne) {
        fini = true;
        marque.textContent = '✔';
        b.classList.add('juste');
        boutons.forEach((x) => x.setAttribute('aria-disabled', 'true'));
        retour.dire('Bravo, c\'est la bonne réponse !', 'ok');
        jouerSon('succes');
        onSuccess();
      } else {
        marque.textContent = '✖';
        b.classList.add('essaye');
        b.setAttribute('aria-disabled', 'true');
        b.append(h('span', { class: 'sr-seul' }, ' (essayé, ce n\'est pas la bonne réponse)'));
        retour.dire('Pas tout à fait, mais chercher fait partie du jeu. Relis la question, ou appuie sur « Indice ».', 'erreur');
        jouerSon('erreur');
      }
    });
    return b;
  });

  conteneur.replaceChildren(
    donnees.consigne ? h('p', { class: 'defi-consigne', text: donnees.consigne }) : null,
    donnees.contexte
      ? h('ul', { class: 'defi-contexte', 'aria-label': 'Informations utiles' }, donnees.contexte.map((t) => h('li', { text: t })))
      : null,
    h('fieldset', { class: 'defi-choix' }, h('legend', { text: donnees.question }), boutons.map((b) => h('div', {}, b))),
    retour.el
  );
  return { destroy() {}, hint() {} };
}

/* ====================== 2. MÉLODIE ====================== */

export function defiMelodie(conteneur, donnees, onSuccess) {
  const retour = creerRetour();
  const ctrl = new AbortController();
  const minuteurs = [];
  const attendu = donnees.sequence;
  const pas = Math.max(700, donnees.intervalle || 900); // au plus ~1,4 flash par seconde (limite : 3)
  let saisie = [];
  let lecture = false;
  let fini = false;

  const parNom = Object.fromEntries(donnees.notes.map((n) => [n.nom, n]));
  const pads = donnees.notes.map((n) => {
    const b = h('button', {
      type: 'button', class: 'pad', dataset: { note: n.nom },
      'aria-label': `Note ${n.nom}, touche ${n.lettre}, ${n.couleurNom}`,
      style: { background: n.couleur, color: texteSur(n.couleur) }
    },
    h('span', { class: 'pad-motif', 'aria-hidden': 'true' }, n.motif),
    h('span', { class: 'pad-lettre', 'aria-hidden': 'true' }, n.lettre),
    h('span', { class: 'pad-nom', 'aria-hidden': 'true' }, n.nom),
    h('span', { class: 'pad-couleur', 'aria-hidden': 'true' }, n.couleurNom));
    b.addEventListener('click', () => jouerPad(n.nom));
    return b;
  });

  const puces = attendu.map((_, i) => h('li', { class: 'puce-note', 'aria-label': `Note ${i + 1} : vide` }, '?'));
  const partition = h('ol', { class: 'partition', 'aria-label': 'Notes jouées' }, puces);
  const melodieTexte = h('p', { class: 'melodie-texte' });
  const btnEcouter = h('button', { type: 'button', class: 'btn btn-prim', onclick: () => ecouter() }, h('span', { 'aria-hidden': 'true', text: '▶ ' }), 'Écouter la mélodie');
  const btnSon = h('button', {
    type: 'button', class: 'btn btn-sec', 'aria-pressed': String(getReglages().son),
    onclick: () => {
      setReglage('son', !getReglages().son);
      majSon();
    }
  });
  const infoSon = h('p', { class: 'aide' });

  function majSon() {
    const actif = getReglages().son;
    btnSon.setAttribute('aria-pressed', String(actif));
    btnSon.textContent = actif ? '🔊 Son activé' : '🔇 Son coupé';
    infoSon.textContent = actif
      ? 'Chaque note est aussi affichée en couleur, en lettre et en texte.'
      : 'Le son est coupé : la mélodie est montrée par les couleurs, les lettres et le texte. Tu peux activer le son si tu le souhaites.';
  }
  majSon();

  function majPuces() {
    puces.forEach((p, i) => {
      const nom = saisie[i];
      p.textContent = nom ? nom : '?';
      p.setAttribute('aria-label', nom ? `Note ${i + 1} : ${nom}` : `Note ${i + 1} : vide`);
      p.classList.toggle('remplie', !!nom);
    });
  }

  function activerPad(nom, duree = 450) {
    const pad = pads.find((p) => p.dataset.note === nom);
    if (!pad) return;
    pad.classList.add('actif');
    jouerNote(nom);
    minuteurs.push(window.setTimeout(() => pad.classList.remove('actif'), duree));
  }

  function bloquer(etat) {
    lecture = etat;
    pads.forEach((p) => p.toggleAttribute('data-bloque', etat));
    btnEcouter.disabled = etat;
  }

  function ecouter() {
    if (lecture || fini) return;
    saisie = [];
    majPuces();
    bloquer(true);
    retour.dire('Écoute attentivement… chaque note est annoncée.', 'info');
    attendu.forEach((nom, i) => {
      minuteurs.push(window.setTimeout(() => {
        activerPad(nom);
        const n = parNom[nom];
        retour.dire(`Note ${i + 1} sur ${attendu.length} : ${nom} (touche ${n.lettre}, ${n.couleurNom})`, 'info');
      }, 400 + i * pas));
    });
    minuteurs.push(window.setTimeout(() => {
      bloquer(false);
      melodieTexte.textContent = 'Mélodie entendue : ' + attendu.join(' – ') + '.';
      retour.dire('À toi de jouer ! Rejoue la mélodie avec les quatre touches. Tu peux la réécouter quand tu veux.', 'info');
      pads[0].focus();
    }, 400 + attendu.length * pas));
  }

  function jouerPad(nom) {
    if (fini) return;
    if (lecture) { retour.dire('Attends la fin de la mélodie, puis c\'est à toi.', 'info'); return; }
    if (!melodieTexte.textContent) { retour.dire('Écoute d\'abord la mélodie avec le bouton « Écouter la mélodie ».', 'info'); return; }
    activerPad(nom, 300);
    const n = parNom[nom];
    saisie.push(nom);
    const i = saisie.length - 1;
    majPuces();
    if (saisie[i] !== attendu[i]) {
      jouerSon('erreur');
      retour.dire(`Tu as joué ${nom} (touche ${n.lettre}) : ce n'est pas la bonne note. Pas de souci, recommence depuis le début, ou réécoute la mélodie.`, 'erreur');
      saisie = [];
      minuteurs.push(window.setTimeout(majPuces, 900));
      return;
    }
    if (saisie.length === attendu.length) {
      fini = true;
      pads.forEach((p) => p.toggleAttribute('data-bloque', true));
      btnEcouter.disabled = true;
      retour.dire('Magnifique, c\'est la bonne mélodie !', 'ok');
      jouerSon('succes');
      onSuccess();
    } else {
      retour.dire(`Tu as joué ${nom} (touche ${n.lettre}). Bien ! ${saisie.length} note${saisie.length > 1 ? 's' : ''} sur ${attendu.length}.`, 'ok');
    }
  }

  // Raccourcis clavier : la lettre de chaque pad.
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const note = donnees.notes.find((n) => n.lettre.toLowerCase() === e.key.toLowerCase());
    if (note) {
      e.preventDefault();
      jouerPad(note.nom);
    }
  }, { signal: ctrl.signal });

  conteneur.replaceChildren(
    h('p', { class: 'defi-consigne', text: donnees.consigne }),
    h('div', { class: 'melodie-barre' }, btnEcouter, btnSon),
    infoSon,
    h('div', { class: 'pads', role: 'group', 'aria-label': 'Les quatre touches de musique' }, pads),
    h('p', { class: 'aide', text: 'Au clavier : utilise les lettres D, R, M et S, ou Tab puis Entrée.' }),
    partition,
    melodieTexte,
    retour.el
  );
  retour.dire('Appuie sur « Écouter la mélodie » pour commencer.', 'info');

  return {
    destroy() {
      ctrl.abort();
      minuteurs.forEach((t) => window.clearTimeout(t));
    },
    hint() {}
  };
}

/* ====================== 3. ORDRE ====================== */

/**
 * Remettre des éléments dans l'ordre. donnees.items est dans le BON ordre.
 * Le mélange initial n'est jamais la solution.
 */
export function defiOrdre(conteneur, donnees, onSuccess) {
  const retour = creerRetour();
  const solution = donnees.items.map((it) => it.id);
  let ordre = melanger(donnees.items);
  let garde = 0;
  while (ordre.length > 1 && ordre.every((it, i) => it.id === solution[i]) && garde++ < 50) ordre = melanger(donnees.items);
  if (ordre.length > 1 && ordre.every((it, i) => it.id === solution[i])) ordre = ordre.slice(1).concat(ordre[0]);

  let fini = false;
  let aideVisible = false;
  let indexGlisse = null;
  const liste = h('ol', { class: 'ordre-liste' });
  const direct = h('p', { class: 'sr-seul', 'aria-live': 'polite' });
  const btnVerifier = h('button', { type: 'button', class: 'btn btn-prim', onclick: () => verifier() }, 'Vérifier l\'ordre');

  function deplacer(i, delta, focusSur) {
    const j = i + delta;
    if (fini || j < 0 || j >= ordre.length) return;
    [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
    rendre(focusSur ? { id: ordre[j].id, sens: delta } : null);
    direct.textContent = `${ordre[j].label} est maintenant en position ${j + 1} sur ${ordre.length}.`;
  }

  function rendre(focus) {
    liste.replaceChildren(...ordre.map((it, i) => {
      const haut = h('button', {
        type: 'button', class: 'btn btn-fleche', 'aria-label': `Monter ${it.label} d'un rang`,
        disabled: i === 0 || fini, onclick: () => deplacer(i, -1, true)
      }, h('span', { 'aria-hidden': 'true', text: '▲' }));
      const bas = h('button', {
        type: 'button', class: 'btn btn-fleche', 'aria-label': `Descendre ${it.label} d'un rang`,
        disabled: i === ordre.length - 1 || fini, onclick: () => deplacer(i, 1, true)
      }, h('span', { 'aria-hidden': 'true', text: '▼' }));
      const li = h('li', { class: 'ordre-item', draggable: fini ? null : 'true', dataset: { id: it.id } },
        h('span', { class: 'ordre-rang', 'aria-hidden': 'true' }, `${i + 1}.`),
        h('span', { class: 'ordre-texte' },
          h('strong', {}, it.label),
          it.detail ? h('span', { class: 'ordre-detail' }, it.detail) : null,
          aideVisible && it.aide ? h('span', { class: 'ordre-aide' }, '💡 ', it.aide) : null),
        h('span', { class: 'ordre-boutons' }, haut, bas));
      li.addEventListener('dragstart', (e) => {
        indexGlisse = i;
        li.classList.add('glisse');
        try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.id); } catch (err) { /* navigateur restrictif */ }
      });
      li.addEventListener('dragend', () => li.classList.remove('glisse'));
      li.addEventListener('dragover', (e) => e.preventDefault());
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        if (indexGlisse === null || indexGlisse === i || fini) return;
        const [elt] = ordre.splice(indexGlisse, 1);
        ordre.splice(i, 0, elt);
        direct.textContent = `${elt.label} est maintenant en position ${i + 1} sur ${ordre.length}.`;
        indexGlisse = null;
        rendre(null);
      });
      return li;
    }));
    if (focus) {
      const li = liste.querySelector(`[data-id="${focus.id}"]`);
      const boutons = li ? li.querySelectorAll('.btn-fleche') : [];
      const prefere = focus.sens < 0 ? boutons[0] : boutons[1];
      const secours = focus.sens < 0 ? boutons[1] : boutons[0];
      const cible = prefere && !prefere.disabled ? prefere : secours;
      if (cible) cible.focus();
    }
  }

  function verifier() {
    if (fini) return;
    const bien = ordre.filter((it, i) => it.id === solution[i]).length;
    if (bien === ordre.length) {
      fini = true;
      btnVerifier.disabled = true;
      rendre(null);
      retour.dire('Parfait, tout est dans le bon ordre !', 'ok');
      jouerSon('succes');
      onSuccess();
    } else {
      jouerSon('erreur');
      const phrase = bien === 0
        ? `Aucun élément n'est encore bien placé sur ${ordre.length}.`
        : `${bien} élément${bien > 1 ? 's' : ''} sur ${ordre.length} ${bien > 1 ? 'sont bien placés' : 'est bien placé'}.`;
      retour.dire(`${phrase} Continue, tu peux y arriver ! Tu peux aussi appuyer sur « Indice ».`, 'erreur');
    }
  }

  conteneur.replaceChildren(
    h('p', { class: 'defi-consigne', text: donnees.consigne }),
    h('p', { class: 'ordre-borne' }, '↑ ', donnees.plusAncien || 'Plus ancien'),
    liste,
    h('p', { class: 'ordre-borne' }, '↓ ', donnees.plusRecent || 'Plus récent'),
    h('p', { class: 'aide', text: 'Utilise les boutons ▲ et ▼ (ou glisse-dépose avec la souris), puis vérifie.' }),
    btnVerifier,
    direct,
    retour.el
  );
  rendre(null);

  return {
    destroy() {},
    hint() {
      aideVisible = true;
      rendre(null);
      if (donnees.items.some((it) => it.aide)) annoncer('Les années sont maintenant affichées sous chaque objet.');
    }
  };
}

/** Défi final : replacer les objets collectés du plus ancien au plus récent. */
export function defiOrdreFinal(conteneur, donnees, onSuccess, ctx) {
  const objets = (ctx.objets || []).slice().sort((a, b) => a.annee - b.annee);
  const items = objets.map((e) => ({
    id: String(e.annee),
    label: `${e.objet.nom}`,
    detail: `${e.objet.icone} ${e.titre}`,
    aide: `Année ${e.annee}`
  }));
  return defiOrdre(conteneur, { ...donnees, items }, onSuccess);
}

/* ====================== 4. ÉQUILIBRER ====================== */

export function defiEquilibrer(conteneur, donnees, onSuccess) {
  const retour = creerRetour();
  const total = donnees.total;
  const somme = donnees.villages.reduce((s, v) => s + v.habitants, 0);
  const cibles = donnees.villages.map((v) => Math.round((total * v.habitants) / somme));
  let valeurs = donnees.villages.map(() => Math.floor(total / donnees.villages.length));
  let fini = false;
  let aideVisible = false;

  const f1 = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
  const lignes = donnees.villages.map((v, i) => {
    const id = `curseur-${i}`;
    const sortie = h('output', { for: id, class: 'eq-valeur' });
    const niveau = h('div', { class: 'eq-niveau' });
    const cuve = h('div', { class: 'eq-cuve', 'aria-hidden': 'true' }, niveau);
    const parHab = h('span', { class: 'eq-parhab' });
    const curseur = h('input', { type: 'range', id, min: '0', max: String(total), step: '1', value: String(valeurs[i]), class: 'eq-curseur' });
    curseur.addEventListener('input', () => {
      if (fini) return;
      valeurs[i] = Number(curseur.value);
      majAffichage();
    });
    const ligne = h('div', { class: 'eq-ligne' },
      cuve,
      h('div', { class: 'eq-corps' },
        h('label', { for: id }, h('strong', {}, v.nom), ` (${v.habitants} habitants)`),
        curseur,
        h('div', { class: 'eq-lecture' }, sortie, parHab)));
    return { ligne, curseur, sortie, niveau, parHab };
  });

  const barreTotal = h('div', { class: 'eq-total-barre', 'aria-hidden': 'true' },
    ...donnees.villages.map((v, i) => h('span', { class: 'eq-seg eq-seg-' + i, dataset: { i } })));
  const texteTotal = h('p', { class: 'eq-total' });
  const liste = h('ul', { class: 'eq-bilan', 'aria-label': 'Bilan par village' });
  const btnVerifier = h('button', { type: 'button', class: 'btn btn-prim', onclick: () => verifier() }, 'Vérifier la répartition');

  function majAffichage() {
    const s = valeurs.reduce((a, b) => a + b, 0);
    lignes.forEach((l, i) => {
      l.sortie.textContent = `${valeurs[i]} unités d'eau`;
      l.curseur.setAttribute('aria-valuetext', `${valeurs[i]} unités d'eau sur ${total}`);
      l.niveau.style.height = `${Math.min(100, (valeurs[i] / total) * 100)}%`;
      l.parHab.textContent = aideVisible ? ` · ${f1(valeurs[i] / donnees.villages[i].habitants)} unité par habitant` : '';
    });
    const segs = barreTotal.children;
    for (let i = 0; i < segs.length; i++) segs[i].style.flexGrow = String(valeurs[i]);
    const reste = total - s;
    texteTotal.textContent = reste === 0
      ? `Total distribué : ${s} sur ${total} unités. Tout est réparti.`
      : reste > 0
        ? `Total distribué : ${s} sur ${total} unités. Il reste ${reste} unités à répartir.`
        : `Total distribué : ${s} sur ${total} unités. Il y en a ${-reste} de trop.`;
  }

  function verifier() {
    if (fini) return;
    const tol = donnees.tolerance;
    const bilans = valeurs.map((val, i) => {
      const ecart = val - cibles[i];
      if (Math.abs(ecart) <= tol) return { ok: true, icone: '✔', texte: 'part juste' };
      return ecart < 0
        ? { ok: false, icone: '＋', texte: 'pas assez d\'eau' }
        : { ok: false, icone: '－', texte: 'trop d\'eau' };
    });
    liste.replaceChildren(...bilans.map((b, i) =>
      h('li', { class: b.ok ? 'bilan-ok' : 'bilan-ko' }, h('span', { 'aria-hidden': 'true', class: 'bilan-icone' }, b.icone), h('span', {}, `${donnees.villages[i].nom} : ${b.texte}`))));
    const tousJustes = bilans.every((b) => b.ok);
    const s = valeurs.reduce((a, b) => a + b, 0);
    if (tousJustes && s === total) {
      fini = true;
      lignes.forEach((l) => { l.curseur.disabled = true; });
      btnVerifier.disabled = true;
      retour.dire('Bravo, chaque village a une part juste : tout le monde a de l\'eau !', 'ok');
      jouerSon('succes');
      onSuccess();
    } else if (tousJustes) {
      jouerSon('erreur');
      retour.dire(`Presque ! Chaque part est juste, mais il faut répartir exactement ${total} unités (tu en as réparti ${s}).`, 'erreur');
    } else {
      jouerSon('erreur');
      retour.dire('Pas encore équilibré. Regarde le bilan de chaque village, ajuste les curseurs, ou appuie sur « Indice ».', 'erreur');
    }
  }

  conteneur.replaceChildren(
    h('p', { class: 'defi-consigne', text: donnees.consigne }),
    h('div', { class: 'eq-liste' }, lignes.map((l) => l.ligne)),
    barreTotal,
    texteTotal,
    btnVerifier,
    liste,
    retour.el
  );
  majAffichage();

  return {
    destroy() {},
    hint() {
      aideVisible = true;
      majAffichage();
    }
  };
}

/* ====================== Registre ====================== */

export const DEFIS = {
  choix: defiChoix,
  melodie: defiMelodie,
  ordre: defiOrdre,
  equilibrer: defiEquilibrer,
  ordre_final: defiOrdreFinal
};

/** Lance le défi du type demandé. Renvoie { destroy, hint } (ou un gestionnaire vide si type inconnu). */
export function lancerDefi(type, conteneur, donnees, onSuccess, ctx = {}) {
  const f = DEFIS[type];
  if (!f) {
    conteneur.replaceChildren(h('p', { text: 'Ce défi n\'est pas disponible pour le moment.' }));
    return { destroy() {}, hint() {} };
  }
  return f(conteneur, donnees, onSuccess, ctx);
}
