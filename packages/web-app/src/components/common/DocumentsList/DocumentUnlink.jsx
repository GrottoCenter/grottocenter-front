import { useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Button, IconButton, Tooltip } from '@mui/material';
import LinkOff from '@mui/icons-material/LinkOff';
import { useOnlineStatus } from '@/hooks';
import { DocumentChildPropTypes } from '@/types/document.type';
import ConfirmationDialog from '../ConfirmationDialog';
import OfflineDisabled from '../OfflineDisabled';

const DocumentUnlink = ({ document, onUnlink, grouped = false }) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const [confirm, setConfirm] = useState(false);
  const label = formatMessage({ id: 'Unlink this document' });
  return (
    <>
      <OfflineDisabled>
        <Tooltip title={isOnline ? label : ''}>
          {grouped ? (
            <Button
              color="error"
              disabled={!isOnline}
              aria-label={formatMessage({ id: 'unlink' })}
              onClick={() => setConfirm(true)}>
              <LinkOff />
            </Button>
          ) : (
            <IconButton
              color="error"
              size="small"
              disabled={!isOnline}
              aria-label={label}
              onClick={() => setConfirm(true)}
              sx={{
                width: 44,
                height: 44,
                my: -1,
                '@media print': { display: 'none' }
              }}>
              <LinkOff fontSize="small" />
            </IconButton>
          )}
        </Tooltip>
      </OfflineDisabled>
      <ConfirmationDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={formatMessage({ id: 'Unlink this document?' })}
        onConfirm={() => {
          setConfirm(false);
          if (isOnline) onUnlink(document);
        }}
        confirmLabel={formatMessage({ id: 'Yes' })}
        cancelLabel={formatMessage({ id: 'No' })}
        color="error">
        {formatMessage({
          id: 'Are you sure you want to unlink this document of this entity?'
        })}
      </ConfirmationDialog>
    </>
  );
};

DocumentUnlink.propTypes = {
  document: DocumentChildPropTypes.isRequired,
  grouped: PropTypes.bool,
  onUnlink: PropTypes.func.isRequired
};

export default DocumentUnlink;
