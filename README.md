# Rédaction moderne (plugin SPIP 4.2 à 4.4)

Plugin léger pour l'espace privé de SPIP, écrit pour la rédaction du journal Notre Nation et réutilisable sur tout site SPIP (voir « Adapter à votre site »). Il ne touche ni au site public, ni au format des textes en base.

| Fonction | Où | Comment |
|---|---|---|
| Éditeur visuel (TipTap 2) à la place du Porte-plume | page d'édition d'un article | `js/editeur.js` + `js/vendor/tiptap.js` (bundle local, aucun CDN) |
| Mots-clés en boutons, enregistrés en AJAX | fiche de l'article et sous le formulaire d'édition | `prive/squelettes/inclure/mots_rapides.html`, `js/mots_rapides.js`, `action/redaction_moderne_mot.php` |
| **Atelier d'écriture** plein écran (voir plus bas) | page d'édition d'un article | `js/atelier.js`, `css/atelier.css`, `fonts/` |
| **Fiche moderne** de l'article (voir plus bas) | fiche d'un article (`exec=article`) | `js/fiche.js`, `css/fiche.css` |
| Outils communs : icônes, message éphémère, thème, aperçus Google et partage, contrôle « prêt à publier » | les deux pages | `js/commun.js` |
| Mise en page de repli (colonne de 920 px, grand titre, chapô mis en valeur) quand le JavaScript ne tourne pas, et fiche de l'article | les deux pages | `css/redaction_moderne.css` |

Rien n'est chargé ailleurs que sur `exec=article_edit` et `exec=article`.

## L'atelier d'écriture

La page d'édition devient un espace d'écriture : le décor de SPIP (bandeau, colonnes, fil d'Ariane) disparaît, il reste la feuille et un panneau. Tout est posé par `js/atelier.js` : sans JavaScript, la page de SPIP s'affiche comme avant. Aucun champ n'est retiré du formulaire, et l'enregistrement reste celui de SPIP.

**Barre du haut** : retour à la fiche, statut (Brouillon, Proposé, Publié…), état (« Tout est enregistré » ou « Modifications non enregistrées · copie locale 14:32 »), mots et temps de lecture, voir en ligne, raccourcis clavier, thème clair ou sombre, mode concentration, panneau, et **Enregistrer** (⌘S ou Ctrl+S), qui passe au vert dès qu'il y a quelque chose à enregistrer.

**Feuille** (780 px) : rubrique en pastille, grand titre en Bricolage Grotesque (Entrée passe au chapô), chapô en Literata avec un filet or et un compteur de signes, texte en Literata 19 px. Les autres champs (lien…) sont repliés sous « Champs complémentaires », ouverts d'office s'ils contiennent quelque chose.

**Aides pour un rédacteur novice** :

- **Surtitre** : sous le titre, une étiquette montre en direct le découpage que fera le site (« Surtitre : titre », même règle que `nn_decoupe_titre` du thème : deux-points suivi d'une espace, surtitre de 8 mots au plus). Sans surtitre, une astuce explique la convention.
- **Lettres décoratives** : un titre ou un chapô collé depuis Facebook en « gras » Unicode (𝐒𝐞́𝐠𝐨𝐮) est signalé, avec un bouton « Convertir en texte normal » (normalisation NFKC). Les entités `&#119826;` que SPIP stocke pour ces lettres sont affichées comme des lettres.
- **Rubriques de publicité** (`_RM_RUBRIQUES_PUB`, sinon `NN_RUBS_PUB` du thème, sous-rubriques comprises) : un rédacteur ne les voit pas dans le choix de rubrique, et le serveur refuse l'enregistrement s'il force la valeur (pipeline `formulaire_verifier`). Un administrateur les voit à la fin de la liste, marquées « · publicité », avec un avertissement.

**Écriture** :

- barre flottante sur la sélection : gras, italique, lien (adresse saisie sur place, `www.` complété en `https://`), intertitre, sous-intertitre, citation ;
- commandes « / » au début d'une ligne : intertitre, sous-intertitre, listes, citation, image, **vidéo ou publication** (filtrées en tapant, flèches et Entrée) ;
- **vidéo** : une adresse YouTube, Dailymotion, Vimeo, Facebook, TikTok, X ou Instagram collée sur une ligne vide (ou saisie avec « / Vidéo ») devient une carte dans le texte. En base, c'est l'adresse seule dans son paragraphe : le plugin **oEmbed** la change en lecteur sur le site (vignette, lancement au clic, `youtube-nocookie.com`). Une adresse `<https://…>` entre chevrons est relue et gardée telle quelle ;
- **hashtags** : un `#Hashtag` du titre, du chapô ou du texte qui porte le nom d'un mot-clé (comparaison sans accents, espaces ni ponctuation : `#DanbeBulon` = « Danbé Bulon ») est proposé dans l'onglet Classement, avec « Lier » ou « Tout lier », et par un message dès qu'il est tapé. Le texte n'est pas modifié ; un hashtag sans mot-clé correspondant est listé en pointillés ;
- bouton « + » en marge des lignes vides, qui ouvre le même menu ;
- mode concentration (⌘. ou Ctrl+.) : barre et panneau s'effacent, la barre revient au survol du haut de l'écran ; Échap en sort.

**Panneau** (ouvert par défaut au-delà de 1280 px ; l'onglet et l'état sont mémorisés) :

| Onglet | Contenu |
|---|---|
| Médias | **Image de une** en tête : aperçu recadré en 16:9 comme sur le site, alerte si l'image est petite (moins de 800 px) ou en hauteur, champs **Crédit photo** et **Légende** enregistrés à la volée (affichés sous l'image par le site), Retirer. Chaque image jointe a un bouton « Image de une » (action `redaction_moderne_une` : copie du fichier comme logo, reprise de son crédit et de sa légende ; droit `iconifier`). Puis le formulaire d'envoi de SPIP (Bigup) et la galerie des documents de l'article. Clic : insertion au curseur ; survol : Gauche, Centre, Droite ; glisser une vignette dans le texte la place à cet endroit. Un fichier de l'ordinateur déposé dans le texte est envoyé par Bigup puis inséré à l'endroit du dépôt. Pastille « Dans le texte » sur les documents déjà appelés. |
| Classement | Les mots-clés en boutons (voir plus bas). |
| Aperçu | Grande carte du site (image 16:9, rubrique, surtitre, titre court, chapô), résultat Google (titre coupé vers 60 signes, rubrique, description) et carte de partage WhatsApp/Facebook, calculés comme le thème : chapô, sinon premier paragraphe en gras ; logo, sinon première image. |
| Contrôle | Score « prêt à publier » : titre (15 à 100 signes), chapô ou premier paragraphe en gras, image de une, au moins un mot-clé, longueur, intertitres au-delà de 700 mots. Ce sont des conseils, rien n'est bloquant. Chiffres du texte : mots, lecture, signes, paragraphes, intertitres, images. |

**Copie locale** : titre, chapô et texte sont copiés dans le navigateur (`localStorage`, clé `rm-brouillon-<id>`) à chaque pause de frappe et en quittant la page. Au retour, si cette copie diffère de ce qui est en base, un message propose « Restaurer » ou « Ignorer ». La copie est effacée dès que la page correspond à la base. Quitter la page avec des modifications non enregistrées demande confirmation.

**Thème** : même préférence que le site public (`nn-theme` dans `localStorage`), sinon celle du système. Polices du thème, servies par le plugin (licence OFL dans `fonts/`).

## La fiche de l'article

La fiche (`exec=article`) prend le même habit que l'atelier. Tout est posé par `js/fiche.js` ; sans JavaScript, la fiche de SPIP reste en place. Les formulaires de SPIP sont déplacés tels quels : ils gardent leur AJAX et leurs contrôles de droits.

**Barre du haut** : retour à la rubrique, statut, numéro, visites (lien vers les statistiques), voir en ligne, thème, et **Modifier** (touche E). Quand le grand titre sort de l'écran, il réapparaît en petit dans la barre.

**Colonne principale** : rubrique, grand titre, ligne d'informations (date, auteurs, mots et temps de lecture), adresse publique (bouton Modifier de SPIP), puis l'article tel qu'il se lit, dans les polices du site, et ses documents en galerie. Un « lien hypertexte » rempli apparaît en encadré sous le texte.

**Colonne de côté, en cartes** :

| Carte | Contenu |
|---|---|
| Publication | Statut en pastilles (Brouillon, Proposé, Publié, Refusé, Poubelle), seulement ceux que l'auteur a le droit de choisir. Publier, retirer du site ou mettre à la poubelle demande une confirmation ; le changement passe par le formulaire natif de SPIP. Date de publication (formulaire natif). |
| Prêt à publier ? | Le même contrôle que dans l'atelier, calculé sur l'article enregistré ; la liste disparaît quand tout est bon. |
| Classement | Les mots-clés en boutons. |
| Image de une | Formulaire du logo. |
| Auteurs | Formulaire des auteurs. |
| Aperçu | Google et partage WhatsApp/Facebook. |
| Options (repliée) | Forum, redirection, convertir en page, poster un message. |

La colonne « articles de la même rubrique » de SPIP n'est plus affichée : le retour de la barre mène à la rubrique.

À savoir : passer un article en « Proposé » remet sa date à l'heure du changement. C'est le fonctionnement normal de SPIP, pas un effet du plugin.

## La coquille de l'espace privé

Toutes les autres pages de l'espace privé (accueil, listes d'articles, rubriques, documents, mots-clés, auteurs, configuration…) gardent leurs squelettes et leurs formulaires SPIP, mais sont rhabillées. Rien n'est réécrit côté serveur : les formulaires, l'AJAX et les droits restent ceux de SPIP.

- **`css/jetons.css`** : couleurs, polices et composants communs (icônes, toasts) partagés par la coquille, l'atelier et la fiche.
- **`css/coquille.css`**, en deux étages :
  - `html.rm-coq`, posé dans le `<head>` donc dès le premier affichage : les variables de couleur de SPIP 4 prennent le vert de la marque, en clair et en sombre. SPIP redéclare ces variables sur `body` (classe `spip-theme-colors`), elles sont donc reprises aussi à cet endroit. Sans JavaScript, seules les couleurs changent.
  - `body.rm-coquille`, posé par `js/coquille.js` : barre latérale, boîtes, listes, onglets en segments, boutons d'action en pastilles, champs, colonne gauche, mobile.
- **`js/coquille.js`** :
  - Lit les menus de SPIP (`#bando_haut`) et en fait une barre latérale. L'entrée « Contenus » regroupe articles, rubriques, documents, mots-clés, auteurs, pages, formulaires et sites. Les autres menus sont des groupes repliables ; leur état est gardé dans le navigateur. La barre se replie en icônes et devient un tiroir sur mobile.
  - Ajoute une palette de commandes (⌘K, Ctrl+K ou `/`) : aller à une page, créer, changer de thème, ouvrir ou modifier un article par son numéro, rechercher.
  - Transforme l'accueil en tableau de bord : salutation et tuiles de chiffres reprises de la boîte d'état de SPIP.
- **Pas de flash de l'ancien affichage** : `html.rm-prepare` masque la page jusqu'à ce que le module ait fini (`demarrer()` dans `js/commun.js`). Un délai de 2,5 s la réaffiche quoi qu'il arrive.
- **Thème** : clair, sombre ou automatique. Le choix est gardé dans `localStorage` (`nn-theme`), commun avec l'atelier et la fiche.
- **Les autres plugins** profitent des couleurs. Un écran qui garderait un blanc codé en dur se corrige dans `coquille.css`, section 2.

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

Une image collée dans l'éditeur n'est pas gardée. Une image glissée depuis l'ordinateur est confiée à Bigup, puis insérée à l'endroit du dépôt une fois envoyée.

## Images

- Dans l'atelier, les documents sont dans l'onglet Médias du panneau. Sans l'atelier, la colonne de gauche de SPIP reste en place, et son bouton « Insérer » (`barre_inserer`) insère le document dans l'éditeur, à l'endroit du curseur.
- Dans le texte, chaque document s'affiche avec sa vignette, son titre et son raccourci.
- Au survol du document : boutons Gauche / Centre / Droite et Retirer. Retirer ôte le document du texte, mais il reste joint à l'article.
- Vignettes : PHP fournit `window.rmDocuments` (documents de l'article et ceux que le texte appelle). Pour un document ajouté après l'ouverture de la page, la vignette est lue dans la colonne.

## Mots-clés en boutons

- Un groupe apparaît s'il est lié aux articles et ouvert au statut de l'auteur. Les restrictions par rubrique du plugin Motus sont respectées.
- Les groupes listés dans `_RM_GROUPES_MASQUES` sont exclus. Exemple : `define('_RM_GROUPES_MASQUES', '1,5,6');` dans `config/mes_options.php` (chez Notre Nation : le groupe technique « menunav » et deux groupes réservés à une version future du thème).
- Un groupe « un seul mot » se comporte comme un choix exclusif : poser un mot retire l'autre, côté serveur aussi.
- Un groupe de plus de 24 mots ne montre que ses mots posés, plus un champ de recherche insensible aux accents.
- **Sécurité** : chaque bouton porte une URL signée pour l'auteur connecté (`#URL_ACTION_AUTEUR`, contrôlée par `securiser_action`). L'action n'accepte que du POST et vérifie les mêmes droits que le formulaire natif : modifier l'article, `associermots`, `modifierliens` sur le mot. Une requête sans jeton valide est refusée (403).
- Le formulaire natif reste dans la page, replié : le lien « Gestion avancée » l'affiche, pour créer un mot par exemple. Il est rechargé s'il y a eu des clics entre-temps.

## Installation

1. Copier `plugins/redaction_moderne/` sur le site (le dossier `build/` est facultatif).
2. Activer le plugin : Configuration → Gestion des plugins.
3. Facultatif : définir `_RM_GROUPES_MASQUES` et `_RM_RUBRIQUES_PUB` (ids des secteurs de publicité, ex. `'11,17'`) dans `config/mes_options.php`.
4. Recommandé : installer et activer le plugin **oEmbed** (3.5 ou plus, plugins.spip.net) pour que les vidéos soient intégrées sur le site.
5. Champs du formulaire article, réglés dans Configuration → Contenu du site → Articles. Réglage conseillé : chapô, surtitre et sous-titre activés ; PS, lien hypertexte et descriptif désactivés si le thème ne les affiche pas. SPIP continue d'afficher un champ désactivé qui contient déjà du texte : rien n'est perdu.
6. Vider le cache.

## Adapter à votre site

| Quoi | Comment |
|---|---|
| Nom et domaine affichés (barre latérale, en-têtes, aperçus Google et partage) | repris de *Configuration › Identité du site* (`nom_site`, `adresse_site`) |
| Couleur de la marque | créer `squelettes/css/rm_marque.css` : il est chargé après `css/coquille.css` ; y redéfinir les variables `--spip-color-theme--*` avec **le même sélecteur** que le début de `css/coquille.css` (SPIP les redéclare sur `body.spip-theme-colors`) et `--at-vert` de `css/jetons.css` |
| Groupes de mots-clés non proposés en boutons | `define('_RM_GROUPES_MASQUES', '1,5');` dans `config/mes_options.php` |
| Rubriques de publicité cachées aux rédacteurs | `define('_RM_RUBRIQUES_PUB', '11,17');` (ids des secteurs) |
| Vitesse de lecture pour l'estimation du temps de lecture | `define('NN_MOTS_MINUTE', 230);` (230 mots/minute par défaut) |
| Préférence clair/sombre partagée avec le site public | clé `nn-theme` du `localStorage` (valeurs `clair` / `sombre`) |

## Reconstruire `js/vendor/tiptap.js`

Versions figées : TipTap 2.27.3, esbuild 0.25.12. La recette est dans `build/` (`package.json`, `package-lock.json`, `entree.js`) ; le bundle est écrit dans `js/vendor/tiptap.js`.

```bash
cd build && npm ci --ignore-scripts && npm run build
```

`build/node_modules/` n'est pas versionné.

Le bundle fait 318 Ko, 101 Ko compressé. Il n'est chargé que sur la page d'édition.

Licences : TipTap, ProseMirror et linkifyjs sont sous licence MIT.

## Pas fait, volontairement

- **Pas de `pre_propre` / `post_propre`** : le texte reste en raccourcis, donc SPIP n'a rien à protéger.
- **Pas de retrait de champs par expression régulière** dans `editer_contenu_objet` : c'est la configuration native de SPIP qui masque les champs.
- **Pas de téléversement maison** : un fichier déposé dans le texte passe par Bigup, avec ses contrôles (taille, type, droits).
- **Pas d'enregistrement automatique en base** : la copie automatique reste dans le navigateur. Enregistrer un article publié le modifie en ligne ; c'est donc une décision de la rédaction, pas un effet de bord.

## Licence

GNU GPL v3 (voir `LICENSE`). Polices Literata et Bricolage Grotesque : SIL Open Font License (`fonts/OFL-*.txt`). TipTap, ProseMirror et linkifyjs : MIT.
