# Plan — marqueurs personnels locaux (#1699)

## Objectif

Permettre aux utilisateurs connectés de placer des épingles orange sur la carte
générale pour préparer leurs prospections, sans enregistrer ces points dans le
backend. Leur libellé traduit est toujours « Marqueur personnel », non modifiable.

## Contexte du dépôt

- `packages/web-app/src/components/common/Maps/MapClusters/index.jsx` porte le
  menu contextuel et les couches de la carte générale.
- `pages/EntityCreation/AddEntrance.jsx` préremplit déjà les coordonnées depuis
  les paramètres `lat` et `lng`.
- `components/appli/EntitiesForm/Entrance/index.jsx` utilise les mutations
  `useCreateEntrance` et `useCreateCaveAndEntrance` pour créer une entrée.
- Le composant partagé `ConfirmationDialog` fournit la confirmation responsive.
  La carte générale n'active pas le plein écran natif Leaflet.

Tous les chemins ci-dessus sont relatifs à `packages/web-app/src/`.

## Périmètre

Inclus : placement, affichage permanent quel que soit le zoom, suppression,
conversion en entrée, persistance locale par compte, actions locales hors ligne,
accessibilité clavier et tactile, traductions et tests ciblés.

Exclus : renommage, description, masquage, transfert entre appareils,
synchronisation et modification du backend.

## Implémentation

1. Créer un stockage `localStorage` dédié, versionné et séparé par compte et
   preview. Conserver uniquement des identifiants stables et les coordonnées,
   sans libellé traduit dans les données. Lire les dernières données avant
   chaque modification et notifier les autres consommateurs et onglets.
   Signaler les échecs de persistance au lieu de simuler une sauvegarde.
2. Ajouter une couche indépendante des entrées publiques et de leurs filtres.
   Utiliser une épingle orange distincte de la balise rouge, sans activer le GPS.
   Proposer les actions au clic, au clavier et au menu contextuel. Réutiliser les
   confirmations existantes.
3. Réserver placement et affichage à la session connectée. Les points restent
   stockés à la déconnexion, mais ne sont plus visibles. Un autre compte ne
   retrouve pas les points du précédent.
4. Ouvrir le formulaire normal avec les coordonnées et l'identifiant du marqueur
   source. Garder cet identifiant hors des payloads API. Supprimer le marqueur
   après succès de la création effective de l'entrée, dans les deux parcours.
   Ne pas le supprimer à l'ouverture, à l'annulation, sur erreur ou après la
   seule création de la cave. Préserver les invalidations existantes.
5. Traduire tous les nouveaux libellés et corriger « Placer une balise ici »
   en « Placer la balise ici » en français.

## Validation

- Vitest : stockage invalide, persistance, échec d'écriture, isolation des
  comptes, synchronisation des consommateurs et conversion dans les deux
  parcours, y compris un échec de création de l'entrée.
- Cypress : placement desktop/mobile, rechargement, suppression, accès anonyme,
  séparation des comptes, préremplissage et conservation sur annulation/erreur.
- Commandes : `yarn test` avec les fichiers concernés ; `yarn exec eslint` sur
  les fichiers modifiés ; `yarn workspace @grotto-front/web-app exec cypress run
  --spec cypress/e2e/personal-markers.cy.js,cypress/e2e/map-authorization.cy.js
  --browser electron --config video=false` avec l'application démarrée.
- Vérification de l'épingle et des menus desktop/mobile, ainsi que des actions
  locales hors ligne.

## Critères d'acceptation

- [x] Aucun appel API pour placer ou supprimer un marqueur personnel.
- [x] Épingles orange visibles indépendamment du zoom pour leur compte connecté.
- [x] Persistance après navigation et rechargement.
- [x] Aucun marqueur perdu lors d'une conversion annulée ou échouée.
- [x] Suppression après création réussie de l'entrée, avec ou sans nouvelle cave.
- [x] Les créations ordinaires et les couches publiques restent inchangées.

## Résultats

- Vitest ciblé : 36 tests réussis dans les quatre fichiers de stockage,
  mutations, page de création et validation du formulaire existant.
- Cypress avec la commande ci-dessus : 10 tests réussis, dont les parcours
  desktop/mobile, hors ligne, clavier, isolation des comptes et conversion.
  La couleur orange, la visibilité et les dimensions des actions sont vérifiées
  dans le navigateur ; deux captures sont produites. Ces captures n'ont pas pu
  être inspectées visuellement dans cet environnement.
- ESLint sur tous les fichiers modifiés : réussi, sans avertissement.
- `yarn build` : réussi.
- `yarn translations:sync-with-en --check` et `git diff --check` : réussis.

Les dépendances système manquantes de Cypress ont été extraites dans le dossier
de session pour la vérification, sans installation globale sur la machine.

## Risques et évolution

Le stockage est lié à l'origine du site et au profil du navigateur, non au device
entier. Il peut être effacé par le navigateur ou l'utilisateur ; ce n'est pas une
sauvegarde serveur. La séparation par compte n'est pas une protection contre une
personne ayant accès aux données du navigateur.

Les identifiants stables et le format versionné préparent une future sauvegarde
dans le compte. Cette évolution devra définir la migration, la fusion et les
conflits ; aucune synchronisation n'est mise en place en V1.

## Questions ouvertes

Aucune pour cette V1. La sauvegarde dans le compte relève d'une évolution future.
