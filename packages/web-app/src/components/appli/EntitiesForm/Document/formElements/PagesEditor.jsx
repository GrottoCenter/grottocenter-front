import { useContext } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import StringInput from '@/components/common/Form/StringInput';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import {
  isDocumentPageCountValid,
  isDocumentPagesFormatValid
} from '@/utils/documentPages';
import { DocumentFormContext } from '../Provider';

const PagesEditor = ({ isPageCount = false }) => {
  const { formatMessage } = useIntl();
  const { document, initialReportPages, updateAttribute } =
    useContext(DocumentFormContext);
  const pages = document.pages ?? '';
  const label = formatMessage({
    id: isPageCount ? 'Number of pages' : 'Pages (e.g. 10 or 10-12)'
  });
  const isValid = isPageCount
    ? isDocumentPageCountValid(pages, initialReportPages)
    : isDocumentPagesFormatValid(pages);
  const errorId = isPageCount
    ? 'documentForm.invalidPageCount'
    : 'documentForm.invalidPages';

  return (
    <StringInput
      valueName={label}
      value={pages}
      maxLength={TEXT_LENGTH_LIMITS.DOCUMENT_PAGES}
      errorText={isValid ? undefined : formatMessage({ id: errorId })}
      slotProps={isPageCount ? { input: { inputMode: 'numeric' } } : undefined}
      onValueChange={value => updateAttribute('pages', value)}
    />
  );
};

PagesEditor.propTypes = {
  isPageCount: PropTypes.bool
};

export default PagesEditor;
