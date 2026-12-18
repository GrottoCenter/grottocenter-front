import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Button, Menu, MenuItem } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AppLink from '@/components/common/AppLink';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import Alert from '@/components/common/Alert';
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
  onUnlink,
  isEditAllowed,
  onMediaClick,
  onExplore
}) => {
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const [isDocumentSearchVisible, setIsDocumentSearchVisible] = useState(false);
  const [menu, setMenu] = useState(null);
  const canAssociateDocuments = permissions.isAuth && isEditAllowed;
  const isDocumentSearchOpen = canAssociateDocuments && isDocumentSearchVisible;

  return (
    <ScrollableContent
      dense
      collapsible={false}
      anchorId="documents"
      title={formatMessage({ id: 'Documents' })}
      icon={
        canAssociateDocuments ? (
          <Box data-testid={`${entityType}-document-actions`}>
            <Button
              data-testid={`add-${entityType}-document`}
              variant="outlined"
              aria-label={formatMessage({ id: 'Add a document' })}
              sx={{
                textTransform: 'none',
                minHeight: 44,
                minWidth: 44,
                gap: 0.75,
                px: { xs: 1, sm: 1.5 }
              }}
              aria-haspopup={createUrl ? 'menu' : undefined}
              aria-expanded={createUrl ? Boolean(menu) : isDocumentSearchOpen}
              onClick={event => {
                if (createUrl) setMenu(event.currentTarget);
                else setIsDocumentSearchVisible(visible => !visible);
              }}>
              <AddIcon fontSize="small" />
              <Box
                component="span"
                sx={{ display: { xs: 'none', sm: 'inline' } }}>
                {formatMessage({ id: 'Add a document' })}
              </Box>
            </Button>
            {createUrl && (
              <Menu
                anchorEl={menu}
                open={Boolean(menu)}
                onClose={() => setMenu(null)}>
                <MenuItem
                  data-testid="associate-documents-button"
                  onClick={() => {
                    setMenu(null);
                    setIsDocumentSearchVisible(!isDocumentSearchVisible);
                  }}>
                  {formatMessage({
                    id: isDocumentSearchOpen
                      ? 'Cancel this search'
                      : 'Assign an existing document'
                  })}
                </MenuItem>
                <MenuItem component={AppLink} to={createUrl}>
                  {formatMessage({ id: 'Create a new document' })}
                </MenuItem>
              </Menu>
            )}
          </Box>
        ) : undefined
      }
      content={
        <>
          {isDocumentSearchOpen && (
            <SearchDocumentForm
              onSubmit={onLink}
              onSuccess={() => setIsDocumentSearchVisible(false)}
            />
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
  entityType: PropTypes.oneOf(['entrance', 'massif', 'network']).isRequired,
  emptyMessage: PropTypes.string.isRequired,
  createUrl: PropTypes.string,
  onLink: PropTypes.func.isRequired,
  onUnlink: PropTypes.func.isRequired,
  isEditAllowed: PropTypes.bool,
  onMediaClick: PropTypes.func,
  onExplore: PropTypes.func
};

export default EntityDocuments;
