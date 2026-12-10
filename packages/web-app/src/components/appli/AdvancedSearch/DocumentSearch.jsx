import { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box } from '@mui/material';
import {
  useDocumentTypes,
  useSubjects,
  startAdvancedSearch,
  resetAdvancedSearch
} from '../../../hooks';
import {
  DOCUMENT_TYPE_ICONS,
  DOCUMENT_TYPE_FALLBACK_ICON
} from '../../../utils/documentTypeHelpers';
import {
  SUBJECT_DEPTH_STYLES,
  getSubjectCode,
  sortSubjects
} from '../../../utils/subjectHelpers';
import Translate from '../../common/Translate';

import useSearchFilter from '../../../hooks/useSearchFilter';
import {
  ActiveFilterChips,
  SearchForm,
  SearchFormContainer,
  SearchFieldset,
  SearchText,
  SearchNumberText,
  SearchTextAutocomplete,
  SearchSelect,
  SearchBooleanToggle,
  SearchMatchAllFieldsToogle,
  SearchActionButtons,
  SearchFilterAccordion,
  countActiveFilters
} from './SearchElements';
import SearchInput from '../../common/SearchInput';
import { ADVANCED_SEARCH_TYPES } from '../../../conf/config';
import { getStoredRowsPerPage } from '../../common/EntityTable';

const FILTER_LABELS = {
  title: 'Title',
  description: 'Description',
  type: 'Document type',
  hasFiles: 'File available',
  'subjects.code': 'Subjects',
  identifierType: 'Identifier type',
  identifier: 'Identifier',
  importSource: 'Source',
  importId: 'Source ID',
  datePublication: 'Publication date',
  'iso3166.iso': 'Country / Region',
  license: 'License',
  pages: 'Pages',
  'authors.nickname': 'Author',
  'authorsOrganization.name': 'Organization author',
  'editor.name': 'Editor',
  'library.name': 'Library',
  issue: 'Issue',
  'parent.title': 'Parent',
  'cave.name': 'Network name',
  'entrances.name': 'Entrance',
  'massifs.name': 'Massif'
};

// Fields whose stored value is itself a translation key (e.g. document type name, subject code)
const TRANSLATABLE_VALUE_FIELDS = new Set(['type', 'subjects.code']);

const initialFilterState = {
  title: '',
  description: '',
  type: '',
  hasFiles: '',
  'subjects.code': '',
  identifierType: '',
  identifier: '',
  importSource: '',
  importId: '',
  datePublication: '',
  'iso3166.iso': '',
  license: '',
  pages: '',
  'authors.nickname': '',
  'authorsOrganization.name': '',
  'editor.name': '',
  'library.name': '',
  issue: '',
  'parent.title': '',
  'cave.name': '',
  'entrances.name': '',
  'massifs.name': ''
};

const SubjectEntry = ({ subject }) => {
  const { formatMessage } = useIntl();
  const code = getSubjectCode(subject);
  const depth = code.split('.').length - 1;
  return (
    <Box sx={SUBJECT_DEPTH_STYLES[Math.min(depth, 3)]}>
      {code}&nbsp;&nbsp;
      {formatMessage({ id: code, defaultMessage: subject.subject })}
    </Box>
  );
};
SubjectEntry.propTypes = {
  subject: PropTypes.shape({
    code: PropTypes.string,
    subject: PropTypes.string
  })
};

const DocumentSearch = ({
  initialFilter = {},
  lockedFilter = [],
  includePendingDocuments = false,
  initialSearch
}) => {
  const { formatMessage } = useIntl();
  const mergedInitialState = useMemo(
    () => ({ ...initialFilterState, ...initialFilter }),
    [initialFilter]
  );
  const { filterState, updateFilter, handleRemoveFilter, resetFilter } =
    useSearchFilter(mergedInitialState, lockedFilter, initialSearch?.filter);
  const [query, setQuery] = useState(initialSearch?.query ?? '');
  const [matchAllFields, setMatchAllFields] = useState(
    initialSearch?.matchAllFields ?? true
  );
  const [advancedExpanded, setAdvancedExpanded] = useState(false);
  const searchEntity = ADVANCED_SEARCH_TYPES.DOCUMENTS;

  const { data: documentTypes = [] } = useDocumentTypes();
  const { data: subjects = [] } = useSubjects();

  const startAdvancedsearch = (
    overrideQuery,
    overrideFilter,
    overrideMatchAll
  ) =>
    startAdvancedSearch({
      entity: searchEntity,
      query: overrideQuery !== undefined ? overrideQuery : query,
      filter: overrideFilter !== undefined ? overrideFilter : filterState,
      matchAllFields:
        overrideMatchAll !== undefined ? overrideMatchAll : matchAllFields,
      ...(includePendingDocuments && { includePendingDocuments: true }),
      size: getStoredRowsPerPage()
    });

  const filterableKeys = [
    'title',
    'description',
    'hasFiles',
    'subjects.code',
    'identifierType',
    'identifier',
    'importSource',
    'importId',
    'datePublication',
    'iso3166.iso',
    'license',
    'pages',
    'authors.nickname',
    'authorsOrganization.name',
    'editor.name',
    'library.name',
    'issue',
    'parent.title',
    'cave.name',
    'entrances.name',
    'massifs.name'
  ].filter(key => !lockedFilter.includes(key));

  const advancedFilterCount = countActiveFilters(filterState, filterableKeys);

  const docTypeOptions = useMemo(
    () =>
      documentTypes
        .filter(e => e.isAvailable)
        .map(e => {
          const Icon =
            DOCUMENT_TYPE_ICONS[e.name] ?? DOCUMENT_TYPE_FALLBACK_ICON;
          return [
            e.name,
            <Box
              key={e.name}
              sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Icon sx={{ fontSize: 18, color: 'text.secondary' }} />
              <Translate>{e.name}</Translate>
            </Box>
          ];
        }),
    [documentTypes]
  );

  const sortedSubjectOptions = useMemo(
    () =>
      sortSubjects(subjects).map(e => [
        e.code,
        <SubjectEntry key={e.code} subject={e} />
      ]),
    [subjects]
  );

  const hasClearableFilters =
    query !== '' ||
    advancedFilterCount > 0 ||
    (!lockedFilter.includes('type') && Boolean(filterState.type));

  const handleClearAll = () => {
    setQuery('');
    setMatchAllFields(true);
    resetFilter();
    setAdvancedExpanded(false);
    resetAdvancedSearch();
    // Override params are required: React state updates from the calls above are async,
    // so filterState/query/matchAllFields still hold stale values at this point.
    startAdvancedsearch('', mergedInitialState, true);
  };

  return (
    <SearchForm onSubmit={() => startAdvancedsearch()}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 0.5,
          alignItems: { sm: 'center' },
          width: '100%'
        }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <SearchInput
            onChange={e => setQuery(e)}
            value={query}
            placeholder={formatMessage({ id: 'Search for a document...' })}
          />
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 220 } }}>
          <SearchSelect
            label="Document type"
            optionDescription="All document types"
            options={docTypeOptions}
            onChange={e => updateFilter('type', e)}
            value={filterState.type}
            sx={{ mx: { xs: 0.25, sm: '4px' } }}
          />
        </Box>
      </Box>
      <SearchFilterAccordion
        filterCount={advancedFilterCount}
        expanded={advancedExpanded}
        onExpandedChange={setAdvancedExpanded}>
        <SearchFieldset title="Content" isMultiline>
          <SearchFormContainer>
            <SearchText
              label="Title"
              onChange={e => updateFilter('title', e)}
              value={filterState.title}
            />
            <SearchText
              label="Description"
              onChange={e => updateFilter('description', e)}
              value={filterState.description}
            />
            <SearchSelect
              label="Subjects"
              optionDescription="All subjects"
              options={sortedSubjectOptions}
              onChange={e => updateFilter('subjects.code', e)}
              value={filterState['subjects.code']}
            />
          </SearchFormContainer>
          {!lockedFilter.includes('hasFiles') && (
            <Box sx={{ mt: 1 }}>
              <SearchBooleanToggle
                label="File available"
                allLabel="All"
                value={filterState.hasFiles}
                onChange={value => updateFilter('hasFiles', value)}
                sx={{ mx: 0, alignItems: 'flex-start' }}
              />
            </Box>
          )}
        </SearchFieldset>

        <SearchFieldset title="Attributes" isMultiline>
          <SearchFormContainer>
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="identifierType"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="Identifier type"
              onChange={e => updateFilter('identifierType', e)}
              value={filterState.identifierType}
            />
            <SearchText
              label="Identifier"
              onChange={e => updateFilter('identifier', e)}
              value={filterState.identifier}
            />
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="importSource"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="Source"
              onChange={e => updateFilter('importSource', e)}
              value={filterState.importSource}
            />
            <SearchNumberText
              label="Source ID"
              onChange={e => updateFilter('importId', e)}
              value={filterState.importId}
            />
          </SearchFormContainer>
          <SearchFormContainer>
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="datePublication"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="Publication date"
              onChange={e => updateFilter('datePublication', e)}
              value={filterState.datePublication}
            />
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="iso3166.iso"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="Country / Region"
              onChange={e => updateFilter('iso3166.iso', e)}
              value={filterState['iso3166.iso']}
            />
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="license"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="License"
              onChange={e => updateFilter('license', e)}
              value={filterState.license}
            />
            <SearchNumberText
              label="Pages"
              min={1}
              onChange={e => updateFilter('pages', e)}
              value={filterState.pages}
            />
          </SearchFormContainer>
        </SearchFieldset>

        <SearchFieldset
          title="Contributors"
          containerSx={{ justifyContent: 'flex-start' }}>
          {!lockedFilter.includes('authors.nickname') && (
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="authors.nickname"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="Author"
              onChange={e => updateFilter('authors.nickname', e)}
              value={filterState['authors.nickname']}
            />
          )}
          {!lockedFilter.includes('authorsOrganization.name') && (
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="authorsOrganization.name"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="Organization author"
              onChange={e => updateFilter('authorsOrganization.name', e)}
              value={filterState['authorsOrganization.name']}
            />
          )}
          {!lockedFilter.includes('editor.name') && (
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="editor.name"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="Editor"
              onChange={e => updateFilter('editor.name', e)}
              value={filterState['editor.name']}
            />
          )}
          <SearchTextAutocomplete
            ressourceType={searchEntity}
            includePendingDocuments={includePendingDocuments}
            ressourceField="library.name"
            ressourceFilter={matchAllFields ? filterState : {}}
            label="Library"
            onChange={e => updateFilter('library.name', e)}
            value={filterState['library.name']}
          />
        </SearchFieldset>

        <SearchFieldset title="Linked entities" isMultiline>
          <SearchFormContainer sx={{ justifyContent: 'flex-start' }}>
            <SearchTextAutocomplete
              ressourceType={searchEntity}
              includePendingDocuments={includePendingDocuments}
              ressourceField="issue"
              ressourceFilter={matchAllFields ? filterState : {}}
              label="Issue"
              onChange={e => updateFilter('issue', e)}
              value={filterState.issue}
            />
            <SearchText
              label="Parent"
              onChange={e => updateFilter('parent.title', e)}
              value={filterState['parent.title']}
            />
          </SearchFormContainer>
          <SearchFormContainer sx={{ justifyContent: 'flex-start' }}>
            <SearchText
              label="Cave"
              onChange={e => updateFilter('cave.name', e)}
              value={filterState['cave.name']}
            />
            <SearchText
              label="Entrance"
              onChange={e => updateFilter('entrances.name', e)}
              value={filterState['entrances.name']}
            />
            <SearchText
              label="Massif"
              onChange={e => updateFilter('massifs.name', e)}
              value={filterState['massifs.name']}
            />
          </SearchFormContainer>
        </SearchFieldset>

        <SearchMatchAllFieldsToogle
          isChecked={matchAllFields}
          onChange={e => setMatchAllFields(e)}
        />
      </SearchFilterAccordion>
      <ActiveFilterChips
        filterState={filterState}
        query={query}
        queryLabel="Document"
        onRemoveFilter={handleRemoveFilter}
        onClearQuery={() => setQuery('')}
        onClearAll={hasClearableFilters ? handleClearAll : undefined}
        labelMap={FILTER_LABELS}
        translatableValueFields={TRANSLATABLE_VALUE_FIELDS}
        lockedKeys={lockedFilter}
      />
      <SearchActionButtons />
    </SearchForm>
  );
};

DocumentSearch.propTypes = {
  initialFilter: PropTypes.shape({}),
  lockedFilter: PropTypes.arrayOf(PropTypes.string),
  includePendingDocuments: PropTypes.bool,
  initialSearch: PropTypes.shape({
    query: PropTypes.string,
    filter: PropTypes.shape({}),
    matchAllFields: PropTypes.bool
  })
};

export default DocumentSearch;
