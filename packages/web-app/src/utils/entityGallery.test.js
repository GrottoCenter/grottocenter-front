import { getEntityDocumentSections } from './entityGallery';

it.each([
  'Interactive Resource',
  'Physical Object',
  'Topographic Data',
  'Dataset'
])('keeps GLBs and all their visible media together for %s', type => {
  const files = [
    { fileName: 'scan.GLB', completePath: '/scan.glb' },
    { fileName: 'notes.pdf', completePath: '/notes.pdf' },
    { fileName: 'cover.jpg', completePath: '/cover.jpg' },
    {
      fileName: 'pending.glb',
      completePath: '/pending.glb',
      isValidated: false
    },
    { fileName: 'another.glb', completePath: '/another.glb' }
  ];
  const { gallery, otherDocuments } = getEntityDocumentSections(
    [{ id: 42, type, files }],
    'en'
  );
  expect(gallery.map(file => file.fileName)).toEqual([
    'scan.GLB',
    'cover.jpg',
    'another.glb'
  ]);
  expect(otherDocuments).toEqual([]);
});

it('keeps technical illustrations with their document when no model is available', () => {
  const files = [
    { fileName: 'profile.svg', completePath: '/profile.svg' },
    { fileName: 'survey.tro', completePath: '/survey.tro' },
    { fileName: 'draft.glb', completePath: '/draft.glb', isValidated: false },
    { fileName: 'missing.glb' }
  ];
  const { gallery, otherDocuments } = getEntityDocumentSections(
    [{ id: 42, type: 'Topographic Data', files }],
    'en'
  );
  expect(gallery).toEqual([]);
  expect(otherDocuments[0].files).toEqual(files.slice(0, 2));
});

it('selects by document type before checking the file format', () => {
  const attachment = (id, type, fileName) => ({
    id,
    type,
    title: `Document ${id}`,
    files: [{ fileName, completePath: `/files/${fileName}` }]
  });
  const documents = [
    attachment(1, 'Article', 'illustration.jpg'),
    attachment(2, 'Image', 'entrance.jpg'),
    attachment(3, 'Topographic Drawing', 'survey.png'),
    attachment(4, 'Still Image', 'inside.png'),
    attachment(5, 'Report', 'visit.jpg'),
    attachment(6, 'Moving Image', 'passage.mp4'),
    attachment(7, 'Image', 'notes.pdf'),
    attachment(8, 'Image', 'sketch.SVG'),
    attachment(9, 'Map', 'map.svg'),
    attachment(10, 'Interactive Resource', 'cover.jpg')
  ];
  const { gallery, topographies, publications, otherDocuments } =
    getEntityDocumentSections(documents, 'en');
  expect(gallery.map(file => file.documentId)).toEqual([2, 4, 6, 8]);
  expect(topographies.map(doc => doc.id)).toEqual([3]);
  expect(publications.map(doc => doc.id)).toEqual([1, 5]);
  expect(otherDocuments.map(doc => doc.id)).toEqual([7, 9, 10]);
});
