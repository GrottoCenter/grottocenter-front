import { useContext, useId, useMemo } from 'react';
import { styled } from '@mui/material/styles';
import {
  Fade,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography
} from '@mui/material';
import { useIntl } from 'react-intl';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import { isPdfUrl } from '@/utils/pdfUrl';
import PdfPageOffsetEditor from './PdfPageOffsetEditor';
import DocumentFieldError from '../DocumentFieldError';

import Translate from '../../../../common/Translate';
import { DocumentFormContext } from '../Provider';
import StringInput from '../../../../common/Form/StringInput';
import { DocumentTypes } from '../../../../../utils/documentTypeHelpers';
import { useIdentifierTypes } from '../../../../../hooks';

const InlineWrapper = styled('div')`
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(1)};
`;

const IdentifierContainer = styled('div')`
  flex: 12;
  min-width: min(100%, 300px);
`;

const IdentifierTypeContainer = styled('div')`
  flex: 5;
  min-width: min(100%, 200px);
`;

const IdentifierEditor = () => {
  const { data: allIdentifierTypes = [] } = useIdentifierTypes();
  const { formatMessage } = useIntl();
  const { document, invalidField, updateAttribute } =
    useContext(DocumentFormContext);
  const identifierTypeLabel = useId();

  const identifierType = useMemo(() => {
    if (!document.identifierType) return null;

    if (!document.identifierType.id)
      return allIdentifierTypes.find(e => e.id === document.identifierType);

    return document.identifierType;
  }, [allIdentifierTypes, document.identifierType]);

  const regexp = identifierType?.regexp ?? null;
  const isRegexpValid =
    regexp === null ? true : new RegExp(regexp).test(document.identifier);

  const handleIdentifierChange = newIdentifier => {
    if (newIdentifier !== document.identifier)
      updateAttribute('identifierPdfPageOffset', null);
    if (newIdentifier === '') {
      updateAttribute('identifier', null);
      updateAttribute('identifierType', null);
    }
    updateAttribute('identifier', newIdentifier);
  };

  const handleIdentifierTypeChange = newIdentifierTypeId => {
    if (newIdentifierTypeId !== identifierType?.id)
      updateAttribute('identifierPdfPageOffset', null);
    const newIdType =
      allIdentifierTypes.find(idType => idType.id === newIdentifierTypeId) ??
      null;
    updateAttribute('identifierType', newIdType);
  };

  const shouldShowIdentifierTypeInput =
    document.identifier || identifierType !== null;

  return (
    <>
      {!isRegexpValid && (
        <Typography align="center" color="error">
          <Translate>
            The identifier must match the identifier type format.
          </Translate>
        </Typography>
      )}
      <InlineWrapper>
        <IdentifierContainer>
          <StringInput
            data-testid="document-identifier"
            helperText={formatMessage({
              id: 'Code for designating a document in a unique way. This can be a DOI, URL, ISBN or ISSN.'
            })}
            onValueChange={handleIdentifierChange}
            value={document.identifier ?? ''}
            maxLength={TEXT_LENGTH_LIMITS.DOCUMENT_IDENTIFIER}
            valueName={formatMessage({ id: 'Identifier' })}
            required={identifierType !== null}
            hasError={
              (identifierType !== null && !isRegexpValid) ||
              (invalidField === 'identifier' && !document.identifier)
            }
          />
        </IdentifierContainer>

        {shouldShowIdentifierTypeInput && (
          <Fade in={shouldShowIdentifierTypeInput}>
            <IdentifierTypeContainer>
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  display: 'block'
                }}>
                <Translate>DOI, ISBN, ISSN, URL…</Translate>
              </Typography>
              <FormControl
                variant="filled"
                required={document.identifier}
                fullWidth
                error={!identifierType}>
                <InputLabel id={identifierTypeLabel}>
                  <Translate>Identifier Type</Translate>
                </InputLabel>
                <Select
                  labelId={identifierTypeLabel}
                  value={identifierType?.id ?? -1}
                  onChange={event =>
                    handleIdentifierTypeChange(event.target.value)
                  }
                  inputProps={{
                    code: `identifier-type`,
                    name: `identifier-type`
                  }}>
                  <MenuItem key={-1} value={-1}>
                    <i>
                      <Translate>Select an identifier type</Translate>
                    </i>
                  </MenuItem>
                  {allIdentifierTypes
                    .filter(
                      idType =>
                        idType.id !== 'issn' ||
                        document.type === DocumentTypes.COLLECTION
                    )
                    .map(idType => (
                      <MenuItem key={idType.id} value={idType.id}>
                        {idType.id.toUpperCase()}
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
            </IdentifierTypeContainer>
          </Fade>
        )}
      </InlineWrapper>
      {isRegexpValid && (
        <DocumentFieldError field="identifier" label="Identifier" />
      )}
      {identifierType?.id === 'url' && isPdfUrl(document.identifier) && (
        <PdfPageOffsetEditor
          key={document.identifier}
          src={document.identifier}
          value={document.identifierPdfPageOffset}
          onChange={offset =>
            updateAttribute('identifierPdfPageOffset', offset)
          }
        />
      )}
    </>
  );
};

IdentifierEditor.propTypes = {};

export default IdentifierEditor;
