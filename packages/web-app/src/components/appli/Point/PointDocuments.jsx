import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Divider, Pagination } from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import { useIntl } from 'react-intl';

import SearchDocumentForm from '@/components/appli/SearchDocumentForm';
import DocumentsList from '@/components/common/DocumentsList/DocumentsList';
import FetchErrorState from '@/components/common/FetchErrorState';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import NewEntityButton from '@/components/common/NewEntityButton';
import {
  useLinkDocumentsToPoint,
  useUnlinkDocumentFromPoint,
  usePointDocuments,
  usePermissions
} from '@/hooks';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';
import { DOCUMENT_SORT_ORDERS } from '@/utils/documentSort';

const PAGE_SIZE = 20;

const PointDocuments = ({
  pointId,
  documents,
  isDeleted,
  isPrinting = false
}) => {
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const linkMutation = useLinkDocumentsToPoint();
  const unlinkMutation = useUnlinkDocumentFromPoint();
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [page, setPage] = useState(1);
  const documentsQuery = usePointDocuments(pointId, {
    page,
    enabled: !isPrinting
  });
  const pageDocuments = isPrinting
    ? documents
    : (documentsQuery.data?.documents ?? documents);
  const total = documentsQuery.data?.total ?? documents.length;
  const canAssociate = permissions.isAuth && !isDeleted && !isPrinting;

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

  return (
    <ScrollableContent
      title={formatMessage({ id: 'Documents' })}
      anchorId="documents"
      collapsible={false}
      icon={
        canAssociate ? (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <SectionCreateButton
              isOpen={isSearchOpen}
              testId="associate-documents-button"
              onToggle={() => setSearchOpen(!isSearchOpen)}
              label={formatMessage({ id: 'Associate' })}
              tooltip={formatMessage({ id: 'Assign an existing document' })}
              openTooltip={formatMessage({ id: 'Cancel this search' })}
              icon={
                <EntityIcon
                  iconType="bibliography"
                  size={24}
                  BadgeIcon={LinkIcon}
                />
              }
            />
            <NewEntityButton
              to={`/ui/entity/add/document?pointId=${pointId}`}
              size="small"
              tooltip={formatMessage({ id: 'Create a new document' })}
              icon={<EntityIcon iconType="bibliography" size={24} />}
            />
          </Box>
        ) : undefined
      }
      content={
        <>
          {canAssociate && isSearchOpen && (
            <>
              <SearchDocumentForm
                onSubmit={selected =>
                  linkMutation.mutateAsync({ pointId, documents: selected })
                }
                onSuccess={() => setSearchOpen(false)}
              />
              <Divider sx={{ my: 1 }} />
            </>
          )}
          {!isPrinting && (documentsQuery.error || documentsQuery.isPaused) && (
            <FetchErrorState
              error={documentsQuery.error}
              isPaused={documentsQuery.isPaused}
              messageId="points.documentsFetchError"
              onRetry={documentsQuery.refetch}
            />
          )}
          <DocumentsList
            documents={pageDocuments}
            isLoading={!isPrinting && documentsQuery.isPending}
            itemsPerPage={PAGE_SIZE}
            showSort={total <= PAGE_SIZE}
            defaultSortOrder={DOCUMENT_SORT_ORDERS.TYPE}
            showBibliographicReferences
            emptyMessageComponent={
              <Alert severity="info">
                {formatMessage({ id: 'points.noDocuments' })}
              </Alert>
            }
            onUnlink={
              permissions.isModerator &&
              canAssociate &&
              !unlinkMutation.isPending
                ? document =>
                    unlinkMutation.mutate({ pointId, documentId: document.id })
                : null
            }
          />
          {!isPrinting && documentsQuery.data && total > PAGE_SIZE && (
            <Pagination
              page={page}
              count={Math.ceil(total / PAGE_SIZE)}
              onChange={(_event, nextPage) => setPage(nextPage)}
              sx={{ mt: 1, display: 'flex', justifyContent: 'center' }}
            />
          )}
        </>
      }
    />
  );
};

PointDocuments.propTypes = {
  pointId: PropTypes.number.isRequired,
  documents: DocumentsList.propTypes.documents,
  isPrinting: PropTypes.bool,
  isDeleted: PropTypes.bool.isRequired
};

export default PointDocuments;
