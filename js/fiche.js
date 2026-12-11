/* Rédaction moderne — la fiche d'un article (exec=article), dans le même esprit que l'atelier d'écriture.

   - barre du haut : retour à la rubrique, statut, visites, voir en ligne, thème, Modifier (touche E) ;
   - colonne principale : rubrique, grand titre, adresse, ligne d'informations (date, auteurs, lecture), l'article tel qu'il se lit, ses documents ;
   - colonne de côté, en cartes : Publication (statut en un clic, date), Contrôle, Classement, Image de une, Auteurs, Aperçu, Options.

   Les formulaires de SPIP (statut, date, auteurs, logo, mots-clés, forum, redirection) sont déplacés tels quels, avec leur
   fonctionnement AJAX et leurs contrôles de droits. Sans JavaScript, la fiche de SPIP reste en place. */

import { h, icone, toast, sansNumero, boutonTheme, blocApercu, blocControle, demarrer } from './commun.js';

const art = window.rmArticle || {};
const MOTS_MINUTE = art.mots_minute || 230;

const STATUTS = [
	['prepa', 'Brouillon', 'En cours de rédaction, invisible en ligne'],
	['prop', 'Proposé', 'Soumis à la relecture, invisible en ligne'],
	['publie', 'Publié', 'Visible sur le site'],
	['refuse', 'Refusé', 'Écarté, invisible en ligne'],
	['poubelle', 'Poubelle', 'Supprimé au prochain nettoyage'],
];

const $ = (sel, racine = document) => racine.querySelector(sel);
const conteneur = (sel) => { const f = $(sel); return f ? (f.closest('.ajax-form-container') || f) : null; };

function dateLisible(iso) {
	if (!iso || iso.startsWith('0000')) return '';
	const d = new Date(iso.replace(' ', 'T'));
	if (Number.isNaN(d.getTime())) return '';
	return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
		+ ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
}

function carte(titre, ico, ...contenu) {
	return h('section', { class: 'rm-fcarte' },
		h('h2', { class: 'rm-fcarte__titre' }, icone(ico, 17), h('span', { text: titre })),
		...contenu);
}

/* ------------------------------------------------------------------ */
/* Lecture de la page                                                 */
/* ------------------------------------------------------------------ */

function lecture() {
	const texte = $('#wysiwyg .contenu_texte .texte') || $('#wysiwyg .contenu_texte');
	const brut = texte ? texte.textContent : '';
	const mots = (brut.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
	const p1 = texte ? [...texte.children].find((e) => e.matches('p') && e.textContent.trim()) : null;
	let premierGras = false;
	if (p1) {
		const horsGras = [...p1.childNodes].some((n) => (n.nodeType === 3 && n.textContent.trim()) || (n.nodeType === 1 && !n.matches('strong, b') && n.textContent.trim()));
		premierGras = !horsGras;
	}
	const chapoEl = $('#wysiwyg .contenu_chapo:not(.vide) .chapo');
	return {
		mots,
		minutes: Math.max(1, Math.round(mots / MOTS_MINUTE)),
		intertitres: texte ? texte.querySelectorAll('h2, h3').length : 0,
		images: texte ? texte.querySelectorAll('img').length : 0,
		premierGras,
		premierTexte: p1 ? p1.textContent : '',
		chapo: chapoEl ? chapoEl.textContent.trim() : '',
		premiereImage: texte?.querySelector('img')?.getAttribute('src') || '',
	};
}

function logoActuel() {
	const img = $('.formulaire_editer_logo .editer_logo_on img');
	return img ? img.getAttribute('src') : '';
}

/* ------------------------------------------------------------------ */
/* Barre du haut                                                      */
/* ------------------------------------------------------------------ */

function barre(titre) {
	const rub = art.rubrique;
	const visites = art.visites ? `${art.visites.toLocaleString('fr-FR')} visite${art.visites > 1 ? 's' : ''}` : '';
	const el = h('header', { class: 'rm-barre-haut' },
		h('div', { class: 'rm-barre-haut__gauche' },
			h('a', { class: 'rm-retour', href: rub ? rub.url : '?exec=articles', title: rub ? `Articles de la rubrique ${rub.titre}` : 'Tous les articles' },
				icone('retour', 18), h('span', { text: rub ? rub.titre : 'Articles' })),
			h('span', { class: 'rm-sep', 'aria-hidden': 'true' }),
			h('span', { class: 'rm-marque', text: art.site || ((window.rmSite && window.rmSite.nom) || location.hostname) }),
			h('span', { class: `rm-statut rm-statut--${art.statut || 'prepa'}`, text: art.statut_libelle || '' }),
			h('span', { class: 'rm-numero', text: `N° ${art.id}` }),
			h('span', { class: 'rm-barre-haut__titre', text: titre, 'aria-hidden': 'true' })),
		h('div', { class: 'rm-barre-haut__droite' },
			visites && art.stats ? h('a', { class: 'rm-compteur rm-compteur--lien', href: art.stats, title: 'Évolution des visites' }, icone('courbe', 17), h('span', { text: visites })) : null,
			art.url ? h('a', { class: 'rm-icone', href: art.url, target: '_blank', rel: 'noopener', title: art.statut === 'publie' ? 'Voir en ligne' : 'Prévisualiser', 'aria-label': 'Voir l’article sur le site' }, icone('externe', 18)) : null,
			boutonTheme(),
			h('a', { class: 'rm-enregistrer is-sale rm-modifier', href: art.edition, title: 'Modifier l’article (touche E)' },
				icone('crayon', 17), h('span', { text: 'Modifier' }), h('kbd', { text: 'E' }))));
	document.body.prepend(el);
	return el;
}

/* ------------------------------------------------------------------ */
/* Colonne principale                                                 */
/* ------------------------------------------------------------------ */

function principale(fiche, titre, lu) {
	const main = h('main', { class: 'rm-fiche__principal' });

	const rub = art.rubrique;
	const date = dateLisible(art.date);
	const auteurs = [...document.querySelectorAll('.formulaire_editer_liens-auteurs tbody td.nom')].map((td) => td.textContent.trim()).filter(Boolean);
	const infos = h('ul', { class: 'rm-fiche__infos' },
		date ? h('li', {}, icone('calendrier', 16), h('span', { text: (art.statut === 'publie' ? 'Publié le ' : 'Daté du ') + date })) : null,
		auteurs.length ? h('li', {}, icone('personne', 16), h('span', { text: auteurs.join(', ') })) : null,
		h('li', {}, icone('horloge', 16), h('span', { text: `${lu.mots.toLocaleString('fr-FR')} mots · ${lu.minutes} min de lecture` })));

	const hero = h('div', { class: 'rm-fiche__hero' },
		rub ? h('a', { class: 'rm-fiche__rubrique', href: rub.url, text: rub.titre }) : null,
		h('h1', { class: 'rm-fiche__titre', text: titre }),
		infos);
	const urls = $('.fiche_objet .editer_urls');
	if (urls) { urls.classList.add('rm-fiche__url'); hero.append(urls); }
	main.append(hero);

	const wysiwyg = $('#wysiwyg');
	if (wysiwyg) {
		wysiwyg.classList.add('rm-lecture');
		main.append(wysiwyg);
	}
	const portfolio = $('#portfolios');
	if (portfolio) main.append(portfolio);
	// lien « ajouter un document » et autres icônes laissées par SPIP sous le texte
	fiche.querySelectorAll('.box__body > .icone.document-xx').forEach((i) => portfolio ? portfolio.append(i) : main.append(i));
	return main;
}

/* ------------------------------------------------------------------ */
/* Colonne de côté                                                    */
/* ------------------------------------------------------------------ */

function publication() {
	const instituer = $('.instituer_objet');
	const form = instituer ? $('.formulaire_instituer_objet form', instituer) : null;
	const possibles = new Set(form ? [...form.querySelectorAll('input[name="statut"]')].map((r) => r.value) : []);
	const choix = h('div', { class: 'rm-statuts', role: 'radiogroup', 'aria-label': 'Statut de l’article' });
	for (const [val, nom, aide] of STATUTS) {
		const actuel = val === art.statut;
		if (!actuel && !possibles.has(val)) continue;
		choix.append(h('button', { type: 'button', role: 'radio', 'aria-checked': String(actuel), class: `rm-statut-choix rm-statut-choix--${val}`, title: aide,
			disabled: actuel ? true : null, onclick: () => changerStatut(form, val, nom) },
		h('span', { class: 'rm-statut-choix__puce' }), h('span', { text: nom })));
	}
	if (instituer) instituer.classList.add('rm-cache-natif');
	const corps = [choix];
	const etat = STATUTS.find((s) => s[0] === art.statut);
	if (etat) corps.push(h('p', { class: 'rm-fcarte__note', text: etat[2] + '.' }));
	const dater = conteneur('.formulaire_dater');
	if (dater) corps.push(h('div', { class: 'rm-fcarte__bloc rm-dater' }, dater));
	return carte('Publication', 'calendrier', ...corps);
}

function changerStatut(form, val, nom) {
	if (!form) return;
	const enLigne = art.statut === 'publie';
	let message = '';
	if (val === 'publie') message = 'Publier l’article maintenant ? Il sera visible sur le site.';
	else if (enLigne) message = `Passer en « ${nom} » ? L’article disparaîtra du site.`;
	else if (val === 'poubelle') message = 'Mettre l’article à la poubelle ?';
	const go = () => {
		const radio = form.querySelector(`input[name="statut"][value="${val}"]`);
		if (!radio) return;
		radio.checked = true;
		const bouton = form.querySelector('[type="submit"][name="changer"]') || form.querySelector('[type="submit"]');
		toast('Changement de statut…', [], 0);
		if (form.requestSubmit) form.requestSubmit(bouton || undefined);
		else (bouton || form).click();
	};
	if (message) toast(message, [[val === 'publie' ? 'Publier' : 'Confirmer', go], ['Annuler', () => {}]], 0);
	else go();
}

function cote() {
	const aside = h('aside', { class: 'rm-fiche__cote', 'aria-label': 'Publication, contrôle et classement' });
	aside.append(publication());

	// Contrôle « prêt à publier »
	const controle = blocControle({ avecChiffres: false });
	const carteControle = carte('Prêt à publier ?', 'coche', controle.el);
	aside.append(carteControle);

	// Classement
	const mots = $('.rm-mots');
	if (mots) aside.append(carte('Classement', 'tag', mots));

	// Image de une
	const logo = conteneur('.formulaire_editer_logo');
	if (logo) aside.append(carte('Image de une', 'image', logo));

	// Auteurs
	const auteurs = conteneur('.formulaire_editer_liens-auteurs');
	if (auteurs) aside.append(carte('Auteurs', 'personne', auteurs));

	// Abonnés (plugin abo_journal) : bouton « Mettre en premium » / « Retirer du premium », posé par SPIP dans la
	// colonne #navigation que la fiche masque : on le reprend tel quel (lien signé inchangé)
	const premium = document.querySelector('#navigation .abo-premium');
	if (premium) {
		premium.removeAttribute('style');
		aside.append(carte('Abonnés', 'etoile', premium));
	}

	// Aperçu
	const apercu = blocApercu(art);
	aside.append(carte('Aperçu', 'oeil', apercu.el));

	// Options repliées
	const options = h('details', { class: 'rm-fcarte rm-fcarte--options' },
		h('summary', { class: 'rm-fcarte__titre' }, icone('reglages', 17), h('span', { text: 'Options' })));
	for (const sel of ['.formulaire_activer_forums_objet', '.formulaire_rediriger_article']) {
		const c = conteneur(sel);
		if (c) options.append(h('div', { class: 'rm-fcarte__bloc' }, c));
	}
	const liens = h('div', { class: 'rm-fcarte__liens' });
	document.querySelectorAll('#navigation .page-xx a, #contenu > .icone.forum-interne-xx a').forEach((a) => {
		liens.append(h('a', { href: a.href, text: a.textContent.replace(/\s+/g, ' ').trim() || a.title }));
	});
	if (liens.children.length) options.append(liens);
	if (options.children.length > 1) aside.append(options);

	const maj = () => {
		const l = lecture();
		const logoSrc = logoActuel();
		const aRevoir = controle.maj({
			titre: art.titre_brut,
			chapo: l.chapo,
			premierGras: l.premierGras,
			logo: logoSrc,
			images: l.images,
			motsCles: mots ? mots.querySelectorAll('.rm-mot.is-active').length : null,
			mots: l.mots,
			minutes: l.minutes,
			intertitres: l.intertitres,
		});
		carteControle.classList.toggle('is-ok', !aRevoir);
		apercu.maj({
			titre: art.titre_brut,
			desc: l.chapo || l.premierTexte,
			rubrique: sansNumero(art.rubrique?.titre),
			image: logoSrc || l.premiereImage,
		});
	};
	requestAnimationFrame(maj); // une fois la grille dans la page
	// mots-clés cliqués, logo changé : le contrôle et l'aperçu suivent
	if (mots) new MutationObserver(maj).observe(mots, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
	if (logo) new MutationObserver(() => setTimeout(maj, 50)).observe(logo, { childList: true, subtree: true });
	return aside;
}

/* ------------------------------------------------------------------ */
/* Démarrage                                                          */
/* ------------------------------------------------------------------ */

function init() {
	const fiche = $('.fiche_objet');
	if (!fiche || !art.id || document.body.classList.contains('rm-fiche')) return;
	const h1 = $('.box__header h1', fiche);
	const titre = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
	art.titre_brut = titre;
	document.body.classList.add('rm-fiche');

	const lu = lecture();
	const haut = barre(titre);
	const grille = h('div', { class: 'rm-fgrille' }, principale(fiche, titre, lu), cote());
	$('#contenu').prepend(grille);

	// le titre réduit apparaît dans la barre quand le grand titre sort de l'écran
	const grand = $('.rm-fiche__titre');
	if (grand && 'IntersectionObserver' in window) {
		new IntersectionObserver(([e]) => haut.classList.toggle('a-defile', !e.isIntersecting), { rootMargin: '-60px 0px 0px 0px' }).observe(grand);
	}

	document.addEventListener('keydown', (e) => {
		if (e.key.toLowerCase() !== 'e' || e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
		e.preventDefault();
		location.href = art.edition;
	});

	// message de SPIP après une action (statut changé, date modifiée…) : en toast
	const ok = $('.fiche_objet .reponse_formulaire_ok, #contenu > .reponse_formulaire_ok');
	if (ok && ok.textContent.trim()) toast(ok.textContent.trim());
	const err = $('.instituer_objet .reponse_formulaire_erreur');
	if (err && err.textContent.trim()) toast(err.textContent.trim(), [], 8000);
}

demarrer(init);
