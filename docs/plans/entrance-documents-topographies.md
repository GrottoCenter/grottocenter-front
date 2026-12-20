# Documents d’une cavité et consultation des topographies

Proposition du 18 décembre 2026 pour les fiches d’entrée, de massif et de réseau de Grottocenter.
Le périmètre couvre la consultation sur ordinateur et mobile, depuis la
préparation d’une sortie jusqu’à la lecture sur le terrain. Aucune modification
de l’API n’est nécessaire pour les lots 1 à 4.

## 1. Décision de conception

**Une notice décrit un document. Une vue ouvre un fichier entier.**
Une topographie peut réunir plan, coupe et détails sur le même PNG. L’utilisateur
doit pouvoir ouvrir ce PNG d’un geste, zoomer sur un passage, puis retrouver
l’ensemble du dessin sans perdre la légende.

- Un fichier unique donne un seul aperçu et une seule action d’ouverture.
  Aucun découpage, aucune supposition sur la disposition du dessin.
- Plusieurs fichiers donnent plusieurs aperçus sous un même titre. Reprendre le
  nom de fichier lisible, puis « Fichier 1 », « Fichier 2 » si le nom manque ou
  ne distingue pas les fichiers. Conserver l’ordre reçu. Les libellés « Plan »
  et « Coupe » de la première maquette sont abandonnés comme commandes fixes.
- Plusieurs documents conservent leurs titres, auteurs et dates. Ne jamais
  présumer que le plus récent est complet ou remplace les autres.
- Une seule page, sans sous-onglets. Ouvrir la visionneuse uniquement à la
  demande. Les aperçus laissent défiler la page au doigt.
- Aucun point interactif en V1. La lecture de la topo fonctionne sans données
  complémentaires, sans authentification supplémentaire et sans fond de carte.

## 2. Contrat vérifié et conséquences

Le plan s’appuie sur la [spécification OpenAPI v1 – 24.0.0](https://api.grottocenter.org/api/v1/swagger.yaml),
les [formats acceptés](https://api.grottocenter.org/api/v1/file-formats),
la [PR #1540](https://github.com/GrottoCenter/grottocenter-front/pull/1540)
et [son code à la révision 80edd72d7](https://github.com/GrottoCenter/grottocenter-front/tree/80edd72d778d96dd1b19b53ef5201e59dddb9ee3/packages/web-app/src/components/common/Maps).
Le front examiné est à la révision `aebd6a2c7`. La PR est un brouillon distinct.

| Source                                                           | Données utilisables                                                                                                                                                            | Conséquence                                                                                                                                                        |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /entrances/{id}`                                            | `documents` et `caveDocuments`, tableaux de `CitationDocument`                                                                                                                 | Construire toute la liste initiale à partir de cette réponse.                                                                                                      |
| `CitationDocument`                                               | Identifiant, type, titre, description, dates, auteurs, organismes, éditeur, revue et numéro via `parent`, pages, ancien BBS, identifiant externe, état de validation, fichiers | Afficher les références et les actions connues sans requête par ligne. Des champs peuvent manquer.                                                                 |
| `File`                                                           | `id`, `fileName`, `completePath`, `isValidated`, `isPanorama`, `pdfPageOffset`, `thumbnails` facultatives                                                                      | Le rôle, les zones du dessin, les dimensions, le poids et l’échelle ne sont pas fournis. Déterminer le lecteur selon le format et les dimensions après chargement. |
| `GET /documents/{id}`                                            | Détail et `ParentDocument` avec fichiers, URL et décalage PDF du numéro                                                                                                        | Vérifier le numéro à la demande. Le `CitationParent` intégré à l’entrée ne contient pas ces ressources.                                                            |
| `PUT` et `DELETE /entrances/{entranceId}/documents/{documentId}` | Lien entre l’entrée et la notice                                                                                                                                               | Conserver les mutations existantes et leur invalidation. Elles ne s’appliquent pas aux liens portés par la cavité.                                                 |

### Provenance et droits

Le composant `Entry` utilise aujourd’hui uniquement `entrance.documents`.
Créer une sélection en lecture seule qui conserve la provenance de chaque
notice. Ajouter `caveDocuments ?? []` quand l’API le fournit. L’API réserve
cette liste aux cavités à une seule entrée active et exclut déjà les doublons.
Dédupliquer par identifiant par précaution, en donnant priorité au lien direct.

- Compter les **documents distincts** dans le badge de l’onglet, y compris
  quand seuls des documents de la cavité existent. Utiliser cette même
  sélection pour l’état vide, les sections, l’image à la une et la liste
  proposée par l’export PDF de l’entrée.
- Identifier les notices héritées par « Lié à la cavité ». Ne proposer aucune
  dissociation de l’entrée pour celles-ci. Préserver les données brutes dans
  le cache, les formulaires d’édition, le choix de l’image à la une et les
  mutations. Ne jamais transformer un lien hérité en lien direct implicitement.
- Pour une entrée de réseau, conserver le périmètre de l’entrée et le lien
  existant vers le réseau. Ne pas agréger les documents de ses autres entrées.
- Respecter les restrictions de visibilité et les badges de modération actuels.
  Ne pas promouvoir une version en attente ni exposer un fichier explicitement
  non validé. Préserver les cas de réponse ancienne sans statut. En aperçu ou
  sur une entrée supprimée, rester en lecture seule.

### Cas réels à reproduire avec des données de test stables

| Fiche API                                                                  | Observation vérifiée                                                                                                                                                                                                                                                                                                                                 | Résultat attendu                                                                                                           |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [Sarrasins, 25924](https://api.grottocenter.org/api/v1/entrances/25924)    | 4 notices. Le dessin 233972 contient 2 PNG. Les mots « Coupe » et « Plan » apparaissent dans leurs noms. Les 2 schémas de la Combe de Fer sont classés `Image`.                                                                                                                                                                                      | Badge 4, une topo à deux fichiers et cinq images. Les schémas gardent leur titre et restent consultables en entier.        |
| [Fromagère, 26003](https://api.grottocenter.org/api/v1/entrances/26003)    | Une image et deux articles.                                                                                                                                                                                                                                                                                                                          | Aucun espace réservé à la topo. Une photo et deux lignes de lecture.                                                       |
| [Trou d’Ira, 104](https://api.grottocenter.org/api/v1/entrances/104)       | Deux photos et trois articles sans PDF direct dans la liste. Les détails de [114160](https://api.grottocenter.org/api/v1/documents/114160), [142891](https://api.grottocenter.org/api/v1/documents/142891) et [175326](https://api.grottocenter.org/api/v1/documents/175326) donnent tous une URL PDF du numéro. Le deuxième a aussi un PDF hébergé. | Trois lignes datées de 2017, 2001 et 1989. Résoudre le PDF du numéro au clic, sans annoncer que le texte est indisponible. |
| [Tham Jia Noy, 73473](https://api.grottocenter.org/api/v1/entrances/73473) | Une topographie en PDF sans miniature.                                                                                                                                                                                                                                                                                                               | Accès direct au PDF et à l’original, sans fausse vignette ni passage par Leaflet.                                          |
| Cas construit à partir de l’usage décrit                                   | Un seul PNG avec plan et coupe, nommé `scan.png`.                                                                                                                                                                                                                                                                                                    | Un aperçu entier, un bouton d’ouverture, une seule position mémorisée. Aucun sélecteur de vue.                             |

## 3. Organisation de l’onglet

Conserver l’URL `?tab=documents`, l’ancre, le titre de section et le lien vers
chaque fiche documentaire. Supprimer le sous-titre « Liste des documents » et
la répétition des références sous la grille. Une notice appartient à une seule
section principale, même si ses pièces jointes sont de formats différents.

| Ordre                        | Critère sur `DocumentTypes`                                                            | Présentation                                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Topographies              | `TOPOGRAPHIC_DRAWING`                                                                  | Titre, année, auteurs, aperçu intégral de chaque fichier, ouverture et téléchargement.                                                       |
| 2. Images et vidéos          | `IMAGE`, `STILL_IMAGE`, `MOVING_IMAGE`                                                 | Galerie par fichier, légende issue du document, lecture vidéo, panoramas et accès à la notice. Le terme « Images » couvre aussi les schémas. |
| 3. Articles et bibliographie | `ARTICLE`, `REPORT`, `BOOK`, `ISSUE`, `COLLECTION`, `TEXT`                             | Une ligne par notice, résumé dépliable, accès au texte et copie de la référence quand possible.                                              |
| 4. Autres documents          | Tous les autres types, dont `MAP`, `TOPOGRAPHIC_DATA`, sons, modèles et types inconnus | Liste compacte avec type, titre, description et fichiers. Conserver les aperçus spécialisés existants.                                       |

Aucun classement automatique par mots-clés, extension, orientation ou nombre
de fichiers. Un PDF d’article reste avec l’article. Un fichier de données
topographiques reste accessible même si aucun lecteur ne le comprend.
Une notice sans fichier conserve son titre, son état, sa description et ses
liens. Si une topo sans fichier précède une topo consultable, rendre la seconde
visible dès le premier affichage. Si l’ensemble est vide, conserver le message
et les actions autorisées. Un dessin classé « Image » reste dans la galerie.
La visionneuse Leaflet est réservée aux dessins topographiques.

### Composition proposée

**Ordinateur.** Quand l’espace permet deux zones lisibles, réserver environ
60 % à la topographie et 40 % à la galerie. Une planche unique utilise la
largeur de sa zone. Afficher les lectures sur toute la largeur en dessous.
Si une zone manque, laisser l’autre prendre la place disponible en limitant la
taille des vignettes. Avec une photo et plusieurs articles sans topo, placer
la photo à côté de la liste de lecture si la largeur le permet.

**Mobile.** Topographies en premier, puis galerie sur deux colonnes et
bibliographie en une colonne. Une seule planche occupe la largeur. Pour
plusieurs fichiers, proposer une grille à deux colonnes si chaque cible reste
lisible, sinon une liste. Afficher les titres longs sur plusieurs lignes.
Ne jamais recadrer les dessins. Prévoir un raccourci « Topographies » quand
la section a quitté l’écran, intégré à l’en-tête existant. Une seule ressource
ouvrable permet un accès direct, plusieurs ramènent au choix des fichiers.

**Volumes importants.** Regrouper avant de limiter les résultats. Garder la
première topo ouvrable visible, proposer « Voir les autres topographies » au-delà
de deux notices, montrer initialement dix médias et dix lectures. « Afficher
plus » apparaît dès le onzième média. La navigation dans la visionneuse
couvre la série complète dès la première ouverture.
Les limites d’écran ne doivent jamais tronquer l’impression ou l’export.

**Tri et gestion.** Ordre des sections fixe. Trier les topographies et lectures
par publication décroissante, dates absentes en dernier, puis titre localisé.
Conserver les tris pertinents par titre, publication et ajout dans les sections
à plusieurs notices. Dans l’en-tête, « Associer » ouvre la recherche sur les
entrées, massifs et réseaux. Sur les entrées, « Nouveau » ouvre le formulaire
avec l’entrée préremplie. Sur mobile, ces boutons affichent leurs icônes.
Déplacer « Dissocier de cette entrée » dans le menu de la notice, une fois
par document, avec confirmation, droits de modération et blocage hors
connexion identiques à l’existant.

## 4. Visionneuse de topographies

### Ouverture et formats

La miniature ouvre directement la ressource choisie. Le titre reste un lien
vers la fiche. Pour chaque topo, conserver la possibilité de récupérer
l’original, y compris si le lecteur échoue.

| Fichier ou ressource                                             | Traitement                                                                                                                                                          |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JPEG, PNG, WebP, GIF, BMP reconnus par `isImageFile`             | `ImageOverlay` sur `CRS.Simple`. Charger l’original à l’ouverture, déterminer ses dimensions naturelles, afficher l’ensemble avec `fitBounds`.                      |
| SVG                                                              | Afficher le fichier entier dans une couche image Leaflet. Le navigateur interprète le dessin vectoriel et son `viewBox`.                                            |
| PDF hébergé ou lien PDF explicite                                | Ouvrir le lecteur PDF existant ou le lien direct selon sa capacité, avec solution de repli dans le navigateur. Garder les pages d’un PDF multipage dans ce lecteur. |
| Autres formats, dont TIFF, EPS, XCF, archives et données de levé | Nom décodé, format et lien vers l’original. Aucune conversion supposée.                                                                                             |
| Fichier absent, illisible ou non pris en charge                  | Conserver la notice. Selon le cas, proposer « Réessayer », « Ouvrir l’original » ou « Voir la fiche ».                                                              |

Utiliser les miniatures disponibles pour l’aperçu, en mode `contain`. En leur
absence, éviter le téléchargement simultané des originaux. Afficher un
emplacement nommé et ouvrable. Pour une topo en plusieurs fichiers, placer
le téléchargement sur chaque fichier. Un seul bouton « Télécharger la topo »
est approprié si une seule ressource est disponible. Ne pas suggérer un ZIP.
Réutiliser `downloadFile` et son repli vers l’original. Si le navigateur ouvre
un nouvel onglet, ne pas annoncer un téléchargement réussi.

### Comportement commun

- Ouvrir un lecteur occupant l’écran utile, sans barre de navigation qui
  recouvre la carte. Réutiliser la coquille de visualisation des médias.
  Conserver le haut pour titre, informations, original et fermeture. Garder
  les actions courantes à portée du pouce, avec cibles d’au moins 44 px.
- Autoriser glissement, pincement, double appui localisé, molette, clavier,
  zoom avant et arrière, « Tout afficher ». Borner le déplacement pour ne
  jamais perdre le dessin. Ajuster les niveaux de zoom aux dimensions du
  fichier et du conteneur, avec accès à la résolution native du raster.
- Afficher « Précédent », « Suivant » et « 2 sur 3 » uniquement pour plusieurs
  fichiers Leaflet d’une même notice. Pour changer de document ou ouvrir un
  PDF associé, proposer « Tous les fichiers » avec titre, année et format.
  Ne jamais passer d’un dessin à la galerie photo par inadvertance.
- Conserver le centre et le zoom **par fichier**, en mémoire pendant la
  consultation de la fiche. Utiliser l’identité entrée, document, fichier et
  version de l’original disponible. Restaurer après changement de fichier ou
  réouverture, réajuster après rotation du téléphone. « Tout afficher » ne
  réinitialise que la vue active. Une ressource remplacée repart cadrée.
- À la fermeture par bouton, Échap ou retour mobile, restituer emplacement,
  défilement et focus. Ne pas intercepter le défilement de la fiche derrière
  une miniature. Éviter les gestes de changement de fichier pendant le déplacement.
- Dans un second temps, tester une vue d’ensemble réduite avec rectangle de
  la zone visible et une rotation manuelle réinitialisable. La masquer si elle
  occulte le dessin. Aucune indication de nord ou de distance sans calage.

### Réemploi de la PR #1540 et extension future

Isoler le conteneur Leaflet, le cadrage, les commandes, la gestion du
redimensionnement et les couches de dessin. Réutiliser ces éléments depuis
la fiche d’entrée et, pour les mêmes fichiers, depuis la fiche document.
Charger le lecteur à la demande. Garder `FlatImagePreview`,
la vidéo et le panorama pour la galerie ordinaire.

Le lecteur reprend les coordonnées et le cadrage Leaflet de la PR. Il affiche
les SVG comme des images, ce qui laisse le traitement du fichier au navigateur
et préserve l’isolation du fichier vis-à-vis de l’application. Les performances
du rendu par tuiles restent à comparer sur les dessins les plus complexes.
Une image matricielle reste entièrement décodée en mémoire, même avec Leaflet.
Tester les gros scans sur appareil réel et préserver l’accès à l’original.

**Aucun point en V1**, y compris sur un SVG qui en permettrait l’usage.
Aucun marqueur, contrôle de visibilité, formulaire, menu contextuel,
`useMockPoints`, écriture locale de points ou appel à `/points` et
`/documents/{id}/points`. Ne pas importer la page de démonstration ni son
fichier d’exemple dans l’application.

Préserver la séparation entre le dessin et les éventuelles couches superposées.
Le composant de rendu connaît le document, le fichier, le repère natif et la
conversion entre ce repère et Leaflet. Tester l’aller-retour des coordonnées,
y compris l’inversion verticale. Une future couche pourra utiliser ce contrat.

**Différence avec la PR.** L’API actuelle possède déjà
`GET /documents/{id}/points`. Ses positions sont exprimées en unités du
`viewBox` SVG, tandis que le prototype emploie trois points de contrôle et un
repère affine local. Ne pas reprendre cette convention comme prérequis. Une
future étude devra vérifier à quel fichier s’applique une position lorsqu’une
notice en possède plusieurs. Aucune extrapolation aux PNG ou aux PDF.

## 5. Galerie, bibliographie et usage hors connexion

**Galerie.** Réutiliser `MediaThumbnail`, `MediaLightbox` et les utilitaires
de `mediaUtils`. Rassembler uniquement les médias des types `IMAGE`,
`STILL_IMAGE` et `MOVING_IMAGE` dans une grille de vignettes sans titres
ni menus. Conserver les illustrations d’articles avec leur notice.
La galerie utilise toute la largeur quand elle est seule. Dans la visionneuse,
l’icône du type précède le titre cliquable de la notice. La description
apparaît en dessous en plus petit. Le téléchargement conserve le nom du fichier.
Conserver les commandes de lecture, les panoramas, les descriptions, l’accès
à la fiche et les pièces jointes non visuelles. Utiliser les mêmes identifiants
pour les miniatures et la navigation. L’image à la une ouvre le bon fichier,
même si c’est une topo ou une image hors de la première sélection.

**Bibliographie.** Présenter une fois chaque titre, les auteurs, l’année,
la revue, le numéro et les pages quand ils existent. Déplier le résumé sur
demande et garder les liens actifs. Partager la résolution des métadonnées avec
`documentReference.js`, y compris les replis BBS. Pour un article, employer
la date du numéro avant celle de l’article, à la fois pour l’affichage et le tri.
Au Trou d’Ira, le numéro est daté de 2001 et la notice 114160 de 2002.

Proposer « Copier la référence » et « Copier la bibliographie » pour les
références que `formatDocumentReference` sait produire. Un rapport sans citation
formatée reste lisible. Distinguer une liste de références partielle, prévoir
une copie manuelle si le presse-papiers échoue. Préserver la version imprimée.

**Accès au texte.** Appliquer les règles suivantes sans requête systématique
sur chaque résultat.

1. Proposer le PDF joint ou les fichiers disponibles. Reconnaître une URL PDF
   explicite avec `findDocumentPdfUrl`. Pour une autre URL HTTP(S) déclarée,
   afficher « Consulter le lien ». Ne pas extraire de lien depuis le résumé.
2. Pour un article avec parent sans PDF direct, proposer « Chercher dans le
   numéro ». Au premier clic, utiliser `documentQueryOptions(id)` et son cache.
   Réutiliser la résolution des pages de `DocumentDetails` avec `withPdfPage`,
   le PDF hébergé du parent en priorité puis son URL, et le seul décalage
   correspondant à la source choisie. Sans page fiable, ouvrir le numéro.
3. En cas d’absence confirmée, laisser la référence et « Voir la fiche ».
   Distinguer absence, échec réseau et consultation hors connexion. Aucun
   message « Référence uniquement » déduit d’un tableau `files` vide.

**Terrain.** En V1, rendre explicites le téléchargement de l’original et
l’export PDF existant pour préparer la sortie. Conserver les formats réellement
acceptés par `getPdfAttachments`. Ne pas promettre l’intégration des SVG dans
le PDF. Le cache actuel des images complètes est limité à 50 entrées et une
miniature en cache ne garantit pas la disponibilité de l’original.

Le bouton « Télécharger » reprend l’action déjà utilisée pour les photos.
L’appareil peut ouvrir le fichier téléchargé dans son lecteur pendant la sortie.

## 6. Découpage de réalisation

Chaque lot doit rester utilisable séparément. Les lots 2 et 3 peuvent avancer
en parallèle après le premier. Le lot 4 réutilise la base Leaflet du lot 3.

| Lot                        | Travaux et fichiers à examiner dans `packages/web-app/src`                                                                                                                                                                                      | Critère de sortie                                                                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Sélection et classement | Sélection pure à côté de `components/appli/Entry/Documents`, consommation dans `Entry/index.jsx`, `components/appli/PdfExport` et `pdf/entrance/model.js`. Réutiliser `documentTypeHelpers`, `documentSort`, `documentReference`, `imageUtils`. | Toutes les notices visibles sont comptées une fois, provenance conservée, aucun changement des données d’édition, aucun appel de détail au chargement de l’onglet. |
| 2. Onglet de consultation  | Composer les sections dans `appli/EntityDocuments`. Réutiliser les sous-composants de `common/DocumentsList`, les actions et mutations existantes. Extraire les règles de lecture partagées avec `pages/DocumentDetails`.                             | Les trois captures sont couvertes, y compris sans topo. La galerie et les références fonctionnent. Conserver l’ouverture classique des images jusqu’au lot 3.      |
| 3. Visionneuse raster      | Extraire les éléments communs de la PR #1540 dans `common/Maps`, ajouter le rendu raster et le raccorder au lecteur plein écran, aux aperçus et aux fiches document. Réutiliser `PdfPreview` séparément.                                        | Un appui ouvre le bon fichier, la navigation et la reprise de vue fonctionnent sur mobile et PC. Les PDF et les formats non reconnus restent accessibles.          |
| 4. SVG                     | Ouvrir les SVG dans le même lecteur, avec le rendu image natif du navigateur. Vérifier les fichiers distants et l’échec du rendu.                                                                                                               | SVG lisible sans balises spéciales, sans point, sans proxy local et avec accès à l’original en cas d’échec.                                                        |
| 5. Confort de navigation   | Tester la vue d’ensemble et la rotation sur de grands réseaux.                                                                                                                                                                                  | Garder les commandes qui facilitent réellement le repérage sur petit écran.                                                                                        |

Ne pas remplacer globalement la grille de `DocumentsList` utilisée ailleurs.
Prévoir les textes React Intl dans toutes les langues, les PropTypes et les
stories des composants communs. Respecter les niveaux de titres du projet.
Garder les commandes accessibles au clavier, les libellés lisibles sans
survol et les confirmations existantes. Vérifier les langues longues et RTL.

## 7. Recette avant livraison

- [ ] **Vitest** — tester les cinq exemples de la section 2, une notice
      héritée seule, un doublon direct/hérité, un réseau, une fiche vide et un
      ancien cache sans `caveDocuments`. Vérifier modération, fichiers manquants,
      types inconnus, pièces mixtes et dates partielles.
- [ ] **Vitest** — tester le tri et les citations avec une date de parent
      différente, la résolution PDF hébergé/externe et les décalages de page.
      Vérifier la clé de reprise par fichier et les transformations du dessin.
- [ ] **Cypress** — adapter `entrance-document-sort.cy.js` au tri local,
      couvrir l’image à la une, le changement de fichier après tri, les médias
      hors sélection, le PDF parent, l’export et les liens directs/hérités.
      Réutiliser les scénarios vidéo, panorama, modération et association.
- [ ] **Cypress** — ouvrir un PNG combiné depuis l’onglet, zoomer, revenir à
      l’ensemble, fermer puis rouvrir. Tester deux fichiers, deux notices, un SVG
      sans balises de contrôle et un échec distant. Vérifier l’absence de requête
      de points, de fond de carte et de chargement en série des fiches de détail.
- [ ] **Appareils** — contrôler à 320, 390, 768 et 1 440 px, puis sur Android
      et iOS, portrait et paysage. Tester zoom au doigt, déplacement, changement
      d’orientation, retour système, focus, clavier, gros scans et réseau lent.
- [ ] **Essai d’usage** — depuis l’onglet, ouvrir la topo en un appui,
      retrouver un passage après avoir consulté une autre planche, localiser une
      photo d’accès puis ouvrir un article à la bonne page. Vérifier les fichiers
      téléchargés hors connexion dans le lecteur de l’appareil.
- [ ] **Non-régression** — vérifier les fiches de réseau, massif, organisation,
      personne et collection, la page document, l’impression et l’export PDF.
      Lancer les tests ciblés, le contrôle des traductions et ESLint sur les
      fichiers modifiés, puis la suite requise avant chaque PR.

Ce document décrit les travaux à venir. Les cases ci-dessus correspondent aux
validations de la future implémentation.
