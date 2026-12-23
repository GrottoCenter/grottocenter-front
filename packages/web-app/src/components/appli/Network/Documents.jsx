import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import EntityDocuments from '@/components/appli/EntityDocuments';
import { useDocumentViewers } from '@/components/appli/EntityDocuments/useDocumentViewers';
import { useLinkDocumentsToCave, useUnlinkDocumentToCave } from '@/hooks';
import { DocumentChildPropTypes } from '@/types/document.type';

const Documents = ({ caveId, documents, isEditAllowed }) => {
  const { formatMessage } = useIntl();
  const { openGallery, openTopography, viewers } = useDocumentViewers();
  const link = useLinkDocumentsToCave();
  const unlink = useUnlinkDocumentToCave();
  return (
    <>
      <EntityDocuments
        entityType="network"
        documents={documents}
        emptyMessage={formatMessage({
          id: 'There is currently no document for this network.'
        })}
        isEditAllowed={isEditAllowed}
        onLink={items => link.mutateAsync({ caveId, documents: items })}
        onUnlink={document =>
          unlink.mutate({ caveId, documentId: document.id })
        }
        onMediaClick={openGallery}
        onExplore={openTopography}
      />
      {viewers}
    </>
  );
};
Documents.propTypes = {
  caveId: PropTypes.number.isRequired,
  documents: PropTypes.arrayOf(DocumentChildPropTypes).isRequired,
  isEditAllowed: PropTypes.bool.isRequired
};
export default Documents;
