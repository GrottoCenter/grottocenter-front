import PropTypes from 'prop-types';
import { Marker, Popup } from 'react-leaflet';
import { Box, Typography } from '@mui/material';
import AlternateEmailIcon from '@mui/icons-material/AlternateEmail';
import LocationCityIcon from '@mui/icons-material/LocationCity';
import LanguageIcon from '@mui/icons-material/Language';
import Linkify from 'linkify-react';
import { useIntl } from 'react-intl';
import { isMobile } from 'react-device-detect';

import { getOrganizationMarker } from '@/components/common/Maps/common/Markers/Components/OrganizationMarker';
import CustomIcon from '@/components/common/CustomIcon';
import OrganizationIcon from '@/components/common/OrganizationIcon';
import ProfileAvatar from '@/components/common/ProfileAvatar';
import InfoPanel, {
  INFO_SECTION_DIVIDER_SX
} from '@/components/common/InfoPanel';
import IconLabel from '@/components/common/IconLabel';
import { Property } from '@/components/common/Properties';
import {
  canOrganizationExplore,
  getOrganizationTypeLabelId
} from '@/utils/organizationTypes';
import CustomMapContainer from '../../common/Maps/common/MapContainer';
import MultilinesTypography from '../../common/MultilinesTypography';
import OrganizationPopup from '../../common/Maps/common/Markers/Components/OrganizationPopup';
import { GrottoFullPropTypes } from '../../../types/grotto.type';
import linkifyOptions from '../../../helpers/linkifyOptions';

const ORGANIZATION_LOGO_SIZE = 128;

const StatItem = ({ iconType, alt, count, label }) => (
  <Property
    icon={<CustomIcon type={iconType} alt={alt} />}
    label={label}
    value={String(count)}
    flexBasis="auto"
  />
);

StatItem.propTypes = {
  iconType: PropTypes.oneOf(['caver', 'bibliography', 'network', 'entrance'])
    .isRequired,
  alt: PropTypes.string.isRequired,
  count: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired
};

const Details = ({ organization }) => {
  const { formatMessage } = useIntl();
  const hasExploration = canOrganizationExplore(organization.type);

  let position = [];
  if (organization?.latitude != null && organization?.longitude != null) {
    position = [organization.latitude, organization.longitude];
  }

  const hasAddress =
    organization.address ||
    organization.postalCode ||
    organization.city ||
    organization.county ||
    organization.region;

  const addressText = [
    organization.address,
    organization.postalCode,
    organization.city,
    organization.county && `- ${organization.county}`,
    organization.region && `- ${organization.region}`
  ]
    .filter(Boolean)
    .join(' ');

  const nbCavers = (organization.cavers ?? []).length;
  const nbEntrances = (organization.exploredEntrances ?? []).length;
  const nbNetworks = (organization.exploredNetworks ?? []).length;
  const documentsCount =
    (organization.authoredCount ?? 0) + (organization.publishedCount ?? 0);
  const documentsLabel = formatMessage({ id: 'Documents' });

  const hasLogo = Boolean(organization.avatarUrl);
  const hasContact = Boolean(
    hasAddress || organization.mail || organization.url
  );
  const hasInfo = hasContact || Boolean(organization.customMessage);
  const hasPosition = position.length > 0;
  let mobileAreas = hasPosition ? '"summary" "map" "info"' : '"summary" "info"';
  let desktopAreas = hasPosition
    ? '"map summary" "map info"'
    : '"summary" "info"';
  if (hasLogo) {
    mobileAreas = hasPosition ? '"map" "info"' : '"info"';
    desktopAreas = mobileAreas;
    if (hasPosition && hasInfo) desktopAreas = '"map info"';
    else if (hasPosition) desktopAreas = '"map"';
  }
  const organizationSummary = (
    <InfoPanel
      framed={false}
      testId="organization-summary"
      sx={{
        gridArea: hasLogo ? undefined : 'summary',
        containerType: 'inline-size',
        display: 'flex',
        alignItems: hasLogo ? 'stretch' : 'center',
        flexDirection: hasLogo ? 'column' : 'row',
        flexWrap: 'wrap',
        gap: 2
      }}>
      <Box
        data-testid="organization-type"
        sx={{
          flex: hasLogo ? '0 1 auto' : { xs: '1 1 100%', sm: '1 1 11rem' },
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 2
        }}>
        <Box sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>
          <Property
            label={formatMessage({ id: 'organizationType.label' })}
            icon={<OrganizationIcon organizationType={organization.type} />}
            value={
              <span data-testid="organization-type-label">
                {formatMessage({
                  id: getOrganizationTypeLabelId(organization.type)
                })}
              </span>
            }
            flexBasis="auto"
          />
        </Box>
      </Box>
      <Box
        data-testid="organization-statistics"
        sx={{
          flex: hasLogo ? '0 1 auto' : { xs: '1 1 100%', sm: '4 1 22rem' },
          minWidth: 0,
          display: 'grid',
          gridTemplateColumns: hasExploration
            ? 'repeat(2, minmax(0, 1fr))'
            : 'minmax(0, 1fr)',
          '@container (min-width: 22rem)': {
            gridTemplateColumns: {
              sm: hasExploration
                ? 'repeat(4, minmax(0, 1fr))'
                : 'minmax(0, 1fr)'
            }
          },
          gap: 1
        }}>
        {hasExploration && (
          <StatItem
            iconType="caver"
            alt="cavers"
            count={nbCavers}
            label={formatMessage({ id: 'members' })}
          />
        )}
        <StatItem
          iconType="bibliography"
          alt={documentsLabel}
          count={documentsCount}
          label={documentsLabel}
        />
        {hasExploration && (
          <StatItem
            iconType="network"
            alt="networks"
            count={nbNetworks}
            label={formatMessage({ id: 'Networks' })}
          />
        )}
        {hasExploration && (
          <StatItem
            iconType="entrance"
            alt="entrances"
            count={nbEntrances}
            label={formatMessage({ id: 'Entrances' })}
          />
        )}
      </Box>
    </InfoPanel>
  );

  return (
    <Box
      data-testid="organization-properties"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {hasLogo && (
        <Box
          data-testid="organization-presentation"
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: `${ORGANIZATION_LOGO_SIZE}px minmax(0, 1fr)`
            },
            gap: { xs: 2, sm: 3 },
            alignItems: 'start'
          }}>
          <Box
            data-testid="organization-logo"
            sx={{ justifySelf: { xs: 'center', sm: 'start' } }}>
            <ProfileAvatar
              avatarUrl={organization.avatarUrl}
              name={organization.name}
              organizationType={organization.type}
              isOrganization
              size={ORGANIZATION_LOGO_SIZE}
            />
          </Box>
          {organizationSummary}
        </Box>
      )}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm:
              position.length > 0 && (!hasLogo || hasInfo)
                ? 'repeat(2, minmax(0, 1fr))'
                : 'minmax(0, 1fr)'
          },
          gridTemplateAreas: {
            xs: mobileAreas,
            sm: desktopAreas
          },
          gridTemplateRows: hasLogo ? undefined : { sm: 'auto 1fr' },
          columnGap: { xs: 1.5, sm: 3 },
          rowGap: 1.5,
          ...(hasLogo && (hasPosition || hasInfo) && INFO_SECTION_DIVIDER_SX)
        }}>
        {!hasLogo && organizationSummary}

        {/* LEFT: Map only */}
        {position.length > 0 && (
          <Box
            data-testid="organization-map"
            sx={theme => ({
              gridArea: 'map',
              minWidth: 0,
              ...(!hasLogo && {
                [theme.breakpoints.down('sm')]: INFO_SECTION_DIVIDER_SX
              })
            })}>
            <CustomMapContainer
              wholePage={false}
              rounded
              sx={{
                minHeight: { xs: 240, sm: 400 },
                height: { xs: 240, sm: '100%' }
              }}
              dragging={!isMobile}
              viewport={null}
              scrollWheelZoom={false}
              zoom={14}
              center={position}>
              <Marker
                icon={getOrganizationMarker(organization)}
                position={position}>
                <Popup>
                  <OrganizationPopup organization={organization} />
                </Popup>
              </Marker>
            </CustomMapContainer>
          </Box>
        )}
        {/* Contact and description below the summary on desktop. */}
        {hasInfo && (
          <Box
            sx={theme => ({
              gridArea: 'info',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
              '& > * + *': INFO_SECTION_DIVIDER_SX,
              ...(!hasLogo && INFO_SECTION_DIVIDER_SX),
              ...(hasLogo &&
                hasPosition && {
                  [theme.breakpoints.down('sm')]: INFO_SECTION_DIVIDER_SX
                })
            })}>
            {hasContact && (
              <InfoPanel
                framed={false}
                testId="organization-contact"
                title={formatMessage({ id: 'Contact' })}
                titleVariant="h4">
                {hasAddress && (
                  <IconLabel
                    alignToFirstLine
                    icon={
                      <LocationCityIcon
                        color="primary"
                        sx={{ fontSize: 24, flexShrink: 0 }}
                      />
                    }>
                    <Typography component="span">{addressText}</Typography>
                  </IconLabel>
                )}
                {organization.mail && (
                  <IconLabel
                    alignToFirstLine
                    icon={
                      <AlternateEmailIcon
                        color="primary"
                        sx={{ fontSize: 24, flexShrink: 0 }}
                      />
                    }>
                    <Typography component="span">
                      <Linkify options={linkifyOptions}>
                        {organization.mail}
                      </Linkify>
                    </Typography>
                  </IconLabel>
                )}
                {organization.url && (
                  <IconLabel
                    alignToFirstLine
                    icon={
                      <LanguageIcon
                        color="primary"
                        sx={{ fontSize: 24, flexShrink: 0 }}
                      />
                    }>
                    <Typography component="span">
                      <Linkify options={linkifyOptions}>
                        {organization.url}
                      </Linkify>
                    </Typography>
                  </IconLabel>
                )}
              </InfoPanel>
            )}

            {organization.customMessage && (
              <InfoPanel
                framed={false}
                title={formatMessage({ id: 'Description' })}
                titleVariant="h4">
                <MultilinesTypography>
                  <Linkify options={linkifyOptions}>
                    {organization.customMessage}
                  </Linkify>
                </MultilinesTypography>
              </InfoPanel>
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
};

Details.propTypes = { organization: GrottoFullPropTypes };

export default Details;
