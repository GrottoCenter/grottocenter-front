import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Typography } from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import { useIntl } from 'react-intl';

import StandardDialog from '@/components/common/StandardDialog';
import DocumentsList from '@/components/common/DocumentsList/DocumentsList';
import EntityIcon from '@/components/common/EntityCreationIcon';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { DRAWING_ACTION_BUTTON_SX } from '@/components/common/sectionActionButtonStyles';
import {
  useLinkDocumentsToPoint,
  useUnlinkDocumentFromPoint,
  usePermissions
} from '@/hooks';
import { DOCUMENT_SORT_ORDERS } from '@/utils/documentSort';
import { active } from '@/utils/active';
import { DocumentChildPropTypes } from '@/types/document.type';
import { useTopoPoc } from '@/pages/TopoPoc/context';
import DrawingDocumentSearch from './DrawingDocumentSearch';

const PAGE_SIZE = 20;

const DrawingPointDocuments = ({ point }) => {
  const { id: pointId, isDeleted } = point;
  const documents = active(point.documents);
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const poc = useTopoPoc();
  const linkMutation = useLinkDocumentsToPoint();
  const unlinkMutation = useUnlinkDocumentFromPoint();
  const [isSearchOpen, setSearchOpen] = useState(false);
  const canAssociate = (permissions.isAuth || poc) && !isDeleted;

  const search = canAssociate && isSearchOpen && (
    <>
      {linkMutation.error?.status === 409 && (
        <Alert severity="warning">
          {formatMessage({ id: 'drawing.linkConflict' })}
        </Alert>
      )}
      <DrawingDocumentSearch
        onSubmit={selected =>
          linkMutation.mutateAsync({ pointId, documents: selected })
        }
        onSuccess={() => setSearchOpen(false)}
      />
    </>
  );
  const newDocumentUrl = `/ui/entity/add/document?pointId=${pointId}`;
  const actions = canAssociate ? (
    <Box
      sx={{
        display: 'flex',
        gap: 0.5,
        flexWrap: 'wrap'
      }}>
      <SectionCreateButton
        testId="associate-documents-button"
        sx={DRAWING_ACTION_BUTTON_SX}
        onToggle={() => {
          linkMutation.reset();
          setSearchOpen(!isSearchOpen);
        }}
        label={formatMessage({ id: 'Associate' })}
        tooltip={formatMessage({ id: 'Assign an existing document' })}
        openTooltip={formatMessage({ id: 'Cancel this search' })}
        icon={
          <EntityIcon iconType="bibliography" size={20} BadgeIcon={LinkIcon} />
        }
      />
      <SectionCreateButton
        to={newDocumentUrl}
        target="_blank"
        sx={DRAWING_ACTION_BUTTON_SX}
        label={formatMessage({ id: 'New' })}
        tooltip={formatMessage({ id: 'Create a new document' })}
        icon={<EntityIcon iconType="bibliography" size={20} />}
      />
    </Box>
  ) : undefined;
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 0.5,
          mb: 1
        }}>
        <Typography variant="h5" component="h3">
          {formatMessage({ id: 'Documents' })} ({documents.length})
        </Typography>
        {actions}
      </Box>
      <DocumentsList
        documents={documents}
        compact
        renderCurrentPageOnly
        itemsPerPage={PAGE_SIZE}
        showSort={false}
        defaultSortOrder={DOCUMENT_SORT_ORDERS.TYPE}
        emptyMessageComponent={
          <Alert severity="info">
            {formatMessage({ id: 'points.noDocuments' })}
          </Alert>
        }
        onUnlink={
          (permissions.isModerator || poc) &&
          canAssociate &&
          !unlinkMutation.isPending
            ? document =>
                unlinkMutation.mutate({ pointId, documentId: document.id })
            : null
        }
      />
      {isSearchOpen && (
        <StandardDialog
          open
          maxWidth="sm"
          title={formatMessage({ id: 'Assign an existing document' })}
          onClose={() => setSearchOpen(false)}>
          {search}
        </StandardDialog>
      )}
    </>
  );
};
DrawingPointDocuments.propTypes = {
  point: PropTypes.shape({
    id: PropTypes.number.isRequired,
    isDeleted: PropTypes.bool,
    documents: PropTypes.arrayOf(DocumentChildPropTypes)
  }).isRequired
};

export default DrawingPointDocuments;
