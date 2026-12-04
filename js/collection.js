// « Ma collection » (souvenirs qui s'effacent) et écran de fin « Retour en 2026 ».
import { h, melanger } from './dom.js';
import * as Etat from './state.js';
import { ouvrirModale, fermerModale, getReglages, setReglage, abonnerReglages, annoncer, jouerSon, lire } from './a11y.js';

function niveauTexte(f) {
  if (f < 0.2) return 'Souvenir net';
  if (f < 0.6) return 'Souvenir qui s\'efface';
  return 'Souvenir très flou : à restaurer';
}

/** Met à jour le flou visuel. Le texte reste dans le DOM et lisible par un lecteur d'écran. */
function appliquerFlou(carte, annee) {
  const f = Etat.flou(annee);
  carte.style.setProperty('--flou', f.toFixed(3));
  carte.style.setProperty('--flou-max', Etat.CONFIG.flouMaxPx + 'px');
  const etat = carte.querySelector('.etat-souvenir');
  if (etat) etat.textContent = niveauTexte(f);
}

/** Ouvre la fenêtre de restauration : relire la fiche ou répondre à la mini-question. */
function ouvrirRestauration(epoque, apres) {
  const retour = h('p', { class: 'retour', role: 'status', 'aria-live': 'polite' });
  let restaure = false;
  const options = melanger(epoque.quiz.options.map((t, i) => ({ t, bonne: i === epoque.quiz.bonne })));
  const boutons = options.map((o) => {
    const b = h('button', { type: 'button', class: 'btn btn-choix' }, h('span', { class: 'choix-marque', 'aria-hidden': 'true' }), h('span', { text: o.t }));
    b.addEventListener('click', () => {
      if (restaure || b.getAttribute('aria-disabled') === 'true') return;
      const marque = b.querySelector('.choix-marque');
      if (o.bonne) {
        restaure = true;
        Etat.restaurerTout(epoque.annee);
        marque.textContent = '✔';
        boutons.forEach((x) => x.setAttribute('aria-disabled', 'true'));
        retour.replaceChildren(h('span', { 'aria-hidden': 'true', class: 'retour-icone' }, '✔'), h('span', {}, 'Souvenir restauré ! La fiche est de nouveau bien nette.'));
        retour.className = 'retour retour-ok';
        jouerSon('succes');
        apres();
      } else {
        marque.textContent = '✖';
        b.setAttribute('aria-disabled', 'true');
        retour.replaceChildren(h('span', { 'aria-hidden': 'true', class: 'retour-icone' }, '↻'), h('span', {}, 'Pas tout à fait. Relis la fiche juste au-dessus, puis réessaie.'));
        retour.className = 'retour retour-erreur';
        jouerSon('erreur');
      }
    });
    return b;
  });

  const corps = h('div', {},
    h('div', { class: 'fiche-claire' },
      h('p', { text: epoque.fait }),
      h('p', {}, h('strong', {}, 'L\'objet : '), epoque.objet.fiche),
      h('p', {}, h('strong', {}, 'Pour aller plus loin : '), epoque.plus)),
    h('fieldset', { class: 'defi-choix' }, h('legend', { text: 'Mini-question : ' + epoque.quiz.question }), boutons.map((b) => h('div', {}, b))),
    retour,
    h('div', { class: 'modal-pied' },
      h('button', { type: 'button', class: 'btn btn-sec', onclick: () => { Etat.relire(epoque.annee); fermerModale(); } }, 'J\'ai relu la fiche'),
      h('button', { type: 'button', class: 'btn btn-sec', onclick: () => fermerModale() }, 'Fermer')));
  ouvrirModale({ titre: `Restaurer le souvenir « ${epoque.objet.nom} »`, corps, onClose: apres });
}

/** Monte l'écran « Ma collection ». Renvoie la fonction de nettoyage. */
export function monterCollection(conteneur) {
  let cartes = [];
  let minuteur = null;

  function rendre() {
    cartes = [];
    const obtenus = Etat.objetsObtenus();
    const total = Etat.JOUABLES.length;
    const vitrines = Etat.JOUABLES.slice().sort((a, b) => a.annee - b.annee).map((e) => {
      if (!Etat.estTerminee(e.annee)) {
        return h('li', { class: 'vitrine vide' },
          h('p', { class: 'vitrine-vide-titre' }, h('span', { 'aria-hidden': 'true', text: '❔ ' }), 'Pièce manquante'),
          h('p', { class: 'vitrine-vide-texte' }, `Une époque t'attend à ${e.lieu}. Rapporte son objet pour compléter le musée.`));
      }
      const corps = h('div', { class: 'fiche-corps' },
        h('p', { text: e.fait }),
        h('p', {}, h('strong', {}, 'L\'objet : '), e.objet.fiche),
        h('p', {}, h('strong', {}, 'Pour aller plus loin : '), e.plus),
        h('p', { class: 'source' }, e.imagine ? 'Base réelle, source : ' : 'Source : ', e.source));
      const carte = h('li', { class: 'vitrine' },
        h('article', { 'aria-labelledby': 'obj-' + e.annee },
          h('header', { class: 'vitrine-tete' },
            h('span', { class: 'objet-icone', role: 'img', 'aria-label': e.objet.alt }, e.objet.icone),
            h('div', {},
              h('h2', { id: 'obj-' + e.annee, text: e.objet.nom }),
              h('p', { class: 'meta' }, `${e.annee} · ${e.lieu}`, e.imagine ? h('span', { class: 'badge' }, '✦ Innovation imaginée') : null))),
          corps,
          h('p', { class: 'etat-souvenir' }),
          h('button', { type: 'button', class: 'btn btn-sec', onclick: () => ouvrirRestauration(e, () => { appliquerFlou(carte, e.annee); }) },
            h('span', { 'aria-hidden': 'true', text: '↺ ' }), `Restaurer le souvenir « ${e.objet.nom} »`)));
      appliquerFlou(carte, e.annee);
      cartes.push({ carte, annee: e.annee });
      return carte;
    });

    const sansOubli = getReglages().sansOubli;
    conteneur.replaceChildren(
      h('p', { class: 'collection-compte' }, `${obtenus.length} objet${obtenus.length > 1 ? 's' : ''} sur ${total} dans ton musée.`),
      h('div', { class: 'collection-note' },
        h('p', {}, 'Tes souvenirs du futur s\'effacent peu à peu : les fiches deviennent floues avec le temps. Pour les restaurer, relis-les ou réponds à une mini-question. Le texte reste toujours présent pour les lecteurs d\'écran.'),
        h('button', {
          type: 'button', class: 'btn btn-sec', 'aria-pressed': String(sansOubli),
          onclick: () => setReglage('sansOubli', !getReglages().sansOubli)
        }, 'Désactiver l\'effacement visuel')),
      h('ul', { class: 'vitrines' }, vitrines)
    );
  }

  const majTout = () => cartes.forEach(({ carte, annee }) => appliquerFlou(carte, annee));
  rendre();
  minuteur = window.setInterval(majTout, 5000);
  const desabonner = abonnerReglages((r) => {
    const bouton = conteneur.querySelector('.collection-note .btn');
    if (bouton) bouton.setAttribute('aria-pressed', String(r.sansOubli));
  });

  return () => {
    window.clearInterval(minuteur);
    desabonner();
  };
}

/** Écran de fin « Retour en 2026 ». */
export function monterFin(conteneur, { onRejouer, onCollection }) {
  const obtenus = Etat.objetsObtenus();
  const lignes = obtenus.map((e) =>
    h('li', { class: 'recap-ligne' },
      h('span', { class: 'objet-icone', role: 'img', 'aria-label': e.objet.alt }, e.objet.icone),
      h('span', {}, h('strong', {}, e.objet.nom), ` : ${e.annee}, ${e.titre}`, e.imagine ? h('span', { class: 'badge' }, '✦ Innovation imaginée') : null)));
  const texte = `Retour en 2026. Tu as rapporté ${obtenus.length} objets : ${obtenus.map((e) => e.objet.nom).join(', ')}. Tu as construit le musée en le visitant.`;
  conteneur.replaceChildren(
    h('p', { class: 'fin-texte' }, 'La Clé du Retour tourne dans la serrure du temps… Tu retrouves le hall, en 2026. Les écrans s\'allument doucement : tes souvenirs du futur sont encore là, rangés dans des vitrines.'),
    h('p', { class: 'fin-texte' }, h('strong', {}, 'Tu as construit le musée en le visitant.'), ' Chaque réussite de l\'Humanité, passée ou imaginée, a pris sa place. À toi, maintenant, de bâtir l\'avenir !'),
    h('h2', { text: 'Récapitulatif de ton voyage' }),
    h('ul', { class: 'recap' }, lignes),
    h('div', { class: 'fin-actions' },
      h('button', { type: 'button', class: 'btn btn-prim', onclick: onRejouer }, '↻ Rejouer'),
      h('button', { type: 'button', class: 'btn btn-sec', onclick: onCollection }, 'Voir ma collection'),
      h('button', { type: 'button', class: 'btn btn-sec', onclick: () => lire(texte) }, h('span', { 'aria-hidden': 'true', text: '🔊 ' }), 'Lire le récapitulatif'))
  );
  annoncer('Retour en 2026. Tu as construit le musée en le visitant.');
}
