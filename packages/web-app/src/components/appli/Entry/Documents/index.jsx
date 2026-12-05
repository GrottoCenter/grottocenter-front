import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Divider } from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import { styled } from '@mui/material/styles';
import NewEntityButton from '@/components/common/NewEntityButton';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import DocumentSortSelect from '@/components/common/DocumentSortSelect';
import { canSortDocuments, DOCUMENT_SORT_ORDERS } from '@/utils/documentSort';
import { EntityIcon } from '../../../../pages/EntityCreation/entityConfig';
import ScrollableContent from '../../../common/Layouts/Fixed/ScrollableContent';
import SearchDocumentForm from '../../SearchDocumentForm';
import Alert from '../../../common/Alert';
import {
  useLinkDocumentsToEntrance,
  useUnlinkDocumentToEntrance,
  usePermissions
} from '../../../../hooks';
import DocumentsList from '../../../common/DocumentsList/DocumentsList';

const DividerStyled = styled(Divider)`
  background-color: ${props => props.theme.palette.divider};
`;

const SECTION_ACTION_ICON_SIZE = 24;

const Documents = ({ documents, entranceId, isEditAllowed, onMediaClick }) => {
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const [isDocumentSearchVisible, setIsDocumentSearchVisible] = useState(false);
  const [sortOrder, setSortOrder] = useState(DOCUMENT_SORT_ORDERS.TYPE);
  const linkMutation = useLinkDocumentsToEntrance();
  const unlinkMutation = useUnlinkDocumentToEntrance();
  const canAssociateDocuments = permissions.isAuth && isEditAllowed;
  const isDocumentSearchOpen = canAssociateDocuments && isDocumentSearchVisible;

  const onSubmitForm = async newDocuments => {
    await linkMutation.mutateAsync({ entranceId, documents: newDocuments });
  };

  return (
    <ScrollableContent
      dense
      collapsible={false}
      anchorId="documents"
      title={formatMessage({ id: 'Documents' })}
      headerControls={
        canSortDocuments(documents) ? (
          <DocumentSortSelect value={sortOrder} onChange={setSortOrder} />
        ) : undefined
      }
      icon={
        canAssociateDocuments ? (
          <Box
            data-testid="entrance-document-actions"
            sx={{
              display: 'flex',
              gap: 0.5
            }}>
            <SectionCreateButton
              isOpen={isDocumentSearchOpen}
              testId="associate-documents-button"
              onToggle={() =>
                setIsDocumentSearchVisible(!isDocumentSearchVisible)
              }
              label={formatMessage({ id: 'Associate' })}
              tooltip={formatMessage({ id: 'Assign an existing document' })}
              openTooltip={formatMessage({ id: 'Cancel this search' })}
              icon={
                <EntityIcon
                  iconType="bibliography"
                  size={SECTION_ACTION_ICON_SIZE}
                  BadgeIcon={LinkIcon}
                />
              }
            />
            <NewEntityButton
              to={`/ui/entity/add/document?entranceId=${entranceId}`}
              size="small"
              tooltip={formatMessage({ id: 'Create a new document' })}
              icon={
                <EntityIcon
                  iconType="bibliography"
                  size={SECTION_ACTION_ICON_SIZE}
                />
              }
            />
          </Box>
        ) : undefined
      }
      content={
        <>
          {documents?.length > 0 && <Divider aria-hidden sx={{ mb: 1 }} />}
          {isDocumentSearchOpen && (
            <>
              <SearchDocumentForm
                onSubmit={onSubmitForm}
                onSuccess={() => setIsDocumentSearchVisible(false)}
              />
              <DividerStyled />
            </>
          )}

          <DocumentsList
            documents={documents}
            onMediaClick={onMediaClick}
            sortOrder={sortOrder}
            onSortOrderChange={setSortOrder}
            showSort={false}
            showBibliographicReferences
            emptyMessageComponent={
              <Alert
                severity="info"
                content={formatMessage({
                  id: 'There is currently no document for this entrance.'
                })}
              />
            }
            onUnlink={
              permissions.isModerator && isEditAllowed
                ? document =>
                    unlinkMutation.mutate({
                      entranceId,
                      documentId: document.id
                    })
                : null
            }
          />
        </>
      }
    />
  );
};

Documents.propTypes = {
  documents: DocumentsList.propTypes.documents,
  entranceId: PropTypes.number.isRequired,
  isEditAllowed: PropTypes.bool,
  onMediaClick: PropTypes.func
};

export default Documents;
