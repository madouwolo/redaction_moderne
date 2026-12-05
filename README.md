# Rédaction moderne (plugin SPIP 4.4)

Plugin maison léger pour l'espace privé de Notre Nation. Il ne touche ni au site public, ni au format des textes en base.

| Fonction | Où | Comment |
|---|---|---|
| Éditeur visuel (TipTap 2) à la place du Porte-plume | page d'édition d'un article | `js/editeur.js` + `js/vendor/tiptap.js` (bundle local, aucun CDN) |
| Mots-clés en boutons, enregistrés en AJAX | fiche de l'article et sous le formulaire d'édition | `prive/squelettes/inclure/mots_rapides.html`, `js/mots_rapides.js`, `action/redaction_moderne_mot.php` |
| Mise en page d'écriture (colonne de 920 px, grand titre, chapô mis en valeur, boutons d'enregistrement toujours visibles) | les deux pages | `css/redaction_moderne.css` |

Rien n'est chargé ailleurs que sur `exec=article_edit` et `exec=article`.

## Ce qui est enregistré en base

Des **raccourcis SPIP**, comme avec le Porte-plume. Pas de HTML de mise en forme.

| Éditeur | En base |
|---|---|
| Gras, italique | `{{…}}`, `{…}` |
| Intertitre | `{{{…}}}` (rendu `<h2 class="spip">`) |
| Sous-intertitre | `<h3>…</h3>` (SPIP n'a pas de raccourci pour ce niveau) |
| Listes à puces, numérotées, imbriquées | `-*`, `-#`, `-**`… |
| Citation | `<quote>…</quote>` |
| Lien | `[texte->https://…]`, `[->art123]` |
| Saut de ligne (Maj+Entrée) | `_ ` en début de ligne |
| Image ou document | `<doc12|center>`, `<img12|left>`, `<emb12>`, paramètres en plus conservés (`|largeur=300`) |

Le thème public continue donc de marcher tel quel : chapô tiré du premier paragraphe en gras, filtres d'images, modèles.

## Garde-fous

- **Syntaxe non gérée** (tableaux, notes `[[…]]`, HTML collé avec `<span>` ou `<p>`, autres modèles, tirets en début de ligne…) : le texte reste dans l'éditeur classique. Un bouton propose de le convertir, après confirmation.
- **Vérification à l'ouverture** : le texte est converti, puis reconverti en raccourcis. Si le résultat ne correspond pas au texte d'origine, l'éditeur classique est gardé. Les blancs collés à l'intérieur d'un gras (`{{ Titre }}`) ne comptent pas, car ils ne changent pas l'affichage.
- **Aucune réécriture sans modification** : ouvrir un article puis l'enregistrer sans rien changer laisse son texte identique en base (vérifié par empreinte MD5).
- Un lien **« Éditeur classique »** ramène au Porte-plume à tout moment.
- Les textes très longs, que SPIP découpe en plusieurs champs, restent dans l'éditeur classique.

Mesure sur les 400 derniers articles publiés (5 décembre 2026) : 351 s'ouvrent dans l'éditeur moderne, 44 restent en classique à cause d'une syntaxe non gérée, et 5 restent en classique parce que la conversion ne serait pas fidèle (gras à cheval sur deux paragraphes, accolades non fermées).

## Copier-coller

Le collage depuis Word, Google Docs ou une page web garde :

- le gras, l'italique et les liens ;
- les titres (ramenés à intertitre ou sous-intertitre) ;
- les listes et les citations.

Il retire :

- les styles, couleurs et polices ;
- les `<span>` ;
- l'enveloppe `<b style="font-weight:normal">` de Google Docs (sinon tout le texte collé passerait en gras) ;
- les puces de Word ;
- les paragraphes vides et les `<br>` isolés.

Une image collée ou glissée dans l'éditeur n'est pas gardée. Un message invite à passer par « Ajouter une image ou un document » (colonne de gauche), puis « Insérer ».

## Images

- La colonne de gauche de l'édition reste visible : elle porte les documents et leurs boutons d'insertion. Le bouton natif « Insérer » (`barre_inserer`) insère le document dans l'éditeur, à l'endroit du curseur.
- Dans le texte, chaque document s'affiche avec sa vignette, son titre et son raccourci.
- Au survol du document : boutons Gauche / Centre / Droite et Retirer. Retirer ôte le document du texte, mais il reste joint à l'article.
- Vignettes : PHP fournit `window.rmDocuments` (documents de l'article et ceux que le texte appelle). Pour un document ajouté après l'ouverture de la page, la vignette est lue dans la colonne.

## Mots-clés en boutons

- Un groupe apparaît s'il est lié aux articles et ouvert au statut de l'auteur. Les restrictions par rubrique du plugin Motus sont respectées.
- Les groupes listés dans `_RM_GROUPES_MASQUES` sont exclus. En local, `define('_RM_GROUPES_MASQUES', '1');` dans `config/mes_options.php` masque le groupe technique « menunav ».
- Un groupe « un seul mot » se comporte comme un choix exclusif : poser un mot retire l'autre, côté serveur aussi.
- Un groupe de plus de 24 mots (Sous-thèmes : 103 mots) ne montre que ses mots posés, plus un champ de recherche insensible aux accents.
- **Sécurité** : chaque bouton porte une URL signée pour l'auteur connecté (`#URL_ACTION_AUTEUR`, contrôlée par `securiser_action`). L'action n'accepte que du POST et vérifie les mêmes droits que le formulaire natif : modifier l'article, `associermots`, `modifierliens` sur le mot. Une requête sans jeton valide est refusée (403).
- Le formulaire natif reste dans la page, replié : le lien « Gestion avancée » l'affiche, pour créer un mot par exemple. Il est rechargé s'il y a eu des clics entre-temps.

## Installation

1. Copier `plugins/redaction_moderne/` sur le site (le dossier `build/` est facultatif).
2. Activer le plugin : Configuration → Gestion des plugins.
3. Facultatif : définir `_RM_GROUPES_MASQUES` dans `config/mes_options.php`.
4. Champs du formulaire article, réglés dans Configuration → Contenu du site → Articles. En local le 5 décembre 2026 : chapô activé ; PS et lien hypertexte désactivés ; surtitre et sous-titre l'étaient déjà. SPIP continue d'afficher un champ désactivé qui contient déjà du texte : rien n'est perdu.
5. Vider le cache.

## Reconstruire `js/vendor/tiptap.js`

Versions figées : TipTap 2.27.3, esbuild 0.25.12. La recette est dans `build/` (`package.json`, `package-lock.json`, `entree.js`) ; sa copie de travail est `~/notrenation-docker/outils/tiptap-build/`.

```bash
cd ~/notrenation-docker/outils/tiptap-build && npm ci --ignore-scripts && npm run build
```

Le bundle fait 318 Ko, 101 Ko compressé. Il n'est chargé que sur la page d'édition.

Licences : TipTap, ProseMirror et linkifyjs sont sous licence MIT.

## Pas fait, volontairement

- **Pas de `pre_propre` / `post_propre`** : le texte reste en raccourcis, donc SPIP n'a rien à protéger.
- **Pas de retrait de champs par expression régulière** dans `editer_contenu_objet` : c'est la configuration native de SPIP qui masque les champs.
- **Pas de téléversement par glisser-déposer dans l'éditeur** : la zone d'ajout de documents (plugin Bigup) le fait déjà, avec ses contrôles.
- **Pas de masquage de la colonne des documents** sur la page d'édition : elle sert à insérer les images.
