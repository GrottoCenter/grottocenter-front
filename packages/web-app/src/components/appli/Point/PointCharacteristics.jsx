import PropTypes from 'prop-types';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useIntl } from 'react-intl';

import CustomIcon from '@/components/common/CustomIcon';
import AppLink from '@/components/common/AppLink';
import FetchErrorState from '@/components/common/FetchErrorState';
import InfoPanel, {
  INFO_SECTION_DIVIDER_SX,
  WIDE_INFO_OVERVIEW
} from '@/components/common/InfoPanel';
import Property from '@/components/common/Properties/Property';
import { useAnchorScroll, usePointPositions } from '@/hooks';
import pointType from '@/types/point.type';

const DESCRIPTION_ANCHOR = 'description';

const PointCharacteristics = ({ point, association, showMap }) => {
  const { formatMessage } = useIntl();
  useAnchorScroll(DESCRIPTION_ANCHOR);
  const embeddedPositions = point?.positions ?? [];
  const hasPartialPositions =
    (point?.positionCount ?? 0) > embeddedPositions.length;
  const positionsQuery = usePointPositions(point.id, {
    enabled: hasPartialPositions
  });
  const documentPositions = hasPartialPositions
    ? (positionsQuery.data?.positions ?? embeddedPositions)
    : embeddedPositions;
  const hasPositionDocuments =
    documentPositions.length > 0 || hasPartialPositions;
  const isUnderground = point?.underground === true;
  const hasCharacteristics = Boolean(
    isUnderground || association || point?.names?.length || hasPositionDocuments
  );
  const associationProperty = association && (
    <Property
      label={formatMessage({
        id: association.type === 'entrance' ? 'Entrance' : 'Network'
      })}
      value={association.name ?? String(association.id)}
      url={
        association.type === 'entrance'
          ? `/ui/entrances/${association.id}`
          : `/ui/caves/${association.id}`
      }
      icon={<CustomIcon type={association.type} />}
    />
  );

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        ...INFO_SECTION_DIVIDER_SX,
        ...(showMap && {
          [WIDE_INFO_OVERVIEW]: { borderTop: 0, pt: 0 }
        })
      }}>
      {hasCharacteristics && (
        <InfoPanel
          framed={false}
          title={formatMessage({ id: 'Characteristics' })}
          titleVariant="h4"
          testId="point-characteristics">
          {isUnderground && (
            <Property
              value={formatMessage({
                id: 'points.underground'
              })}
              icon={<CustomIcon type="underground" />}
              secondary
            />
          )}
          {associationProperty}
          {(point.names?.length ?? 0) > 0 && (
            <Property
              label={formatMessage({ id: 'Names' })}
              value={point.names
                .map(name => name.name)
                .filter(Boolean)
                .join(', ')}
            />
          )}
          {hasPositionDocuments && (
            <Property
              label={formatMessage({
                id: 'points.appearsOn'
              })}
              icon={<CustomIcon type="bibliography" />}
              value={
                <Box
                  data-testid="point-position-documents"
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.5
                  }}>
                  {documentPositions.map(position => (
                    <AppLink
                      key={position.documentId}
                      to={`/ui/documents/${position.documentId}`}>
                      {position.document?.title?.trim() ||
                        String(position.documentId)}
                    </AppLink>
                  ))}
                  {hasPartialPositions && positionsQuery.isFetching && (
                    <CircularProgress
                      size={20}
                      aria-label={formatMessage({
                        id: 'Loading ...'
                      })}
                    />
                  )}
                  {hasPartialPositions &&
                    (positionsQuery.error || positionsQuery.isPaused) && (
                      <FetchErrorState
                        error={positionsQuery.error}
                        isPaused={positionsQuery.isPaused}
                        messageId="points.positionDocumentsFetchError"
                        onRetry={positionsQuery.refetch}
                      />
                    )}
                </Box>
              }
            />
          )}
        </InfoPanel>
      )}
      <Box
        id={DESCRIPTION_ANCHOR}
        sx={{
          ...(hasCharacteristics && INFO_SECTION_DIVIDER_SX),
          scrollMarginTop: theme =>
            `calc(${theme.spacing(1)} + ${theme.appBarHeight}px)`
        }}>
        <InfoPanel
          framed={false}
          title={formatMessage({ id: 'Description' })}
          titleVariant="h4">
          <Typography
            variant="body1"
            sx={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere'
            }}>
            {point.description?.trim()
              ? point.description
              : formatMessage({
                  id: 'descriptions.none.point'
                })}
          </Typography>
        </InfoPanel>
      </Box>
    </Box>
  );
};

PointCharacteristics.propTypes = {
  point: pointType.isRequired,
  association: PropTypes.shape({
    id: PropTypes.number.isRequired,
    name: PropTypes.string,
    type: PropTypes.oneOf(['entrance', 'network']).isRequired
  }),
  showMap: PropTypes.bool.isRequired
};

export default PointCharacteristics;
