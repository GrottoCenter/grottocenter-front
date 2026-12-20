import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Tooltip, Typography } from '@mui/material';
import AppLink from '@/components/common/AppLink';
import DocumentValidationBadge from '@/components/common/DocumentValidationBadge';
import { getDocumentTypeIcon } from '@/utils/documentTypeHelpers';
import { DocumentChildPropTypes } from '@/types/document.type';

const DocumentTitle = ({ document, year, children }) => {
  const { formatMessage } = useIntl();
  const TypeIcon = getDocumentTypeIcon(document.type);
  const typeLabel = formatMessage({ id: document.type || 'Document' });
  return (
    <Typography
      variant="h5"
      component="h4"
      sx={{ textWrap: 'balance', overflowWrap: 'anywhere' }}>
      {year && (
        <Box
          component="span"
          sx={{ mr: 1, '@container (min-width: 480px)': { display: 'none' } }}>
          {year}
        </Box>
      )}
      <Tooltip title={typeLabel}>
        <TypeIcon
          titleAccess={typeLabel}
          fontSize="small"
          color="primary"
          sx={{ verticalAlign: 'text-bottom', mr: 0.75 }}
        />
      </Tooltip>
      <AppLink underline="hover" to={`/ui/documents/${document.id}`}>
        {document.title || formatMessage({ id: 'Document' })}
      </AppLink>
      {children}
      <DocumentValidationBadge validationStatus={document.validationStatus} />
    </Typography>
  );
};

DocumentTitle.propTypes = {
  document: DocumentChildPropTypes.isRequired,
  year: PropTypes.string,
  children: PropTypes.node
};

export default DocumentTitle;
