import { useContext, useId, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Stack, Typography } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { useIntl } from 'react-intl';
import { useDocument } from '@/hooks/queries/useDocument';
import { getFileExtension } from '@/components/common/DocumentsList/utils/imageUtils';
import { parseAnalysisPageRanges } from '@/utils/documentAnalysis';
import { findDocumentPdfUrl } from '@/utils/pdfUrl';
import { FormSection } from '../utils/FormContainers';
import { DocumentFormContext } from './Provider';
import { IS_DELETED } from './formElements/AddFileForm/FileHelpers';
import DocumentPdfAnalysis from './formElements/DocumentPdfAnalysis';
import PagesEditor from './formElements/PagesEditor';
import ParentDocumentSelect from './formElements/ParentDocumentSelect';

const ArticleIssueSection = ({ ref, renderFileFields, disabled = false }) => {
  const { document } = useContext(DocumentFormContext);
  const { formatMessage } = useIntl();
  const [disclosure, setDisclosure] = useState(null);
  const filesId = useId();
  const pdfStatusId = `${filesId}-status`;
  const issueId = document.parent?.id;
  const { data: issue, isSuccess, isError } = useDocument(issueId);
  const issueSource = issue ?? document.parent;
  const hasPdfFile =
    !!issueId &&
    issueSource?.files?.some(
      file => getFileExtension(file.fileName) === '.pdf'
    );
  const pdfUrl = issueId ? findDocumentPdfUrl(issueSource) : null;
  const hasPdf = hasPdfFile || !!pdfUrl;
  const hostedPdf =
    issueId &&
    issueSource?.files?.find(
      file => file.completePath && getFileExtension(file.fileName) === '.pdf'
    );
  const analysisFile =
    hostedPdf ||
    (pdfUrl && {
      completePath: pdfUrl,
      fileName: new URL(pdfUrl).pathname.split('/').at(-1)
    });
  const pageOffset = hostedPdf
    ? hostedPdf.pdfPageOffset
    : issueSource?.identifierPdfPageOffset;
  const articlePages = String(document.pages ?? '');
  const canAnalyze =
    analysisFile && parseAnalysisPageRanges(articlePages, pageOffset ?? 0);
  const hasNoPdf = !!issueId && isSuccess && !!issue?.id && !hasPdf;
  const hasFiles = document.files.some(file => file.state !== IS_DELETED);
  const isExpanded =
    disclosure && disclosure.issueId === issueId
      ? disclosure.isExpanded
      : hasFiles;
  const showUploader = Boolean(
    issueId && (hasPdf ? isExpanded : hasNoPdf || isError)
  );
  let statusId;
  if (hasPdfFile) statusId = 'documentForm.issueHasPdfFile';
  else if (pdfUrl) statusId = 'documentForm.issueHasPdfLink';
  else if (hasNoPdf) statusId = 'documentForm.issueHasNoPdf';

  return (
    <FormSection title="documentForm.articleIssueHeading">
      <Stack spacing={1}>
        <Box data-document-field="parent" tabIndex={-1} ref={ref}>
          <ParentDocumentSelect
            labelText={formatMessage({ id: 'Journal or magazine issue' })}
            searchLabelText={formatMessage({ id: 'documentForm.searchIssue' })}
            required
          />
        </Box>
        <Stack
          direction="row"
          useFlexGap
          spacing={1}
          data-document-field="pages">
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <PagesEditor />
          </Box>
          {canAnalyze && (
            <DocumentPdfAnalysis
              key={`${issueId}:${analysisFile.completePath}:${pageOffset}:${articlePages}`}
              file={analysisFile}
              articlePages={articlePages}
              pageOffset={pageOffset}
              disabled={disabled || document.isParentPending}
            />
          )}
        </Stack>
        {(statusId || showUploader || hasFiles) && (
          <Box
            role="group"
            aria-label={formatMessage({ id: 'Files' })}
            aria-describedby={statusId ? pdfStatusId : undefined}>
            {statusId && (
              <Typography
                id={pdfStatusId}
                component="div"
                role="status"
                variant="body2"
                color="text.secondary"
                sx={{ mb: hasPdf ? 0 : 1 }}>
                {formatMessage({ id: statusId })}
                {hasPdf && (
                  <>
                    {' '}
                    {formatMessage({ id: 'documentForm.articlePagesSuffice' })}
                  </>
                )}
              </Typography>
            )}
            {hasPdf && (
              <Button
                type="button"
                variant="text"
                aria-expanded={isExpanded}
                aria-controls={filesId}
                onClick={() =>
                  setDisclosure({ issueId, isExpanded: !isExpanded })
                }
                sx={{
                  minHeight: 44,
                  px: 0.5,
                  textTransform: 'none',
                  textAlign: 'start'
                }}
                startIcon={
                  <ExpandMore
                    fontSize="small"
                    sx={{
                      transform: isExpanded ? 'rotate(180deg)' : undefined
                    }}
                  />
                }>
                {formatMessage({ id: 'documentForm.addArticleFiles' })}
              </Button>
            )}
            <Box id={filesId} sx={{ mt: hasPdf && showUploader ? 1 : 0 }}>
              {(showUploader || hasFiles) && renderFileFields(showUploader)}
            </Box>
          </Box>
        )}
      </Stack>
    </FormSection>
  );
};

ArticleIssueSection.propTypes = {
  ref: PropTypes.shape({
    current: PropTypes.shape({ scrollIntoView: PropTypes.func })
  }),
  renderFileFields: PropTypes.func.isRequired,
  disabled: PropTypes.bool
};

export default ArticleIssueSection;
