/* Rédaction moderne — l'atelier : la page d'édition d'un article devient un espace d'écriture.

   - barre du haut : retour, rubrique, statut, état d'enregistrement, compteur, thème, concentration, Enregistrer (⌘S) ;
   - feuille centrale : grand titre, chapô en accroche, texte ; les autres champs repliés en bas ;
   - éditeur : barre flottante sur la sélection (lien saisi sur place), commandes « / », bouton « + » des lignes vides ;
   - panneau : Médias (galerie, clic ou glisser), Classement (mots-clés), Aperçu (Google, partage), Contrôle (prêt à publier) ;
   - copie locale automatique du travail (coupure de courant ou de réseau) et proposition de restauration.

   Rien n'est retiré du formulaire SPIP : les champs sont déplacés ou doublés, toujours dans le <form>. Le panneau, qui
   reçoit le formulaire d'envoi de documents (un autre <form>), vit en dehors. Sans JavaScript, la page reste celle de SPIP. */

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

/* ------------------------------------------------------------------ */
/* Outils                                                             */
/* ------------------------------------------------------------------ */

function h(tag, attrs = {}, ...enfants) {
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

const ICONES = {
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
	externe: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
};

function icone(nom, taille = 20) {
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

const mac = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = mac ? '⌘' : 'Ctrl+';

let minuterieToast;
function toast(message, actions = [], duree = 3200) {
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

const sansNumero = (s) => String(s || '').replace(/^\s*\d+\.\s*/, '').trim();
const couper = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …');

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
			} else if (n.type.name === 'spipMedia') {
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
	const theme = h('button', { type: 'button', class: 'rm-icone', title: 'Thème clair ou sombre', 'aria-label': 'Thème clair ou sombre', onclick: basculerTheme });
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
			h('span', { class: 'rm-marque', text: 'Notre Nation' }),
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
	majTheme();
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
	if (rubriqueSelect) {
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
		ta.value = input.value;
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
		tete.after(input.closest('.editer_titre'));
		A.titre = ta;
		requestAnimationFrame(() => autoHauteur(ta));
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
		const media = sel.node && sel.node.type.name === 'spipMedia';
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
		else {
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
	for (const [id, d] of Object.entries(window.rmDocuments || {})) docs.set(String(id), { id: String(id), titre: d.titre, image: d.image, media: d.media });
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
		});
	});
	return docs;
}

function vueMedias(vue) {
	const grille = h('div', { class: 'rm-galerie' });
	const envoi = h('div', { class: 'rm-envoi' });
	vue.append(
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
			h('button', { type: 'button', text: n, onclick: () => inserer(a) }))));
	return carte;
}

/* --- Classement --- */

function vueClassement(vue) {
	const mots = document.querySelector('.rm-mots');
	if (mots) {
		vue.append(h('p', { class: 'rm-vue__intro', text: 'Chaque clic est enregistré tout de suite, sans attendre « Enregistrer ».' }), mots);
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
		vue.append(h('p', { class: 'rm-vide', text: 'Enregistrez l’article une première fois : vous pourrez ensuite le classer (sous-thème, lieux, dossier, mise à la une).' }));
	}
}

/* --- Aperçu --- */

function vueApercu(vue) {
	vue.append(
		h('h3', { class: 'rm-vue__titre', text: 'Dans Google' }),
		h('div', { class: 'rm-google' },
			h('div', { class: 'rm-google__site' }, h('span', { class: 'rm-google__favicon', text: 'N' }),
				h('span', {}, h('strong', { text: A.article.site || 'Notre Nation' }), h('span', { class: 'rm-google__url' }))),
			h('div', { class: 'rm-google__titre' }),
			h('div', { class: 'rm-google__desc' })),
		h('h3', { class: 'rm-vue__titre', text: 'Partagé sur WhatsApp ou Facebook' }),
		h('div', { class: 'rm-partage' },
			h('div', { class: 'rm-partage__image' }),
			h('div', { class: 'rm-partage__texte' },
				h('div', { class: 'rm-partage__domaine', text: A.article.domaine || 'notrenation.com' }),
				h('div', { class: 'rm-partage__titre' }),
				h('div', { class: 'rm-partage__desc' }))),
		h('p', { class: 'rm-vue__note', text: 'Aperçus calculés comme le site : titre, puis chapô (ou premier paragraphe en gras), puis image de une.' }));
}

function majApercu(st) {
	const vue = A.panneau.querySelector('#rm-vue-apercu');
	const titre = (champ('titre')?.value || '').trim() || 'Titre de l’article';
	const desc = description(st) || 'Le chapô ou le premier paragraphe apparaîtra ici.';
	const rubrique = sansNumero(champ('id_parent')?.selectedOptions?.[0]?.textContent);
	vue.querySelector('.rm-google__url').textContent = `${A.article.domaine || 'notrenation.com'} › ${rubrique || 'article'}`;
	vue.querySelector('.rm-google__titre').textContent = couper(`${titre} – Notre Nation`, 62);
	vue.querySelector('.rm-google__desc').textContent = couper(desc, 158);
	vue.querySelector('.rm-partage__titre').textContent = couper(titre, 90);
	vue.querySelector('.rm-partage__desc').textContent = couper(desc, 120);
	const image = A.article.logo || premiereImage();
	const cadre = vue.querySelector('.rm-partage__image');
	if (image !== cadre.dataset.src) {
		cadre.dataset.src = image || '';
		cadre.replaceChildren(image ? h('img', { src: image, alt: '' }) : h('span', { text: 'Pas d’image de une' }));
	}
}

function premiereImage() {
	const m = (champ('texte')?.value || '').match(/<(?:img|doc|emb)(\d+)/i);
	if (!m) return '';
	return documentsConnus().get(m[1])?.image || '';
}

/* --- Contrôle --- */

function vueControle(vue) {
	vue.append(
		h('div', { class: 'rm-score' },
			h('div', { class: 'rm-score__anneau' }, h('span', { class: 'rm-score__chiffre' })),
			h('div', {}, h('strong', { class: 'rm-score__titre' }), h('p', { class: 'rm-score__texte' }))),
		h('ul', { class: 'rm-checklist' }),
		h('h3', { class: 'rm-vue__titre', text: 'Le texte' }),
		h('dl', { class: 'rm-stats' }));
}

function verifications(st) {
	const titre = (champ('titre')?.value || '').trim();
	const chapo = (champ('chapo')?.value || '').trim();
	const mots = document.querySelector('.rm-mots');
	const l = [];
	l.push(titre.length < 15
		? [false, 'Titre', titre ? `Titre très court (${titre.length} signes).` : 'Pas encore de titre.']
		: titre.length > 100
			? [false, 'Titre', `Titre de ${titre.length} signes : Google en affiche environ 60.`]
			: [true, 'Titre', `${titre.length} signes.`]);
	l.push(chapo
		? [chapo.length <= 320, 'Chapô', chapo.length <= 320 ? `Chapô rempli (${chapo.length} signes).` : `Chapô de ${chapo.length} signes : visez moins de 300.`]
		: st.premierGras
			? [true, 'Chapô', 'Le premier paragraphe en gras sert de chapô.']
			: [false, 'Chapô', 'Ni chapô, ni premier paragraphe en gras : le début du texte sera repris tel quel.']);
	l.push(A.article.logo
		? [true, 'Image de une', 'Logo de l’article présent.']
		: [false, 'Image de une', st.images ? 'Pas de logo : la première image du texte sera utilisée au partage, si elle existe.' : 'Ni logo, ni image : l’article sera partagé sans visuel.']);
	if (mots) {
		const n = mots.querySelectorAll('.rm-mot.is-active').length;
		l.push([n > 0, 'Classement', n ? `${n} mot${n > 1 ? 's' : ''}-clé${n > 1 ? 's' : ''} posé${n > 1 ? 's' : ''}.` : 'Aucun mot-clé : choisissez au moins un sous-thème.']);
	}
	l.push(st.mots < 120
		? [false, 'Longueur', `${st.mots} mots : article très court.`]
		: [true, 'Longueur', `${st.mots} mots, ${st.minutes} min de lecture.`]);
	if (st.mots > 700) l.push([st.intertitres > 0, 'Intertitres', st.intertitres ? `${st.intertitres} intertitre${st.intertitres > 1 ? 's' : ''}.` : 'Plus de 700 mots sans intertitre : découpez le texte.']);
	return l;
}

function majControle(st) {
	const vue = A.panneau.querySelector('#rm-vue-controle');
	const l = verifications(st);
	const ok = l.filter((x) => x[0]).length;
	vue.querySelector('.rm-score__chiffre').textContent = `${ok}/${l.length}`;
	vue.querySelector('.rm-score__anneau').style.setProperty('--rm-part', `${Math.round((ok / l.length) * 100)}%`);
	vue.querySelector('.rm-score__titre').textContent = ok === l.length ? 'Prêt à publier' : `${l.length - ok} point${l.length - ok > 1 ? 's' : ''} à revoir`;
	vue.querySelector('.rm-score__texte').textContent = ok === l.length ? 'Tout est en ordre.' : 'Rien de bloquant : ce sont des conseils.';
	vue.querySelector('.rm-checklist').replaceChildren(...l.map(([bon, nom, detail]) =>
		h('li', { class: bon ? 'is-ok' : 'is-ko' }, icone(bon ? 'coche' : 'alerte', 18), h('span', {}, h('strong', { text: nom }), h('span', { text: detail })))));
	const stats = [['Mots', st.mots], ['Lecture', `${st.minutes} min`], ['Signes', st.signes.toLocaleString('fr-FR')], ['Paragraphes', st.paragraphes], ['Intertitres', st.intertitres], ['Images', st.images]];
	vue.querySelector('.rm-stats').replaceChildren(...stats.map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', { text: String(v) }))));
	const p = A.panneau.querySelector('#rm-onglet-controle .rm-onglet__pastille');
	p.hidden = ok === l.length;
	p.textContent = l.length - ok;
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

function concentration(forcer) {
	A.focusMode = typeof forcer === 'boolean' ? forcer : !A.focusMode;
	document.body.classList.toggle('rm-concentration', A.focusMode);
	if (A.focusMode) toast(`Mode concentration. Échap ou ${MOD}. pour en sortir.`, [], 2200);
}

function majTheme() {
	const sombre = document.documentElement.getAttribute('data-rm-theme') === 'sombre'
		|| (!document.documentElement.hasAttribute('data-rm-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
	A.barre.theme.replaceChildren(icone(sombre ? 'soleil' : 'lune', 19));
}

function basculerTheme() {
	const sombre = document.documentElement.getAttribute('data-rm-theme') === 'sombre'
		|| (!document.documentElement.hasAttribute('data-rm-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
	const nouveau = sombre ? 'clair' : 'sombre';
	document.documentElement.setAttribute('data-rm-theme', nouveau);
	try { localStorage.setItem('nn-theme', nouveau); } catch (e) { /* rien */ }
	majTheme();
}

function aide() {
	const lignes = [
		[`${MOD}S`, 'Enregistrer'], ['/', 'Insérer un intertitre, une liste, une citation, une image'],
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
	matchMedia('(prefers-color-scheme: dark)').addEventListener('change', majTheme);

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

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
