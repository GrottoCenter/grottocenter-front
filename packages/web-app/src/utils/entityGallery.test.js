import { getEntityGallery } from './entityGallery';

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
