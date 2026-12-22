import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Pagination, Typography } from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import { useIntl } from 'react-intl';

import StandardDialog from '@/components/common/StandardDialog';
import DocumentsList from '@/components/common/DocumentsList/DocumentsList';
import EntityIcon from '@/components/common/EntityCreationIcon';
import FetchErrorState from '@/components/common/FetchErrorState';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { DRAWING_ACTION_BUTTON_SX } from '@/components/common/sectionActionButtonStyles';
import {
  useLinkDocumentsToPoint,
  useUnlinkDocumentFromPoint,
  usePointDocuments,
  usePermissions
} from '@/hooks';
import { DOCUMENT_SORT_ORDERS } from '@/utils/documentSort';
import { useTopoPoc } from '@/pages/TopoPoc/context';
import DrawingDocumentSearch from './DrawingDocumentSearch';

const PAGE_SIZE = 20;

const DrawingPointDocuments = ({ pointId, isDeleted }) => {
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const poc = useTopoPoc();
  const linkMutation = useLinkDocumentsToPoint();
  const unlinkMutation = useUnlinkDocumentFromPoint();
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [page, setPage] = useState(1);
  const documentsQuery = usePointDocuments(pointId, { page, size: PAGE_SIZE });
  const { documents = [], total = 0 } = documentsQuery.data ?? {};
  const canAssociate = (permissions.isAuth || poc) && !isDeleted;

  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (
      documentsQuery.data &&
      !documentsQuery.isPlaceholderData &&
      page > lastPage
    ) {
      setPage(lastPage);
    }
  }, [documentsQuery.data, documentsQuery.isPlaceholderData, page, total]);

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
  const list = (
    <>
      {(documentsQuery.error || documentsQuery.isPaused) && (
        <FetchErrorState
          error={documentsQuery.error}
          isPaused={documentsQuery.isPaused}
          messageId="points.documentsFetchError"
          onRetry={documentsQuery.refetch}
        />
      )}
      <DocumentsList
        documents={documents}
        compact
        isLoading={documentsQuery.isPending}
        itemsPerPage={PAGE_SIZE}
        showSort={false}
        defaultSortOrder={DOCUMENT_SORT_ORDERS.TYPE}
        showBibliographicReferences={false}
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
      {total > PAGE_SIZE && (
        <Pagination
          page={page}
          count={Math.ceil(total / PAGE_SIZE)}
          onChange={(_event, nextPage) => setPage(nextPage)}
          sx={{ mt: 1, display: 'flex', justifyContent: 'center' }}
        />
      )}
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
          {formatMessage({ id: 'Documents' })} ({total})
        </Typography>
        {actions}
      </Box>
      {list}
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
  pointId: PropTypes.number.isRequired,
  isDeleted: PropTypes.bool.isRequired
};

export default DrawingPointDocuments;
