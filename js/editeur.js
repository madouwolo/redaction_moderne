/* Rédaction moderne : éditeur TipTap sur le champ « texte » des articles (exec=article_edit).

   En base, le texte reste en raccourcis SPIP : {{gras}}, {italique}, {{{intertitre}}}, -* listes, -# listes,
   <quote>, [texte->url], _ saut de ligne, <img12|center>. Le thème public (chapô = premier paragraphe en gras,
   filtres d'images, modèles) continue donc de fonctionner sans changement. Le sous-intertitre, sans raccourci
   SPIP, est gardé en <h3>.

   Garde-fous :
   - un texte qui contient une syntaxe non gérée (tableaux, notes, HTML collé, autres modèles…) reste dans
     l'éditeur classique, avec un bouton pour le convertir si on le souhaite ;
   - à l'ouverture, le texte est converti puis reconverti : si le résultat diffère, on garde l'éditeur classique ;
   - le champ n'est réécrit qu'après une vraie modification : ouvrir puis enregistrer ne change rien en base ;
   - bouton « Éditeur classique » pour revenir au Porte-plume à tout moment. */
import { Editor, Node, mergeAttributes, StarterKit, Link, Placeholder } from './vendor/tiptap.js';

const RE_MODELE = /<(img|doc|emb)(\d+)((?:\|[^<>\n]*)?)>/gi;
const RE_MODELE_SEUL = /^<(img|doc|emb)(\d+)((?:\|[^<>\n]*)?)>$/i;
const ALIGNEMENTS = ['left', 'center', 'right'];
const LIBELLES_ALIGN = { left: 'Gauche', center: 'Centre', right: 'Droite' };
const BALISES_PERMISES = /^(quote|strong|b|em|i|br|h3|a)$/i;
// Vidéos et publications que le plugin oEmbed sait intégrer : l'adresse seule dans son paragraphe (ou entre < >)
const FOURNISSEURS = String.raw`(?:www\.|m\.)?(?:youtube\.com/(?:watch\?|shorts/|embed/|live/)|youtu\.be/|vimeo\.com/|dailymotion\.com/(?:video|embed)|dai\.ly/|facebook\.com/[^\s<>]*/(?:videos|posts)/|fb\.watch/|(?:x|twitter)\.com/[^\s<>/]+/status/|instagram\.com/(?:p|reel)/|tiktok\.com/@[^\s<>/]+/video/|soundcloud\.com/)`;
const RE_EMBED = new RegExp(String.raw`^(<?)(https?://${FOURNISSEURS}[^\s<>]*)>?$`, 'i');
const RE_EMBED_CHEVRONS = new RegExp(String.raw`<https?://${FOURNISSEURS}[^\s<>]*>`, 'gi');
const NOMS_FOURNISSEURS = [[/youtu/i, 'YouTube'], [/facebook|fb\.watch/i, 'Facebook'], [/dailymotion|dai\.ly/i, 'Dailymotion'], [/vimeo/i, 'Vimeo'],
	[/twitter|\/\/(?:www\.)?x\.com/i, 'X (Twitter)'], [/instagram/i, 'Instagram'], [/tiktok/i, 'TikTok'], [/soundcloud/i, 'SoundCloud']];
const fournisseur = (url) => (NOMS_FOURNISSEURS.find(([re]) => re.test(url)) || [null, 'Média'])[1];
const idYoutube = (url) => (url.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1] || '';
/** Adresse de vidéo ou de publication intégrable (oEmbed), ou ''. */
export function adresseEmbed(texte) {
	const m = String(texte || '').trim().match(RE_EMBED);
	return m ? m[2] : '';
}

/* ------------------------------------------------------------------ */
/* 1. Ce que l'éditeur sait relire                                     */
/* ------------------------------------------------------------------ */

/** Raison pour laquelle le texte doit rester dans l'éditeur classique, ou '' s'il est pris en charge. */
function syntaxeNonGeree(texte) {
	const t = texte.replace(RE_MODELE, '').replace(RE_EMBED_CHEVRONS, '');
	const balise = t.match(/<\/?([a-z][a-z0-9]*)/gi);
	if (balise) {
		const autre = balise.find((b) => !BALISES_PERMISES.test(b.replace(/^<\/?/, '')));
		if (autre) return `balise ou modèle ${autre}>`;
	}
	if (/<a\b(?![^>]*\bhref=)/i.test(t) || /<a\b[^>]*\s(?!href)[a-z-]+=/i.test(t)) return 'lien HTML avec attributs';
	if (/<!--|<\?|<!/.test(t)) return 'commentaire HTML';
	if (t.includes('[[')) return 'notes de bas de page';
	if (/<-\]|\[\?|\[[^\]\[]*\|[^\]\[]*->/.test(t)) return 'ancre, glossaire ou lien avec bulle';
	if (/^\s*\|/m.test(t)) return 'tableau';
	if (/^-(?![*#])/m.test(t)) return 'tiret ou filet en début de ligne';
	if (/\{\{\{\*|<(?:img|doc|emb)\d+[^>]*\n/i.test(texte)) return 'syntaxe avancée';
	return '';
}

/* ------------------------------------------------------------------ */
/* 2. Raccourcis SPIP → HTML pour TipTap                               */
/* ------------------------------------------------------------------ */

const echapperAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Morceau de texte d'un paragraphe : gras, italique, liens, sauts de ligne. L'ordre suit SPIP. */
function enLigne(s) {
	let h = s
		// tout « < » qui n'ouvre pas une balise permise est du texte
		.replace(/<(?!\/?(?:strong|b|em|i|br|a)\b)/gi, '&lt;')
		.replace(/\[([^\[\]]*?)->([^\[\]\s]+?)\]/g, (m, texte, url) =>
			`<a href="${echapperAttr(url)}">${texte.trim() || url}</a>`)
		.replace(/\{\{/g, '<strong>').replace(/\}\}/g, '</strong>')
		.replace(/\{/g, '<em>').replace(/\}/g, '</em>')
		.replace(/\n_ /g, '<br>');
	return h.replace(/\s*\n\s*/g, ' ');
}

function figure(type, id, params) {
	const parts = params.split('|').filter(Boolean);
	const align = parts.find((p) => ALIGNEMENTS.includes(p)) || '';
	const reste = parts.filter((p) => p !== align).map((p) => '|' + p).join('');
	return `<figure data-spip-type="${type.toLowerCase()}" data-spip-id="${id}" data-spip-align="${align}" data-spip-reste="${echapperAttr(reste)}"></figure>`;
}

/** Lignes « -* » / « -# » (imbriquées : « -** », « -*# »…) → listes HTML. */
function listes(lignes) {
	let html = '';
	const pile = []; // types ouverts : 'ul' | 'ol'
	for (const ligne of lignes) {
		const m = ligne.match(/^-([*#]+)\s*([\s\S]*)$/);
		if (!m) { // suite de l'élément précédent
			html = html.replace(/<\/li>$/, '') + ' ' + enLigne(ligne) + '</li>';
			continue;
		}
		const marques = m[1].split('').map((c) => (c === '*' ? 'ul' : 'ol'));
		while (pile.length > marques.length || (pile.length && pile[pile.length - 1] !== marques[pile.length - 1])) {
			html += `</${pile.pop()}>`;
			if (pile.length) html += '</li>';
		}
		while (pile.length < marques.length) {
			if (pile.length) html = html.replace(/<\/li>$/, '');
			html += `<${marques[pile.length]}>`;
			pile.push(marques[pile.length]);
		}
		html += `<li><p>${enLigne(m[2])}</p></li>`;
	}
	while (pile.length) {
		html += `</${pile.pop()}>`;
		if (pile.length) html += '</li>';
	}
	return html;
}

/** Sépare en blocs : intertitres, modèles, citations et listes ont toujours leur propre bloc (comme dans SPIP). */
function decouper(texte) {
	return texte.replace(/\r\n?/g, '\n')
		.replace(/\{\{\{([\s\S]*?)\}\}\}/g, '\n\n{{{$1}}}\n\n')
		.replace(/<h3>([\s\S]*?)<\/h3>/gi, '\n\n<h3>$1</h3>\n\n')
		.replace(RE_MODELE, '\n\n$&\n\n')
		.replace(/<(\/?)quote>/gi, '\n\n<$1quote>\n\n')
		.replace(/\n(?=-[*#])/g, '\n\n')
		.split(/\n[ \t]*\n/)
		.map((b) => b.trim())
		.filter(Boolean);
}

function versHtml(texte) {
	let html = '';
	let liste = [];
	const viderListe = () => { if (liste.length) { html += listes(liste); liste = []; } };
	for (const bloc of decouper(texte)) {
		let m;
		if (/^-[*#]/.test(bloc)) { liste.push(bloc); continue; }
		viderListe();
		if (/^<quote>$/i.test(bloc)) html += '<blockquote>';
		else if (/^<\/quote>$/i.test(bloc)) html += '</blockquote>';
		else if ((m = bloc.match(/^\{\{\{([\s\S]*)\}\}\}$/))) html += `<h2>${enLigne(m[1])}</h2>`;
		else if ((m = bloc.match(/^<h3>([\s\S]*)<\/h3>$/i))) html += `<h3>${enLigne(m[1])}</h3>`;
		else if ((m = bloc.match(RE_MODELE_SEUL))) html += figure(m[1], m[2], m[3]);
		else if ((m = bloc.match(RE_EMBED))) html += `<div data-spip-embed="${echapperAttr(m[2])}" data-chevrons="${m[1] ? '1' : ''}"></div>`;
		else html += `<p>${enLigne(bloc)}</p>`;
	}
	viderListe();
	return html;
}

/* ------------------------------------------------------------------ */
/* 3. Document TipTap → raccourcis SPIP                                */
/* ------------------------------------------------------------------ */

/** Texte brut sûr pour SPIP : les caractères qui feraient un raccourci deviennent des entités. */
function echapperTexte(s) {
	return s
		.replace(/&(?=#?[a-z0-9]+;)/gi, '&amp;')
		.replace(/<(?=[a-z\/!?])/gi, '&lt;')
		.replace(/\{/g, '&#123;').replace(/\}/g, '&#125;')
		.replace(/\[(?=[\[?])/g, '&#91;')
		.replace(/->/g, '-&gt;');
}

const ORDRE_MARQUES = ['link', 'bold', 'italic'];

function valeurMarque(noeud, type) {
	const m = (noeud.marks || []).find((x) => x.type === type);
	if (!m) return null;
	return type === 'link' ? (m.attrs.href || '') : true;
}

/** Regroupe les fragments par marque (lien, puis gras, puis italique) pour n'ouvrir chaque raccourci qu'une fois. */
function grouper(noeuds, ordre) {
	if (!ordre.length) {
		return noeuds.map((n) => (n.type === 'hardBreak' ? '\n_ ' : echapperTexte(n.text || ''))).join('');
	}
	const [type, ...suite] = ordre;
	let sortie = '';
	let i = 0;
	while (i < noeuds.length) {
		const v = valeurMarque(noeuds[i], type);
		let j = i + 1;
		while (j < noeuds.length && valeurMarque(noeuds[j], type) === v) j++;
		const dedans = grouper(noeuds.slice(i, j), suite);
		if (v === null || !dedans.trim()) sortie += dedans;
		else if (type === 'link') sortie += dedans === v ? `[->${v}]` : `[${dedans}->${v}]`;
		// « {{{ » ou « }}} » serait lu comme un intertitre : on passe alors par la balise HTML
		else if (type === 'bold') sortie += /^\{|\}$/.test(dedans) ? `<strong>${dedans}</strong>` : `{{${dedans}}}`;
		else sortie += `{${dedans}}`;
		i = j;
	}
	return sortie;
}

function enLigneSpip(contenu) {
	// un saut de ligne en début ou en fin de paragraphe ne s'affiche pas : on l'ôte
	let s = grouper(contenu || [], ORDRE_MARQUES).replace(/^(?:\s*\n_ )+|(?:\n_ \s*)+$/g, '').replace(/[ \t]+$/g, '');
	// en début de ligne, « - » ou « | » ouvriraient une liste ou un tableau
	if (/^[-|]/.test(s)) s = (s[0] === '-' ? '&#45;' : '&#124;') + s.slice(1);
	return s.trim();
}

function lignesListe(liste, prefixe) {
	const marque = prefixe + (liste.type === 'orderedList' ? '#' : '*');
	const lignes = [];
	for (const item of liste.content || []) {
		const textes = [];
		const sous = [];
		for (const enfant of item.content || []) {
			if (enfant.type === 'bulletList' || enfant.type === 'orderedList') sous.push(...lignesListe(enfant, marque));
			else if (enfant.type === 'paragraph') textes.push(enLigneSpip(enfant.content));
			else textes.push(blocs([enfant]).join(' '));
		}
		lignes.push(`-${marque} ${textes.filter(Boolean).join('\n_ ')}`.trimEnd(), ...sous);
	}
	return lignes;
}

function blocs(noeuds) {
	const sortie = [];
	for (const n of noeuds) {
		switch (n.type) {
			case 'paragraph': {
				const s = enLigneSpip(n.content);
				if (s) sortie.push(s);
				break;
			}
			case 'heading': {
				const s = enLigneSpip(n.content);
				if (s) sortie.push(n.attrs.level === 3 ? `<h3>${s}</h3>` : `{{{${s}}}}`);
				break;
			}
			case 'bulletList':
			case 'orderedList':
				sortie.push(lignesListe(n, '').join('\n'));
				break;
			case 'blockquote': {
				const dedans = blocs(n.content || []).join('\n\n');
				if (dedans) sortie.push(`<quote>${dedans}</quote>`);
				break;
			}
			case 'spipMedia': {
				const a = n.attrs;
				sortie.push(`<${a.type}${a.idDocument}${a.align ? '|' + a.align : ''}${a.reste || ''}>`);
				break;
			}
			case 'spipEmbed':
				if (n.attrs.url) sortie.push(n.attrs.chevrons ? `<${n.attrs.url}>` : n.attrs.url);
				break;
			default:
				if (n.content) sortie.push(...blocs(n.content));
		}
	}
	return sortie;
}

const versSpip = (json) => blocs(json.content || []).join('\n\n');

/** Forme comparable de deux textes SPIP : entités décodées, blancs réduits, blocs séparés comme SPIP les voit.
    Les blancs collés à l'intérieur d'un gras ou d'un italique ({{ Titre }}) ne changent pas l'affichage : ignorés. */
function norme(texte) {
	const d = document.createElement('textarea');
	const t = texte
		.replace(/<strong>/gi, '{{').replace(/<\/strong>/gi, '}}')
		.replace(/^-([*#]+)[ \t]*/gm, '-$1 ')
		// un blanc collé à l'intérieur d'un gras ou d'un italique compte comme un blanc à l'extérieur
		.replace(/(\{+)\s+/g, ' $1').replace(/\s+(\}+)/g, '$1 ');
	return decouper(t)
		.map((b) => {
			d.innerHTML = b.replace(/</g, '&lt;');
			return d.value.replace(/\s+/g, ' ').trim();
		})
		.filter(Boolean)
		.join('\n\n');
}

/* ------------------------------------------------------------------ */
/* 4. Copier-coller propre (Word, Google Docs, pages web)              */
/* ------------------------------------------------------------------ */

function deballer(el) {
	el.replaceWith(...el.childNodes);
}

function envelopper(doc, el, balise) {
	const w = doc.createElement(balise);
	w.append(...el.childNodes);
	el.append(w);
}

function nettoyerCollage(html) {
	const doc = new DOMParser().parseFromString(html, 'text/html');
	doc.querySelectorAll('style, script, meta, link, title, template, iframe, object, svg, img').forEach((e) => e.remove());
	// puces et numéros de Word, déjà rendus par la liste
	doc.querySelectorAll('[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]').forEach((e) => e.remove());
	doc.body.querySelectorAll('*').forEach((el) => {
		if (el.tagName.includes(':')) deballer(el); // <o:p>, <w:…>
	});
	// Google Docs enveloppe tout le collage dans <b style="font-weight:normal">
	doc.querySelectorAll('b, strong').forEach((el) => {
		if (/font-weight:\s*(normal|[1-4]00)\b/i.test(el.getAttribute('style') || '') || /^docs-internal-guid/.test(el.id)) deballer(el);
	});
	// gras et italique portés par un style (Google Docs, Word) → <strong> / <em>
	doc.querySelectorAll('span, font').forEach((el) => {
		const st = el.getAttribute('style') || '';
		if (/font-style:\s*italic/i.test(st)) envelopper(doc, el, 'em');
		if (/font-weight:\s*(bold|[6-9]00)\b/i.test(st)) envelopper(doc, el, 'strong');
		deballer(el);
	});
	// niveaux de titre ramenés à intertitre / sous-intertitre
	doc.querySelectorAll('h1, h4, h5, h6').forEach((el) => {
		const h = doc.createElement(el.tagName === 'H1' ? 'h2' : 'h3');
		h.append(...el.childNodes);
		el.replaceWith(h);
	});
	// seuls les liens gardent un attribut : href
	doc.body.querySelectorAll('*').forEach((el) => {
		for (const at of [...el.attributes]) {
			if (!(el.tagName === 'A' && at.name === 'href')) el.removeAttribute(at.name);
		}
	});
	// <br> hors paragraphe (Google Docs en met entre les blocs)
	doc.querySelectorAll('br').forEach((br) => {
		if (!br.closest('p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th')) br.remove();
	});
	doc.querySelectorAll('p, h2, h3').forEach((p) => {
		if (!p.textContent.replace(/ /g, ' ').trim()) p.remove();
	});
	return doc.body.innerHTML;
}

/* ------------------------------------------------------------------ */
/* 5. Documents SPIP dans le texte                                     */
/* ------------------------------------------------------------------ */

/** Titre et image d'un document : table fournie par PHP, sinon la case du document dans la colonne. */
function infosDocument(id) {
	const connu = (window.rmDocuments || {})[id];
	const caseDoc = document.getElementById('doc' + id);
	const vignette = caseDoc && caseDoc.querySelector('.infos img');
	return {
		titre: (connu && connu.titre) || (caseDoc && caseDoc.querySelector('.titre')?.textContent.trim()) || `Document n° ${id}`,
		image: (connu && connu.image) || (vignette && vignette.getAttribute('src')) || '',
	};
}

const SpipMedia = Node.create({
	name: 'spipMedia',
	group: 'block',
	atom: true,
	draggable: true,
	selectable: true,

	addAttributes() {
		return {
			idDocument: { default: null, parseHTML: (el) => el.getAttribute('data-spip-id') },
			type: { default: 'doc', parseHTML: (el) => el.getAttribute('data-spip-type') || 'doc' },
			align: { default: '', parseHTML: (el) => el.getAttribute('data-spip-align') || '' },
			reste: { default: '', parseHTML: (el) => el.getAttribute('data-spip-reste') || '' },
		};
	},

	parseHTML() {
		return [{ tag: 'figure[data-spip-id]' }];
	},

	renderHTML({ node }) {
		return ['figure', mergeAttributes({
			'data-spip-id': node.attrs.idDocument,
			'data-spip-type': node.attrs.type,
			'data-spip-align': node.attrs.align,
			'data-spip-reste': node.attrs.reste,
		})];
	},

	addNodeView() {
		return ({ node, getPos, editor }) => {
			const dom = document.createElement('figure');
			dom.contentEditable = 'false';

			const dessiner = (n) => {
				const { idDocument, type, align } = n.attrs;
				const info = infosDocument(idDocument);
				dom.className = `rm-media rm-media--${align || 'aucun'}`;
				dom.replaceChildren();

				const outils = document.createElement('div');
				outils.className = 'rm-media__outils';
				for (const a of ALIGNEMENTS) {
					const b = document.createElement('button');
					b.type = 'button';
					b.textContent = LIBELLES_ALIGN[a];
					b.setAttribute('aria-pressed', String(align === a));
					b.addEventListener('click', () => { if (align !== a) changer({ align: a }); });
					outils.append(b);
				}
				const suppr = document.createElement('button');
				suppr.type = 'button';
				suppr.className = 'rm-media__retirer';
				suppr.textContent = 'Retirer';
				suppr.title = 'Retirer du texte (le document reste joint à l’article)';
				suppr.addEventListener('click', () => {
					const pos = getPos();
					editor.chain().focus().deleteRange({ from: pos, to: pos + n.nodeSize }).run();
				});
				outils.append(suppr);

				let visuel;
				if (info.image) {
					visuel = document.createElement('img');
					visuel.src = info.image;
					visuel.alt = '';
					visuel.loading = 'lazy';
					visuel.addEventListener('error', () => visuel.replaceWith(vide()), { once: true });
				} else {
					visuel = vide();
				}
				const legende = document.createElement('figcaption');
				legende.textContent = `${info.titre} · <${type}${idDocument}${align ? '|' + align : ''}${n.attrs.reste}>`;
				dom.append(outils, visuel, legende);
			};

			const vide = () => {
				const s = document.createElement('span');
				s.className = 'rm-media__vide';
				s.textContent = 'Aperçu indisponible';
				return s;
			};

			const changer = (attrs) => {
				const pos = getPos();
				if (typeof pos !== 'number') return;
				editor.view.dispatch(editor.view.state.tr.setNodeMarkup(pos, undefined, { ...editor.view.state.doc.nodeAt(pos).attrs, ...attrs }));
			};

			dessiner(node);
			return {
				dom,
				update: (n) => {
					if (n.type.name !== 'spipMedia') return false;
					dessiner(n);
					return true;
				},
				stopEvent: (e) => !!e.target.closest?.('button'),
				ignoreMutation: () => true,
			};
		};
	},
});

/** Vidéo ou publication intégrée (YouTube, Facebook…) : une adresse seule, que le plugin oEmbed change en lecteur sur le site. */
const SpipEmbed = Node.create({
	name: 'spipEmbed',
	group: 'block',
	atom: true,
	draggable: true,
	selectable: true,

	addAttributes() {
		return {
			url: { default: '', parseHTML: (el) => el.getAttribute('data-spip-embed') || '' },
			chevrons: { default: false, parseHTML: (el) => el.getAttribute('data-chevrons') === '1' },
		};
	},

	parseHTML() {
		return [{ tag: 'div[data-spip-embed]' }];
	},

	renderHTML({ node }) {
		return ['div', { 'data-spip-embed': node.attrs.url, 'data-chevrons': node.attrs.chevrons ? '1' : '' }];
	},

	addNodeView() {
		return ({ node, getPos, editor }) => {
			const dom = document.createElement('figure');
			dom.contentEditable = 'false';
			dom.className = 'rm-embed';
			const dessiner = (n) => {
				const url = n.attrs.url;
				const nom = fournisseur(url);
				const yt = idYoutube(url);
				dom.replaceChildren();
				const visuel = document.createElement('div');
				visuel.className = 'rm-embed__visuel';
				if (yt) {
					const img = document.createElement('img');
					img.src = `https://i.ytimg.com/vi/${yt}/mqdefault.jpg`;
					img.alt = '';
					img.loading = 'lazy';
					img.referrerPolicy = 'no-referrer';
					img.addEventListener('error', () => img.remove(), { once: true });
					visuel.append(img);
				}
				const lecture = document.createElement('span');
				lecture.className = 'rm-embed__lecture';
				lecture.setAttribute('aria-hidden', 'true');
				visuel.append(lecture);
				const texte = document.createElement('figcaption');
				const t = document.createElement('strong');
				t.textContent = `${nom} · intégré sur le site`;
				const u = document.createElement('a');
				u.href = url;
				u.target = '_blank';
				u.rel = 'noopener noreferrer';
				u.textContent = url;
				const retirer = document.createElement('button');
				retirer.type = 'button';
				retirer.className = 'rm-media__retirer';
				retirer.textContent = 'Retirer';
				retirer.addEventListener('click', () => {
					const pos = getPos();
					editor.chain().focus().deleteRange({ from: pos, to: pos + n.nodeSize }).run();
				});
				texte.append(t, u, retirer);
				dom.append(visuel, texte);
			};
			dessiner(node);
			return {
				dom,
				update: (n) => {
					if (n.type.name !== 'spipEmbed') return false;
					dessiner(n);
					return true;
				},
				stopEvent: (e) => !!e.target.closest?.('button, a'),
				ignoreMutation: () => true,
			};
		};
	},
});

/* ------------------------------------------------------------------ */
/* 6. Barre d'outils                                                   */
/* ------------------------------------------------------------------ */

const BOUTONS = [
	{ t: 'G', titre: 'Gras (Ctrl+B)', cls: 'rm-b-gras', faire: (e) => e.chain().focus().toggleBold().run(), actif: (e) => e.isActive('bold') },
	{ t: 'I', titre: 'Italique (Ctrl+I)', cls: 'rm-b-ital', faire: (e) => e.chain().focus().toggleItalic().run(), actif: (e) => e.isActive('italic') },
	'|',
	{ t: 'Intertitre', titre: 'Intertitre (Ctrl+Alt+2)', faire: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(), actif: (e) => e.isActive('heading', { level: 2 }) },
	{ t: 'Sous-intertitre', titre: 'Sous-intertitre (Ctrl+Alt+3)', faire: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(), actif: (e) => e.isActive('heading', { level: 3 }) },
	'|',
	{ t: 'Liste', titre: 'Liste à puces (Ctrl+Maj+8)', faire: (e) => e.chain().focus().toggleBulletList().run(), actif: (e) => e.isActive('bulletList') },
	{ t: 'Liste 1, 2, 3', titre: 'Liste numérotée (Ctrl+Maj+7)', faire: (e) => e.chain().focus().toggleOrderedList().run(), actif: (e) => e.isActive('orderedList') },
	{ t: 'Citation', titre: 'Citation (Ctrl+Maj+B)', faire: (e) => e.chain().focus().toggleBlockquote().run(), actif: (e) => e.isActive('blockquote') },
	'|',
	{ t: 'Lien', titre: 'Ajouter, modifier ou retirer un lien (Ctrl+K)', faire: lien, actif: (e) => e.isActive('link') },
	{ t: 'Effacer', titre: 'Retirer la mise en forme de la sélection', faire: (e) => e.chain().focus().unsetAllMarks().clearNodes().run(), actif: () => false },
	'|',
	{ t: 'Annuler', titre: 'Annuler (Ctrl+Z)', faire: (e) => e.chain().focus().undo().run(), actif: () => false, inactif: (e) => !e.can().undo() },
	{ t: 'Rétablir', titre: 'Rétablir (Ctrl+Maj+Z)', faire: (e) => e.chain().focus().redo().run(), actif: () => false, inactif: (e) => !e.can().redo() },
];

function lien(editor) {
	const avant = editor.getAttributes('link').href || '';
	let url = window.prompt('Adresse du lien (laisser vide pour retirer le lien). Article du site : art123', avant || 'https://');
	if (url === null) return;
	url = url.trim();
	if (!url || url === 'https://') {
		editor.chain().focus().extendMarkRange('link').unsetLink().run();
		return;
	}
	if (/^www\./i.test(url)) url = 'https://' + url;
	editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
}

function barreOutils(editor) {
	const barre = document.createElement('div');
	barre.className = 'rm-barre';
	barre.setAttribute('role', 'toolbar');
	barre.setAttribute('aria-label', 'Mise en forme du texte');
	const suivis = [];
	for (const def of BOUTONS) {
		if (def === '|') {
			const sep = document.createElement('span');
			sep.className = 'rm-barre__sep';
			barre.append(sep);
			continue;
		}
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'rm-bouton ' + (def.cls || '');
		b.textContent = def.t;
		b.title = def.titre;
		b.addEventListener('mousedown', (e) => e.preventDefault()); // garder la sélection
		b.addEventListener('click', () => def.faire(editor));
		barre.append(b);
		suivis.push([b, def]);
	}
	const maj = () => {
		for (const [b, def] of suivis) {
			b.setAttribute('aria-pressed', String(!!def.actif(editor)));
			b.disabled = def.inactif ? def.inactif(editor) : false;
		}
	};
	editor.on('transaction', maj);
	maj();
	return barre;
}

/* ------------------------------------------------------------------ */
/* 7. Mise en place sur le formulaire SPIP                              */
/* ------------------------------------------------------------------ */

let editeur = null;
let champ = null;
let modifie = false;
let barreInsererNative = null;

function message(texte, erreur) {
	const el = document.querySelector('.rm-etat__message');
	if (el) {
		el.textContent = texte;
		el.classList.toggle('is-erreur', !!erreur);
	}
}

function bandeau(bloc) {
	let b = bloc.querySelector('.rm-etat');
	if (!b) {
		b = document.createElement('div');
		b.className = 'rm-etat';
		b.innerHTML = '<span class="rm-etat__message" role="status" aria-live="polite"></span><span class="rm-etat__actions"></span>';
		const libelle = bloc.querySelector('label[for="text_area"]');
		if (libelle) libelle.after(b);
		else bloc.prepend(b);
	}
	return b;
}

function actions(bloc, liste) {
	const zone = bandeau(bloc).querySelector('.rm-etat__actions');
	zone.replaceChildren(...liste.map(([texte, faire]) => {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'rm-lien';
		b.textContent = texte;
		b.addEventListener('click', faire);
		return b;
	}));
}

function extensions() {
	return [
		StarterKit.configure({
			heading: { levels: [2, 3] },
			code: false,
			codeBlock: false,
			horizontalRule: false,
			strike: false,
		}),
		Link.configure({
			openOnClick: false,
			autolink: true,
			linkOnPaste: true,
			HTMLAttributes: { rel: null, target: null, class: null },
			isAllowedUri: (url) => /^(https?:\/\/|mailto:|#|(art|rub|doc|mot|aut|br|site)?\d+$)/i.test(url),
		}),
		Placeholder.configure({
			placeholder: ({ editor: ed }) => (ed.isEmpty
				? 'Écrivez l’article, ou collez-le depuis Word ou Google Docs : la mise en forme superflue est retirée.'
				: 'Tapez « / » pour un intertitre, une liste, une citation ou une image'),
		}),
		SpipMedia,
		SpipEmbed,
	];
}

function creer(bloc, html) {
	const enveloppe = document.createElement('div');
	enveloppe.className = 'rm-editeur';
	const zone = document.createElement('div');
	zone.className = 'rm-zone';
	const ed = new Editor({
		element: zone,
		content: html,
		extensions: extensions(),
		editorProps: {
			attributes: { class: 'rm-texte', 'aria-label': 'Texte de l’article', spellcheck: 'true', lang: champ.getAttribute('lang') || 'fr' },
			transformPastedHTML: nettoyerCollage,
			handleDrop: (view, event, slice, deplace) => {
				const ici = view.posAtCoords({ left: event.clientX, top: event.clientY });
				// vignette glissée depuis le panneau Médias de l'atelier
				const modele = event.dataTransfer?.getData('application/x-rm-doc');
				if (modele && RE_MODELE_SEUL.test(modele)) {
					event.preventDefault();
					insererDocument(modele, ici ? ici.pos : null);
					return true;
				}
				// fichier venu de l'ordinateur : on laisse la zone de dépôt de SPIP (Bigup) le téléverser,
				// et l'atelier l'insérera ici dès qu'il apparaîtra dans les documents
				if (!deplace && event.dataTransfer?.files?.length) {
					window.rmDepot = { pos: ici ? ici.pos : null, t: Date.now() };
					return false;
				}
				return false;
			},
			handlePaste: (view, event) => {
				// adresse YouTube, Facebook, X… collée seule : intégrée comme vidéo
				const colle = event.clipboardData?.getData('text/plain') || '';
				if (adresseEmbed(colle) && !event.clipboardData.getData('text/html').includes('<img')) {
					insererEmbed(colle);
					return true;
				}
				if (event.clipboardData?.files?.length && !event.clipboardData.getData('text/plain')) {
					message('Les images collées ne sont pas gardées : ajoutez-les comme document, puis « Insérer ».', true);
					return true;
				}
				return false;
			},
		},
	});
	enveloppe.append(barreOutils(ed), zone);
	(champ.closest('.markItUp') || champ).before(enveloppe);
	return ed;
}

/** Insère <docN|align> à une position (ou au curseur). */
function insererDocument(modele, pos) {
	const m = RE_MODELE_SEUL.exec(String(modele).trim());
	if (!editeur || !m) return false;
	const html = figure(m[1], m[2], m[3]);
	const chaine = editeur.chain().focus();
	if (typeof pos === 'number') chaine.insertContentAt(Math.min(pos, editeur.state.doc.content.size), html);
	else chaine.insertContent(html);
	chaine.run();
	return true;
}

/** Insère une vidéo ou une publication (adresse reconnue par oEmbed) au curseur, dans son propre bloc. */
function insererEmbed(texte) {
	const url = adresseEmbed(texte);
	if (!editeur || !url) return false;
	const { $from } = editeur.state.selection;
	const chaine = editeur.chain().focus();
	// ligne vide : la vidéo prend sa place
	if ($from.parent.type.name === 'paragraph' && !$from.parent.content.size && $from.depth === 1) {
		chaine.insertContentAt({ from: $from.before(), to: $from.after() }, { type: 'spipEmbed', attrs: { url } });
	} else {
		chaine.insertContent({ type: 'spipEmbed', attrs: { url } });
	}
	chaine.run();
	return true;
}

/** Remplace tout le texte (restauration d'un brouillon local). */
function recharger(texte) {
	champ.value = texte;
	if (editeur) {
		editeur.commands.setContent(versHtml(texte), false);
		modifie = true;
		synchroniser();
	} else {
		champ.dispatchEvent(new Event('input', { bubbles: true }));
	}
}

function synchroniser() {
	if (!editeur) return;
	champ.value = versSpip(editeur.getJSON());
	champ.dispatchEvent(new Event('input', { bubbles: true }));
	champ.dispatchEvent(new Event('change', { bubbles: true }));
}

function detruire() {
	if (!editeur) return;
	editeur.destroy();
	editeur = null;
	document.querySelector('.rm-editeur')?.remove();
	champ.closest('.editer_texte').classList.remove('rm-actif');
	document.dispatchEvent(new CustomEvent('rm:ferme'));
}

/** Ouvre l'éditeur moderne. forcer : l'utilisateur a demandé la conversion d'un texte non pris en charge. */
function ouvrir(forcer) {
	const bloc = champ.closest('.editer_texte');
	const texte = champ.value;
	const raison = syntaxeNonGeree(texte);
	if (raison && !forcer) {
		message(`Éditeur classique : ce texte contient une syntaxe que l’éditeur moderne ne relit pas (${raison}).`);
		actions(bloc, [['Convertir pour l’éditeur moderne', () => {
			if (window.confirm('La mise en forme non prise en charge (' + raison + ') sera perdue ou simplifiée. Continuer ?')) ouvrir(true);
		}]]);
		return;
	}

	let html = versHtml(texte);
	if (raison) html = nettoyerCollage(html.replace(/&lt;(?=\/?[a-z])/gi, '<'));
	editeur = creer(bloc, html);

	if (!raison && norme(versSpip(editeur.getJSON())) !== norme(texte)) {
		console.warn('[rédaction moderne] conversion non fidèle, éditeur classique gardé', { avant: norme(texte), apres: norme(versSpip(editeur.getJSON())) });
		detruire();
		message('Éditeur classique : la conversion de ce texte ne serait pas fidèle.');
		actions(bloc, []);
		return;
	}

	bloc.classList.add('rm-actif');
	if (raison) synchroniser(); // conversion demandée : le champ prend la nouvelle forme
	editeur.on('update', () => { modifie = true; synchroniser(); });
	message('');
	document.dispatchEvent(new CustomEvent('rm:pret', { detail: { editeur } }));
	actions(bloc, [['Éditeur classique', () => {
		synchroniser();
		detruire();
		message('Éditeur classique (Porte-plume).');
		actions(bloc, [['Revenir à l’éditeur moderne', () => ouvrir(false)]]);
	}]]);
}

function init() {
	const ta = document.querySelector('.formulaire_editer_article textarea#text_area[name="texte"]');
	if (!ta || ta.dataset.rm) return;
	ta.dataset.rm = '1';
	if (editeur) { editeur.destroy(); editeur = null; } // formulaire rechargé en AJAX
	champ = ta;
	modifie = false;
	const bloc = ta.closest('.editer_texte');
	if (!bloc) return;

	// Texte très long découpé par SPIP en plusieurs champs : on n'y touche pas
	if (ta.form && ta.form.querySelector('[name^="texte_plus"]')) {
		bandeau(bloc);
		message('Éditeur classique : texte très long.');
		return;
	}

	// « Insérer » sous un document de la colonne de gauche : dans l'éditeur moderne s'il est ouvert
	if (!barreInsererNative) {
		barreInsererNative = window.barre_inserer;
		window.barre_inserer = function (texte, el) {
			const m = editeur && RE_MODELE_SEUL.exec(String(texte || '').trim());
			if (m) {
				insererDocument(m[0]);
				return false;
			}
			return barreInsererNative ? barreInsererNative.apply(this, arguments) : undefined;
		};
	}

	// Sécurité : le champ est à jour au moment d'envoyer le formulaire
	ta.form?.addEventListener('submit', () => { if (editeur && modifie) synchroniser(); }, true);

	bandeau(bloc);
	ouvrir(false);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
if (typeof window.onAjaxLoad === 'function') window.onAjaxLoad(init);

// Pour les tests (console) : conversions exposées, sans effet sur la page
function allerRetour(texte) {
	const ed = new Editor({ extensions: extensions(), content: versHtml(texte) });
	const r = versSpip(ed.getJSON());
	ed.destroy();
	return r;
}
window.rmRedaction = { versHtml, versSpip, norme, syntaxeNonGeree, nettoyerCollage, allerRetour, insererDocument, insererEmbed, adresseEmbed, recharger, editeur: () => editeur };
