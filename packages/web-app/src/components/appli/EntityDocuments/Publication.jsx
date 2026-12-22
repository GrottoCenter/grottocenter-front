import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, ButtonBase, Tooltip, Typography } from '@mui/material';
import AttachFile from '@mui/icons-material/AttachFile';
import ExpandMore from '@mui/icons-material/ExpandMore';
import LinkIcon from '@mui/icons-material/Link';
import Linkify from 'linkify-react';
import DocumentTitle from '@/components/common/DocumentsList/DocumentTitle';
import linkifyOptions from '@/helpers/linkifyOptions';
import { getReferenceMetadata } from '@/utils/documentReference';
import { getDocumentFiles, getDocumentWebUrl } from '@/utils/topography';
import { DocumentChildPropTypes } from '@/types/document.type';

const Publication = ({ document, year, unlinkAction }) => {
  const { formatMessage } = useIntl();
  const summaryId = useId();
  const [isExpanded, setIsExpanded] = useState(false);
  const description = document.description?.trim();
  const urlLabel = formatMessage({ id: 'documents.identifierUrl' });
  const fileLabel = formatMessage({ id: 'File available' });
  const hasFiles = document.files?.length
    ? getDocumentFiles(document).length > 0
    : document.hasFiles;
  const { authors, source, numbering } = getReferenceMetadata(
    document,
    formatMessage
  );
  const hasMetadata = authors || source || numbering;

  return (
    <Box
      component="article"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1,
        py: 1,
        '& + article': { borderTop: 1, borderColor: 'divider' },
        '&:last-child': { pb: 0 },
        '@container (min-width: 480px)': { gap: 1.5 }
      }}>
      <Typography
        variant="h5"
        component="span"
        sx={{
          display: 'none',
          flex: '0 0 5ch',
          fontVariantNumeric: 'tabular-nums',
          '@container (min-width: 480px)': { display: 'block' }
        }}>
        {year}
      </Typography>
      <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <DocumentTitle document={document} year={year}>
          {getDocumentWebUrl(document) && (
            <Tooltip title={urlLabel}>
              <LinkIcon
                titleAccess={urlLabel}
                color="action"
                fontSize="small"
                sx={{ verticalAlign: 'text-bottom', ml: 0.75 }}
              />
            </Tooltip>
          )}
          {hasFiles && (
            <Tooltip title={fileLabel}>
              <AttachFile
                titleAccess={fileLabel}
                color="action"
                fontSize="small"
                sx={{ verticalAlign: 'text-bottom', ml: 0.5 }}
              />
            </Tooltip>
          )}
        </DocumentTitle>
        {(hasMetadata || document.isLinkedToCave || description) && (
          <Typography
            variant="body2"
            component="div"
            color="text.secondary"
            sx={{ mt: 0.25 }}>
            {authors && `${authors}.`}
            {authors && (source || numbering) && ' '}
            {source && <cite>{source}</cite>}
            {source && numbering && ', '}
            {numbering}
            {(source || numbering) && '.'}
            {document.isLinkedToCave && (
              <>
                {hasMetadata && ' · '}
                {formatMessage({ id: 'documents.linkedToCave' })}
              </>
            )}
            {description && (
              <ButtonBase
                aria-controls={summaryId}
                aria-expanded={isExpanded}
                onClick={() => setIsExpanded(open => !open)}
                sx={{
                  color: 'primary.main',
                  ml: hasMetadata || document.isLinkedToCave ? 1 : 0,
                  minHeight: 24,
                  verticalAlign: 'baseline',
                  gap: 0.25,
                  '&:hover, &:focus-visible': { textDecoration: 'underline' },
                  '@media print': { display: 'none' }
                }}>
                {formatMessage({ id: 'Summary' })}
                <ExpandMore
                  fontSize="small"
                  sx={{ transform: isExpanded ? 'rotate(180deg)' : undefined }}
                />
              </ButtonBase>
            )}
          </Typography>
        )}
        {description && (
          <Typography
            hidden={!isExpanded}
            id={summaryId}
            variant="body2"
            sx={{
              mt: 0.75,
              pl: 1.5,
              borderInlineStart: '2px solid',
              borderColor: 'divider',
              maxWidth: '115ch',
              whiteSpace: 'pre-wrap'
            }}>
            {isExpanded && (
              <Linkify options={linkifyOptions}>{description}</Linkify>
            )}
          </Typography>
        )}
      </Box>
      {unlinkAction}
    </Box>
  );
};

Publication.propTypes = {
  document: DocumentChildPropTypes.isRequired,
  year: PropTypes.string,
  unlinkAction: PropTypes.node
};

export default Publication;
