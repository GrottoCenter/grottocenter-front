import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import EntityDocuments from '@/components/appli/EntityDocuments';
import {
  useLinkDocumentsToEntrance,
  useUnlinkDocumentToEntrance
} from '@/hooks';
import { DocumentChildPropTypes } from '@/types/document.type';

const Documents = ({
  documents,
  entranceId,
  isEditAllowed,
  onMediaClick,
  onExplore
}) => {
  const { formatMessage } = useIntl();
  const linkMutation = useLinkDocumentsToEntrance();
  const unlinkMutation = useUnlinkDocumentToEntrance();
  return (
    <EntityDocuments
      entityType="entrance"
      documents={documents}
      emptyMessage={formatMessage({
        id: 'There is currently no document for this entrance.'
      })}
      createUrl={`/ui/entity/add/document?entranceId=${entranceId}`}
      isEditAllowed={isEditAllowed}
      onLink={items =>
        linkMutation.mutateAsync({ entranceId, documents: items })
      }
      onUnlink={document =>
        unlinkMutation.mutate({ entranceId, documentId: document.id })
      }
      onMediaClick={onMediaClick}
      onExplore={onExplore}
    />
  );
};

Documents.propTypes = {
  documents: PropTypes.arrayOf(DocumentChildPropTypes),
  entranceId: PropTypes.number.isRequired,
  isEditAllowed: PropTypes.bool,
  onMediaClick: PropTypes.func,
  onExplore: PropTypes.func
};

export default Documents;
