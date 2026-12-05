<?php
if (!defined('_ECRIRE_INC_VERSION')) {
	return;
}

/**
 * Groupes de mots à ne pas montrer en boutons (ex. groupe technique du menu).
 * Liste d'ids dans _RM_GROUPES_MASQUES, à définir dans config/mes_options.php : define('_RM_GROUPES_MASQUES', '1');
 */
function redaction_moderne_groupes_masques($x = null) {
	$liste = defined('_RM_GROUPES_MASQUES') ? (string) _RM_GROUPES_MASQUES : '';
	$ids = array_values(array_filter(array_map('intval', explode(',', $liste))));
	return $ids ?: [0];
}
