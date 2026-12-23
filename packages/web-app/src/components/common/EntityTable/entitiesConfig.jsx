import PropTypes from 'prop-types';
import { Box, Chip, Rating, Stack, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import UnreadNotificationIcon from '@mui/icons-material/FiberManualRecord';
import PublishIcon from '@mui/icons-material/Publish';
import { useIntl } from 'react-intl';
import { getPointAssociationUrl } from '@/components/appli/Point/association';
import EntityId from '@/components/common/EntityId';
import {
  canOrganizationExplore,
  getOrganizationTypeLabelId,
  isOrganizationType
} from '@/utils/organizationTypes';
import PersonType from '@/components/common/Person/PersonType';
import DocumentAuthorLabel from '@/components/common/DocumentAuthorLabel';
import DocumentValidationBadge from '@/components/common/DocumentValidationBadge';
import IconLabel from '@/components/common/IconLabel';
import { getDocumentTypeIcon } from '@/utils/documentTypeHelpers';
import { isPersonType } from '@/utils/personTypes';
import AppLink from '../AppLink';
import Translate from '../Translate';
import DataQualityBadge from '../DataQualityBadge';
import CustomIcon from '../CustomIcon';
import OrganizationIcon from '../OrganizationIcon';
import * as CSV from '../../appli/ImportCSV/constants';

// React component (uses useIntl hook) — must be rendered as JSX, not called as a function
const DateTimeCell = ({ value }) => {
  const { formatDate, formatMessage, formatTime } = useIntl();
  if (!value) return null;
  return formatMessage(
    { id: '{dateDay} at {dateHour}' },
    {
      dateDay: formatDate(value),
      dateHour: formatTime(value, { hour: '2-digit', minute: '2-digit' })
    }
  );
};

DateTimeCell.propTypes = {
  value: PropTypes.string
};

const GuidelineScopeCell = ({ guideline }) => {
  const { formatMessage } = useIntl();
  const groups = [
    ['Country', guideline.countries],
    ['Region', guideline.regions],
    ['Massif', guideline.massifs]
  ];

  return (
    <Stack
      direction="row"
      useFlexGap
      sx={{
        flexWrap: 'wrap',
        gap: 0.5
      }}>
      {groups.flatMap(([label, values]) =>
        (values ?? []).map(value => {
          // TODO(api#1782): replace raw IDs with readable labels once the list
          // endpoint guarantees hydrated country, region and massif relations.
          const identifier = value?.name ?? value?.code ?? value?.id ?? value;
          return (
            <Chip
              key={`${label}-${identifier}`}
              size="small"
              variant="outlined"
              label={`${formatMessage({ id: label })}: ${identifier}`}
            />
          );
        })
      )}
    </Stack>
  );
};

GuidelineScopeCell.propTypes = {
  guideline: PropTypes.shape({
    countries: PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.string, PropTypes.shape({})])
    ),
    regions: PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.string, PropTypes.shape({})])
    ),
    massifs: PropTypes.arrayOf(
      PropTypes.oneOfType([PropTypes.number, PropTypes.shape({})])
    )
  }).isRequired
};

// React component so it can render AppLink; stops row click propagation.
const PersonLinkCell = ({ person }) => (
  <AppLink to={`/ui/persons/${person.id}`} onClick={e => e.stopPropagation()}>
    {person.nickname}
  </AppLink>
);

PersonLinkCell.propTypes = {
  person: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    nickname: PropTypes.string
  }).isRequired
};

const RatingCell = ({ value }) => {
  const { formatNumber } = useIntl();
  const rating = Math.round(value * 5) / 10;
  const label = `${formatNumber(rating, { maximumFractionDigits: 1 })}/${formatNumber(5)}`;

  return (
    <Box
      component="span"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <Rating
        value={rating}
        precision={0.1}
        size="small"
        readOnly
        getLabelText={() => label}
        emptyIcon={<StarBorderIcon fontSize="inherit" />}
      />
      <Typography component="span" variant="body2" aria-hidden="true" noWrap>
        {label}
      </Typography>
    </Box>
  );
};

RatingCell.propTypes = {
  value: PropTypes.number.isRequired
};

const cellsRender = {
  rating: value =>
    Number.isFinite(value) && value > 0 ? <RatingCell value={value} /> : null,
  notificationIsRead: value =>
    value ? (
      <CheckIcon color="primary" fontSize="small" />
    ) : (
      <UnreadNotificationIcon color="secondary" fontSize="small" />
    ),
  // Non-entity notifications (IMPORT_COMPLETE) don't carry an entity-shaped
  // "Type" (there is no cave/document/…), so the util leaves entityType/
  // iconPath empty. The presenter picks its own MUI icon + type label to keep
  // the column visually consistent with entity rows on either side.
  notificationEntityType: (value, doc) => (
    <IconLabel
      icon={
        doc.notificationType === 'IMPORT_COMPLETE' ? (
          <PublishIcon fontSize="small" />
        ) : (
          <img src={doc.iconPath} alt="" width={24} height={24} />
        )
      }>
      <Translate>
        {doc.notificationType === 'IMPORT_COMPLETE' ? 'import' : value}
      </Translate>
    </IconLabel>
  ),
  // Non-entity notifications carry no entity name — surface a translated
  // label so the "Name" column still reads at a glance.
  notificationEntityName: (value, doc) =>
    doc.notificationType === 'IMPORT_COMPLETE' ? (
      <Translate>CSV Import</Translate>
    ) : (
      value
    ),
  person: value => {
    if (!value) return false;
    if (value.id && value.nickname) {
      return <PersonLinkCell person={value} />;
    }
    return value;
  },
  keyArray: key => value =>
    !value || !Array.isArray(value)
      ? null
      : value.map(e => e[key]).join(', ') || '-',
  // Documents can be authored by persons (`authors`) and/or organizations
  // (`authorsOrganization`) — merge both into a single column, same as the
  // "Authors" field on the document details page.
  documentAuthors: (_value, doc) => {
    const authors = [
      ...(doc.authors ?? []).map(author => ({ author, entityType: 'persons' })),
      ...(doc.authorsOrganization ?? []).map(author => ({
        author,
        entityType: 'organizations'
      }))
    ];
    return authors.length ? (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {authors.map(({ author, entityType }) => (
          <DocumentAuthorLabel
            key={`${entityType}-${author.id ?? author.nickname ?? author.name}`}
            author={author}
            entityType={entityType}
            alignToFirstLine
          />
        ))}
      </Box>
    ) : null;
  },
  translate: value => (!value ? null : <Translate>{value}</Translate>),
  ellipsis: value =>
    value && value.length > 60 ? `${value.substring(0, 60)}...` : value,
  date: value => (!value ? null : new Date(value).toLocaleDateString()),
  dateTime: value => (!value ? null : <DateTimeCell value={value} />)
};

const placeholder = {
  columns: [{ visible: true, field: 'name', label: 'Name', sortable: false }],
  link: () => false
};

const notifications = {
  columns: [
    {
      visible: true,
      field: 'entityName',
      label: 'Name',
      sortable: false,
      isTitle: true,
      render: cellsRender.notificationEntityName
    },
    {
      visible: true,
      field: 'entityType',
      label: 'Type',
      sortable: false,
      render: cellsRender.notificationEntityType
    },
    {
      visible: true,
      field: 'action',
      label: 'Action',
      sortable: false,
      render: cellsRender.translate
    },
    {
      visible: true,
      field: 'notifier',
      label: 'From',
      sortable: false,
      render: cellsRender.person
    },
    {
      visible: true,
      field: 'dateInscription',
      label: 'Date',
      sortable: false,
      render: cellsRender.dateTime
    },
    {
      visible: true,
      field: 'isRead',
      label: 'Read',
      sortable: false,
      render: cellsRender.notificationIsRead
    }
  ],
  link: doc => doc.link
};

const entityIdColumn = {
  field: 'id',
  label: 'Id',
  visible: false,
  sortable: false,
  isEntityId: true,
  render: value => <EntityId id={value} />
};

const guidelines = {
  icon: <CustomIcon type="guidelines" size={16} />,
  columns: [
    entityIdColumn,
    {
      visible: true,
      field: 'title',
      label: 'Title',
      sortable: false,
      isTitle: true
    },
    {
      visible: true,
      field: 'language',
      label: 'Language',
      sortable: false,
      render: value => value?.refName ?? value?.name ?? value?.id ?? value
    },
    {
      visible: true,
      field: 'scope',
      label: 'Applies to',
      sortable: false,
      render: (_value, guideline) => (
        <GuidelineScopeCell guideline={guideline} />
      )
    },
    {
      visible: true,
      field: 'author',
      label: 'Author',
      sortable: false,
      render: value => value?.nickname ?? value?.name ?? value
    },
    {
      visible: true,
      field: 'dateInscription',
      label: 'Creation date',
      sortable: false,
      render: cellsRender.date
    },
    {
      visible: true,
      field: 'dateReviewed',
      label: 'Last review date',
      sortable: false,
      render: cellsRender.date
    }
  ],
  link: guideline => `/ui/guidelines/${guideline.id}`
};

const massifs = {
  icon: <CustomIcon type="massif" size={16} />,
  columns: [
    entityIdColumn,
    { visible: true, field: 'name', label: 'Name', sortable: true },
    { visible: false, field: 'language', label: 'Language', sortable: true },
    { visible: true, field: 'nbEntrances', label: 'Entrances', sortable: true }
  ],
  link: doc => `/ui/massifs/${doc.id}`
};

const organizations = {
  columns: [
    entityIdColumn,
    {
      visible: true,
      field: 'name',
      label: 'Name',
      sortable: true
    },
    {
      visible: true,
      field: 'type',
      label: 'Type',
      sortable: false,
      render: type => {
        if (!isOrganizationType(type)) return null;
        return (
          <IconLabel
            icon={<OrganizationIcon organizationType={type} size={20} />}>
            <Translate>{getOrganizationTypeLabelId(type)}</Translate>
          </IconLabel>
        );
      }
    },
    { visible: false, field: 'language', label: 'Language', sortable: true },
    { visible: true, field: 'mail', label: 'Email', sortable: false },
    { visible: false, field: 'url', label: 'URL', sortable: false },
    {
      visible: false,
      field: 'isOfficialPartner',
      label: 'Is a partner',
      sortable: true
    },
    { visible: false, field: 'address', label: 'Address', sortable: false },
    {
      visible: false,
      field: 'postalCode',
      label: 'Postal code',
      sortable: true
    },
    { visible: true, field: 'city', label: 'City', sortable: true },
    { visible: true, field: 'county', label: 'County', sortable: true },
    { visible: true, field: 'region', label: 'Region', sortable: true },
    { visible: true, field: 'country', label: 'Country', sortable: true },
    {
      visible: true,
      field: 'nbCavers',
      label: 'Cavers',
      sortable: true,
      render: (value, organization) =>
        canOrganizationExplore(organization.type) ? value : null
    },
    { visible: false, field: 'iso3166', label: 'ISO code', sortable: true },
    {
      visible: false,
      field: 'customMessage',
      label: 'Message',
      sortable: false
    }
  ],
  link: doc => `/ui/organizations/${doc.id}`
};

const persons = {
  icon: <CustomIcon type="person" size={16} alt="" />,
  columns: [
    { ...entityIdColumn, visible: true },
    {
      visible: true,
      field: 'nickname',
      label: 'Username',
      sortable: true,
      isTitle: true
    },
    { visible: true, field: 'name', label: 'First name', sortable: true },
    { visible: true, field: 'surname', label: 'Last name', sortable: true },
    {
      visible: true,
      field: 'type',
      label: 'Type',
      sortable: true,
      render: value =>
        isPersonType(value) ? <PersonType type={value} /> : null
    }
  ],
  link: doc => `/ui/persons/${doc.id}`
};

const entrances = {
  icon: <CustomIcon type="entrance" size={16} />,
  columns: [
    {
      ...entityIdColumn,
      sortable: true,
      apiField: 'numericId'
    },
    { visible: true, field: 'name', label: 'Name', sortable: true },
    { visible: false, field: 'language', label: 'Language', sortable: true },
    { visible: true, field: 'city', label: 'City', sortable: true },
    { visible: false, field: 'county', label: 'County', sortable: true },
    { visible: false, field: 'region', label: 'Region', sortable: true },
    { visible: true, field: 'country', label: 'Country', sortable: true },
    { visible: false, field: 'iso3166', label: 'ISO code', sortable: true },
    { visible: false, field: 'latitude', label: 'Latitude', sortable: false },
    { visible: false, field: 'longitude', label: 'Longitude', sortable: false },
    { visible: false, field: 'altitude', label: 'Altitude', sortable: false },
    {
      visible: false,
      field: 'massifs',
      label: 'Massif',
      sortable: false,
      render: cellsRender.keyArray('name')
    },
    {
      visible: false,
      field: 'cave.name',
      label: 'Network',
      sortable: true,
      render: (name, entrance) => (entrance.cave?.nbEntrances > 1 ? name : null)
    },
    { visible: true, field: 'cave.depth', label: 'Depth', sortable: true },
    { visible: true, field: 'cave.length', label: 'Length', sortable: true },
    {
      visible: false,
      field: 'cave.isDiving',
      label: 'Diving cave',
      sortable: true
    },
    {
      visible: false,
      field: 'cave.temperature',
      label: 'Temperature',
      sortable: true
    },
    {
      visible: true,
      field: 'commentsRating.aestheticism',
      label: 'Interest of the visit',
      sortable: true,
      render: cellsRender.rating
    },
    {
      visible: true,
      field: 'commentsRating.approach',
      label: 'Ease of reach',
      sortable: true,
      render: cellsRender.rating
    },
    {
      visible: true,
      field: 'commentsRating.caving',
      label: 'Ease of move',
      sortable: true,
      render: cellsRender.rating
    },
    {
      visible: false,
      field: 'dateInscription',
      label: 'Creation date',
      sortable: true,
      render: cellsRender.date
    },
    {
      visible: false,
      field: 'dateLastModif',
      label: 'Last modified',
      sortable: true,
      render: cellsRender.date
    },
    {
      visible: true,
      field: 'dataQuality',
      label: 'Data quality',
      sortable: true,
      render: value =>
        value != null ? <DataQualityBadge value={value} size={24} /> : undefined
    }
  ],
  link: doc => `/ui/entrances/${doc.id}`
};

const documents = {
  icon: <CustomIcon type="bibliography" size={16} />,
  columns: [
    entityIdColumn,
    {
      visible: false,
      field: 'creator',
      label: 'Creator',
      sortable: false,
      render: cellsRender.person
    },
    {
      visible: false,
      field: 'dateInscription',
      label: 'Added at',
      sortable: true,
      render: cellsRender.date
    },
    {
      visible: false,
      field: 'reviewer',
      label: 'Reviewer',
      sortable: false,
      render: cellsRender.person
    },
    {
      visible: false,
      field: 'validator',
      label: 'Validator',
      sortable: false,
      render: cellsRender.person
    },
    {
      visible: false,
      field: 'creatorComment',
      label: 'Creator comment',
      sortable: false
    },
    { visible: false, field: 'language', label: 'Language', sortable: true },
    {
      visible: true,
      field: 'type',
      label: 'Type',
      sortable: true,
      render: type => {
        if (!type) return null;
        const TypeIcon = getDocumentTypeIcon(type);
        return (
          <IconLabel
            alignToFirstLine
            icon={
              <TypeIcon
                color="primary"
                fontSize="small"
                data-testid="document-type-icon"
              />
            }>
            <Translate>{type}</Translate>
          </IconLabel>
        );
      }
    },
    {
      visible: true,
      field: 'title',
      isTitle: true,
      label: 'Title',
      sortable: true,
      renderAdornment: document => (
        <DocumentValidationBadge
          validationStatus={document.validationStatus}
          compact
        />
      )
    },
    {
      visible: true,
      field: 'hasFiles',
      label: 'File available',
      sortable: true
    },
    {
      visible: true,
      field: 'description',
      label: 'Description',
      sortable: false,
      render: cellsRender.ellipsis
    },
    {
      visible: false,
      field: 'datePublication',
      label: 'Publication date',
      sortable: true
    },
    {
      visible: true,
      field: 'authors',
      label: 'Author',
      sortable: true,
      render: cellsRender.documentAuthors,
      apiField: 'authors.nickname',
      sortField: 'authorsSort'
    },
    { visible: false, field: 'library.name', label: 'Library', sortable: true },
    {
      visible: false,
      field: 'editor.name',
      label: 'Editor',
      sortable: true,
      render: (value, doc) =>
        value ? (
          <IconLabel
            alignToFirstLine
            icon={
              <OrganizationIcon organizationType={doc.editor.type} size={18} />
            }>
            {value}
          </IconLabel>
        ) : null
    },
    { visible: true, field: 'parent.title', label: 'Parent', sortable: true },
    { visible: false, field: 'issue', label: 'Issue', sortable: true },
    { visible: false, field: 'pages', label: 'Pages', sortable: true },
    {
      visible: false,
      field: 'identifierType',
      label: 'Identifier type',
      sortable: true
    },
    { visible: true, field: 'identifier', label: 'Identifier', sortable: true },
    { visible: false, field: 'license', label: 'License', sortable: true },
    {
      visible: false,
      field: 'subjects',
      label: 'Subjects',
      sortable: false,
      render: cellsRender.keyArray('code')
    },
    {
      visible: true,
      field: 'iso3166',
      label: 'Country / Region',
      sortable: false,
      render: cellsRender.keyArray('iso'),
      apiField: 'iso3166.iso'
    },
    {
      visible: false,
      field: 'importSource',
      label: 'Import source',
      sortable: true
    },
    { visible: false, field: 'importId', label: 'Import Id', sortable: true },
    { visible: false, field: 'cave.name', label: 'Cave', sortable: true },
    {
      visible: false,
      field: 'entrances',
      label: 'Entrances',
      sortable: true,
      render: cellsRender.keyArray('name'),
      sortField: 'entrancesSort'
    },
    {
      visible: false,
      field: 'massifs',
      label: 'Massifs',
      sortable: false,
      render: cellsRender.keyArray('name')
    }
  ],
  link: doc => `/ui/documents/${doc.id}`
};

const commonCSVColumns = [
  { visible: false, field: CSV.ID, label: 'Id', sortable: false },
  {
    visible: true,
    field: CSV.DESCRIPTION_DOCUMENT_TITLE,
    label: 'Title of the document',
    sortable: false
  },
  {
    visible: false,
    field: CSV.MODIFICATION_DATE,
    label: 'Modification date',
    sortable: false
  },
  { visible: false, field: CSV.LABEL, label: 'Label', sortable: false },
  {
    visible: false,
    field: CSV.LABEL_LANGUAGE,
    label: 'Label language',
    sortable: false
  },
  { visible: false, field: CSV.TYPE, label: 'Type', sortable: false },
  { visible: true, field: CSV.LICENSE, label: 'License', sortable: false },
  {
    visible: false,
    field: CSV.ALTERNATE_NAME,
    label: 'Alternate name',
    sortable: false
  },
  {
    visible: false,
    field: CSV.ATTRIBUTION_NAME,
    label: 'Attribution name',
    sortable: false
  },
  {
    visible: false,
    field: CSV.ATTRIBUTION_URL,
    label: 'Attribution URL',
    sortable: false
  },
  {
    visible: false,
    field: CSV.CREATION_DATE,
    label: 'Creation date',
    sortable: false
  },
  {
    visible: false,
    field: CSV.DESCRIPTION_DOCUMENT,
    label: 'Document description',
    sortable: false
  },
  {
    visible: false,
    field: CSV.DESCRIPTION_DOCUMENT_CREATOR,
    label: 'Author of the document description',
    sortable: false
  },
  {
    visible: false,
    field: CSV.DESCRIPTION_DOCUMENT_LANGUAGE,
    label: 'Language of the document description',
    sortable: false
  }
];

const csvImportEntrances = {
  columns: [
    ...commonCSVColumns,
    {
      visible: false,
      field: CSV.CONTAINED_IN_PLACE,
      label: 'Schema: contained in place',
      sortable: false
    },
    {
      visible: true,
      field: CSV.COUNTRY_CODE,
      label: 'Country',
      sortable: false
    },
    {
      visible: false,
      field: CSV.DESCRIPTION_LOCATION,
      label: 'Location description',
      sortable: false
    },
    {
      visible: true,
      field: CSV.DESCRIPTION_LOCATION_TITLE,
      label: 'Title of the location description',
      sortable: false
    },
    {
      visible: false,
      field: CSV.DESCRIPTION_LOCATION_CREATOR,
      label: 'Author of the location description',
      sortable: false
    },
    {
      visible: false,
      field: CSV.DESCRIPTION_LOCATION_LANGUAGE,
      label: 'Language of the location description',
      sortable: false
    },
    {
      visible: false,
      field: CSV.DISCOVERED_BY,
      label: 'Discovered by',
      sortable: false
    },
    { visible: true, field: CSV.LATITUDE, label: 'Latitude', sortable: false },
    {
      visible: true,
      field: CSV.LONGITUDE,
      label: 'Longitude',
      sortable: false
    },
    { visible: true, field: CSV.LENGTH, label: 'Length', sortable: false },
    {
      visible: true,
      field: CSV.VERTICAL_EXTEND,
      label: 'Vertical extend',
      sortable: false
    },
    {
      visible: false,
      field: CSV.EXTEND_ABOVE,
      label: 'Extend above',
      sortable: false
    },
    {
      visible: false,
      field: CSV.EXTEND_BELOW,
      label: 'Extend below',
      sortable: false
    },
    { visible: false, field: CSV.ALTITUDE, label: 'Altitude', sortable: false },
    {
      visible: false,
      field: CSV.PRECISION,
      label: 'Precision',
      sortable: false
    }
  ],
  link: () => false
};

const csvImportDocuments = {
  columns: [
    ...commonCSVColumns,
    {
      visible: true,
      field: CSV.DOCUMENT_TYPE,
      label: 'Document type',
      sortable: false
    },
    { visible: true, field: CSV.CREATOR, label: 'Author', sortable: false },
    { visible: true, field: CSV.DATE, label: 'Date', sortable: false },
    { visible: false, field: CSV.FORMAT, label: 'Format', sortable: false },
    {
      visible: false,
      field: CSV.IDENTIFIER,
      label: 'Identifier',
      sortable: false
    },
    {
      visible: false,
      field: CSV.IS_PART_OF,
      label: 'Document parent',
      sortable: false
    },
    { visible: true, field: CSV.LANGUAGE, label: 'Language', sortable: false },
    {
      visible: true,
      field: CSV.PUBLISHER,
      label: 'Publisher',
      sortable: false
    },
    {
      visible: true,
      field: CSV.REFERENCES,
      label: 'References',
      sortable: false
    },
    { visible: true, field: CSV.SOURCE, label: 'Source', sortable: false },
    { visible: true, field: CSV.SUBJECT, label: 'Subject', sortable: false },
    {
      visible: false,
      field: CSV.UNDERGROUND,
      label: 'Related to underground cavity',
      sortable: false
    }
  ],
  link: () => false
};

const duplicate = {
  columns: [
    { visible: false, field: 'id', label: 'Duplicate id', sortable: false },
    { visible: true, field: 'docId', label: 'Id', sortable: false },
    { visible: true, field: 'name', label: 'Name', sortable: false }
  ],
  link: () => false
};

const points = {
  icon: <CustomIcon type="point" size={16} />,
  columns: [
    {
      visible: true,
      field: 'id',
      label: 'Id',
      sortable: false
    },
    {
      visible: true,
      field: 'label',
      label: 'Name',
      sortable: false,
      isTitle: true
    },
    {
      visible: true,
      field: 'association',
      label: 'Entrance or network',
      sortable: false,
      render: value =>
        value && (
          <AppLink
            to={getPointAssociationUrl(value)}
            onClick={event => event.stopPropagation()}>
            {value.name || `#${value.id}`}
          </AppLink>
        )
    },
    {
      visible: true,
      field: 'underground',
      label: 'points.underground',
      sortable: false
    },
    {
      visible: true,
      field: 'dateInscription',
      label: 'Creation date',
      sortable: false,
      render: cellsRender.date
    },
    {
      visible: true,
      field: 'dateReviewed',
      label: 'Last update',
      sortable: false,
      render: cellsRender.date
    },
    {
      visible: true,
      field: 'countryName',
      label: 'Country',
      sortable: false,
      render: (value, point) => value ?? point.country
    },
    {
      visible: true,
      field: 'region',
      label: 'Region',
      sortable: false
    },
    {
      visible: true,
      field: 'county',
      label: 'County',
      sortable: false
    },
    {
      visible: true,
      field: 'city',
      label: 'City',
      sortable: false
    }
  ],
  link: point => `/ui/points/${point.id}`
};

const o = {
  points,
  associatedPoints: {
    ...points,
    columns: points.columns.filter(column =>
      ['id', 'label', 'underground'].includes(column.field)
    )
  },
  placeholder,
  persons,
  organizations,
  massifs,
  entrances,
  documents,
  notifications,
  guidelines,
  csvImportEntrances,
  csvImportDocuments,
  duplicate
};
export default o;
