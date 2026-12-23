import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import EntityDocuments from '@/components/appli/EntityDocuments';
import { useDocumentViewers } from '@/components/appli/EntityDocuments/useDocumentViewers';
import { useLinkDocumentsToMassif, useUnlinkDocumentToMassif } from '@/hooks';
import { DocumentChildPropTypes } from '@/types/document.type';

const Documents = ({ documents, massifId, isEditAllowed = true }) => {
  const { formatMessage } = useIntl();
  const { openGallery, openTopography, viewers } = useDocumentViewers();
  const link = useLinkDocumentsToMassif();
  const unlink = useUnlinkDocumentToMassif();
  return (
    <>
      <EntityDocuments
        entityType="massif"
        documents={documents}
        emptyMessage={formatMessage({
          id: 'There is currently no document for this massif.'
        })}
        isEditAllowed={isEditAllowed}
        onLink={items => link.mutateAsync({ massifId, documents: items })}
        onUnlink={document =>
          unlink.mutate({ massifId, documentId: document.id })
        }
        onMediaClick={openGallery}
        onExplore={openTopography}
      />
      {viewers}
    </>
  );
};
Documents.propTypes = {
  documents: PropTypes.arrayOf(DocumentChildPropTypes),
  massifId: PropTypes.string.isRequired,
  isEditAllowed: PropTypes.bool
};
export default Documents;
