import { useContext } from 'react';
import { useIntl } from 'react-intl';
import StringInput from '@/components/common/Form/StringInput';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import { isDocumentPagesFormatValid } from '@/utils/documentPages';
import { DocumentFormContext } from '../Provider';

const PagesEditor = () => {
  const { formatMessage } = useIntl();
  const { document, updateAttribute } = useContext(DocumentFormContext);
  const pages = document.pages ?? '';
  const label = formatMessage({ id: 'Pages (e.g. 10 or 10-12)' });

  return (
    <StringInput
      valueName={label}
      value={pages}
      maxLength={TEXT_LENGTH_LIMITS.DOCUMENT_PAGES}
      errorText={
        !isDocumentPagesFormatValid(pages)
          ? formatMessage({ id: 'documentForm.invalidPages' })
          : undefined
      }
      onValueChange={value => updateAttribute('pages', value)}
    />
  );
};

export default PagesEditor;
