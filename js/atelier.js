/* Rédaction moderne — l'atelier : la page d'édition d'un article devient un espace d'écriture.

   - barre du haut : retour, rubrique, statut, état d'enregistrement, compteur, thème, concentration, Enregistrer (⌘S) ;
   - feuille centrale : grand titre, chapô en accroche, texte ; les autres champs repliés en bas ;
   - éditeur : barre flottante sur la sélection (lien saisi sur place), commandes « / », bouton « + » des lignes vides ;
   - panneau : Médias (galerie, clic ou glisser), Classement (mots-clés), Aperçu (Google, partage), Contrôle (prêt à publier) ;
   - copie locale automatique du travail (coupure de courant ou de réseau) et proposition de restauration.

   Rien n'est retiré du formulaire SPIP : les champs sont déplacés ou doublés, toujours dans le <form>. Le panneau, qui
   reçoit le formulaire d'envoi de documents (un autre <form>), vit en dehors. Sans JavaScript, la page reste celle de SPIP. */

import { h, icone, toast, mac, MOD, sansNumero, couper, boutonTheme, blocApercu, blocControle, demarrer, decoupeTitre } from './commun.js';

const A = {
	form: null,
	ed: null,
	article: window.rmArticle || {},
	initial: null,
	envoi: false,
	focusMode: false,
	ids: new Set(),
};

const MOTS_MINUTE = (window.rmArticle && window.rmArticle.mots_minute) || 230;

/** Entités numériques (&#119826;) en caractères : SPIP stocke ainsi les lettres hors du plan de base (base en utf8). */
const decoderEntites = (s) => String(s || '').replace(/&#(\d+);|&#x([0-9a-f]+);/gi, (m, d, x) => {
	const n = d ? parseInt(d, 10) : parseInt(x, 16);
	return n > 0xFFFF && n <= 0x10FFFF ? String.fromCodePoint(n) : m;
});
/** Lettres « décoratives » (gras ou italique mathématiques collés depuis Facebook) : illisibles pour Google et les lecteurs d'écran. */
const RE_DECORATIF = /[\u{1D400}-\u{1D7FF}]/u;
const texteNormal = (s) => decoderEntites(s).normalize('NFKC');

function autoHauteur(ta) {
	ta.style.height = 'auto';
	ta.style.height = ta.scrollHeight + 'px';
}

/* ------------------------------------------------------------------ */
/* Lecture de l'état : titre, chapô, texte                            */
/* ------------------------------------------------------------------ */

const champ = (nom) => A.form.querySelector(`[name="${nom}"]`);

function valeurs() {
	return {
		titre: champ('titre')?.value || '',
		chapo: champ('chapo')?.value || '',
		texte: champ('texte')?.value || '',
	};
}

/** Texte brut de l'article (éditeur si ouvert, sinon raccourcis débarrassés de leur syntaxe). */
function texteBrut() {
	if (A.ed) return A.ed.state.doc.textBetween(0, A.ed.state.doc.content.size, '\n\n', ' ');
	return (champ('texte')?.value || '').replace(/<[^>]+>/g, ' ').replace(/[{}[\]]|->[^\]]*\]/g, ' ');
}

function stats() {
	const brut = texteBrut();
	const mots = (brut.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
	let paragraphes = 0;
	let intertitres = 0;
	let images = 0;
	let premierGras = false;
	let premierTexte = '';
	if (A.ed) {
		let premier = true;
		A.ed.state.doc.forEach((n) => {
			if (n.type.name === 'paragraph' && n.textContent.trim()) {
				paragraphes++;
				if (premier) {
					premierTexte = n.textContent.trim();
					let tout = true;
					n.forEach((t) => { if (t.isText && t.text.trim() && !t.marks.some((m) => m.type.name === 'bold')) tout = false; });
					premierGras = tout;
					premier = false;
				}
			} else if (n.type.name === 'heading') {
				intertitres++;
				premier = false;
			} else if (n.type.name === 'spipMedia' || n.type.name === 'spipEmbed') {
				images++;
			} else if (n.textContent.trim()) {
				premier = false;
			}
		});
	} else {
		const t = champ('texte')?.value || '';
		const blocs = t.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
		paragraphes = blocs.filter((b) => !/^<(img|doc|emb)\d+/i.test(b) && !/^\{\{\{/.test(b)).length;
		intertitres = (t.match(/\{\{\{/g) || []).length;
		images = (t.match(/<(img|doc|emb)\d+/gi) || []).length;
		const p = blocs.find((b) => !/^<(img|doc|emb)\d+/i.test(b)) || '';
		premierGras = /^\{\{[^{][\s\S]*\}\}$/.test(p);
		premierTexte = p.replace(/[{}]/g, '');
	}
	return { mots, signes: brut.replace(/\s+/g, ' ').trim().length, paragraphes, intertitres, images, premierGras, premierTexte,
		minutes: Math.max(1, Math.round(mots / MOTS_MINUTE)) };
}

/** Description utilisée par le thème (nn_chapo) : chapô, sinon premier paragraphe en gras, sinon début du texte. */
function description(st) {
	const chapo = (champ('chapo')?.value || '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
	if (chapo) return chapo;
	return st.premierTexte.replace(/\s+/g, ' ').trim();
}

/* ------------------------------------------------------------------ */
/* 1. Barre du haut                                                   */
/* ------------------------------------------------------------------ */

function barre() {
	const art = A.article;
	const rubriqueSelect = champ('id_parent');
	const etat = h('span', { class: 'rm-sauvegarde', role: 'status', 'aria-live': 'polite' });
	const compteur = h('span', { class: 'rm-compteur', title: 'Mots et temps de lecture' });
	const theme = boutonTheme();
	const enregistrer = h('button', { type: 'button', class: 'rm-enregistrer', onclick: envoyer, title: `Enregistrer (${MOD}S)` },
		h('span', { text: 'Enregistrer' }), h('kbd', { text: `${MOD}S` }));

	const statut = h('span', { class: `rm-statut rm-statut--${art.statut || 'prepa'}`, text: art.statut_libelle || 'Brouillon' });
	const voir = art.url && art.statut === 'publie'
		? h('a', { class: 'rm-icone', href: art.url, target: '_blank', rel: 'noopener', title: 'Voir en ligne', 'aria-label': 'Voir l’article en ligne' }, icone('externe', 18))
		: null;

	const el = h('header', { class: 'rm-barre-haut' },
		h('div', { class: 'rm-barre-haut__gauche' },
			h('a', { class: 'rm-retour', href: art.fiche || '?exec=articles', title: 'Revenir à la fiche de l’article' }, icone('retour', 18), h('span', { text: art.id ? 'Fiche' : 'Articles' })),
			h('span', { class: 'rm-sep', 'aria-hidden': 'true' }),
			h('span', { class: 'rm-marque', text: art.site || ((window.rmSite && window.rmSite.nom) || location.hostname) }),
			statut,
			etat),
		h('div', { class: 'rm-barre-haut__droite' },
			compteur,
			voir,
			h('button', { type: 'button', class: 'rm-icone', title: 'Raccourcis clavier', 'aria-label': 'Raccourcis clavier', onclick: aide }, icone('clavier', 19)),
			theme,
			h('button', { type: 'button', class: 'rm-icone', title: `Concentration (${MOD}.)`, 'aria-label': 'Mode concentration', onclick: () => concentration() }, icone('concentration', 19)),
			h('button', { type: 'button', class: 'rm-icone rm-bascule-panneau', title: 'Panneau Médias, Classement, Aperçu, Contrôle', 'aria-label': 'Afficher ou masquer le panneau', 'aria-expanded': 'false', onclick: () => panneau() }, icone('panneau', 19)),
			enregistrer));
	document.body.prepend(el);
	A.barre = { el, etat, compteur, theme, enregistrer };
	return rubriqueSelect;
}

function majEtat() {
	const sale = estSale();
	A.barre.enregistrer.classList.toggle('is-sale', sale);
	const copie = A.copieLocale ? ` · copie locale ${new Date(A.copieLocale).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : '';
	A.barre.etat.textContent = sale ? `Modifications non enregistrées${copie}` : 'Tout est enregistré';
	A.barre.etat.classList.toggle('is-sale', sale);
}

function estSale() {
	if (!A.initial) return false;
	const v = valeurs();
	return v.titre !== A.initial.titre || v.chapo !== A.initial.chapo || v.texte !== A.initial.texte;
}

/* ------------------------------------------------------------------ */
/* 2. Feuille d'écriture                                              */
/* ------------------------------------------------------------------ */

function feuille(rubriqueSelect) {
	const conteneur = A.form.closest('.formulaire_editer_article');
	conteneur.classList.add('rm-feuille');
	const groupe = A.form.querySelector('.editer-groupe');

	// Rubrique et statut au-dessus du titre, en pastille
	const tete = h('div', { class: 'rm-surtete' });
	// Page unique (plugin Pages) : pas de rubrique, id_parent est un champ caché à -1
	if (rubriqueSelect && rubriqueSelect.tagName === 'SELECT') {
		rubriquesPub(rubriqueSelect);
		const blocParent = rubriqueSelect.closest('.editer_parent');
		blocParent.classList.add('rm-rubrique');
		const lib = blocParent.querySelector(':scope > label');
		if (lib) lib.textContent = 'Rubrique';
		tete.append(blocParent);
	}
	groupe.prepend(tete);

	// Titre : zone qui s'agrandit (un titre long reste lisible), synchronisée avec le champ SPIP
	const input = champ('titre');
	if (input) {
		const ta = h('textarea', { class: 'rm-titre', rows: '1', placeholder: 'Titre de l’article', 'aria-label': 'Titre', spellcheck: 'true', lang: input.getAttribute('lang') || 'fr' });
		ta.value = decoderEntites(input.value);
		ta.addEventListener('input', () => {
			input.value = ta.value.replace(/\s*\n\s*/g, ' ');
			autoHauteur(ta);
			changement();
		});
		ta.addEventListener('keydown', (e) => {
			if (e.key === 'Enter') {
				e.preventDefault();
				(champ('chapo') || document.querySelector('.rm-texte'))?.focus();
			}
		});
		input.classList.add('rm-cache');
		input.setAttribute('tabindex', '-1');
		input.after(ta);
		// Surtitre : le site découpe « Surtitre : titre » ; on montre le résultat en direct
		const indice = h('p', { class: 'rm-surtitre', 'aria-live': 'polite' });
		const majIndice = () => {
			const [sur, court] = decoupeTitre(ta.value);
			indice.classList.toggle('is-actif', !!sur);
			if (sur) {
				indice.replaceChildren(h('span', { class: 'rm-surtitre__eti', text: 'Surtitre' }), h('strong', { text: sur }),
					h('span', { class: 'rm-surtitre__sep', text: '·' }), h('span', { text: `titre affiché : « ${couper(court, 70)} »` }));
			} else {
				indice.replaceChildren(h('span', { class: 'rm-surtitre__eti', text: 'Astuce' }),
					h('span', { text: 'écrivez « Surtitre : titre » (ex. « Biennale de Bamako : Konaté primé ») pour afficher un surtitre au-dessus du titre sur le site.' }));
			}
		};
		ta.addEventListener('input', majIndice);
		ta.after(indice);
		// Lettres décoratives (𝐒𝐞́𝐠𝐨𝐮) dans le titre ou le chapô : proposer du texte normal
		const decor = h('p', { class: 'rm-decor', hidden: true, role: 'status' });
		const majDecor = () => {
			const c = champ('chapo');
			const ici = [RE_DECORATIF.test(ta.value) && 'le titre', c && RE_DECORATIF.test(decoderEntites(c.value)) && 'le chapô'].filter(Boolean);
			decor.hidden = !ici.length;
			if (!ici.length) return;
			decor.replaceChildren(h('span', { text: `Lettres décoratives dans ${ici.join(' et ')} (copiées de Facebook ?) : Google, WhatsApp et les lecteurs d’écran les lisent mal.` }),
				h('button', { type: 'button', text: 'Convertir en texte normal', onclick: () => {
					if (RE_DECORATIF.test(ta.value)) { ta.value = texteNormal(ta.value); ta.dispatchEvent(new Event('input')); }
					if (c && RE_DECORATIF.test(decoderEntites(c.value))) { c.value = texteNormal(c.value); c.dispatchEvent(new Event('input')); }
					toast('Converti. Pensez à enregistrer.');
				} }));
		};
		ta.addEventListener('input', majDecor);
		champ('chapo')?.addEventListener('input', majDecor);
		indice.after(decor);
		requestAnimationFrame(majDecor);
		tete.after(input.closest('.editer_titre'));
		A.titre = ta;
		requestAnimationFrame(() => { autoHauteur(ta); majIndice(); });
	}

	// Chapô : accroche, avec un compteur de signes
	const chapo = champ('chapo');
	if (chapo) {
		chapo.classList.add('rm-chapo');
		chapo.setAttribute('rows', '2');
		chapo.setAttribute('placeholder', 'Chapô : l’essentiel en une ou deux phrases. Laissé vide, le premier paragraphe en gras en tient lieu.');
		const compte = h('span', { class: 'rm-chapo__compte', 'aria-live': 'polite' });
		chapo.after(compte);
		const maj = () => {
			const n = chapo.value.trim().length;
			compte.textContent = n ? `${n} signes${n > 300 ? ' · un peu long pour Google (≈ 160 affichés)' : ''}` : '';
			autoHauteur(chapo);
		};
		chapo.addEventListener('input', () => { maj(); changement(); });
		requestAnimationFrame(maj);
		A.chapoCompte = maj;
	}

	// Les autres champs (descriptif, lien hypertexte, PS…) repliés sous le texte
	const autres = [...groupe.children].filter((e) => e.classList.contains('editer')
		&& !e.matches('.editer_titre, .editer_parent, .editer_chapo, .editer_texte'));
	if (autres.length) {
		const remplis = autres.some((e) => [...e.querySelectorAll('input[type=text], textarea')].some((c) => c.value.trim()));
		const details = h('details', { class: 'rm-plus', open: remplis ? true : null },
			h('summary', { text: `Champs complémentaires (${autres.map((e) => e.querySelector('label, .legend')?.textContent.replace(/\s+/g, ' ').trim().toLowerCase()).filter(Boolean).join(', ')})` }));
		autres.forEach((e) => details.append(e));
		groupe.append(details);
	}

	champ('texte')?.addEventListener('input', changement);
}

/**
 * Rubriques de publicité (Pub, Hpub et leurs sous-rubriques) : un article rangé là sort du journal.
 * Rédacteur : elles disparaissent du choix (le serveur refuse aussi). Administrateur : marquées et placées à la fin,
 * avec un avertissement.
 */
function rubriquesPub(select) {
	const pub = new Set((A.article.rubriques_pub || []).map(String));
	if (!pub.size) return;
	for (const o of [...select.options]) {
		if (!pub.has(o.value)) continue;
		if (!A.article.admin && !o.selected) o.remove();
		else o.textContent = `${o.textContent.replace(/\s+$/, '')} · publicité`;
	}
	[...select.options].filter((o) => pub.has(o.value)).forEach((o) => select.append(o));
	const marquer = () => select.closest('.editer_parent')?.classList.toggle('rm-rubrique--pub', pub.has(select.value));
	select.addEventListener('change', () => {
		marquer();
		if (pub.has(select.value)) toast('Rubrique de publicité : cet article n’apparaîtra ni à l’accueil, ni dans les rubriques, ni dans la recherche ou Google.', [], 7000);
	});
	requestAnimationFrame(marquer);
}

/* ------------------------------------------------------------------ */
/* 3. Barre flottante, commandes « / », bouton « + »                  */
/* ------------------------------------------------------------------ */

const COMMANDES = [
	{ id: 'p', nom: 'Paragraphe', aide: 'Texte courant', ico: 'texte', mots: 'paragraphe texte normal', faire: (c) => c.setParagraph() },
	{ id: 'h2', nom: 'Intertitre', aide: `{{{ }}} · ${MOD}⌥2`, ico: 'titre', mots: 'intertitre titre h2 section', faire: (c) => c.setNode('heading', { level: 2 }) },
	{ id: 'h3', nom: 'Sous-intertitre', aide: `${MOD}⌥3`, ico: 'soustitre', mots: 'sous intertitre h3', faire: (c) => c.setNode('heading', { level: 3 }) },
	{ id: 'ul', nom: 'Liste à puces', aide: 'Commencez une ligne par « - »', ico: 'liste', mots: 'liste puces', faire: (c) => c.toggleBulletList() },
	{ id: 'ol', nom: 'Liste numérotée', aide: 'Commencez une ligne par « 1. »', ico: 'numeros', mots: 'liste numerotee numeros 1 2 3', faire: (c) => c.toggleOrderedList() },
	{ id: 'q', nom: 'Citation', aide: 'Commencez une ligne par « > »', ico: 'citation', mots: 'citation quote', faire: (c) => c.toggleBlockquote() },
	{ id: 'img', nom: 'Image ou document', aide: 'Depuis le panneau Médias', ico: 'image', mots: 'image photo document media', faire: null },
	{ id: 'video', nom: 'Vidéo ou publication', aide: 'YouTube, Facebook, X, Dailymotion…', ico: 'video', mots: 'video youtube facebook dailymotion vimeo tiktok instagram twitter x publication integrer lecteur', faire: null },
];

const sansAccent = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function brancherEditeur(ed) {
	if (A.ed === ed) return;
	A.ed = ed;
	const zone = ed.view.dom.closest('.rm-zone');

	// --- barre flottante sur la sélection ---
	const bulle = h('div', { class: 'rm-bulle', role: 'toolbar', 'aria-label': 'Mise en forme de la sélection' });
	const boutonsBulle = [
		['G', 'Gras', `${MOD}B`, () => ed.chain().focus().toggleBold().run(), () => ed.isActive('bold'), 'rm-bulle__gras'],
		['I', 'Italique', `${MOD}I`, () => ed.chain().focus().toggleItalic().run(), () => ed.isActive('italic'), 'rm-bulle__ital'],
		[icone('lien', 17), 'Lien', `${MOD}K`, () => ouvrirLien(), () => ed.isActive('link'), ''],
		'|',
		['Intertitre', 'Intertitre', '', () => ed.chain().focus().toggleHeading({ level: 2 }).run(), () => ed.isActive('heading', { level: 2 }), ''],
		['Sous-intertitre', 'Sous-intertitre', '', () => ed.chain().focus().toggleHeading({ level: 3 }).run(), () => ed.isActive('heading', { level: 3 }), ''],
		[icone('citation', 17), 'Citation', '', () => ed.chain().focus().toggleBlockquote().run(), () => ed.isActive('blockquote'), ''],
	];
	const suivis = [];
	for (const b of boutonsBulle) {
		if (b === '|') { bulle.append(h('span', { class: 'rm-bulle__sep' })); continue; }
		const [contenu, nom, raccourci, faire, actif, cls] = b;
		const btn = h('button', { type: 'button', class: `rm-bulle__btn ${cls}`, title: raccourci ? `${nom} (${raccourci})` : nom, 'aria-label': nom,
			onmousedown: (e) => e.preventDefault(), onclick: () => { faire(); majBulle(); } }, contenu);
		bulle.append(btn);
		suivis.push([btn, actif]);
	}
	const formLien = h('form', { class: 'rm-bulle__lien', hidden: true, onsubmit: (e) => { e.preventDefault(); validerLien(); } },
		h('input', { type: 'text', class: 'rm-bulle__url', placeholder: 'https://… ou art123', 'aria-label': 'Adresse du lien', inputmode: 'url', autocomplete: 'off' }),
		h('button', { type: 'submit', class: 'rm-bulle__btn', title: 'Appliquer', 'aria-label': 'Appliquer le lien' }, icone('coche', 17)),
		h('button', { type: 'button', class: 'rm-bulle__btn', title: 'Retirer le lien', 'aria-label': 'Retirer le lien', onclick: () => { ed.chain().focus().extendMarkRange('link').unsetLink().run(); fermerLien(); } }, icone('fermer', 16)));
	bulle.append(formLien);
	document.body.append(bulle);

	function ouvrirLien() {
		const input = formLien.querySelector('input');
		input.value = ed.getAttributes('link').href || '';
		[...bulle.children].forEach((c) => { if (c !== formLien) c.hidden = true; });
		formLien.hidden = false;
		bulle.classList.add('is-lien');
		input.focus();
		input.select();
	}
	function fermerLien() {
		formLien.hidden = true;
		bulle.classList.remove('is-lien');
		[...bulle.children].forEach((c) => { if (c !== formLien) c.hidden = false; });
	}
	function validerLien() {
		let url = formLien.querySelector('input').value.trim();
		if (!url) ed.chain().focus().extendMarkRange('link').unsetLink().run();
		else {
			if (/^www\./i.test(url)) url = 'https://' + url;
			if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(url) && !/^(https?:|mailto:)/i.test(url)) url = 'https://' + url;
			ed.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
		}
		fermerLien();
		majBulle();
	}
	formLien.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); fermerLien(); ed.commands.focus(); } });
	A.ouvrirLien = () => { if (!ed.state.selection.empty) { placerBulle(true); ouvrirLien(); } };

	function placerBulle(forcer) {
		const { state, view } = ed;
		const sel = state.selection;
		const media = sel.node && ['spipMedia', 'spipEmbed'].includes(sel.node.type.name);
		if (!forcer && (sel.empty || media || (!view.hasFocus() && !bulle.contains(document.activeElement)))) {
			if (!bulle.contains(document.activeElement)) { bulle.classList.remove('is-visible'); fermerLien(); }
			return;
		}
		const a = view.coordsAtPos(sel.from);
		const b = view.coordsAtPos(sel.to);
		bulle.classList.add('is-visible');
		const largeur = bulle.offsetWidth;
		const milieu = (Math.min(a.left, b.left) + Math.max(a.right, b.right)) / 2;
		const gauche = Math.max(8, Math.min(window.innerWidth - largeur - 8, milieu - largeur / 2));
		let haut = Math.min(a.top, b.top) - bulle.offsetHeight - 10;
		if (haut < 64) haut = Math.max(a.bottom, b.bottom) + 10;
		bulle.style.transform = `translate(${Math.round(gauche)}px, ${Math.round(haut)}px)`;
	}
	function majBulle() {
		suivis.forEach(([btn, actif]) => btn.setAttribute('aria-pressed', String(!!actif())));
		placerBulle(false);
	}
	ed.on('selectionUpdate', majBulle);
	ed.on('transaction', () => { majBulle(); majPlus(); });
	ed.on('blur', () => setTimeout(() => {
		if (!bulle.contains(document.activeElement)) { bulle.classList.remove('is-visible'); fermerLien(); }
		if (!menu.contains(document.activeElement)) fermerMenu();
		plus.classList.remove('is-visible');
	}, 120));
	window.addEventListener('scroll', () => { if (bulle.classList.contains('is-visible')) placerBulle(false); if (menu.classList.contains('is-visible')) placerMenu(); majPlus(); }, { passive: true });

	// --- commandes « / » ---
	const menu = h('div', { class: 'rm-menu', role: 'listbox', 'aria-label': 'Insérer un bloc' });
	document.body.append(menu);
	let choix = [];
	let actif = 0;
	let debutCommande = null;

	function requete() {
		const { $from, empty } = ed.state.selection;
		if (!empty || $from.parent.type.name !== 'paragraph') return null;
		const avant = $from.parent.textBetween(0, $from.parentOffset, '\n', '￼');
		const m = avant.match(/^\/([\p{L}\d ]{0,20})$/u);
		return m ? { q: sansAccent(m[1].trim()), debut: $from.start() } : null;
	}
	function ouvrirMenu(q, debut) {
		debutCommande = debut;
		choix = COMMANDES.filter((c) => !q || sansAccent(c.nom + ' ' + c.mots).includes(q));
		if (!choix.length) { fermerMenu(); return; }
		actif = Math.min(actif, choix.length - 1);
		menu.replaceChildren(
			h('div', { class: 'rm-menu__tete', text: q ? `Blocs contenant « ${q} »` : 'Insérer' }),
			...choix.map((c, i) => h('button', { type: 'button', role: 'option', class: 'rm-menu__item', 'aria-selected': String(i === actif),
				onmousedown: (e) => e.preventDefault(), onclick: () => appliquer(c) },
			h('span', { class: 'rm-menu__ico' }, icone(c.ico, 18)),
			h('span', { class: 'rm-menu__nom', text: c.nom }),
			h('span', { class: 'rm-menu__aide', text: c.aide }))));
		menu.classList.add('is-visible');
		placerMenu();
	}
	function placerMenu() {
		const c = ed.view.coordsAtPos(ed.state.selection.from);
		const hMenu = menu.offsetHeight;
		let haut = c.bottom + 8;
		if (haut + hMenu > window.innerHeight - 12) haut = c.top - hMenu - 8;
		menu.style.transform = `translate(${Math.round(Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, c.left - 12)))}px, ${Math.round(haut)}px)`;
	}
	function fermerMenu() {
		menu.classList.remove('is-visible');
		debutCommande = null;
		actif = 0;
	}
	function appliquer(c) {
		const fin = ed.state.selection.from;
		let chaine = ed.chain().focus();
		if (debutCommande !== null) chaine = chaine.deleteRange({ from: debutCommande, to: fin });
		if (c.faire) c.faire(chaine).run();
		else if (c.id === 'video') {
			chaine.run();
			demanderVideo();
		} else {
			chaine.run();
			panneau(true, 'medias');
			toast('Cliquez sur une image du panneau Médias pour l’insérer ici, ou glissez-la dans le texte.');
		}
		fermerMenu();
	}
	ed.on('transaction', () => {
		const r = requete();
		if (r) ouvrirMenu(r.q, r.debut);
		else if (menu.classList.contains('is-visible')) fermerMenu();
	});
	zone.addEventListener('keydown', (e) => {
		if (!menu.classList.contains('is-visible')) return;
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault(); e.stopPropagation();
			actif = (actif + (e.key === 'ArrowDown' ? 1 : choix.length - 1)) % choix.length;
			[...menu.querySelectorAll('.rm-menu__item')].forEach((b, i) => b.setAttribute('aria-selected', String(i === actif)));
		} else if (e.key === 'Enter' || e.key === 'Tab') {
			e.preventDefault(); e.stopPropagation();
			appliquer(choix[actif]);
		} else if (e.key === 'Escape') {
			e.preventDefault(); e.stopPropagation();
			fermerMenu();
		}
	}, true);

	// --- bouton « + » sur une ligne vide ---
	const plus = h('button', { type: 'button', class: 'rm-plus-bloc', title: 'Insérer un bloc (ou tapez « / »)', 'aria-label': 'Insérer un bloc',
		onmousedown: (e) => e.preventDefault(),
		onclick: () => { ed.chain().focus().insertContent('/').run(); } }, icone('plus', 18));
	document.body.append(plus);
	function majPlus() {
		const { $from, empty } = ed.state.selection;
		const vide = empty && $from.parent.type.name === 'paragraph' && $from.parent.content.size === 0 && $from.depth === 1;
		if (!vide || !ed.view.hasFocus()) { plus.classList.remove('is-visible'); return; }
		const c = ed.view.coordsAtPos($from.pos);
		const zoneRect = ed.view.dom.getBoundingClientRect();
		plus.style.transform = `translate(${Math.round(zoneRect.left - 44)}px, ${Math.round(c.top + (c.bottom - c.top) / 2 - 16)}px)`;
		plus.classList.add('is-visible');
	}

	// --- statistiques et aperçus en direct ---
	ed.on('update', () => planifier());
	planifier();
}

/* ------------------------------------------------------------------ */
/* 4. Panneau : Médias, Classement, Aperçu, Contrôle                  */
/* ------------------------------------------------------------------ */

const ONGLETS = [
	['medias', 'Médias', 'image'],
	['classement', 'Classement', 'tag'],
	['apercu', 'Aperçu', 'oeil'],
	['controle', 'Contrôle', 'coche'],
];

function construirePanneau() {
	const liste = h('div', { class: 'rm-onglets', role: 'tablist', 'aria-label': 'Panneau de l’article' });
	const corps = h('div', { class: 'rm-panneau__corps' });
	for (const [id, nom, ico] of ONGLETS) {
		liste.append(h('button', { type: 'button', role: 'tab', id: `rm-onglet-${id}`, 'aria-controls': `rm-vue-${id}`, 'aria-selected': 'false', class: 'rm-onglet',
			onclick: () => onglet(id) }, icone(ico, 17), h('span', { text: nom }), h('span', { class: 'rm-onglet__pastille', hidden: true })));
		corps.append(h('section', { role: 'tabpanel', id: `rm-vue-${id}`, 'aria-labelledby': `rm-onglet-${id}`, class: `rm-vue rm-vue--${id}`, hidden: true }));
	}
	const el = h('aside', { class: 'rm-panneau', 'aria-label': 'Médias, classement, aperçu et contrôle' },
		h('div', { class: 'rm-panneau__tete' }, liste,
			h('button', { type: 'button', class: 'rm-icone rm-panneau__fermer', 'aria-label': 'Fermer le panneau', onclick: () => panneau(false) }, icone('fermer', 18))),
		corps);
	document.body.append(el);
	A.panneau = el;

	vueMedias(el.querySelector('#rm-vue-medias'));
	vueClassement(el.querySelector('#rm-vue-classement'));
	vueApercu(el.querySelector('#rm-vue-apercu'));
	vueControle(el.querySelector('#rm-vue-controle'));

	let memo = null;
	try { memo = JSON.parse(localStorage.getItem('rm-panneau') || 'null'); } catch (e) { /* stockage indisponible */ }
	onglet(memo?.onglet || 'medias', false);
	panneau(memo ? memo.ouvert : window.innerWidth >= 1280, null, false);
}

function onglet(id, memoriser = true) {
	A.onglet = id;
	A.panneau.querySelectorAll('.rm-onglet').forEach((b) => b.setAttribute('aria-selected', String(b.id === `rm-onglet-${id}`)));
	A.panneau.querySelectorAll('.rm-vue').forEach((v) => { v.hidden = v.id !== `rm-vue-${id}`; });
	if (memoriser) memoPanneau();
	planifier();
}

function panneau(ouvrir, vue, memoriser = true) {
	const ouvert = typeof ouvrir === 'boolean' ? ouvrir : !document.body.classList.contains('rm-panneau-ouvert');
	document.body.classList.toggle('rm-panneau-ouvert', ouvert);
	document.querySelector('.rm-bascule-panneau')?.setAttribute('aria-expanded', String(ouvert));
	if (vue) onglet(vue);
	if (memoriser) memoPanneau();
}

function memoPanneau() {
	try { localStorage.setItem('rm-panneau', JSON.stringify({ ouvert: document.body.classList.contains('rm-panneau-ouvert'), onglet: A.onglet })); } catch (e) { /* rien */ }
}

/* --- Médias --- */

function documentsConnus() {
	const docs = new Map();
	for (const [id, d] of Object.entries(window.rmDocuments || {})) docs.set(String(id), { id: String(id), titre: d.titre, image: d.image, media: d.media, une: !!d.une });
	document.querySelectorAll('#documents_joints .item[id^="doc"]').forEach((item) => {
		const id = item.id.slice(3);
		const img = item.querySelector('.infos img');
		const prev = docs.get(id) || {};
		docs.set(id, {
			id,
			titre: item.querySelector('.titre')?.textContent.trim() || item.querySelector('.fichier')?.textContent.trim() || prev.titre || `Document ${id}`,
			image: prev.image || (img && img.getAttribute('src')) || '',
			media: item.classList.contains('image') ? 'image' : (prev.media || 'file'),
			joint: true,
			// document arrivé pendant la session (Bigup) : image JPG, PNG, GIF ou WebP d'après la case de SPIP
			une: prev.une ?? /\.(jpe?g|png|gif|webp)\b/i.test(item.querySelector('.fichier')?.textContent || item.querySelector('.titre')?.textContent || ''),
		});
	});
	return docs;
}

function vueMedias(vue) {
	const grille = h('div', { class: 'rm-galerie' });
	const envoi = h('div', { class: 'rm-envoi' });
	A.une = blocUne();
	vue.append(
		A.une.el,
		h('p', { class: 'rm-vue__intro', text: 'Cliquez sur une image pour l’insérer au curseur, ou glissez-la à sa place dans le texte. Vous pouvez aussi déposer un fichier de l’ordinateur directement dans le texte.' }),
		envoi,
		grille);

	// Le formulaire d'envoi de SPIP (Bigup) est déplacé ici ; la colonne d'origine est masquée.
	const nav = document.getElementById('navigation');
	const formEnvoi = nav && nav.querySelector('.formulaire_joindre_document');
	if (formEnvoi) envoi.append(formEnvoi.closest('.ajax-form-container') || formEnvoi.closest('.ajax') || formEnvoi);
	else envoi.append(h('p', { class: 'rm-vide', text: 'Enregistrez l’article une première fois pour pouvoir y joindre des images.' }));

	const dessiner = () => {
		const docs = documentsConnus();
		const nouveaux = [...docs.keys()].filter((id) => A.ids.size && !A.ids.has(id));
		A.ids = new Set(docs.keys());
		const dansTexte = new Set(((champ('texte')?.value || '').match(/<(?:img|doc|emb)(\d+)/gi) || []).map((m) => m.replace(/\D/g, '')));
		grille.replaceChildren(...[...docs.values()].reverse().map((d) => carteDocument(d, dansTexte.has(d.id))));
		if (!docs.size) grille.append(h('p', { class: 'rm-vide', text: 'Aucune image pour l’instant.' }));
		const pastille = A.panneau.querySelector('#rm-onglet-medias .rm-onglet__pastille');
		pastille.hidden = !docs.size;
		pastille.textContent = docs.size;
		// fichier déposé dans le texte : on l'insère à l'endroit du dépôt dès qu'il est arrivé
		if (nouveaux.length && window.rmDepot && Date.now() - window.rmDepot.t < 120000 && window.rmRedaction?.editeur()) {
			const pos = window.rmDepot.pos;
			window.rmDepot = null;
			nouveaux.forEach((id, i) => window.rmRedaction.insererDocument(`<doc${id}|center>`, typeof pos === 'number' ? pos + i : null));
			toast(nouveaux.length > 1 ? `${nouveaux.length} images ajoutées au texte` : 'Image ajoutée au texte');
		} else if (nouveaux.length) {
			toast(nouveaux.length > 1 ? `${nouveaux.length} documents ajoutés au panneau` : 'Document ajouté au panneau : cliquez dessus pour l’insérer');
		}
	};
	A.dessinerMedias = dessiner;
	dessiner();
	if (nav) new MutationObserver(() => { clearTimeout(A.mMedias); A.mMedias = setTimeout(dessiner, 150); }).observe(nav, { childList: true, subtree: true });
}

function carteDocument(d, dansTexte) {
	const modele = (align) => `<doc${d.id}${align ? '|' + align : ''}>`;
	const inserer = (align) => {
		if (!window.rmRedaction?.insererDocument(modele(align))) {
			toast('Ouvrez l’éditeur moderne pour insérer une image ici, ou copiez le raccourci ' + modele(align));
			return;
		}
		toast(`Image insérée (${align === 'left' ? 'à gauche' : align === 'right' ? 'à droite' : 'centrée'})`);
		A.dessinerMedias?.();
	};
	const visuel = d.image
		? h('img', { src: d.image, alt: '', loading: 'lazy', draggable: 'false' })
		: h('span', { class: 'rm-carte__fichier', text: (d.titre.split('.').pop() || 'doc').slice(0, 4).toUpperCase() });
	const carte = h('figure', { class: `rm-carte${dansTexte ? ' is-utilise' : ''}`, draggable: 'true',
		ondragstart: (e) => {
			e.dataTransfer.setData('application/x-rm-doc', modele('center'));
			e.dataTransfer.setData('text/plain', modele('center'));
			e.dataTransfer.effectAllowed = 'copy';
		} },
	h('button', { type: 'button', class: 'rm-carte__visuel', title: `Insérer ${d.titre} au curseur`, onclick: () => inserer('center') }, visuel),
	h('figcaption', {},
		h('span', { class: 'rm-carte__titre', text: d.titre, title: d.titre }),
		dansTexte ? h('span', { class: 'rm-carte__badge', text: 'Dans le texte' }) : null),
	h('div', { class: 'rm-carte__align', role: 'group', 'aria-label': 'Insérer avec un alignement' },
		...[['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']].map(([a, n]) =>
			h('button', { type: 'button', text: n, onclick: () => inserer(a) }))),
	d.une && A.article.action_une
		? h('button', { type: 'button', class: 'rm-carte__une', title: 'Utiliser cette image comme image de une (accueil, rubriques, partages)',
			onclick: () => A.une.definir(d.id) }, icone('etoile', 14), h('span', { text: 'Image de une' }))
		: null);
	return carte;
}

/**
 * Image de une (logo de l'article) : aperçu recadré comme sur le site (16:9), crédit photo, légende, retrait.
 * Enregistré tout de suite (action redaction_moderne_une), sans attendre « Enregistrer ».
 */
function blocUne() {
	const art = A.article;
	const el = h('section', { class: 'rm-une', 'aria-labelledby': 'rm-une-titre' });
	const appel = (donnees) => fetch(art.action_une, {
		method: 'POST', credentials: 'same-origin', body: new URLSearchParams(donnees),
		headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
	}).then((r) => r.json().catch(() => ({})).then((j) => { if (!r.ok || !j.ok) throw new Error(j.erreur || String(r.status)); return j; }));

	const appliquer = (j) => {
		['logo', 'logo_credits', 'logo_descriptif', 'logo_largeur', 'logo_hauteur'].forEach((k) => { art[k] = j[k]; });
		dessiner();
		A.apercuFait = false;
		planifier();
	};
	const echec = (e) => toast(e.message === 'interdit' ? 'Vous n’avez pas le droit de changer l’image de une.' : 'Échec : rechargez la page et réessayez.', [], 6000);

	function definir(id) {
		el.classList.add('is-occupe');
		appel({ op: 'definir', id_document: id })
			.then((j) => { appliquer(j); toast('Image de une enregistrée'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); })
			.catch(echec)
			.finally(() => el.classList.remove('is-occupe'));
	}

	function dessiner() {
		const titre = h('h3', { id: 'rm-une-titre', class: 'rm-vue__titre', text: 'Image de une' });
		if (!art.id) {
			el.replaceChildren(titre, h('p', { class: 'rm-vide', text: 'Enregistrez l’article une première fois, puis choisissez son image de une parmi ses images.' }));
			return;
		}
		if (!art.logo) {
			el.replaceChildren(titre, h('div', { class: 'rm-une__vide' },
				h('strong', { text: 'Pas encore d’image de une.' }),
				h('span', { text: art.action_une
					? 'Elle illustre l’article à l’accueil, dans les rubriques et quand il est partagé. Ajoutez une image ci-dessous, puis cliquez sur « Image de une » sous sa vignette. Idéal : photo en largeur, au moins 1200 px.'
					: 'Elle illustre l’article à l’accueil, dans les rubriques et quand il est partagé. Demandez à un administrateur de la choisir.' })));
			return;
		}
		const l = art.logo_largeur || 0;
		const hh = art.logo_hauteur || 0;
		const alertes = [];
		if (l && l < 800) alertes.push(`Image petite (${l} px de large) : elle sera floue en grand. Visez 1200 px.`);
		if (l && hh && hh > l) alertes.push('Photo en hauteur : le site la recadre en 16:9, le haut et le bas seront coupés.');
		const peut = !!art.action_une;
		const credit = h('input', { type: 'text', class: 'rm-une__champ', value: art.logo_credits || '', placeholder: 'Ex. : Prénom Nom / Nom du journal', maxlength: '255', 'aria-label': 'Crédit photo', disabled: peut ? null : true });
		const legende = h('input', { type: 'text', class: 'rm-une__champ', value: art.logo_descriptif || '', placeholder: 'Ce que montre la photo, où et quand', maxlength: '500', 'aria-label': 'Légende', disabled: peut ? null : true });
		const etat = h('span', { class: 'rm-une__etat', role: 'status', 'aria-live': 'polite' });
		let minuterie;
		const sauver = () => {
			clearTimeout(minuterie);
			if (credit.value.trim() === (art.logo_credits || '') && legende.value.trim() === (art.logo_descriptif || '')) return;
			etat.textContent = 'Enregistrement…';
			appel({ op: 'infos', credits: credit.value, descriptif: legende.value })
				.then((j) => { art.logo_credits = j.logo_credits; art.logo_descriptif = j.logo_descriptif; etat.textContent = 'Enregistré'; setTimeout(() => { etat.textContent = ''; }, 1800); })
				.catch((e) => { etat.textContent = ''; echec(e); });
		};
		[credit, legende].forEach((c) => {
			c.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(sauver, 900); });
			c.addEventListener('blur', sauver);
			c.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sauver(); } });
		});
		el.replaceChildren(titre,
			h('figure', { class: 'rm-une__image' }, h('img', { src: art.logo, alt: '' }),
				h('figcaption', { text: 'Recadrage du site : 16:9' })),
			...alertes.map((a) => h('p', { class: 'rm-une__alerte', text: a })),
			h('label', { class: 'rm-une__label' }, h('span', { text: 'Crédit photo' }), credit),
			h('label', { class: 'rm-une__label' }, h('span', { text: 'Légende' }), legende),
			h('div', { class: 'rm-une__pied' }, etat,
				peut ? h('button', { type: 'button', class: 'rm-une__retirer', onclick: () => {
					toast('Retirer l’image de une ?', [['Retirer', () => appel({ op: 'retirer' }).then((j) => { appliquer(j); toast('Image de une retirée'); }).catch(echec)], ['Annuler', () => {}]], 0);
				} }, 'Retirer') : null));
	}
	dessiner();
	return { el, definir, dessiner };
}

/* --- Classement --- */

function vueClassement(vue) {
	const mots = document.querySelector('.rm-mots');
	if (mots) {
		A.hashtags = h('section', { class: 'rm-hashtags', hidden: true, 'aria-labelledby': 'rm-hashtags-titre' });
		vue.append(h('p', { class: 'rm-vue__intro', text: 'Chaque clic est enregistré tout de suite, sans attendre « Enregistrer ».' }), A.hashtags, mots);
		const compter = () => {
			const n = mots.querySelectorAll('.rm-mot.is-active').length;
			const p = A.panneau.querySelector('#rm-onglet-classement .rm-onglet__pastille');
			p.hidden = !n;
			p.textContent = n;
			planifier();
		};
		new MutationObserver(compter).observe(mots, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
		compter();
		// la touche Entrée dans le filtre ne doit pas envoyer le formulaire de l'article
		mots.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.rm-filtre')) e.preventDefault(); });
	} else {
		vue.append(h('p', { class: 'rm-vide', text: 'Enregistrez l’article une première fois : vous pourrez ensuite le classer (sous-thème, dossier, mise à la une). Les #hashtags du texte vous seront alors proposés comme mots-clés.' }));
	}
}

/* --- Hashtags → mots-clés --- */

/** Forme de comparaison : sans accents, sans espaces ni ponctuation (« Danbé Bulon » = « #DanbeBulon »). */
const formeMot = (s) => sansAccent(String(s)).replace(/[^a-z0-9]/g, '');

/** Hashtags du titre, du chapô et du texte : #Bamako, #FICCBA2026… (au moins une lettre ; pas les entités &#123;). */
function hashtagsDuTexte() {
	const brut = [champ('titre')?.value, champ('chapo')?.value, texteBrut()].join('\n');
	const vus = new Map();
	for (const m of brut.matchAll(/(^|[^\p{L}\p{N}&#/_])#([\p{L}\p{N}_][\p{L}\p{N}_-]{1,48})/gu)) {
		const tag = m[2].replace(/[-_]+$/, '');
		if (!/\p{L}/u.test(tag)) continue;
		const cle = formeMot(tag);
		if (cle.length > 1 && !vus.has(cle)) vus.set(cle, tag);
	}
	return vus;
}

/** Boutons de mots-clés de l'article, par forme de comparaison. */
function indexMots() {
	const index = new Map();
	document.querySelectorAll('.rm-mots .rm-mot').forEach((b) => {
		const cle = formeMot(b.textContent);
		if (cle && !index.has(cle)) index.set(cle, b);
	});
	return index;
}

const nomGroupe = (b) => b.closest('.rm-groupe')?.querySelector('.rm-groupe__titre')?.childNodes[0]?.textContent.trim() || '';

function majHashtags() {
	const zone = A.hashtags;
	if (!zone) return;
	const tags = hashtagsDuTexte();
	if (!tags.size) { zone.hidden = true; A.tagsConnus = new Set(); return; }
	const index = indexMots();
	const aLier = [];
	const puces = [];
	for (const [cle, tag] of tags) {
		const b = index.get(cle);
		if (!b) {
			puces.push(h('span', { class: 'rm-tag rm-tag--inconnu', title: 'Aucun mot-clé ne porte ce nom. Un administrateur peut le créer (Mots-clés, ou « Gestion avancée »).' },
				h('span', { class: 'rm-tag__diese', text: '#' }), tag));
			continue;
		}
		const lie = b.getAttribute('aria-pressed') === 'true';
		const nom = b.textContent.trim();
		if (!lie) aLier.push(b);
		puces.push(h('button', { type: 'button', class: `rm-tag${lie ? ' is-lie' : ''}`, 'aria-pressed': String(lie),
			title: lie ? `Mot-clé « ${nom} » (${nomGroupe(b)}) lié à l’article. Cliquer pour le retirer.` : `Lier le mot-clé « ${nom} » (${nomGroupe(b)})`,
			onclick: () => { b.click(); setTimeout(majHashtags, 400); } },
		h('span', { class: 'rm-tag__diese', text: '#' }), tag,
		h('span', { class: 'rm-tag__mot', text: lie ? `✓ ${nom}` : `→ ${nom}` })));
	}
	zone.hidden = false;
	zone.replaceChildren(
		h('div', { class: 'rm-hashtags__tete' },
			h('h3', { id: 'rm-hashtags-titre', class: 'rm-vue__titre' }, icone('diese', 13), h('span', { text: 'Hashtags du texte' })),
			aLier.length > 1 ? h('button', { type: 'button', class: 'rm-hashtags__tout', text: `Tout lier (${aLier.length})`,
				onclick: () => { aLier.forEach((b, i) => setTimeout(() => b.click(), i * 250)); setTimeout(majHashtags, aLier.length * 250 + 500); } }) : null),
		h('div', { class: 'rm-hashtags__liste' }, ...puces),
		h('p', { class: 'rm-hashtags__note', text: 'Un hashtag qui porte le nom d’un mot-clé est proposé ici ; le texte n’est pas modifié.' }));

	// nouveau hashtag tapé qui correspond à un mot-clé : proposition immédiate
	const avant = A.tagsConnus;
	A.tagsConnus = new Set(tags.keys());
	if (!avant) return; // premier passage (ouverture de la page) : pas d'alerte
	for (const b of aLier) {
		const cle = formeMot(b.textContent);
		if (avant.has(cle) || (A.tagsProposes ||= new Set()).has(cle)) continue;
		A.tagsProposes.add(cle);
		toast(`#${tags.get(cle)} correspond au mot-clé « ${b.textContent.trim()} » (${nomGroupe(b)}).`,
			[['Lier', () => { b.click(); setTimeout(majHashtags, 400); }], ['Ignorer', () => {}]], 7000);
		break;
	}
}

/* --- Aperçu --- */

function vueApercu(vue) {
	A.apercu = blocApercu(A.article);
	vue.append(A.apercu.el);
}

function majApercu(st) {
	A.apercu.maj({
		titre: champ('titre')?.value,
		desc: description(st),
		rubrique: sansNumero(champ('id_parent')?.selectedOptions?.[0]?.textContent),
		image: A.article.logo || premiereImage(),
	});
}

function premiereImage() {
	const m = (champ('texte')?.value || '').match(/<(?:img|doc|emb)(\d+)/i);
	if (!m) return '';
	return documentsConnus().get(m[1])?.image || '';
}

/* --- Contrôle --- */

function vueControle(vue) {
	A.controle = blocControle();
	vue.append(A.controle.el);
}

function majControle(st) {
	const mots = document.querySelector('.rm-mots');
	const aRevoir = A.controle.maj({
		titre: champ('titre')?.value,
		chapo: champ('chapo')?.value,
		premierGras: st.premierGras,
		logo: A.article.logo,
		images: st.images,
		motsCles: mots ? mots.querySelectorAll('.rm-mot.is-active').length : null,
		mots: st.mots,
		minutes: st.minutes,
		intertitres: st.intertitres,
	}, [['Mots', st.mots], ['Lecture', `${st.minutes} min`], ['Signes', st.signes.toLocaleString('fr-FR')], ['Paragraphes', st.paragraphes], ['Intertitres', st.intertitres], ['Médias', st.images]]);
	const p = A.panneau.querySelector('#rm-onglet-controle .rm-onglet__pastille');
	p.hidden = !aRevoir;
	p.textContent = aRevoir;
}

/* ------------------------------------------------------------------ */
/* 5. Mise à jour, copie locale, envoi, raccourcis                    */
/* ------------------------------------------------------------------ */

let minuterieMaj;
function planifier() {
	clearTimeout(minuterieMaj);
	minuterieMaj = setTimeout(() => {
		const st = stats();
		A.barre.compteur.textContent = `${st.mots.toLocaleString('fr-FR')} mot${st.mots > 1 ? 's' : ''} · ${st.minutes} min`;
		if (A.onglet === 'apercu' || !A.apercuFait) { majApercu(st); A.apercuFait = true; }
		majControle(st);
		majHashtags();
		majEtat();
	}, 120);
}

let minuterieCopie;
function changement() {
	planifier();
	clearTimeout(minuterieCopie);
	minuterieCopie = setTimeout(copieLocale, 700);
}

const cleCopie = () => `rm-brouillon-${A.article.id || 'nouveau'}`;

function copieLocale() {
	if (!estSale()) {
		try { localStorage.removeItem(cleCopie()); } catch (e) { /* rien */ }
		A.copieLocale = null;
		majEtat();
		return;
	}
	try {
		A.copieLocale = Date.now();
		localStorage.setItem(cleCopie(), JSON.stringify({ ...valeurs(), t: A.copieLocale }));
	} catch (e) { A.copieLocale = null; }
	majEtat();
}

function restaurationPossible() {
	let copie = null;
	try { copie = JSON.parse(localStorage.getItem(cleCopie()) || 'null'); } catch (e) { return; }
	if (!copie) return;
	const v = valeurs();
	if (copie.titre === v.titre && copie.chapo === v.chapo && copie.texte === v.texte) {
		try { localStorage.removeItem(cleCopie()); } catch (e) { /* rien */ }
		return;
	}
	const quand = new Date(copie.t).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
	toast(`Une version non enregistrée de ${quand} a été retrouvée sur cet ordinateur.`, [
		['Restaurer', () => {
			if (A.titre) { A.titre.value = copie.titre; A.titre.dispatchEvent(new Event('input')); }
			const c = champ('chapo');
			if (c) { c.value = copie.chapo; c.dispatchEvent(new Event('input')); }
			window.rmRedaction?.recharger ? window.rmRedaction.recharger(copie.texte) : (champ('texte').value = copie.texte);
			changement();
			toast('Version restaurée. Pensez à enregistrer.');
		}],
		['Ignorer', () => { try { localStorage.removeItem(cleCopie()); } catch (e) { /* rien */ } }],
	], 0);
}

function envoyer() {
	A.envoi = true;
	copieLocale();
	A.barre.enregistrer.classList.add('is-envoi');
	A.barre.etat.textContent = 'Enregistrement…';
	const bouton = A.form.querySelector('.boutons [type="submit"]');
	if (bouton) bouton.click();
	else A.form.requestSubmit();
	setTimeout(() => { A.envoi = false; A.barre.enregistrer.classList.remove('is-envoi'); majEtat(); }, 8000);
}

/** Fenêtre « Vidéo ou publication » : on colle l'adresse, la vidéo est insérée au curseur. */
function demanderVideo() {
	let d = document.querySelector('.rm-video');
	if (!d) {
		const champUrl = h('input', { type: 'url', class: 'rm-video__url', placeholder: 'https://www.youtube.com/watch?v=…', 'aria-label': 'Adresse de la vidéo ou de la publication', autocomplete: 'off' });
		const erreur = h('p', { class: 'rm-video__erreur', role: 'alert' });
		const valider = (e) => {
			e.preventDefault();
			if (!window.rmRedaction?.adresseEmbed(champUrl.value)) {
				erreur.textContent = 'Adresse non reconnue. Collez le lien d’une vidéo YouTube, Dailymotion, Vimeo, Facebook ou TikTok, ou d’une publication X, Instagram ou Facebook.';
				return;
			}
			d.close();
			window.rmRedaction.insererEmbed(champUrl.value);
			toast('Vidéo ajoutée : sur le site, elle se lancera au clic.');
		};
		d = h('dialog', { class: 'rm-aide rm-video', 'aria-labelledby': 'rm-video-titre' },
			h('form', { method: 'dialog', onsubmit: valider },
				h('div', { class: 'rm-aide__tete' }, h('h2', { id: 'rm-video-titre', text: 'Vidéo ou publication' }),
					h('button', { type: 'button', class: 'rm-icone', 'aria-label': 'Fermer', onclick: () => d.close() }, icone('fermer', 18))),
				h('p', { class: 'rm-video__aide', text: 'Copiez l’adresse depuis le bouton « Partager » de YouTube, Facebook, X… et collez-la ici. Vous pouvez aussi la coller directement sur une ligne vide du texte.' }),
				champUrl, erreur,
				h('div', { class: 'rm-video__pied' }, h('button', { type: 'submit', class: 'rm-enregistrer', text: 'Insérer' }))));
		d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
		d.addEventListener('close', () => A.ed?.commands.focus());
		document.body.append(d);
	}
	d.querySelector('.rm-video__url').value = '';
	d.querySelector('.rm-video__erreur').textContent = '';
	d.showModal();
	d.querySelector('.rm-video__url').focus();
}

function concentration(forcer) {
	A.focusMode = typeof forcer === 'boolean' ? forcer : !A.focusMode;
	document.body.classList.toggle('rm-concentration', A.focusMode);
	if (A.focusMode) toast(`Mode concentration. Échap ou ${MOD}. pour en sortir.`, [], 2200);
}

function aide() {
	const lignes = [
		[`${MOD}S`, 'Enregistrer'], ['/', 'Insérer un intertitre, une liste, une citation, une image, une vidéo'],
		['Coller un lien YouTube', 'Sur une ligne vide : la vidéo est intégrée'], ['#mot', 'Hashtag : proposé comme mot-clé dans Classement'],
		[`${MOD}B`, 'Gras'], [`${MOD}I`, 'Italique'], [`${MOD}K`, 'Lien sur la sélection'],
		[`${MOD}⌥2`, 'Intertitre'], [`${MOD}⌥3`, 'Sous-intertitre'], ['- espace', 'Liste à puces'], ['1. espace', 'Liste numérotée'], ['> espace', 'Citation'],
		['Maj+Entrée', 'Saut de ligne'], [`${MOD}Z`, 'Annuler'], [`${MOD}.`, 'Mode concentration'], ['Échap', 'Fermer un menu, quitter la concentration'],
	];
	let d = document.querySelector('.rm-aide');
	if (!d) {
		d = h('dialog', { class: 'rm-aide', 'aria-labelledby': 'rm-aide-titre' },
			h('div', { class: 'rm-aide__tete' }, h('h2', { id: 'rm-aide-titre', text: 'Raccourcis clavier' }),
				h('button', { type: 'button', class: 'rm-icone', 'aria-label': 'Fermer', onclick: () => d.close() }, icone('fermer', 18))),
			h('dl', {}, ...lignes.flatMap(([k, v]) => [h('dt', {}, h('kbd', { text: k })), h('dd', { text: v })])));
		d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
		document.body.append(d);
	}
	d.showModal();
}

function raccourcis() {
	document.addEventListener('keydown', (e) => {
		const mod = mac ? e.metaKey : e.ctrlKey;
		if (mod && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); envoyer(); return; }
		if (mod && (e.key === '.' || e.code === 'Period')) { e.preventDefault(); concentration(); return; }
		if (mod && !e.shiftKey && e.key.toLowerCase() === 'k' && A.ed && A.ed.view.hasFocus()) { e.preventDefault(); A.ouvrirLien?.(); return; }
		if (e.key === 'Escape' && A.focusMode && !document.querySelector('.rm-menu.is-visible, .rm-bulle.is-lien, dialog[open]')) concentration(false);
	});
	window.addEventListener('beforeunload', (e) => {
		if (!A.envoi && estSale()) { copieLocale(); e.preventDefault(); e.returnValue = ''; }
	});
	A.form.addEventListener('submit', () => { A.envoi = true; });
}

/* ------------------------------------------------------------------ */
/* Démarrage                                                          */
/* ------------------------------------------------------------------ */

function init() {
	const form = document.querySelector('.formulaire_editer_article form');
	if (!form || document.body.classList.contains('rm-atelier')) return;
	A.form = form;
	document.body.classList.add('rm-atelier');
	const rubrique = barre();
	feuille(rubrique);
	construirePanneau();
	raccourcis();
	A.initial = valeurs();
	champ('id_parent')?.addEventListener('change', planifier);

	const ed = window.rmRedaction?.editeur?.();
	if (ed) brancherEditeur(ed);
	document.addEventListener('rm:pret', (e) => brancherEditeur(e.detail.editeur));
	document.addEventListener('rm:ferme', () => { A.ed = null; document.querySelectorAll('.rm-bulle, .rm-menu, .rm-plus-bloc').forEach((x) => x.remove()); planifier(); });

	planifier();
	restaurationPossible();
	// erreur de saisie renvoyée par SPIP : la montrer sous la barre
	const erreur = document.querySelector('.formulaire_editer_article .reponse_formulaire_erreur');
	if (erreur && erreur.textContent.trim()) toast(erreur.textContent.trim(), [], 8000);
}

demarrer(init);
