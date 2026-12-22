import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import EntityDocuments from '@/components/appli/EntityDocuments';
import { useDocumentViewers } from '@/components/appli/EntityDocuments/useDocumentViewers';
import { useLinkDocumentsToPoint, useUnlinkDocumentFromPoint } from '@/hooks';
import { DocumentChildPropTypes } from '@/types/document.type';

const PointDocuments = ({ pointId, documents, isEditAllowed }) => {
  const { formatMessage } = useIntl();
  const { openGallery, openTopography, viewers } = useDocumentViewers();
  const link = useLinkDocumentsToPoint();
  const unlink = useUnlinkDocumentFromPoint();

  return (
    <>
      <EntityDocuments
        entityType="point"
        documents={documents}
        emptyMessage={formatMessage({ id: 'points.noDocuments' })}
        createUrl={`/ui/entity/add/document?pointId=${pointId}`}
        isEditAllowed={isEditAllowed}
        onSearchOpen={link.reset}
        linkWarning={
          link.error?.status === 409
            ? formatMessage({ id: 'drawing.linkConflict' })
            : undefined
        }
        onLink={items => link.mutateAsync({ pointId, documents: items })}
        onUnlink={
          unlink.isPending
            ? undefined
            : document => unlink.mutate({ pointId, documentId: document.id })
        }
        onMediaClick={openGallery}
        onExplore={openTopography}
      />
      {viewers}
    </>
  );
};

PointDocuments.propTypes = {
  pointId: PropTypes.number.isRequired,
  documents: PropTypes.arrayOf(DocumentChildPropTypes).isRequired,
  isEditAllowed: PropTypes.bool.isRequired
};

export default PointDocuments;
