import DocumentSections from './DocumentSections';
import { useDocumentViewers } from './useDocumentViewers';

const file = (name, id) => ({
  id,
  fileName: `${name}-${id}.jpg`,
  completePath: `/images/caves/${name}.jpg`,
  thumbnails: { small: `/images/caves/${name}.jpg` }
});

const photos = [
  {
    id: 11,
    title: 'Rimstone pools',
    type: 'Image',
    description: 'The lower gallery at low water.',
    files: [file('gours', 1)]
  },
  {
    id: 12,
    title: 'Curtains in the upper chamber',
    type: 'Still Image',
    files: [file('draperie', 2), file('draperie_small', 3)]
  }
];

const Example = ({ documents }) => {
  const { openGallery, openTopography, viewers } = useDocumentViewers();
  return (
    <>
      <DocumentSections
        documents={documents}
        onMediaClick={openGallery}
        onExplore={openTopography}
      />
      {viewers}
    </>
  );
};

Example.propTypes = { documents: DocumentSections.propTypes.documents };

export default {
  title: 'Application/EntityDocuments',
  component: DocumentSections,
  render: Example
};

export const Mixed = {
  args: {
    documents: [
      ...photos,
      {
        id: 13,
        title: 'Survey',
        type: 'Topographic Drawing',
        files: [file('topo', 4)]
      },
      {
        id: 14,
        title: 'Exploration report',
        type: 'Article',
        files: [file('gours', 5)]
      }
    ]
  }
};

export const FullWidthGallery = {
  args: {
    documents: Array.from({ length: 4 }, (_, i) =>
      photos.map(photo => ({ ...photo, id: photo.id + 10 * i }))
    ).flat()
  }
};
