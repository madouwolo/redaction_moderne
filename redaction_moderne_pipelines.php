<?php
/**
 * Rédaction moderne : pipelines de l'espace privé.
 *
 * Partout dans l'espace privé : jetons de design (couleurs de la marque, mode sombre, polices) et la « coquille »
 * (barre latérale, palette de commandes, listes et formulaires rhabillés). Sur la fiche et l'édition d'un article :
 * la fiche moderne et l'atelier d'écriture à la place de la coquille.
 * Le texte reste en raccourcis SPIP en base : pas de pre_propre / post_propre, le rendu public ne change pas.
 */
if (!defined('_ECRIRE_INC_VERSION')) {
	return;
}

/** Pages de l'article (fiche et édition), qui ont leur propre mise en page. */
function redaction_moderne_page() {
	$exec = _request('exec');
	return in_array($exec, ['article_edit', 'article'], true) ? $exec : '';
}

/** Ajoute une feuille de style du plugin. */
function redaction_moderne_css($chemin) {
	return "\n<link rel='stylesheet' href='" . attribut_html(timestamp(find_in_path($chemin))) . "' type='text/css' />";
}

/** Ajoute un module JavaScript du plugin. */
function redaction_moderne_module($chemin) {
	return "\n<script type='module' src='" . attribut_html(timestamp(find_in_path($chemin))) . "'></script>";
}

function redaction_moderne_header_prive($flux) {
	$exec = (string) _request('exec');
	$page = redaction_moderne_page();
	$id_article = (int) _request('id_article');
	$json = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP;

	// Dans le <head>, avant tout affichage :
	// - thème clair / sombre (même préférence que le site public : nn-theme) ;
	// - html.rm-coq : couleurs de la marque appliquées aux variables de SPIP ;
	// - html.rm-prepare : page masquée le temps que le JavaScript installe la nouvelle mise en page (pas de flash
	//   de l'ancienne) ; filet de sécurité, la page réapparaît d'elle-même au bout de 2,5 s si le JavaScript échoue.
	$flux .= "\n<script>(function(d){d.classList.add('rm-coq','rm-prepare');setTimeout(function(){d.classList.remove('rm-prepare')},2500);"
		. "try{var t=localStorage.getItem('nn-theme');if(t==='sombre'||t==='clair')d.setAttribute('data-rm-theme',t)}catch(e){}})(document.documentElement)</script>";
	// les modules importent ./commun.js : la table d'import lui donne le même numéro de version qu'aux autres fichiers
	$commun = find_in_path('js/commun.js');
	$flux .= "\n<script type='importmap'>" . json_encode(['imports' => [url_absolue($commun) => url_absolue(timestamp($commun))]], $json) . '</script>';
	$flux .= redaction_moderne_css('css/jetons.css');
	$flux .= redaction_moderne_css('css/coquille.css');
	// couleurs de la marque propres au site : squelettes/css/rm_marque.css s'il existe (voir README)
	if (find_in_path('css/rm_marque.css')) {
		$flux .= redaction_moderne_css('css/rm_marque.css');
	}
	// nom et domaine du site, pour les en-têtes et les aperçus (Google, partage)
	$flux .= "\n<script>window.rmSite = " . json_encode([
		'nom' => textebrut($GLOBALS['meta']['nom_site'] ?? ''),
		'domaine' => parse_url($GLOBALS['meta']['adresse_site'] ?? '', PHP_URL_HOST) ?: '',
	], $json) . ';</script>';
	$flux .= "\n<script src='" . attribut_html(timestamp(find_in_path('js/mots_rapides.js'))) . "' defer></script>";

	if ($page === 'article_edit' || ($page === 'article' && $id_article > 0)) {
		$flux .= redaction_moderne_css('css/redaction_moderne.css');
		$flux .= "\n<script>window.rmArticle = " . json_encode(redaction_moderne_article($id_article), $json) . ';</script>';
		$flux .= redaction_moderne_css('css/atelier.css');
		if ($page === 'article_edit') {
			$flux .= "\n<script>window.rmDocuments = " . json_encode(redaction_moderne_documents($id_article), $json) . ';</script>';
			$flux .= "\n<link rel='preload' href='" . attribut_html(_DIR_PLUGIN_REDACTION_MODERNE . 'fonts/literata-latin.woff2') . "' as='font' type='font/woff2' crossorigin>";
			$flux .= redaction_moderne_module('js/editeur.js');
			$flux .= redaction_moderne_module('js/atelier.js');
		} else {
			$flux .= redaction_moderne_css('css/fiche.css');
			$flux .= redaction_moderne_module('js/fiche.js');
		}
	} else {
		$flux .= "\n<script>window.rmExec = " . json_encode($exec, $json) . ';</script>';
		$flux .= redaction_moderne_module('js/coquille.js');
	}
	return $flux;
}

/**
 * Documents utiles à l'éditeur : ceux de l'article et ceux que son texte appelle (<img12>, <doc12>, <emb12>).
 * Seulement l'id, le titre, le mode et un chemin d'image (vignette, sinon le fichier s'il est une image).
 */
function redaction_moderne_documents($id_article) {
	$ids = [];
	$joints = [];
	if ($id_article > 0) {
		include_spip('base/abstract_sql');
		foreach (sql_allfetsel('id_document', 'spip_documents_liens', "objet='article' AND id_objet=" . $id_article) as $l) {
			$ids[] = (int) $l['id_document'];
			$joints[(int) $l['id_document']] = true;
		}
		$texte = (string) sql_getfetsel('texte', 'spip_articles', 'id_article=' . $id_article);
		if (preg_match_all('/<(?:img|doc|emb)(\d+)/i', $texte, $m)) {
			$ids = array_merge($ids, array_map('intval', $m[1]));
		}
	}
	$ids = array_slice(array_unique(array_filter($ids)), 0, 300);
	if (!$ids) {
		return new stdClass();
	}
	$docs = [];
	$rows = sql_allfetsel('id_document, id_vignette, titre, fichier, extension, media, distant', 'spip_documents', sql_in('id_document', $ids) . " AND mode NOT IN ('logoon', 'logooff')");
	foreach ($rows as $d) {
		$image = '';
		if ($d['id_vignette']) {
			$image = (string) sql_getfetsel('fichier', 'spip_documents', 'id_document=' . (int) $d['id_vignette']);
		} elseif (in_array(strtolower($d['extension']), ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'], true)) {
			$image = $d['fichier'];
		}
		$docs[(int) $d['id_document']] = [
			'titre' => textebrut(typo($d['titre'])) ?: basename($d['fichier']),
			'image' => $image ? _DIR_IMG . $image : '',
			'media' => $d['media'],
			'joint' => !empty($joints[(int) $d['id_document']]),
			// peut devenir l'image de une : image locale jointe à l'article
			'une' => !empty($joints[(int) $d['id_document']]) && $d['distant'] === 'non'
				&& in_array(strtolower($d['extension']), ['jpg', 'jpeg', 'png', 'gif', 'webp'], true),
		];
	}
	return $docs;
}

/**
 * Ce que l'atelier affiche de l'article : statut, adresse publique, image de une (logo), URL de la fiche.
 */
function redaction_moderne_article($id_article) {
	$libelles = ['prepa' => 'Brouillon', 'prop' => 'Proposé', 'publie' => 'Publié', 'refuse' => 'Refusé', 'poubelle' => 'Poubelle'];
	$infos = ['id' => $id_article, 'statut' => 'prepa', 'statut_libelle' => 'Nouvel article', 'url' => '', 'logo' => '',
		'edition' => generer_url_ecrire('article_edit', $id_article ? 'id_article=' . $id_article : 'new=oui', true),
		'rubrique' => null, 'date' => '', 'date_modif' => '', 'visites' => 0, 'stats' => '',
		'fiche' => generer_url_ecrire($id_article ? 'article' : 'articles', $id_article ? 'id_article=' . $id_article : '', true),
		'site' => textebrut($GLOBALS['meta']['nom_site'] ?? ''), 'domaine' => parse_url($GLOBALS['meta']['adresse_site'] ?? '', PHP_URL_HOST) ?: '',
		'mots_minute' => defined('NN_MOTS_MINUTE') ? (int) NN_MOTS_MINUTE : 230];
	if ($id_article > 0) {
		include_spip('base/abstract_sql');
		$art = sql_fetsel('statut, id_rubrique, date, date_modif, visites', 'spip_articles', 'id_article=' . $id_article) ?: [];
		$statut = (string) ($art['statut'] ?? '');
		$infos['statut'] = $statut;
		if (!empty($art['id_rubrique'])) {
			$id_rubrique = (int) $art['id_rubrique'];
			$infos['rubrique'] = [
				'id' => $id_rubrique,
				'titre' => textebrut(typo(supprimer_numero((string) sql_getfetsel('titre', 'spip_rubriques', 'id_rubrique=' . $id_rubrique)))),
				'url' => generer_url_ecrire('rubrique', 'id_rubrique=' . $id_rubrique, true),
			];
		}
		$infos['date'] = (string) ($art['date'] ?? '');
		$infos['date_modif'] = (string) ($art['date_modif'] ?? '');
		$infos['visites'] = (int) ($art['visites'] ?? 0);
		if (test_plugin_actif('stats')) {
			$infos['stats'] = generer_url_ecrire('stats_visites', 'objet=article&id_objet=' . $id_article, true);
		}
		$infos['statut_libelle'] = $libelles[$statut] ?? $statut;
		$infos['url'] = generer_objet_url($id_article, 'article', '', '', true);
		include_spip('action/redaction_moderne_une');
		$infos = array_merge($infos, redaction_moderne_une_infos($id_article));
		include_spip('inc/autoriser');
		if (autoriser('iconifier', 'article', $id_article)) {
			$infos['action_une'] = str_replace('&amp;', '&', generer_action_auteur('redaction_moderne_une', (string) $id_article));
		}
	}
	$infos['admin'] = redaction_moderne_est_admin();
	$infos['rubriques_pub'] = redaction_moderne_rubriques_pub();
	return $infos;
}

/**
 * Mots-clés en boutons, sur la fiche de l'article et sous le formulaire d'édition (article déjà enregistré).
 * Le bloc natif reste dans la page, replié : il sert à créer un mot ou à chercher dans un très grand groupe.
 */
function redaction_moderne_affiche_milieu($flux) {
	$exec = $flux['args']['exec'] ?? '';
	$id_article = (int) ($flux['args']['id_article'] ?? 0);
	if (!$id_article || !in_array($exec, ['article', 'article_edit'], true)) {
		return $flux;
	}
	include_spip('inc/autoriser');
	if (!autoriser('associermots', 'article', $id_article)) {
		return $flux;
	}
	$bloc = recuperer_fond('prive/squelettes/inclure/mots_rapides', ['id_article' => $id_article]);
	// avant le bloc natif des mots, inséré au même repère par le plugin mots
	if (($p = strpos($flux['data'], '<!--affiche_milieu-->')) !== false) {
		$flux['data'] = substr_replace($flux['data'], $bloc, $p, 0);
	} else {
		$flux['data'] .= $bloc;
	}
	return $flux;
}

/** L'auteur connecté est administrateur (statut 0minirezo). */
function redaction_moderne_est_admin() {
	return ($GLOBALS['visiteur_session']['statut'] ?? '') === '0minirezo';
}

/**
 * Rubriques réservées aux publicités (et leurs sous-rubriques) : un article rangé là sort du site éditorial.
 * _RM_RUBRIQUES_PUB dans config/mes_options.php, sinon NN_RUBS_PUB du thème s'il est défini. Liste d'ids.
 */
function redaction_moderne_rubriques_pub() {
	$liste = defined('_RM_RUBRIQUES_PUB') ? (string) _RM_RUBRIQUES_PUB : (defined('NN_RUBS_PUB') ? (string) NN_RUBS_PUB : '');
	$ids = array_values(array_filter(array_map('intval', explode(',', $liste))));
	if (!$ids) {
		return [];
	}
	include_spip('base/abstract_sql');
	include_spip('inc/rubriques');
	return array_values(array_filter(array_map('intval', explode(',', calcul_branche_in($ids)))));
}

/** Un rédacteur ne range pas un article dans une rubrique de publicité (les administrateurs, si). */
function redaction_moderne_formulaire_verifier($flux) {
	if (($flux['args']['form'] ?? '') !== 'editer_article' || redaction_moderne_est_admin()) {
		return $flux;
	}
	$id_parent = (int) _request('id_parent');
	if ($id_parent && in_array($id_parent, redaction_moderne_rubriques_pub(), true)) {
		$flux['data']['id_parent'] = 'Cette rubrique est réservée aux publicités : choisissez une rubrique du journal.';
	}
	return $flux;
}
