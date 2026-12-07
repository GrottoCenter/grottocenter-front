import { createElement } from 'react';
import { FormattedMessage } from 'react-intl';
import { styled } from '@mui/material/styles';
import EntityId from '@/components/common/EntityId';
import { getOrganizationIconSource } from '@/utils/organizationIcons';
import {
  getOrganizationTypeLabelId,
  isOrganizationType
} from '@/utils/organizationTypes';
import {
  getPersonIconSource,
  getPersonTypeLabelId,
  isPersonType
} from '@/utils/personTypes';
import Translate from '@/components/common/Translate';
import {
  DOCUMENT_TYPE_ICONS,
  DOCUMENT_TYPE_FALLBACK_ICON
} from '@/utils/documentTypeHelpers';
import {
  entranceIcon,
  networkIcon,
  massifIcon,
  pointIcon
} from '../assets/icons';

export const EntityIcon = styled('img')`
  height: 30px;
  margin-right: 10px;
  width: 30px;
`;

const EntityTitle = styled('div')`
  font-size: 0.9375rem;
  white-space: nowrap;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const EntityContent = styled('div')`
  flex: 1;
  min-width: 0;
`;

const EntityHeading = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'baseline',
  gap: theme.spacing(0.75),
  '& > bdi': { flexShrink: 0 }
}));

const EntitySubtitle = styled('div')`
  font-size: 0.75rem;
  white-space: nowrap;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const nomelizeSearchEntity = option => {
  let iconSrc;
  let IconComponent;
  let title = option.name; // Default for all entities
  let subtitle = '';
  switch (option._type) {
    case 'persons':
      if (!option.name && !option.surname) {
        title = option.nickname;
      } else {
        title = '';
        if (option.name) title = option.name;
        if (option.surname) title += ` ${option.surname}`;
        title = title.trim();
        if (title !== option.nickname) subtitle = option.nickname;
      }

      iconSrc = getPersonIconSource(option.type);
      break;

    case 'documents': {
      const type = option.type?.name ?? option.type;
      IconComponent = DOCUMENT_TYPE_ICONS[type] ?? DOCUMENT_TYPE_FALLBACK_ICON;
      title = option.title ?? '';
      const maxSubTitleLength = Math.max((title.length - 3) * 1.2, 80);
      subtitle = (option.description ?? '').slice(0, maxSubTitleLength);
      if (option.description?.length > maxSubTitleLength) subtitle += '...';
      break;
    }

    case 'caves':
    case 'entrances': {
      iconSrc =
        option._type === 'caves' && (option.nbEntrances ?? 0) > 1
          ? networkIcon
          : entranceIcon;
      subtitle = option.region ?? '';
      const caveInfo = [];
      if (option.cave?.depth) caveInfo.push(`↕ ${option.cave?.depth}m`);
      if (option?.depth) caveInfo.push(`↕ ${option?.depth}m`);
      if (option.cave?.length) caveInfo.push(`↔ ${option.cave?.length}m`);
      if (option?.length) caveInfo.push(`↔ ${option?.length}m`);
      if (caveInfo.length !== 0)
        subtitle += `${subtitle.length === 0 ? '' : ', '}${caveInfo.join(' ')}`;
      break;
    }

    case 'organizations':
      iconSrc = getOrganizationIconSource(option.type);
      break;

    case 'massifs':
      iconSrc = massifIcon;
      break;

    case 'points':
      title = option.label;
      subtitle = [
        option.city,
        option.region,
        option.countryName ?? option.country
      ]
        .filter(Boolean)
        .join(', ');
      iconSrc = pointIcon;
      break;

    default:
      break;
  }
  return { iconSrc, IconComponent, title, subtitle, id: option.id };
};

export const entityOptionForSelector = (props, option) => {
  const { title, subtitle, id, iconSrc, IconComponent } =
    nomelizeSearchEntity(option);
  const isPerson = option._type === 'persons';
  let typeLabelId = null;
  if (isPerson && isPersonType(option.type))
    typeLabelId = getPersonTypeLabelId(option.type);
  if (option._type === 'organizations' && isOrganizationType(option.type))
    typeLabelId = getOrganizationTypeLabelId(option.type);
  if (option._type === 'documents') {
    const type = option.type?.name ?? option.type;
    if (typeof type === 'string') typeLabelId = type;
  }
  const { key, ...otherProps } = props;
  return createElement(
    'li',
    { ...otherProps, key: key || `${option._type}-${id}` },
    iconSrc && <EntityIcon src={iconSrc} alt="" />,
    IconComponent &&
      (typeLabelId ? (
        <FormattedMessage id={typeLabelId} defaultMessage={typeLabelId}>
          {([typeLabel]) => (
            <EntityIcon
              as={IconComponent}
              color="primary"
              titleAccess={typeLabel}
              data-testid="document-type-icon"
            />
          )}
        </FormattedMessage>
      ) : (
        <EntityIcon
          as={IconComponent}
          color="primary"
          data-testid="document-type-icon"
        />
      )),
    <EntityContent>
      <EntityHeading>
        <EntityTitle title={title}>{title}</EntityTitle>
        <EntityId id={id} label={title} />
      </EntityHeading>
      <EntitySubtitle title={subtitle}>
        {subtitle}
        {subtitle && typeLabelId && ' · '}
        {typeLabelId && <Translate>{typeLabelId}</Translate>}
      </EntitySubtitle>
    </EntityContent>
  );
};
