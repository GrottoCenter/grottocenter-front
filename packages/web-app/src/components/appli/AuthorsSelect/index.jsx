import { useId, useMemo, useRef, useState } from 'react';
import { Box, Button, Chip, Menu, MenuItem, Stack } from '@mui/material';
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined';
import PersonAddOutlinedIcon from '@mui/icons-material/PersonAddOutlined';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { useForkRef } from '@mui/material/utils';
import RelatedEntityDialog from '@/components/appli/EntitiesForm/RelatedEntityDialog';
import CreatableAutocomplete from '@/components/common/AutoCompleteSearch/CreatableAutocomplete';
import EntityAutocompleteInput from '@/components/common/AutoCompleteSearch/EntityAutocompleteInput';
import DocumentAuthorLabel from '@/components/common/DocumentAuthorLabel';
import { entityOptionForSelector } from '@/helpers/Entity';
import { useEntitySearch, useUserProperties } from '@/hooks';
import { PROTECTED_AUTHOR_LABEL_IDS } from '@/utils/personConstants';
import { DEFAULT_PERSON_TYPE } from '@/utils/personTypes';
import { useRestoreFieldFocus } from '@/hooks/useRestoreFieldFocus';
import { AUTOCOMPLETE_MIN_CHARACTERS } from '@/conf/config';

const PERSONS = ['persons'];
const MIXED_ENTITIES = ['persons', 'organizations'];

const getOptionLabel = option =>
  (option._type === 'organizations' ? option.name : option.nickname) || '';

const isFallbackAuthor = author =>
  author?._type === 'persons' &&
  Object.hasOwn(PROTECTED_AUTHOR_LABEL_IDS, author.id);

const stripType = ({ _type, ...rest }) => rest;

const AuthorsSelect = ({
  authors,
  organizations,
  onChange,
  allowCreation = true,
  allowUnknown = false,
  showAddMe = true,
  required = false,
  inputRef,
  name,
  onBlur,
  errorMessage,
  testId
}) => {
  const { formatMessage } = useIntl();
  const { id, nickname } = useUserProperties();
  const includeOrganizations = organizations !== undefined;
  const value = useMemo(
    () => [
      ...authors.map(author => {
        const option = { ...author, _type: 'persons' };
        if (isFallbackAuthor(option)) {
          return {
            ...option,
            nickname: formatMessage({
              id: PROTECTED_AUTHOR_LABEL_IDS[author.id]
            }),
            type: 'AUTHOR'
          };
        }
        if (id != null && String(author.id) === String(id)) {
          return { ...option, type: DEFAULT_PERSON_TYPE };
        }
        return option;
      }),
      ...(organizations ?? []).map(o => ({ ...o, _type: 'organizations' }))
    ],
    [authors, organizations, formatMessage, id]
  );

  const {
    inputValue,
    setInputValue,
    results,
    isLoading,
    hasError,
    hasSearched
  } = useEntitySearch(includeOrganizations ? MIXED_ENTITIES : PERSONS);

  const [creation, setCreation] = useState(null);
  const [fallbackAnchor, setFallbackAnchor] = useState(null);
  const fallbackButtonId = useId();
  const fallbackMenuId = useId();
  const nativeInputRef = useRef(null);
  const handleInputRef = useForkRef(nativeInputRef, inputRef);
  const wrapperRef = useRef(null);
  useRestoreFieldFocus(creation !== null, nativeInputRef, wrapperRef);

  const applyValue = newValue => {
    const knownAuthors = newValue.filter(author => !isFallbackAuthor(author));
    const selected = knownAuthors.length ? knownAuthors : newValue;
    onChange(
      selected.filter(v => v._type === 'persons').map(stripType),
      selected.filter(v => v._type === 'organizations').map(stripType)
    );
  };

  const hasPerson = personId =>
    authors.some(author => String(author.id) === String(personId));

  const handleChange = (_event, newValue, reason, details) => {
    if (reason === 'selectOption' && isFallbackAuthor(details?.option)) {
      applyValue([details.option]);
    } else {
      applyValue(newValue);
    }
  };

  const selectFallback = (personId, label) => {
    applyValue([
      {
        id: Number(personId),
        nickname: formatMessage({ id: label }),
        _type: 'persons'
      }
    ]);
    setInputValue('');
    setFallbackAnchor(null);
  };

  const handleInputChange = (_event, newValue, reason) => {
    setInputValue(reason === 'reset' || reason === 'clear' ? '' : newValue);
  };

  const handleOpenCreate = entityType => {
    setCreation({ entityType, name: inputValue.trim() });
  };

  const handleEntitySelected = entity => {
    const typed = { ...entity, _type: creation.entityType };
    if (
      !value.some(
        item =>
          String(item.id) === String(entity.id) && item._type === typed._type
      )
    ) {
      applyValue([...value, typed]);
    }
    setInputValue('');
    setCreation(null);
  };

  const emptyText =
    inputValue.trim().length >= AUTOCOMPLETE_MIN_CHARACTERS
      ? formatMessage({ id: 'No results' })
      : formatMessage(
          {
            id: 'Type at least {nbOfChars} character(s)',
            defaultMessage: 'Type at least {nbOfChars} character(s)'
          },
          { nbOfChars: AUTOCOMPLETE_MIN_CHARACTERS }
        );

  const creationActions = [];
  if (allowCreation && hasSearched) {
    creationActions.push({
      id: 'person',
      iconType: 'author',
      label: formatMessage({ id: 'entityCreation.author' }),
      onClick: () => handleOpenCreate('persons'),
      testId: 'create-author-search-button'
    });
    if (includeOrganizations) {
      creationActions.push({
        id: 'organization',
        iconType: 'organization',
        label: formatMessage({ id: 'entityCreation.organization' }),
        onClick: () => handleOpenCreate('organizations'),
        testId: 'create-author-organization-search-button'
      });
    }
  }
  const canAddMe = showAddMe && id != null && !hasPerson(id);
  const options = results.filter(
    option =>
      (includeOrganizations || option._type === 'persons') &&
      (allowUnknown || !isFallbackAuthor(option))
  );

  return (
    <Box ref={wrapperRef} data-testid={testId}>
      <CreatableAutocomplete
        clearOnBlur={false}
        creationActions={creationActions}
        multiple
        value={value}
        options={options}
        onChange={handleChange}
        onInputChange={handleInputChange}
        inputValue={inputValue}
        loading={isLoading}
        getOptionLabel={getOptionLabel}
        renderOption={entityOptionForSelector}
        isOptionEqualToValue={(option, val) =>
          String(option.id) === String(val.id) && option._type === val._type
        }
        filterSelectedOptions
        renderValue={(tagValue, getItemProps) =>
          tagValue.map((option, index) => (
            <Chip
              {...getItemProps({ index })}
              key={`${option._type}-${option.id}`}
              data-testid={`document-author-${option._type}-${option.id}`}
              color="primary"
              label={
                <DocumentAuthorLabel
                  author={option}
                  entityType={option._type}
                />
              }
            />
          ))
        }
        noOptionsText={
          hasError
            ? formatMessage({ id: 'entityCreation.searchFailed' })
            : emptyText
        }
        renderInput={params => (
          <EntityAutocompleteInput
            params={params}
            inputRef={handleInputRef}
            name={name}
            onBlur={onBlur}
            label={formatMessage({ id: 'Authors' })}
            required={required && value.length === 0}
            hasError={hasError}
            errorMessage={errorMessage}
            loading={isLoading}
          />
        )}
      />
      {(canAddMe || allowUnknown) && (
        <Stack
          direction="row"
          useFlexGap
          spacing={0.5}
          sx={{ mt: 0.5, flexWrap: 'wrap' }}>
          {canAddMe && (
            <Button
              type="button"
              size="small"
              variant="text"
              startIcon={<PersonAddOutlinedIcon />}
              sx={{ textTransform: 'none', minHeight: { xs: 44, sm: 36 } }}
              onClick={() =>
                applyValue([...value, { id, nickname, _type: 'persons' }])
              }>
              {formatMessage({ id: 'documentForm.addMe' })}
            </Button>
          )}
          {allowUnknown && (
            <>
              <Button
                id={fallbackButtonId}
                type="button"
                size="small"
                variant="text"
                color="inherit"
                startIcon={<HelpOutlineOutlinedIcon />}
                aria-haspopup="menu"
                aria-controls={fallbackAnchor ? fallbackMenuId : undefined}
                aria-expanded={!!fallbackAnchor}
                onClick={event => setFallbackAnchor(event.currentTarget)}
                sx={{
                  marginInlineStart: 'auto',
                  textTransform: 'none',
                  minHeight: { xs: 44, sm: 36 }
                }}>
                {formatMessage({ id: 'authorDuplicates.unknownAuthor' })}
              </Button>
              <Menu
                id={fallbackMenuId}
                anchorEl={fallbackAnchor}
                open={!!fallbackAnchor}
                onClose={() => setFallbackAnchor(null)}
                slotProps={{ list: { 'aria-labelledby': fallbackButtonId } }}>
                {Object.entries(PROTECTED_AUTHOR_LABEL_IDS).map(
                  ([personId, label]) => (
                    <MenuItem
                      key={personId}
                      onClick={() => selectFallback(personId, label)}>
                      {formatMessage({ id: label })}
                    </MenuItem>
                  )
                )}
              </Menu>
            </>
          )}
        </Stack>
      )}
      {allowCreation && creation && (
        <RelatedEntityDialog
          entityType={creation.entityType}
          defaultName={creation.name}
          onSelect={handleEntitySelected}
          onClose={() => setCreation(null)}
        />
      )}
    </Box>
  );
};

const authorId = PropTypes.oneOfType([
  PropTypes.number,
  PropTypes.string
]).isRequired;
AuthorsSelect.propTypes = {
  authors: PropTypes.arrayOf(
    PropTypes.shape({
      id: authorId,
      nickname: PropTypes.string,
      name: PropTypes.string,
      surname: PropTypes.string,
      type: PropTypes.string
    })
  ).isRequired,
  organizations: PropTypes.arrayOf(
    PropTypes.shape({
      id: authorId,
      name: PropTypes.string
    })
  ),
  onChange: PropTypes.func.isRequired,
  allowCreation: PropTypes.bool,
  allowUnknown: PropTypes.bool,
  showAddMe: PropTypes.bool,
  required: PropTypes.bool,
  inputRef: PropTypes.func,
  name: PropTypes.string,
  onBlur: PropTypes.func,
  errorMessage: PropTypes.string,
  testId: PropTypes.string
};

export default AuthorsSelect;
