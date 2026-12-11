/* Rédaction moderne — la coquille de l'espace privé (toutes les pages sauf la fiche et l'édition d'un article).

   - barre latérale construite à partir des menus de SPIP (mêmes liens, mêmes droits, entrées des plugins comprises),
     repliable, avec recherche, bouton « Nouvel article », thème et compte ;
   - palette de commandes (⌘K, Ctrl+K ou « / ») : aller à une page, créer, ouvrir un article par son numéro, chercher ;
   - accueil : salutation et chiffres du site en tuiles.
   Le bandeau de SPIP reste dans la page, masqué : rien n'est perdu si ce script ne tourne pas. */

import { h, icone, mac, MOD, boutonTheme, demarrer } from './commun.js';

const exec = window.rmExec || new URLSearchParams(location.search).get('exec') || 'accueil';

/* Page courante → entrée de menu à allumer */
const ALIAS = {
	article: 'articles', article_edit: 'articles',
	rubrique: 'rubriques', rubrique_edit: 'rubriques', plan: 'rubriques',
	mot: 'mots', mot_edit: 'mots', groupe_mots: 'mots', groupe_mots_edit: 'mots',
	auteur: 'auteurs', auteur_edit: 'auteurs',
	document_edit: 'documents',
	site: 'sites', site_edit: 'sites',
	formulaire: 'formulaires', formulaire_edit: 'formulaires', formulaires_reponses: 'formulaires', formulaires_reponse: 'formulaires',
	page: 'pages',
};

const ICONE_EXEC = {
	accueil: 'maison', articles: 'article', rubriques: 'dossier', documents: 'image', mots: 'tag', auteurs: 'personnes',
	formulaires: 'formulaire', pages: 'page', sites: 'globe',
	controler_urls: 'lien', suivi_edito: 'envoi', synchro: 'courbe',
	visiteurs: 'personnes', stats_visites: 'courbe', controler_forum: 'bulle', forum: 'bulle',
	configurer_mediabox: 'pinceau', configurer_affichage: 'pinceau',
};

const execDe = (href) => { try { return new URL(href, location.href).searchParams.get('exec') || ''; } catch (e) { return ''; } };
const iconeDe = (ex) => ICONE_EXEC[ex] || (/^configurer|admin_plugin/.test(ex) ? 'reglages' : /^admin|info|restaurer|sauvegarder|job_queue/.test(ex) ? 'outil' : 'fleche');
const texte = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const sansAccent = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const memo = {
	lire(cle, defaut) { try { const v = localStorage.getItem(cle); return v === null ? defaut : JSON.parse(v); } catch (e) { return defaut; } },
	ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) { /* rien */ } },
};

/* ------------------------------------------------------------------ */
/* Lecture des menus de SPIP                                          */
/* ------------------------------------------------------------------ */

function lireMenus() {
	const groupes = [];
	document.querySelectorAll('#bando_navigation ul.deroulant > li').forEach((li) => {
		const haut = li.querySelector(':scope > a');
		if (!haut) return;
		const liens = [...li.querySelectorAll('ul a')]
			.filter((a) => !/exec=navigation/.test(a.getAttribute('href') || ''))
			.map((a) => ({ nom: texte(a), href: a.href, exec: execDe(a.href) }));
		const nom = texte(haut);
		if (!liens.length) liens.push({ nom, href: haut.href, exec: execDe(haut.href) });
		groupes.push({ nom, liens });
	});

	const ident = document.getElementById('bando_identite') || document;
	const lien = (sel) => ident.querySelector(sel);
	const creer = [...ident.querySelectorAll('a[class*="bando2_"][class*="_creer"]')].map((a) => ({ nom: texte(a), href: a.href, exec: execDe(a.href) }));
	const moi = lien('a[href*="exec=infos_perso"]');
	return {
		groupes,
		creer,
		nouvelArticle: lien('a.bando2_article_creer')?.href || '?exec=article_edit&new=oui',
		site: lien('a.voir')?.href || lien('a.deroulant__lien[href^="http"]')?.href || '/',
		nomSite: texte(lien('a.deroulant__lien')) || ((window.rmSite && window.rmSite.nom) || location.hostname),
		forum: lien('a.bando2_forum_interne_suivi'),
		moi: moi ? { nom: texte(moi), href: moi.href } : null,
		preferences: lien('a.bando2_configurer_preferences'),
		sortie: lien('a[href*="action=logout"]')?.href || '',
		recherche: ident.querySelector('form[action*="exec=recherche"]')?.getAttribute('action') || '?exec=recherche',
	};
}

/* ------------------------------------------------------------------ */
/* Barre latérale                                                     */
/* ------------------------------------------------------------------ */

function barreLaterale(m) {
	const courant = ALIAS[exec] || exec;
	const ouverts = memo.lire('rm-nav-ouverts', {});

	const lienNav = (l) => h('a', { class: 'rm-nav__lien', href: l.href, title: l.nom, 'aria-current': l.exec === courant ? 'page' : null },
		icone(iconeDe(l.exec), 18), h('span', { text: l.nom }));

	const corps = h('nav', { class: 'rm-nav__corps', 'aria-label': 'Navigation de l’espace privé' });
	for (const g of m.groupes) {
		if (g.liens.length === 1 && g.liens[0].exec === 'accueil') { corps.append(lienNav(g.liens[0])); continue; }
		const contient = g.liens.some((l) => l.exec === courant);
		if (/^(Édition|Edition)$/i.test(g.nom)) {
			// les contenus, toujours dépliés, dans un ordre de rédaction
			const ordre = ['articles', 'rubriques', 'documents', 'mots', 'auteurs', 'pages', 'formulaires', 'sites'];
			const tries = [...g.liens].sort((a, b) => (ordre.indexOf(a.exec) + 1 || 99) - (ordre.indexOf(b.exec) + 1 || 99));
			corps.append(h('div', { class: 'rm-nav__groupe' }, h('div', { class: 'rm-nav__titre', text: 'Contenus' }), ...tries.map(lienNav)));
			continue;
		}
		const det = h('details', { class: 'rm-nav__groupe', open: (contient || ouverts[g.nom]) ? true : null },
			h('summary', { text: g.nom }), ...g.liens.map(lienNav));
		det.addEventListener('toggle', () => { ouverts[g.nom] = det.open; memo.ecrire('rm-nav-ouverts', ouverts); });
		corps.append(det);
	}

	const initiale = (m.moi?.nom || '?').trim().charAt(0);
	const pied = h('div', { class: 'rm-nav__pied' },
		m.forum ? h('a', { class: 'rm-nav__lien', href: m.forum.href, title: 'Forum interne' }, icone('bulle', 18), h('span', { text: 'Forum interne' })) : null,
		h('a', { class: 'rm-nav__lien', href: m.site, target: '_blank', rel: 'noopener', title: 'Voir le site public' }, icone('externe', 18), h('span', { text: 'Voir le site' })),
		h('div', { class: 'rm-nav__moi' },
			h('span', { class: 'rm-nav__avatar', 'aria-hidden': 'true', text: initiale }),
			m.moi ? h('a', { class: 'rm-nav__nom', href: m.moi.href, title: 'Mes informations', text: m.moi.nom }) : h('span', { class: 'rm-nav__nom' }),
			boutonTheme(),
			m.sortie ? h('a', { class: 'rm-icone', href: m.sortie, title: 'Se déconnecter', 'aria-label': 'Se déconnecter' }, icone('sortie', 18)) : null));

	const nav = h('aside', { class: 'rm-nav', 'aria-label': 'Menu principal' },
		h('div', { class: 'rm-nav__tete' },
			h('a', { class: 'rm-nav__marque', href: '?exec=accueil', title: 'Accueil' }, h('span', {}, m.nomSite, h('small', { text: 'Rédaction' }))),
			h('button', { type: 'button', class: 'rm-icone rm-nav__plier', title: 'Replier ou déplier le menu', 'aria-label': 'Replier ou déplier le menu', onclick: () => plier() }, icone('plier', 18))),
		h('div', { class: 'rm-nav__actions' },
			h('button', { type: 'button', class: 'rm-nav__chercher', title: `Rechercher, aller à… (${MOD}K)`, onclick: () => palette(m) },
				icone('loupe', 17), h('span', { text: 'Rechercher, aller à…' }), h('kbd', { text: `${MOD}K` })),
			h('a', { class: 'rm-nav__nouveau', href: m.nouvelArticle, title: 'Nouvel article' }, icone('plus', 18), h('span', { text: 'Nouvel article' }))),
		corps,
		pied);
	document.body.prepend(nav);

	// petit écran : barre du haut avec bouton de menu
	const mobile = h('div', { class: 'rm-nav__mobile' },
		h('button', { type: 'button', class: 'rm-icone', 'aria-label': 'Menu', onclick: () => document.body.classList.toggle('rm-nav-ouverte') }, icone('menu', 20)),
		h('span', { text: m.nomSite }));
	document.body.prepend(mobile);
	document.addEventListener('click', (e) => {
		if (document.body.classList.contains('rm-nav-ouverte') && !nav.contains(e.target) && !mobile.contains(e.target)) document.body.classList.remove('rm-nav-ouverte');
	});

	// l'entrée courante reste visible dans un long menu
	nav.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
	if (memo.lire('rm-nav-repliee', false)) document.body.classList.add('rm-nav-repliee');
}

function plier() {
	const replie = document.body.classList.toggle('rm-nav-repliee');
	memo.ecrire('rm-nav-repliee', replie);
}

/* ------------------------------------------------------------------ */
/* Palette de commandes                                               */
/* ------------------------------------------------------------------ */

let dialogue = null;

function palette(m) {
	if (dialogue?.open) { dialogue.close(); return; }
	if (!dialogue) dialogue = construirePalette(m);
	dialogue.showModal();
	const champ = dialogue.querySelector('input');
	champ.value = '';
	champ.dispatchEvent(new Event('input'));
	champ.focus();
}

function construirePalette(m) {
	const entrees = [];
	for (const g of m.groupes) for (const l of g.liens) entrees.push({ section: 'Aller à', nom: l.nom, aide: g.nom === l.nom ? '' : g.nom, ico: iconeDe(l.exec), href: l.href });
	for (const c of m.creer) entrees.push({ section: 'Créer', nom: `Créer : ${c.nom.toLowerCase()}`, ico: 'plus', href: c.href });
	entrees.push({ section: 'Actions', nom: 'Voir le site public', ico: 'externe', href: m.site, nouvel: true });
	entrees.push({ section: 'Actions', nom: 'Changer de thème (clair ou sombre)', ico: 'lune', faire: () => document.querySelector('.rm-nav__moi .rm-icone')?.click() });
	entrees.push({ section: 'Actions', nom: 'Replier ou déplier le menu', ico: 'plier', faire: plier });
	if (m.moi) entrees.push({ section: 'Actions', nom: 'Mes informations', ico: 'personne', href: m.moi.href });
	if (m.preferences) entrees.push({ section: 'Actions', nom: 'Mes préférences', ico: 'reglages', href: m.preferences.href });

	const champ = h('input', { type: 'text', placeholder: 'Aller à une page, créer, n° d’article, recherche…', 'aria-label': 'Commande ou recherche', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'rm-palette-liste' });
	const liste = h('div', { class: 'rm-palette__liste', id: 'rm-palette-liste', role: 'listbox' });
	const d = h('dialog', { class: 'rm-palette', 'aria-label': 'Palette de commandes' },
		h('div', { class: 'rm-palette__champ' }, icone('loupe', 20), champ, h('kbd', { text: 'Échap' })),
		liste,
		h('div', { class: 'rm-palette__pied' },
			h('span', {}, h('kbd', { text: '↑↓' }), 'choisir'), h('span', {}, h('kbd', { text: '↵' }), 'ouvrir'), h('span', {}, h('kbd', { text: `${MOD}K` }), 'ouvrir ou fermer')));
	d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
	document.body.append(d);

	let visibles = [];
	let actif = 0;

	function dynamiques(q) {
		const l = [];
		const n = q.trim().match(/^n?°?\s*(\d{1,7})$/i);
		if (n) {
			l.push({ section: 'Numéro', nom: `Ouvrir l’article n° ${n[1]}`, ico: 'article', href: `?exec=article&id_article=${n[1]}` });
			l.push({ section: 'Numéro', nom: `Modifier l’article n° ${n[1]}`, ico: 'crayon', href: `?exec=article_edit&id_article=${n[1]}` });
			l.push({ section: 'Numéro', nom: `Ouvrir la rubrique n° ${n[1]}`, ico: 'dossier', href: `?exec=rubrique&id_rubrique=${n[1]}` });
		}
		if (q.trim()) {
			const url = new URL(m.recherche, location.href);
			url.searchParams.set('exec', 'recherche');
			url.searchParams.set('recherche', q.trim());
			l.push({ section: 'Recherche', nom: `Rechercher « ${q.trim()} » dans tout le site`, ico: 'loupe', href: url.href });
		}
		return l;
	}

	function dessiner() {
		const q = champ.value;
		const sq = sansAccent(q.trim());
		const trouves = sq ? entrees.filter((e) => sansAccent(`${e.nom} ${e.aide || ''} ${e.section}`).includes(sq)) : entrees;
		visibles = [...dynamiques(q), ...trouves];
		actif = 0;
		liste.replaceChildren();
		if (!visibles.length) { liste.append(h('div', { class: 'rm-palette__vide', text: 'Rien ne correspond.' })); return; }
		let section = '';
		visibles.forEach((e, i) => {
			if (e.section !== section) { section = e.section; liste.append(h('div', { class: 'rm-palette__section', text: section })); }
			liste.append(h('button', { type: 'button', role: 'option', class: 'rm-palette__item', 'aria-selected': String(i === actif), 'data-i': i,
				onclick: () => lancer(e), onmousemove: () => choisir(i) },
			icone(e.ico, 18), h('span', { text: e.nom }), e.aide ? h('small', { text: e.aide }) : null));
		});
	}
	function choisir(i) {
		actif = i;
		liste.querySelectorAll('.rm-palette__item').forEach((b) => b.setAttribute('aria-selected', String(Number(b.dataset.i) === actif)));
		liste.querySelector(`[data-i="${actif}"]`)?.scrollIntoView({ block: 'nearest' });
	}
	function lancer(e) {
		d.close();
		if (e.faire) e.faire();
		else if (e.nouvel) window.open(e.href, '_blank', 'noopener');
		else location.href = e.href;
	}
	champ.addEventListener('input', dessiner);
	champ.addEventListener('keydown', (e) => {
		if (e.key === 'ArrowDown') { e.preventDefault(); choisir((actif + 1) % visibles.length); }
		else if (e.key === 'ArrowUp') { e.preventDefault(); choisir((actif - 1 + visibles.length) % visibles.length); }
		else if (e.key === 'Enter' && visibles[actif]) { e.preventDefault(); lancer(visibles[actif]); }
	});
	return d;
}

/* ------------------------------------------------------------------ */
/* Accueil                                                            */
/* ------------------------------------------------------------------ */

function accueil(m) {
	const contenu = document.getElementById('contenu');
	if (!contenu) return;
	const heure = new Date().getHours();
	const salut = heure >= 18 || heure < 5 ? 'Bonsoir' : 'Bonjour';
	const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

	// chiffres du site, lus dans la boîte « état de la base » de SPIP
	const tuiles = h('div', { class: 'rm-tuiles' });
	const etat = document.querySelector('#navigation .etat_base');
	const ajouter = (chiffre, libelle, cls, href) => tuiles.append(h(href ? 'a' : 'div', { class: `rm-tuile ${cls}`, href },
		h('span', { class: 'rm-tuile__chiffre', text: Number(chiffre).toLocaleString('fr-FR') }), h('span', { class: 'rm-tuile__libelle', text: libelle })));
	if (etat) {
		etat.querySelectorAll('.accueil_informations li').forEach((li) => {
			const t = texte(li);
			const n = t.match(/(\d[\d\s  ]*)\s*$/);
			if (!n) return;
			const chiffre = n[1].replace(/\D/g, '');
			const libelle = t.slice(0, n.index).replace(/\s*:\s*$/, '').trim();
			const bloc = li.closest('.accueil_informations');
			const cle = sansAccent(libelle);
			let cls = '';
			if (bloc.classList.contains('articles')) cls = /redaction/.test(cle) ? 'rm-tuile--prepa' : /attente|valid/.test(cle) ? 'rm-tuile--prop' : /publi/.test(cle) ? 'rm-tuile--publie' : '';
			else if (bloc.classList.contains('auteurs')) { if (!/redacteur/.test(cle)) return; cls = 'rm-tuile--auteurs'; }
			else if (bloc.classList.contains('forum')) cls = 'rm-tuile--forum';
			const nomBloc = texte(bloc.querySelector('h4'));
			const lib = bloc.classList.contains('articles') ? `Articles ${libelle.toLowerCase()}` : bloc.classList.contains('forum') ? `${nomBloc} ${libelle}`.trim() : libelle;
			ajouter(chiffre, lib.charAt(0).toUpperCase() + lib.slice(1), cls, li.querySelector('a')?.href);
		});
		etat.classList.add('rm-repris');
	}

	const tete = h('section', { class: 'rm-accueil' },
		h('h1', { class: 'rm-accueil__bonjour', text: `${salut}${m.moi ? ' ' + m.moi.nom : ''}` }),
		h('p', { class: 'rm-accueil__date', text: date.charAt(0).toUpperCase() + date.slice(1) }),
		tuiles.children.length ? tuiles : null);
	const h1 = contenu.querySelector(':scope > h1');
	if (h1) h1.replaceWith(tete); else contenu.prepend(tete);
}

/* ------------------------------------------------------------------ */
/* Démarrage                                                          */
/* ------------------------------------------------------------------ */

function init() {
	if (!document.getElementById('bando_haut') || document.body.classList.contains('rm-coquille')) return;
	const m = lireMenus();
	document.body.classList.add('rm-coquille', `rm-exec-${exec.replace(/[^\w-]/g, '')}`);
	barreLaterale(m);
	if (exec === 'accueil') accueil(m);
	const gauche = document.getElementById('navigation');
	if (gauche && ![...gauche.children].some((c) => c.offsetHeight > 0)) document.body.classList.add('rm-sans-navigation');

	document.addEventListener('keydown', (e) => {
		const mod = mac ? e.metaKey : e.ctrlKey;
		if (mod && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(m); return; }
		if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest('input, textarea, select, [contenteditable="true"]') && !document.querySelector('dialog[open]')) {
			e.preventDefault();
			palette(m);
		}
	});
}

demarrer(init);
