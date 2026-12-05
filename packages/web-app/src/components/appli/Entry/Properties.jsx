import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { styled } from '@mui/material/styles';
import {
  Box,
  Button,
  Collapse,
  LinearProgress,
  Typography
} from '@mui/material';
import { ExpandLess, ExpandMore, WarningAmber } from '@mui/icons-material';
import MapIcon from '@mui/icons-material/Map';
import AppLink from '@/components/common/AppLink';
import InfoPanel, {
  INFO_SECTION_DIVIDER_SX
} from '@/components/common/InfoPanel';
import {
  SECTION_TITLE_ACTION_BUTTON_SX,
  TOUCH_SECTION_ACTION_BUTTON_SX
} from '@/components/common/sectionActionButtonStyles';
import { useAnchorScroll, useCoordinatePreference, getCRSLabel } from '@/hooks';
import CoordinateDisplay from '../../common/CoordinateDisplay';

import DataQualityBadge from '../../common/DataQualityBadge';
import DataQualityHelpButton from '../../common/DataQualityBadge/DataQualityHelpButton';
import { getDataQualityLabelKey } from '../../../utils/dataQuality';

import CustomIcon from '../../common/CustomIcon';
import { Property } from '../../common/Properties';
import InterestSummary from './InterestSummary';
import EntrancePhotoButton from './EntrancePhotoButton';
import {
  EntrancePropTypes,
  DataQualityPropTypes
} from '../../../types/entrance.type';
import {
  DepthProperty,
  LengthProperty,
  TemperatureProperty,
  DivingProperty,
  OrganizationProperty,
  HasBatProperty,
  DangerFloodingProperty,
  DangerCO2Property,
  NeedCleanGearProperty,
  DangerPollutionProperty,
  DangerRockfallProperty,
  HasRulesProperty,
  NeedStayOnTrailProperty,
  IsTouristicProperty
} from '../../common/CaveProperties';

const GlobalWrapper = styled('div')`
  width: 100%;
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(1.5)};
`;

const WIDE_OVERVIEW = '@container (min-width: 42rem)';
const LOCATION_ANCHOR = 'entrance-location';
const LOCATION_SECTION = `#${LOCATION_ANCHOR}`;
const HAZARDS_SECTION = '[data-testid="entrance-hazards"]';
const GROTTOCENTER_LINK_ZOOM = 16;

const CATEGORY_KEYS = [
  { key: 'general', label: 'General data' },
  { key: 'location', label: 'Location' },
  { key: 'description', label: 'Description' },
  { key: 'document', label: 'Document' },
  { key: 'rigging', label: 'Rigging' },
  { key: 'history', label: 'History' },
  { key: 'comment', label: 'Comments' }
];

// Data-quality score buckets, highest first.
const QUALITY_COLORS = [
  { min: 70, color: 'success' },
  { min: 40, color: 'warning' },
  { min: 0, color: 'error' }
];

const qualityColor = score =>
  QUALITY_COLORS.find(({ min }) => score >= min).color;

const Properties = ({
  isLoading = false,
  entrance,
  dataQuality,
  onComment,
  canAddImage = false,
  canViewLocation = !entrance.isSensitive,
  exploredAction = null,
  featuredImage = null,
  map = null
}) => {
  const { formatMessage } = useIntl();
  useAnchorScroll(LOCATION_ANCHOR);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const categoriesId = useId();
  const [preferredCRS] = useCoordinatePreference();
  const massifsWithType =
    entrance?.massifs?.filter(m => m.undergroundType) ?? [];
  const cityValue = [entrance?.city, entrance?.region]
    .flatMap(f => (f ? [f] : []))
    .join(', ');
  const { id, latitude, longitude } = entrance;
  const hasVisibleCoordinates =
    canViewLocation && Number.isFinite(latitude) && Number.isFinite(longitude);
  const mapPopup = id ? `?entity=entrance:${id}` : '';
  const mapUrl = hasVisibleCoordinates
    ? `/ui/map/${latitude},${longitude},${GROTTOCENTER_LINK_ZOOM}${mapPopup}`
    : null;
  const hasLocationDetails = Boolean(cityValue || entrance.altitude);
  const hasVisit = !entrance.isDeleted || Boolean(featuredImage);
  const hasVisitActions = canAddImage || Boolean(exploredAction);
  const hasHazards = Boolean(
    entrance.hasBat ||
    entrance.dangerFlooding ||
    entrance.dangerCo2 ||
    entrance.needCleanGear ||
    entrance.dangerPollution ||
    entrance.dangerRockfall ||
    entrance.hasRules ||
    entrance.needStayOnTrail
  );
  const hasCharacteristics = Boolean(
    entrance.cave?.depth ||
    entrance.cave?.length ||
    entrance.cave?.temperature ||
    entrance.discoveryYear ||
    massifsWithType.length ||
    entrance.cave?.isDiving ||
    entrance.isTouristic
  );
  const hasQuality = dataQuality?.total != null;
  const hasExpandedOverview =
    Boolean(entrance.featuredFile) || hasHazards || hasQuality;
  const overviewSections = [
    hasVisit && 'visit',
    hasHazards && 'hazards',
    hasCharacteristics && 'characteristics',
    hasQuality && 'quality'
  ].filter(Boolean);
  const wideGridAreas = overviewSections
    .map(section => `"location ${section}"`)
    .join(' ');

  const locationDetails = (
    <>
      {hasVisibleCoordinates && (
        <Property
          loading={isLoading}
          label={`${formatMessage({ id: 'Coordinates' })} (${getCRSLabel(preferredCRS)})`}
          value={
            <CoordinateDisplay
              latitude={latitude}
              longitude={longitude}
              precision={entrance.precision}
              showMapLinks
            />
          }
          icon={<CustomIcon type="coordinates" />}
        />
      )}
      {hasLocationDetails && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gap: 0.5,
            overflowWrap: 'anywhere',
            '&:has(> :nth-child(2))': {
              gridTemplateColumns: 'minmax(0, 1fr) fit-content(40%)',
              [WIDE_OVERVIEW]: {
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))'
              }
            }
          }}>
          {cityValue && (
            <Property
              loading={isLoading}
              label={formatMessage({ id: 'Territory' })}
              value={cityValue}
              icon={<CustomIcon type="location" />}
              secondary
            />
          )}
          {!!entrance.altitude && (
            <Property
              label={formatMessage({ id: 'Altitude' })}
              value={`${entrance.altitude} m`}
              icon={<CustomIcon type="altitude" />}
            />
          )}
        </Box>
      )}
    </>
  );

  return (
    <GlobalWrapper>
      <Box
        sx={{
          '--entrance-map-min-height': '248px',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          alignItems: 'start',
          rowGap: 1.5,
          '@container (width < 42rem)': {
            [`& > :not(${HAZARDS_SECTION}) + :not(${HAZARDS_SECTION})`]:
              INFO_SECTION_DIVIDER_SX
          },
          [WIDE_OVERVIEW]: {
            columnGap: 3,
            [`& > :not(${LOCATION_SECTION}) ~ :not(${LOCATION_SECTION}, ${HAZARDS_SECTION}, ${HAZARDS_SECTION} + *)`]:
              INFO_SECTION_DIVIDER_SX,
            '--entrance-map-min-height': hasExpandedOverview
              ? '400px'
              : '320px',
            ...(wideGridAreas && {
              gridTemplateColumns: 'minmax(0, 1.12fr) minmax(0, 1fr)',
              '@container (min-width: 64rem)': {
                gridTemplateColumns: 'minmax(0, 1.38fr) minmax(0, 1fr)'
              },
              gridTemplateAreas: wideGridAreas,
              gridTemplateRows: overviewSections
                .map((_, index) =>
                  index === overviewSections.length - 1 ? '1fr' : 'min-content'
                )
                .join(' ')
            })
          }
        }}>
        {hasVisit && (
          <InfoPanel
            framed={false}
            testId="entrance-visit"
            title={formatMessage({ id: 'Visit' })}
            titleVariant="h4"
            titleAction={
              hasVisitActions && (
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'flex-end',
                    gap: 0.75,
                    minWidth: 0,
                    marginInlineStart: 'auto',
                    '& .MuiButton-root': SECTION_TITLE_ACTION_BUTTON_SX
                  }}>
                  {exploredAction}
                  {canAddImage && (
                    <EntrancePhotoButton entranceId={entrance.id} />
                  )}
                </Box>
              )
            }
            sx={{ [WIDE_OVERVIEW]: { gridArea: 'visit' } }}>
            <Box
              sx={{
                '--featured-landscape-width': 'min(100%, 28rem)',
                '--featured-landscape-height': '300px',
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                alignItems: 'start',
                gap: 1.25,
                pt: hasVisitActions ? 0.5 : 0,
                '@container (min-width: 20rem)': {
                  '&:has(> [data-photo-orientation="portrait"]:not(:first-child))':
                    { gridTemplateColumns: 'minmax(0, 1fr) max-content' }
                },
                [WIDE_OVERVIEW]: {
                  '--featured-landscape-width': '320px',
                  '--featured-landscape-height': '176px',
                  '--featured-portrait-width': '132px',
                  '--featured-portrait-height': '176px',
                  '&:has(> [data-photo-orientation="landscape"]:not(:first-child))':
                    {
                      gridTemplateColumns: 'minmax(0, 1fr) minmax(0, .8fr)'
                    },
                  '& > [data-photo-orientation]:not(:first-child)': {
                    justifySelf: 'end'
                  }
                }
              }}>
              {!entrance.isDeleted && (
                <InterestSummary
                  entranceId={entrance.id}
                  comments={entrance.comments}
                  onComment={onComment}
                />
              )}
              {featuredImage}
            </Box>
          </InfoPanel>
        )}
        <Box
          id={LOCATION_ANCHOR}
          sx={{
            minWidth: 0,
            scrollMarginTop: theme =>
              `calc(${theme.spacing(1)} + ${theme.appBarHeight}px)`,
            [WIDE_OVERVIEW]: {
              gridArea: wideGridAreas ? 'location' : undefined
            }
          }}>
          <InfoPanel
            framed={false}
            testId="entrance-location"
            title={formatMessage({ id: 'Location' })}
            titleVariant="h4"
            titleAction={
              mapUrl && (
                <Button
                  component={AppLink}
                  nativeButton={false}
                  to={mapUrl}
                  openInNewTabDesktop
                  variant="outlined"
                  size="small"
                  startIcon={<MapIcon />}
                  sx={[
                    SECTION_TITLE_ACTION_BUTTON_SX,
                    {
                      marginInlineStart: 'auto',
                      minWidth: 0,
                      textAlign: 'start'
                    }
                  ]}>
                  {formatMessage({ id: 'Open map' })}
                </Button>
              )
            }>
            {locationDetails}
            {map}
          </InfoPanel>
        </Box>
        {hasHazards && (
          <InfoPanel
            testId="entrance-hazards"
            title={formatMessage({ id: 'Hazards & restrictions' })}
            titleColor="secondary.main"
            icon={
              <WarningAmber sx={{ color: 'secondary.main', fontSize: 20 }} />
            }
            sx={{
              bgcolor: 'secondary.veryLight',
              borderColor: 'secondary.light',
              [WIDE_OVERVIEW]: { gridArea: 'hazards' }
            }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))',
                gap: 0.5
              }}>
              <HasBatProperty hasBat={entrance.hasBat} isLoading={isLoading} />
              <DangerFloodingProperty
                dangerFlooding={entrance.dangerFlooding}
                isLoading={isLoading}
              />
              <DangerCO2Property
                dangerCo2={entrance.dangerCo2}
                isLoading={isLoading}
              />
              <NeedCleanGearProperty
                needCleanGear={entrance.needCleanGear}
                isLoading={isLoading}
              />
              <DangerPollutionProperty
                dangerPollution={entrance.dangerPollution}
                isLoading={isLoading}
              />
              <DangerRockfallProperty
                dangerRockfall={entrance.dangerRockfall}
                isLoading={isLoading}
              />
              <HasRulesProperty
                hasRules={entrance.hasRules}
                isLoading={isLoading}
              />
              <NeedStayOnTrailProperty
                needStayOnTrail={entrance.needStayOnTrail}
                isLoading={isLoading}
              />
            </Box>
          </InfoPanel>
        )}
        {hasCharacteristics && (
          <InfoPanel
            framed={false}
            testId="entrance-characteristics"
            title={formatMessage({ id: 'Characteristics' })}
            titleVariant="h4"
            sx={{ [WIDE_OVERVIEW]: { gridArea: 'characteristics' } }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: 0.5
              }}>
              <DepthProperty
                depth={entrance.cave?.depth}
                isLoading={isLoading}
              />
              <LengthProperty
                length={entrance.cave?.length}
                isLoading={isLoading}
              />
              <TemperatureProperty
                temperature={entrance.cave?.temperature}
                isLoading={isLoading}
              />
              {!!entrance.discoveryYear && (
                <Property
                  label={formatMessage({ id: 'Year of discovery' })}
                  value={entrance.discoveryYear}
                  icon={<CustomIcon type="discovery_date" />}
                />
              )}
              {massifsWithType.map(m => (
                <Property
                  key={m.id}
                  label={formatMessage({ id: 'Underground type' })}
                  value={
                    massifsWithType.length > 1
                      ? `${m.undergroundType} (${m.name})`
                      : m.undergroundType
                  }
                  icon={<CustomIcon type="category" />}
                />
              ))}
              <DivingProperty
                isDiving={entrance.cave?.isDiving}
                isLoading={isLoading}
              />
              <IsTouristicProperty
                isTouristic={entrance.isTouristic}
                isLoading={isLoading}
              />
            </Box>
          </InfoPanel>
        )}
        {hasQuality && (
          <InfoPanel
            framed={false}
            testId="entrance-data-quality"
            title={formatMessage({ id: 'Data quality' })}
            titleVariant="h4"
            titleAction={<DataQualityHelpButton />}
            sx={{ [WIDE_OVERVIEW]: { gridArea: 'quality' } }}>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column'
              }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  flexWrap: 'wrap'
                }}>
                <DataQualityBadge value={dataQuality.total} size={32} />
                <Typography variant="body2">
                  {formatMessage({
                    id: getDataQualityLabelKey(dataQuality.total)
                  })}
                </Typography>
                {dataQuality.categories && (
                  <Button
                    size="small"
                    variant="text"
                    color="inherit"
                    aria-expanded={categoriesOpen}
                    aria-controls={categoriesId}
                    onClick={() => setCategoriesOpen(o => !o)}
                    endIcon={
                      categoriesOpen ? (
                        <ExpandLess fontSize="small" />
                      ) : (
                        <ExpandMore fontSize="small" />
                      )
                    }
                    sx={[
                      {
                        color: 'text.secondary',
                        typography: 'caption',
                        ml: 'auto',
                        minHeight: 32,
                        textTransform: 'none'
                      },
                      TOUCH_SECTION_ACTION_BUTTON_SX
                    ]}>
                    {formatMessage({ id: 'Details by category' })}
                  </Button>
                )}
              </Box>
              {dataQuality.categories && (
                <Collapse id={categoriesId} in={categoriesOpen}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns:
                        'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))',
                      columnGap: 2,
                      rowGap: 0.5,
                      pt: 0.5
                    }}>
                    {CATEGORY_KEYS.map(({ key, label }) => {
                      const score = dataQuality.categories[key];
                      if (score == null) return null;
                      const color = qualityColor(score);
                      return (
                        <Box
                          key={key}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.5
                          }}>
                          <Typography
                            variant="caption"
                            sx={{
                              width: '42%',
                              overflowWrap: 'anywhere',
                              flexShrink: 0,
                              color: 'text.secondary'
                            }}>
                            {formatMessage({ id: label })}
                          </Typography>
                          <LinearProgress
                            variant="determinate"
                            value={score}
                            color={color}
                            sx={{ flex: 1, height: 6, borderRadius: 3 }}
                          />
                          <Typography
                            variant="caption"
                            sx={{
                              minWidth: 24,
                              textAlign: 'right',
                              color: 'text.secondary'
                            }}>
                            {score}%
                          </Typography>
                        </Box>
                      );
                    })}
                  </Box>
                </Collapse>
              )}
            </Box>
          </InfoPanel>
        )}
      </Box>
      {entrance.cave?.exploringOrganizations?.length > 0 && (
        <InfoPanel
          framed={false}
          title={formatMessage({ id: 'Exploring organizations' })}
          sx={INFO_SECTION_DIVIDER_SX}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, 1fr)',
                md: 'repeat(3, 1fr)',
                lg: 'repeat(4, 1fr)'
              }
            }}>
            {entrance.cave.exploringOrganizations.map(org => (
              <OrganizationProperty key={org.id} organization={org} />
            ))}
          </Box>
        </InfoPanel>
      )}
    </GlobalWrapper>
  );
};

Properties.propTypes = {
  isLoading: PropTypes.bool,
  entrance: EntrancePropTypes,
  dataQuality: DataQualityPropTypes,
  onComment: PropTypes.func,
  canAddImage: PropTypes.bool,
  canViewLocation: PropTypes.bool,
  exploredAction: PropTypes.node,
  featuredImage: PropTypes.node,
  map: PropTypes.node
};

export default Properties;
