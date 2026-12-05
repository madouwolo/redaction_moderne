<?php
/**
 * Associe ou retire un mot-clé d'un article, en AJAX, depuis les boutons de mots_rapides.html.
 *
 * Appel : URL signée #URL_ACTION_AUTEUR{redaction_moderne_mot, <id_article>-<id_mot>} (jeton de l'auteur connecté,
 * contrôlé par securiser_action), en POST, avec etat=add|remove. Réponse JSON.
 * Mêmes droits que le formulaire natif des mots : modifier l'article, associer des mots à un article,
 * et modifierliens sur ce mot (groupe ouvert au statut de l'auteur et lié aux articles ; restrictions de Motus comprises).
 */
if (!defined('_ECRIRE_INC_VERSION')) {
	return;
}

function action_redaction_moderne_mot_dist($arg = null) {
	if (is_null($arg)) {
		$securiser_action = charger_fonction('securiser_action', 'inc');
		$arg = $securiser_action();
	}
	if (!preg_match('/^(\d+)-(\d+)$/', (string) $arg, $m)) {
		redaction_moderne_mot_repondre(400, ['erreur' => 'argument']);
	}
	$id_article = (int) $m[1];
	$id_mot = (int) $m[2];
	$etat = _request('etat');
	if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || !in_array($etat, ['add', 'remove'], true)) {
		redaction_moderne_mot_repondre(400, ['erreur' => 'requete']);
	}

	include_spip('inc/autoriser');
	include_spip('action/editer_liens');
	$lien = ['objet' => 'article', 'id_objet' => $id_article];
	if (
		!autoriser('modifier', 'article', $id_article)
		|| !autoriser('associermots', 'article', $id_article)
		|| !autoriser('modifierliens', 'mot', $id_mot, null, ['lien' => $lien, 'operation' => $etat === 'add' ? 'associer' : 'supprimer'])
	) {
		redaction_moderne_mot_repondre(403, ['erreur' => 'interdit']);
	}

	$retires = [];
	if ($etat === 'add') {
		$groupe = sql_fetsel(
			'g.id_groupe, g.unseul',
			'spip_mots AS m INNER JOIN spip_groupes_mots AS g ON g.id_groupe = m.id_groupe',
			'm.id_mot = ' . $id_mot
		);
		if (!$groupe) {
			redaction_moderne_mot_repondre(404, ['erreur' => 'mot']);
		}
		// Groupe « un seul mot » : retirer d'abord le mot du même groupe déjà posé sur l'article
		if ($groupe['unseul'] === 'oui') {
			$retires = array_map('intval', array_column(sql_allfetsel(
				'l.id_mot',
				'spip_mots_liens AS l INNER JOIN spip_mots AS m ON m.id_mot = l.id_mot',
				"l.objet = 'article' AND l.id_objet = $id_article AND m.id_groupe = " . (int) $groupe['id_groupe'] . " AND l.id_mot <> $id_mot"
			), 'id_mot'));
			if ($retires) {
				objet_dissocier(['mot' => $retires], ['article' => $id_article]);
			}
		}
		objet_associer(['mot' => $id_mot], ['article' => $id_article]);
	} else {
		objet_dissocier(['mot' => $id_mot], ['article' => $id_article]);
	}

	include_spip('inc/invalideur');
	suivre_invalideur("id='article/$id_article'");

	$lie = (bool) sql_countsel('spip_mots_liens', "objet = 'article' AND id_objet = $id_article AND id_mot = $id_mot");
	redaction_moderne_mot_repondre(200, ['ok' => true, 'id_mot' => $id_mot, 'actif' => $lie, 'retires' => $retires]);
}

function redaction_moderne_mot_repondre($code, $donnees) {
	http_response_code($code);
	header('Content-Type: application/json; charset=utf-8');
	header('Cache-Control: no-store');
	echo json_encode($donnees);
	exit;
}
