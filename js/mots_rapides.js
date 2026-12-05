/* Rédaction moderne : mots-clés en boutons (prive/squelettes/inclure/mots_rapides.html).
   Délégation d'événements sur le document : fonctionne aussi après un rechargement AJAX de SPIP. */
(function () {
	'use strict';

	var sansAccent = function (s) {
		return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
	};

	function marquer(bouton, actif) {
		bouton.classList.toggle('is-active', actif);
		bouton.setAttribute('aria-pressed', actif ? 'true' : 'false');
	}

	function statut(boite, message, erreur) {
		var el = boite.querySelector('.rm-mots__statut');
		if (!el) return;
		el.textContent = message;
		el.classList.toggle('is-erreur', !!erreur);
		clearTimeout(el._rm);
		if (!erreur) el._rm = setTimeout(function () { el.textContent = ''; }, 2000);
	}

	document.addEventListener('click', function (e) {
		var bouton = e.target.closest('.rm-mot');
		if (bouton) {
			basculer(bouton);
			return;
		}
		var avance = e.target.closest('.rm-mots__classique');
		if (avance) {
			var visible = document.body.classList.toggle('rm-natif-visible');
			avance.setAttribute('aria-expanded', visible ? 'true' : 'false');
			var boite = avance.closest('.rm-mots');
			// le bloc natif ignore les clics faits ici : le recharger avant de le montrer
			if (visible && boite.dataset.modifie && window.jQuery && jQuery.fn.ajaxReload) {
				jQuery('.formulaire_editer_liens-mots').ajaxReload();
				delete boite.dataset.modifie;
			}
		}
	});

	function basculer(bouton) {
		if (bouton.getAttribute('aria-busy') === 'true') return;
		var boite = bouton.closest('.rm-mots');
		var groupe = bouton.closest('.rm-groupe');
		var actif = bouton.getAttribute('aria-pressed') === 'true';
		var etat = actif ? 'remove' : 'add';
		var avant = Array.prototype.map.call(groupe.querySelectorAll('.rm-mot'), function (b) {
			return [b, b.getAttribute('aria-pressed') === 'true'];
		});

		// réponse immédiate, corrigée par le serveur ensuite
		if (etat === 'add' && groupe.dataset.unseul === 'oui') {
			groupe.querySelectorAll('.rm-mot[aria-pressed="true"]').forEach(function (b) { marquer(b, false); });
		}
		marquer(bouton, !actif);
		bouton.setAttribute('aria-busy', 'true');
		statut(boite, 'Enregistrement…');

		fetch(bouton.dataset.url, {
			method: 'POST',
			body: new URLSearchParams({ etat: etat }),
			credentials: 'same-origin',
			headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' }
		}).then(function (r) {
			return r.json().catch(function () { return {}; }).then(function (j) {
				if (!r.ok || !j.ok) throw new Error(j.erreur || String(r.status));
				return j;
			});
		}).then(function (j) {
			marquer(bouton, !!j.actif);
			(j.retires || []).forEach(function (id) {
				var b = boite.querySelector('.rm-mot[data-id-mot="' + parseInt(id, 10) + '"]');
				if (b) marquer(b, false);
			});
			boite.dataset.modifie = '1';
			statut(boite, (j.actif ? 'Ajouté : ' : 'Retiré : ') + bouton.textContent.trim());
		}).catch(function (err) {
			avant.forEach(function (p) { marquer(p[0], p[1]); });
			statut(boite, err.message === 'interdit'
				? 'Vous n’avez pas le droit de modifier ce mot-clé.'
				: 'Échec de l’enregistrement. Rechargez la page et réessayez.', true);
		}).then(function () {
			bouton.removeAttribute('aria-busy');
		});
	}

	// Grands groupes : filtre sur le titre des mots (sans tenir compte des accents)
	document.addEventListener('input', function (e) {
		if (!e.target.matches || !e.target.matches('.rm-filtre')) return;
		var groupe = e.target.closest('.rm-groupe');
		var q = sansAccent(e.target.value);
		groupe.classList.toggle('rm-cherche', q.length > 0);
		groupe.querySelectorAll('.rm-mot').forEach(function (b) {
			b.classList.toggle('rm-trouve', q.length > 0 && sansAccent(b.textContent).indexOf(q) !== -1);
		});
	});
})();
