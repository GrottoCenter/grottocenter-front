import { getEntityGallery } from './entityGallery';

it.each([
  'Interactive Resource',
  'Physical Object',
  'Topographic Data',
  'Dataset'
])('includes only validated GLBs from %s in the entity gallery', type => {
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
  expect(
    getEntityGallery([{ id: 42, type, files }]).map(file => file.fileName)
  ).toEqual(['scan.GLB', 'another.glb']);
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
    attachment(7, 'Image', 'notes.pdf')
  ];
  expect(getEntityGallery(documents).map(file => file.documentId)).toEqual([
    2, 4, 6
  ]);
});
