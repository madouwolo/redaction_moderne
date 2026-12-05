<?php
/**
 * Rédaction moderne : pipelines de l'espace privé.
 *
 * Rien n'est chargé ailleurs que sur exec=article_edit et exec=article.
 * Le texte reste en raccourcis SPIP en base : pas de pre_propre / post_propre, le rendu public ne change pas.
 */
if (!defined('_ECRIRE_INC_VERSION')) {
	return;
}

/** Pages concernées. */
function redaction_moderne_page() {
	$exec = _request('exec');
	return in_array($exec, ['article_edit', 'article'], true) ? $exec : '';
}

/**
 * CSS partout sur les deux pages ; sur la page d'édition, l'éditeur (module ES, bundle local sans CDN)
 * et la table des documents connus (vignette et titre) pour afficher les <imgN>/<docN> du texte.
 */
function redaction_moderne_header_prive($flux) {
	if (!$exec = redaction_moderne_page()) {
		return $flux;
	}
	$css = timestamp(find_in_path('css/redaction_moderne.css'));
	$flux .= "\n<link rel='stylesheet' href='" . attribut_html($css) . "' type='text/css' />";
	$flux .= "\n<script src='" . attribut_html(timestamp(find_in_path('js/mots_rapides.js'))) . "' defer></script>";

	if ($exec === 'article_edit') {
		$id_article = (int) _request('id_article');
		$flux .= "\n<script>window.rmDocuments = " . json_encode(redaction_moderne_documents($id_article), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) . ';</script>';
		$flux .= "\n<script type='module' src='" . attribut_html(timestamp(find_in_path('js/editeur.js'))) . "'></script>";
	}
	return $flux;
}

/**
 * Documents utiles à l'éditeur : ceux de l'article et ceux que son texte appelle (<img12>, <doc12>, <emb12>).
 * Seulement l'id, le titre, le mode et un chemin d'image (vignette, sinon le fichier s'il est une image).
 */
function redaction_moderne_documents($id_article) {
	$ids = [];
	if ($id_article > 0) {
		include_spip('base/abstract_sql');
		foreach (sql_allfetsel('id_document', 'spip_documents_liens', "objet='article' AND id_objet=" . $id_article) as $l) {
			$ids[] = (int) $l['id_document'];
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
	$rows = sql_allfetsel('id_document, id_vignette, titre, fichier, extension, media', 'spip_documents', sql_in('id_document', $ids));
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
		];
	}
	return $docs;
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
