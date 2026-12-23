import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box } from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import Alert from '@/components/common/Alert';
import EntityCreationIcon from '@/components/common/EntityCreationIcon';
import NewEntityButton from '@/components/common/NewEntityButton';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import SearchDocumentForm from '@/components/appli/SearchDocumentForm';
import { usePermissions } from '@/hooks';
import { DocumentChildPropTypes } from '@/types/document.type';
import DocumentSections from './DocumentSections';

const EntityDocuments = ({
  documents = [],
  entityType,
  emptyMessage,
  createUrl,
  onLink,
  linkWarning,
  onSearchOpen,
  onUnlink,
  isEditAllowed,
  onMediaClick,
  onExplore
}) => {
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const [isDocumentSearchVisible, setIsDocumentSearchVisible] = useState(false);
  const canAssociateDocuments = permissions.isAuth && isEditAllowed;
  const isDocumentSearchOpen = canAssociateDocuments && isDocumentSearchVisible;

  return (
    <ScrollableContent
      dense
      compactHeader
      collapsible={false}
      anchorId="documents"
      title={formatMessage({ id: 'Documents' })}
      icon={
        canAssociateDocuments ? (
          <Box
            data-testid={`${entityType}-document-actions`}
            sx={{
              display: 'flex',
              displayPrint: 'none',
              alignItems: 'center',
              gap: 0.5
            }}>
            <SectionCreateButton
              isOpen={isDocumentSearchOpen}
              onToggle={() => {
                if (!isDocumentSearchVisible) onSearchOpen?.();
                setIsDocumentSearchVisible(visible => !visible);
              }}
              label={formatMessage({ id: 'Associate' })}
              tooltip={formatMessage({ id: 'Assign an existing document' })}
              openTooltip={formatMessage({ id: 'Cancel this search' })}
              icon={
                <EntityCreationIcon
                  iconType="bibliography"
                  size={20}
                  BadgeIcon={LinkIcon}
                />
              }
              testId="associate-documents-button"
            />
            {createUrl && (
              <NewEntityButton
                to={createUrl}
                size="small"
                tooltip={formatMessage({ id: 'Create a new document' })}
                icon={<EntityCreationIcon iconType="bibliography" size={20} />}
              />
            )}
          </Box>
        ) : undefined
      }
      content={
        <>
          {isDocumentSearchOpen && (
            <Box sx={{ displayPrint: 'none' }}>
              {linkWarning && (
                <Alert severity="warning" content={linkWarning} />
              )}
              <SearchDocumentForm
                onSubmit={onLink}
                onSuccess={() => setIsDocumentSearchVisible(false)}
              />
            </Box>
          )}
          {documents.length === 0 ? (
            <Alert severity="info" content={emptyMessage} />
          ) : (
            <DocumentSections
              documents={documents}
              onMediaClick={onMediaClick}
              onExplore={onExplore}
              onUnlink={
                permissions.isModerator && isEditAllowed ? onUnlink : null
              }
            />
          )}
        </>
      }
    />
  );
};

EntityDocuments.propTypes = {
  documents: PropTypes.arrayOf(DocumentChildPropTypes),
  entityType: PropTypes.oneOf(['entrance', 'massif', 'network', 'point'])
    .isRequired,
  emptyMessage: PropTypes.string.isRequired,
  createUrl: PropTypes.string,
  onLink: PropTypes.func.isRequired,
  linkWarning: PropTypes.string,
  onSearchOpen: PropTypes.func,
  onUnlink: PropTypes.func,
  isEditAllowed: PropTypes.bool,
  onMediaClick: PropTypes.func,
  onExplore: PropTypes.func
};

export default EntityDocuments;
