import { withBase } from '@/utils/publicUrl';
import { DocumentTypes } from '@/utils/documentTypeHelpers';

// Read the original SVG as an image. All annotations below are fictional.
// Coordinates use the 2560 × 1607 viewBox of document #235646.
export const sheet = {
  title: 'Système de la Doria',
  documentId: 235646,
  file: {
    id: 16117,
    fileName: 'systeme-doria.svg',
    completePath:
      'https://grottocenter.blob.core.windows.net/documents/8769725164648455-systeme-doria.svg',
    isValidated: true
  }
};

const cave = { id: 1, name: 'Système de la Doria' };
const stations = [
  [
    'Galerie Toubib or not Toubib',
    116,
    188,
    'Coude de la galerie avant le passage bas.'
  ],
  [
    'Méandre de la branche est',
    2378,
    622,
    'Le méandre se resserre après le deuxième virage.'
  ],
  ['Creux des Psylos', 482, 615, 'Petit ressaut au pied de la verticale.'],
  ['Creux Perrin', 1845, 335, 'Carrefour des départs sous le porche.'],
  [
    'Torrent du Larcoutier',
    818,
    1007,
    'Arrivée du torrent dans la partie basse.'
  ],
  ['Les Grandes Salles', 876, 564, 'Grande dalle au milieu de la salle.'],
  ['Le Chiricahua', 1674, 828, 'Galerie fossile au-dessus de la rivière.'],
  ['Les Creeks', 1090, 445, 'Confluence sous la petite arche.'],
  ['Le Papagos', 1442, 546, 'Départ en hauteur et ressauts successifs.'],
  [
    'Collecteur aval',
    2290,
    1114,
    'Dernière grande salle avant le coude du collecteur.'
  ]
];

// [point, publication date, title, summary, optional illustrative photo]
const samples = [
  [
    3,
    '2026-04-04',
    'CR · Au pied du ressaut',
    'Deux départs ont été dessinés sur le croquis de la sortie.'
  ],
  [
    4,
    '2025-11',
    'Les draperies du carrefour',
    'Détail des concrétions.',
    'draperie.jpg'
  ],
  [
    5,
    '2024',
    'CR · Retour au torrent',
    'Un petit affluent rejoint le torrent en rive gauche.'
  ],
  [
    6,
    '2026-05-09',
    'CR · Traversée des Grandes Salles',
    'Le croquis de la salle a été complété depuis le sommet du bloc central.'
  ],
  [
    6,
    '2026-05-09',
    'Les gours de la salle',
    'Gours près de la dalle.',
    'gours.jpg'
  ],
  [
    7,
    '2025-12-14',
    'CR · La galerie fossile',
    'Une étroiture débouche sur une petite salle sèche.'
  ],
  [
    7,
    '2026-01-18',
    'CR · Retour au Chiricahua',
    'Le courant d’air vient du plafond de la salle.'
  ],
  [
    8,
    '2025-06-22',
    'CR · La confluence',
    'Deux filets d’eau se rejoignent sous une arche basse.'
  ],
  [
    8,
    '2025-09-06',
    'Les gours à l’étiage',
    'Vue prise depuis l’arche.',
    'gours.jpg'
  ],
  [
    8,
    '2026-03',
    'CR · Visite de printemps',
    'La vasque occupe toute la largeur de la galerie.'
  ],
  [
    9,
    '2025-02-16',
    'CR · Premier repérage',
    'Une lucarne est visible depuis le bas du ressaut.'
  ],
  [
    9,
    '2025-03-08',
    'CR · Escalade du ressaut',
    'Le palier rejoint une galerie parallèle.'
  ],
  [
    9,
    '2025-03-08',
    'Draperies du palier',
    'Paroi près de la lucarne.',
    'draperie.jpg'
  ],
  [
    9,
    '2026-06-21',
    'CR · Jonction des deux départs',
    'Les deux branches communiquent par un court boyau.'
  ],
  [
    10,
    '2026-09-05',
    'CR · Au-delà du coude',
    'Une galerie s’ouvre derrière le dernier bloc. Le relevé s’arrête au pied d’une cheminée.'
  ],
  [
    10,
    '2026-09-05',
    'Gours du collecteur',
    'Au bord de la rivière.',
    'gours.jpg'
  ],
  [
    10,
    '2026-07-12',
    'CR · Relevé du collecteur',
    'Nous avons raccordé les deux séries de visées.'
  ],
  [
    10,
    '2026-05-24',
    'CR · La laisse de crue',
    'Une ligne de brindilles marque le haut de la berge.'
  ],
  [
    10,
    '2026-02-15',
    'CR · La cheminée',
    'Le sommet est masqué par un surplomb.'
  ],
  [
    10,
    '2025-11-09',
    'Rideau de calcite',
    'Concrétions du méandre.',
    'draperie.jpg'
  ],
  [
    10,
    '2025-10-19',
    'CR · Le méandre supérieur',
    'Le passage rejoint la rivière après un virage serré.'
  ],
  [
    10,
    '2025-07',
    'CR · La galerie basse',
    'La galerie se poursuit en rive droite.'
  ],
  [
    10,
    '2024',
    'CR · Visite du terminus',
    'Un croquis situe le départ sur la paroi ouest.'
  ],
  [
    10,
    '2023',
    'CR · Première reconnaissance',
    'Arrêt de la sortie au niveau du grand coude.'
  ],
  [
    null,
    '2026-06-14',
    'Doria · Carnet de prospection',
    'Croquis du dernier départ.'
  ],
  [
    null,
    '2026-06-14',
    'Doria · Photo de la galerie',
    'Vue depuis la galerie.',
    'gours.jpg'
  ]
];

const normalize = value =>
  value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

const pageOf = (items, { page, size }) =>
  items.slice((page - 1) * size, page * size);

export const createDemo = () => {
  const association = { ...cave, type: 'network' };
  const points = stations.map(([label, x, y, description], index) => ({
    id: index + 1,
    label,
    description,
    underground: true,
    association,
    position: { u: x / 2560, v: y / 1607 }
  }));
  // A candidate for the association dialog, not a marker on the initial sheet.
  points.push({
    id: 11,
    label: 'Galerie du Shunt',
    underground: true,
    association
  });
  const documents = [];
  const addDocument = (pointId, datePublication, title, description, photo) => {
    const id = documents.length + 1;
    documents.push({
      id,
      title,
      description,
      pointId,
      datePublication,
      type: photo ? DocumentTypes.IMAGE : DocumentTypes.REPORT,
      files: photo
        ? [
            {
              id,
              fileName: photo,
              isValidated: true,
              completePath: new URL(
                withBase(`/images/caves/${photo}`),
                window.location.origin
              ).href
            }
          ]
        : []
    });
  };
  samples.forEach(args => addDocument(...args));
  const linked = id => documents.filter(doc => doc.pointId === id);
  const countDocuments = id => linked(id).length;
  const point = id => {
    const item = points.find(candidate => candidate.id === id);
    return item && { ...item, documents: linked(id) };
  };
  const document = id => documents.find(item => item.id === id);
  const update = (id, fields) => {
    const index = points.findIndex(item => item.id === id);
    points[index] = { ...points[index], ...fields };
    return points[index];
  };
  const setLink = (id, pointId) => {
    const index = documents.findIndex(item => item.id === id);
    documents[index] = { ...documents[index], pointId };
  };
  return {
    addDocument,
    point,
    document,
    drawing: () => ({
      associations: [association],
      points: points
        .filter(item => item.position)
        .map(item => ({
          pointId: item.id,
          label: item.label,
          association,
          ...item.position,
          documentCount: countDocuments(item.id)
        }))
    }),
    list: criteria => {
      const query = normalize(criteria.query ?? '');
      const matches = points
        .filter(item => normalize(item.label).includes(query))
        .sort(
          (a, b) => Number(Boolean(a.position)) - Number(Boolean(b.position))
        );
      return {
        points: pageOf(matches, criteria).map(item => ({
          ...item,
          documentCount: countDocuments(item.id)
        })),
        total: matches.length
      };
    },
    search: query => ({
      results: documents.filter(
        doc => !doc.pointId && normalize(doc.title).includes(normalize(query))
      )
    }),
    create: ({ initialPosition, networkId: _networkId, ...fields }) => {
      const created = {
        id: points.length + 1,
        ...fields,
        association,
        position: initialPosition
      };
      points.push(created);
      return created;
    },
    update,
    position: (id, position) => update(id, { position }),
    link: (id, selected) => {
      selected.forEach(item => setLink(item.id, id));
    },
    unlink: (id, documentId) => {
      if (document(documentId).pointId === id) setLink(documentId, null);
    }
  };
};
