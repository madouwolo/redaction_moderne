<?php
/**
 * Image de une (logo) de l'article, en AJAX, depuis l'onglet Médias de l'atelier.
 *
 * Appel : URL signée generer_action_auteur('redaction_moderne_une', <id_article>) (jeton de l'auteur connecté,
 * contrôlé par securiser_action), en POST, avec :
 * - op=definir&id_document=N : l'image jointe N devient l'image de une (copie du fichier, comme un envoi de logo) ;
 *   son crédit et sa légende sont repris ;
 * - op=infos&credits=…&descriptif=… : crédit photo et légende de l'image de une (affichés sous l'image par le site) ;
 * - op=retirer : supprime l'image de une.
 * Mêmes droits que le formulaire natif du logo : iconifier l'article. Réponse JSON : l'image de une après l'opération.
 */
if (!defined('_ECRIRE_INC_VERSION')) {
	return;
}

function action_redaction_moderne_une_dist($arg = null) {
	if (is_null($arg)) {
		$securiser_action = charger_fonction('securiser_action', 'inc');
		$arg = $securiser_action();
	}
	$id_article = (int) $arg;
	$op = _request('op');
	if (!$id_article || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || !in_array($op, ['definir', 'infos', 'retirer'], true)) {
		redaction_moderne_une_repondre(400, ['erreur' => 'requete']);
	}
	include_spip('inc/autoriser');
	if (!autoriser('iconifier', 'article', $id_article)) {
		redaction_moderne_une_repondre(403, ['erreur' => 'interdit']);
	}
	include_spip('base/abstract_sql');
	include_spip('action/editer_logo');
	include_spip('action/editer_objet');

	if ($op === 'definir') {
		$id_document = (int) _request('id_document');
		// seulement une image jointe à cet article
		$doc = sql_fetsel(
			'd.fichier, d.extension, d.credits, d.descriptif, d.titre',
			'spip_documents AS d INNER JOIN spip_documents_liens AS l ON l.id_document = d.id_document',
			"d.id_document = $id_document AND l.objet = 'article' AND l.id_objet = $id_article AND d.distant = 'non'"
		);
		if (!$doc || !in_array(strtolower($doc['extension']), ['jpg', 'jpeg', 'png', 'gif', 'webp'], true)) {
			redaction_moderne_une_repondre(404, ['erreur' => 'image']);
		}
		$source = _DIR_IMG . $doc['fichier'];
		if (!is_file($source)) {
			redaction_moderne_une_repondre(404, ['erreur' => 'fichier']);
		}
		// copie : le document joint reste en place (il peut être dans le texte)
		$copie = sous_repertoire(_DIR_TMP, 'rm_une') . $id_article . '-' . basename($doc['fichier']);
		if (!@copy($source, $copie)) {
			redaction_moderne_une_repondre(500, ['erreur' => 'copie']);
		}
		$erreur = logo_modifier('article', $id_article, 'on', $copie);
		@unlink($copie);
		if ($erreur) {
			redaction_moderne_une_repondre(500, ['erreur' => (string) $erreur]);
		}
		if ($logo = redaction_moderne_une_logo($id_article)) {
			objet_modifier('document', $logo['id_document'], ['credits' => $doc['credits'], 'descriptif' => $doc['descriptif']]);
		}
	} elseif ($op === 'infos') {
		$logo = redaction_moderne_une_logo($id_article);
		if (!$logo) {
			redaction_moderne_une_repondre(404, ['erreur' => 'logo']);
		}
		$credits = trim(preg_replace('/\s+/u', ' ', (string) _request('credits')));
		$descriptif = trim(preg_replace('/\s+/u', ' ', (string) _request('descriptif')));
		objet_modifier('document', $logo['id_document'], ['credits' => mb_substr($credits, 0, 255), 'descriptif' => mb_substr($descriptif, 0, 500)]);
	} else {
		logo_supprimer('article', $id_article, 'on');
	}

	include_spip('inc/invalideur');
	suivre_invalideur("id='article/$id_article'");
	redaction_moderne_une_repondre(200, ['ok' => true] + redaction_moderne_une_infos($id_article));
}

/** Document du logo de l'article (mode logoon), ou null. */
function redaction_moderne_une_logo($id_article) {
	include_spip('base/abstract_sql');
	return sql_fetsel(
		'd.id_document, d.fichier, d.credits, d.descriptif, d.largeur, d.hauteur',
		'spip_documents AS d INNER JOIN spip_documents_liens AS l ON l.id_document = d.id_document',
		"l.objet = 'article' AND l.id_objet = " . (int) $id_article . " AND d.mode = 'logoon'",
		'',
		'd.id_document DESC',
		'1'
	) ?: null;
}

/** Ce que l'atelier affiche de l'image de une. */
function redaction_moderne_une_infos($id_article) {
	$logo = redaction_moderne_une_logo($id_article);
	if (!$logo) {
		return ['logo' => '', 'logo_credits' => '', 'logo_descriptif' => '', 'logo_largeur' => 0, 'logo_hauteur' => 0];
	}
	return [
		'logo' => _DIR_IMG . $logo['fichier'],
		'logo_credits' => (string) $logo['credits'],
		'logo_descriptif' => (string) $logo['descriptif'],
		'logo_largeur' => (int) $logo['largeur'],
		'logo_hauteur' => (int) $logo['hauteur'],
	];
}

function redaction_moderne_une_repondre($code, $donnees) {
	http_response_code($code);
	header('Content-Type: application/json; charset=utf-8');
	header('Cache-Control: no-store');
	echo json_encode($donnees, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
	exit;
}
