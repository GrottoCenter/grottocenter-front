import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import { useIntl } from 'react-intl';
import { Box, Button } from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import SearchIcon from '@mui/icons-material/Search';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import AppLink from '@/components/common/AppLink';
import { documentQueryOptions } from '@/api/documentQueryOptions';
import { DocumentChildPropTypes } from '@/types/document.type';
import { getDocumentWebUrl } from '@/utils/topography';
import { findDocumentPdfUrl, findIssuePdfUrl } from '@/utils/pdfUrl';
import { DocumentTypes } from '@/utils/documentTypeHelpers';

const PublicationAccess = ({ document, directPdf }) => {
  const { formatMessage } = useIntl();
  const client = useQueryClient();
  const [result, setResult] = useState(null);
  const externalUrl = getDocumentWebUrl(document);
  const canCheckIssue =
    document.type === DocumentTypes.ARTICLE && document.parent && !directPdf;

  const checkIssue = async () => {
    setResult({ isLoading: true });
    try {
      const detail = await client.fetchQuery({
        ...documentQueryOptions(document.id),
        networkMode: 'always',
        retry: false,
        meta: { errorPresentation: 'inline' }
      });
      setResult({ url: findIssuePdfUrl(detail) });
    } catch {
      setResult({ hasError: true });
    }
  };

  const url = directPdf ?? result?.url;
  return (
    <>
      {url && (
        <Button
          component={AppLink}
          variant="text"
          startIcon={<PictureAsPdfIcon />}
          href={url}
          target="_blank"
          sx={{ minHeight: 44, textTransform: 'none' }}>
          {formatMessage({ id: 'Open PDF' })}
        </Button>
      )}
      {externalUrl && !findDocumentPdfUrl(document) && (
        <Button
          component={AppLink}
          variant="text"
          startIcon={<OpenInNewIcon />}
          href={externalUrl}
          target="_blank"
          sx={{ minHeight: 44, textTransform: 'none' }}>
          {formatMessage({ id: 'Open link' })}
        </Button>
      )}
      {canCheckIssue && !result?.url && (
        <Box component="span" aria-live="polite">
          {(!result || result.isLoading || result.hasError) && (
            <Button
              variant="text"
              startIcon={<SearchIcon />}
              loading={result?.isLoading}
              onClick={checkIssue}
              sx={{ minHeight: 44, textTransform: 'none' }}>
              {formatMessage({
                id: result?.hasError
                  ? 'location.acquisition.retry'
                  : 'documents.findInIssue'
              })}
            </Button>
          )}
          {result?.hasError && formatMessage({ id: 'genericError' })}
          {result &&
            !result.isLoading &&
            !result.hasError &&
            formatMessage({ id: 'documents.issuePdfUnavailable' })}
        </Box>
      )}
    </>
  );
};

PublicationAccess.propTypes = {
  document: DocumentChildPropTypes.isRequired,
  directPdf: PropTypes.string
};

export default PublicationAccess;
