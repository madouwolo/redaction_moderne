/* Rédaction moderne — outils communs à l'atelier (exec=article_edit) et à la fiche (exec=article) :
   création d'éléments, icônes, message éphémère, thème clair ou sombre, aperçus Google et partage, contrôle « prêt à publier ». */

/* ------------------------------------------------------------------ */
/* Outils                                                             */
/* ------------------------------------------------------------------ */

export function h(tag, attrs = {}, ...enfants) {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) {
		if (v === null || v === undefined || v === false) continue;
		if (k === 'class') el.className = v;
		else if (k === 'text') el.textContent = v;
		else if (k === 'html') el.innerHTML = v; // réservé aux icônes SVG écrites ici
		else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
		else el.setAttribute(k, v === true ? '' : v);
	}
	for (const e of enfants.flat()) if (e !== null && e !== undefined && e !== false) el.append(e);
	return el;
}

export const ICONES = {
	retour: '<path d="M15 6l-6 6 6 6"/>',
	panneau: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M14.5 4.5v15"/>',
	concentration: '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>',
	lune: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
	soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
	image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 8.5"/>',
	tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-6.3 6.3a1.5 1.5 0 0 1-2.1 0z"/><circle cx="8" cy="8" r="1.5"/>',
	oeil: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
	coche: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
	alerte: '<path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/>',
	plus: '<path d="M12 5v14M5 12h14"/>',
	fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
	lien: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
	titre: '<path d="M5 5v14M14 5v14M5 12h9M18 10l2-1.5V19"/>',
	soustitre: '<path d="M5 6v12M13 6v12M5 12h8M17 11.5a2 2 0 1 1 3 1.7L17 17h3.5"/>',
	liste: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17.5" r="1"/>',
	numeros: '<path d="M10 6.5h10M10 12h10M10 17.5h10M4 5l1.5-1v5M3.8 14.2a1.5 1.5 0 1 1 2.2 1.3L4 18h2.5"/>',
	citation: '<path d="M6 17c-1.5-1-2-2.8-2-4.6C4 9 6.2 6.8 9 6.5M15 17c-1.5-1-2-2.8-2-4.6 0-3.4 2.2-5.6 5-5.9"/>',
	texte: '<path d="M5 6h14M12 6v13"/>',
	clavier: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
	maison: '<path d="M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
	article: '<path d="M7 3.5h7l4.5 4.5v12a.5.5 0 0 1-.5.5H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/><path d="M13.5 3.5V8.5H18.5M9 12.5h6M9 16h6"/>',
	dossier: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
	personnes: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M15.5 14.4c2.4-.4 4.4 1 5 3.8"/>',
	formulaire: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>',
	page: '<path d="M6.5 3.5h11a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/><path d="M9 8h6"/>',
	globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.4-3.6-8.5S9.5 6.1 12 3.5z"/>',
	envoi: '<path d="M4 12l16-8-6 16-2.5-6.5z"/>',
	pinceau: '<path d="M14.5 4.5l5 5-8 8-5-5z"/><path d="M6.5 12.5L4 20l7.5-2.5"/>',
	outil: '<path d="M14.5 5.5a4 4 0 0 0 4.9 4.9l-9.2 9.2a2.1 2.1 0 0 1-3-3l9.2-9.2a4 4 0 0 1-1.9-1.9z"/>',
	bulle: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-4.5 3.5V17H6a2 2 0 0 1-2-2z"/>',
	sortie: '<path d="M14 4h4a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20h-4M10 16l-4-4 4-4M6 12h10"/>',
	loupe: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
	plier: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15M15.5 9.5L13 12l2.5 2.5"/>',
	menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
	fleche: '<path d="M5 12h14M13 6l6 6-6 6"/>',
	crayon: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
	calendrier: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
	personne: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
	courbe: '<path d="M3.5 19.5h17"/><path d="M5 15l4.5-5 3.5 3.5L19 6.5"/>',
	horloge: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
	reglages: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
	deplacer: '<path d="M4 12h16M14 6l6 6-6 6"/>',
	externe: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
	etoile: '<path d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>',
	video: '<rect x="3.5" y="6" width="12.5" height="12" rx="2.5"/><path d="M16 10.5l4.5-2.6v8.2L16 13.5"/>',
	diese: '<path d="M9.5 4l-2 16M16.5 4l-2 16M5 9h15M4 15h15"/>',
};

export function icone(nom, taille = 20) {
	const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	s.setAttribute('viewBox', '0 0 24 24');
	s.setAttribute('width', taille);
	s.setAttribute('height', taille);
	s.setAttribute('aria-hidden', 'true');
	s.setAttribute('focusable', 'false');
	s.innerHTML = ICONES[nom] || '';
	s.classList.add('rm-ico');
	return s;
}

export const mac = /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = mac ? '⌘' : 'Ctrl+';

let minuterieToast;
export function toast(message, actions = [], duree = 3200) {
	let t = document.querySelector('.rm-toast');
	if (!t) {
		t = h('div', { class: 'rm-toast', role: 'status', 'aria-live': 'polite' });
		document.body.append(t);
	}
	t.replaceChildren(h('span', { text: message }), ...actions.map(([libelle, faire]) =>
		h('button', { type: 'button', class: 'rm-toast__action', text: libelle, onclick: () => { faire(); t.classList.remove('is-visible'); } })));
	t.classList.add('is-visible');
	clearTimeout(minuterieToast);
	if (duree) minuterieToast = setTimeout(() => t.classList.remove('is-visible'), duree);
}

export const sansNumero = (s) => String(s || '').replace(/^\s*\d+\.\s*/, '').trim();
export const couper = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …');

/* ------------------------------------------------------------------ */
/* Thème clair ou sombre (même préférence que le site public : nn-theme) */
/* ------------------------------------------------------------------ */

export function estSombre() {
	const r = document.documentElement;
	return r.getAttribute('data-rm-theme') === 'sombre'
		|| (!r.hasAttribute('data-rm-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
}

/** Bouton de la barre du haut qui bascule le thème et garde son icône à jour. */
export function boutonTheme() {
	const b = h('button', { type: 'button', class: 'rm-icone', title: 'Thème clair ou sombre', 'aria-label': 'Thème clair ou sombre' });
	const maj = () => b.replaceChildren(icone(estSombre() ? 'soleil' : 'lune', 19));
	b.addEventListener('click', () => {
		const nouveau = estSombre() ? 'clair' : 'sombre';
		document.documentElement.setAttribute('data-rm-theme', nouveau);
		try { localStorage.setItem('nn-theme', nouveau); } catch (e) { /* stockage indisponible */ }
		maj();
	});
	matchMedia('(prefers-color-scheme: dark)').addEventListener('change', maj);
	maj();
	return b;
}

/* ------------------------------------------------------------------ */
/* Aperçus Google et partage                                          */
/* ------------------------------------------------------------------ */

/**
 * Découpe « SURTITRE : suite » comme le thème (nn_decoupe_titre dans squelettes/mes_fonctions.php) :
 * deux-points suivi d'une espace, surtitre de 2 à 70 signes et d'au plus 8 mots, guillemets équilibrés.
 * Renvoie [surtitre, titre] (surtitre vide si pas de découpe).
 */
export function decoupeTitre(titre) {
	const t = String(titre || '').trim();
	const m = t.match(/^([\s\S]{2,70}?)[ \u00A0\u202F]*:[ \u00A0]+([\s\S]{3,})$/u);
	if (m) {
		const sur = m[1].trim();
		const mots = sur.match(/[\p{L}’'-]+/gu) || [];
		if (mots.length <= 8 && (sur.match(/«/g) || []).length === (sur.match(/»/g) || []).length) return [sur, m[2].trim()];
	}
	return ['', t];
}

/**
 * Bloc d'aperçu. maj({ titre, desc, rubrique, image }) le met à jour.
 * Mêmes règles que le thème : titre, puis chapô (ou premier paragraphe en gras), puis image de une.
 */
export function blocApercu(article = {}) {
	const q = {};
	const el = h('div', { class: 'rm-apercus' },
		h('h3', { class: 'rm-vue__titre', text: 'Sur le site (grande carte)' }),
		h('div', { class: 'rm-carte-site' },
			q.cimage = h('div', { class: 'rm-carte-site__image' }),
			h('div', { class: 'rm-carte-site__texte' },
				q.crub = h('span', { class: 'rm-carte-site__rub' }),
				q.csur = h('span', { class: 'rm-carte-site__sur' }),
				q.ctitre = h('div', { class: 'rm-carte-site__titre' }),
				q.cdesc = h('div', { class: 'rm-carte-site__desc' }))),
		h('h3', { class: 'rm-vue__titre', text: 'Dans Google' }),
		h('div', { class: 'rm-google' },
			h('div', { class: 'rm-google__site' }, h('span', { class: 'rm-google__favicon', text: (article.site || ((window.rmSite && window.rmSite.nom) || location.hostname)).charAt(0).toUpperCase() }),
				h('span', {}, h('strong', { text: article.site || ((window.rmSite && window.rmSite.nom) || location.hostname) }), q.url = h('span', { class: 'rm-google__url' }))),
			q.titre = h('div', { class: 'rm-google__titre' }),
			q.desc = h('div', { class: 'rm-google__desc' })),
		h('h3', { class: 'rm-vue__titre', text: 'Partagé sur WhatsApp ou Facebook' }),
		h('div', { class: 'rm-partage' },
			q.image = h('div', { class: 'rm-partage__image' }),
			h('div', { class: 'rm-partage__texte' },
				h('div', { class: 'rm-partage__domaine', text: article.domaine || ((window.rmSite && window.rmSite.domaine) || location.hostname) }),
				q.ptitre = h('div', { class: 'rm-partage__titre' }),
				q.pdesc = h('div', { class: 'rm-partage__desc' }))),
		h('p', { class: 'rm-vue__note', text: 'Aperçus calculés comme le site : surtitre « Surtitre : titre », chapô (ou premier paragraphe en gras), image de une recadrée en 16:9.' }));
	function maj({ titre, desc, rubrique, image }) {
		titre = (titre || '').trim() || 'Titre de l’article';
		desc = (desc || '').replace(/\s+/g, ' ').trim() || 'Le chapô ou le premier paragraphe apparaîtra ici.';
		q.url.textContent = `${article.domaine || ((window.rmSite && window.rmSite.domaine) || location.hostname)} › ${rubrique || 'article'}`;
		q.titre.textContent = couper(`${titre} – ${article.site || ((window.rmSite && window.rmSite.nom) || location.hostname)}`, 62);
		q.desc.textContent = couper(desc, 158);
		q.ptitre.textContent = couper(titre, 90);
		const [sur, court] = decoupeTitre(titre);
		q.crub.textContent = rubrique || '';
		q.crub.hidden = !rubrique;
		q.csur.textContent = sur;
		q.csur.hidden = !sur;
		q.ctitre.textContent = court;
		q.cdesc.textContent = couper(desc, 160);
		q.pdesc.textContent = couper(desc, 120);
		if ((image || '') !== q.image.dataset.src) {
			q.image.dataset.src = image || '';
			q.image.replaceChildren(image ? h('img', { src: image, alt: '' }) : h('span', { text: 'Pas d’image de une' }));
			q.cimage.replaceChildren(image ? h('img', { src: image, alt: '' }) : h('span', { text: 'Pas d’image de une : motif bogolan à la place' }));
		}
	}
	return { el, maj };
}

/* ------------------------------------------------------------------ */
/* Contrôle « prêt à publier »                                        */
/* ------------------------------------------------------------------ */

const pluriel = (n, s, p = s + 's') => `${n} ${n > 1 ? p : s}`;

/**
 * Liste des vérifications : [ok, nom, détail].
 * d = { titre, chapo, premierGras, logo, images, motsCles (nombre, ou null si pas de mots-clés), mots, minutes, intertitres }
 */
export function verifications(d) {
	const titre = (d.titre || '').trim();
	const chapo = (d.chapo || '').trim();
	const l = [];
	l.push(titre.length < 15
		? [false, 'Titre', titre ? `Titre très court (${titre.length} signes).` : 'Pas encore de titre.']
		: titre.length > 100
			? [false, 'Titre', `Titre de ${titre.length} signes : Google en affiche environ 60.`]
			: [true, 'Titre', `${titre.length} signes.`]);
	l.push(chapo
		? [chapo.length <= 320, 'Chapô', chapo.length <= 320 ? `Chapô rempli (${chapo.length} signes).` : `Chapô de ${chapo.length} signes : visez moins de 300.`]
		: d.premierGras
			? [true, 'Chapô', 'Le premier paragraphe en gras sert de chapô.']
			: [false, 'Chapô', 'Ni chapô, ni premier paragraphe en gras : le début du texte sera repris tel quel.']);
	l.push(d.logo
		? [true, 'Image de une', 'Logo de l’article présent.']
		: [false, 'Image de une', d.images ? 'Pas de logo : la première image du texte sera utilisée au partage, si elle existe.' : 'Ni logo, ni image : l’article sera partagé sans visuel.']);
	if (d.motsCles !== null && d.motsCles !== undefined) {
		const n = d.motsCles;
		l.push([n > 0, 'Classement', n ? `${pluriel(n, 'mot-clé posé', 'mots-clés posés')}.` : 'Aucun mot-clé : choisissez au moins un sous-thème.']);
	}
	l.push(d.mots < 120
		? [false, 'Longueur', `${d.mots} mots : article très court.`]
		: [true, 'Longueur', `${d.mots} mots, ${d.minutes} min de lecture.`]);
	if (d.mots > 700) l.push([d.intertitres > 0, 'Intertitres', d.intertitres ? `${pluriel(d.intertitres, 'intertitre')}.` : 'Plus de 700 mots sans intertitre : découpez le texte.']);
	return l;
}

/**
 * Bloc de contrôle : anneau de score, liste, chiffres du texte.
 * maj(d, chiffres) met à jour et renvoie le nombre de points à revoir.
 */
export function blocControle({ avecChiffres = true } = {}) {
	const q = {};
	const el = h('div', { class: 'rm-controle' },
		h('div', { class: 'rm-score' },
			q.anneau = h('div', { class: 'rm-score__anneau' }, q.chiffre = h('span', { class: 'rm-score__chiffre' })),
			h('div', {}, q.titre = h('strong', { class: 'rm-score__titre' }), q.texte = h('p', { class: 'rm-score__texte' }))),
		q.liste = h('ul', { class: 'rm-checklist' }),
		avecChiffres ? h('h3', { class: 'rm-vue__titre', text: 'Le texte' }) : null,
		avecChiffres ? (q.stats = h('dl', { class: 'rm-stats' })) : null);
	function maj(d, chiffres = []) {
		const l = verifications(d);
		const ok = l.filter((x) => x[0]).length;
		q.chiffre.textContent = `${ok}/${l.length}`;
		q.anneau.style.setProperty('--rm-part', `${Math.round((ok / l.length) * 100)}%`);
		q.titre.textContent = ok === l.length ? 'Prêt à publier' : `${pluriel(l.length - ok, 'point')} à revoir`;
		q.texte.textContent = ok === l.length ? 'Tout est en ordre.' : 'Rien de bloquant : ce sont des conseils.';
		q.liste.replaceChildren(...l.map(([bon, nom, detail]) =>
			h('li', { class: bon ? 'is-ok' : 'is-ko' }, icone(bon ? 'coche' : 'alerte', 18), h('span', {}, h('strong', { text: nom }), h('span', { text: detail })))));
		if (q.stats) q.stats.replaceChildren(...chiffres.map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', { text: String(v) }))));
		return l.length - ok;
	}
	return { el, maj };
}

/* ------------------------------------------------------------------ */
/* Affichage de la page                                               */
/* ------------------------------------------------------------------ */

/** Lance l'installation de la page, puis la rend visible (même si l'installation a échoué). */
export function demarrer(init) {
	const go = () => {
		try { init(); } catch (e) { console.error('Rédaction moderne :', e); }
		document.documentElement.classList.remove('rm-prepare'); // les nouvelles règles sont déjà en place pour le prochain affichage
	};
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
	else go();
}
