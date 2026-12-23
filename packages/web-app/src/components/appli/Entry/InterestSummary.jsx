import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Link, Rating, Typography } from '@mui/material';
import AddCircleIcon from '@mui/icons-material/AddCircle';

import AppLink from '@/components/common/AppLink';
import CustomIcon from '@/components/common/CustomIcon';
import OfflineDisabled from '@/components/common/OfflineDisabled';
import { Property } from '@/components/common/Properties';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { CommentPropTypes } from '@/types/entrance.type';
import { getEntranceInterest } from '@/utils/entranceInterest';

const linkFocus = {
  '&:focus-visible': {
    outline: '2px solid',
    outlineColor: 'primary.main',
    outlineOffset: 2
  }
};

const InterestSummary = ({ entranceId, comments = [], onComment }) => {
  const { formatMessage, formatNumber, formatNumberToParts } = useIntl();
  const isOnline = useOnlineStatus();
  const { average, ratingCount, approachTime, undergroundTime } =
    getEntranceInterest(comments, formatNumberToParts);
  const commentsUrl = `/ui/entrances/${entranceId}?tab=comments`;

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box
        role="group"
        aria-label={formatMessage({ id: 'Interest of the visit' })}
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          columnGap: 1,
          rowGap: 0.25,
          overflowWrap: 'anywhere'
        }}>
        {average === null ? (
          <>
            <Typography color="text.secondary">
              {formatMessage({ id: 'Interest not rated yet' })}
            </Typography>
            {onComment && (
              <OfflineDisabled>
                <Link
                  component="button"
                  type="button"
                  variant="body1"
                  color="secondary"
                  onClick={onComment}
                  disabled={!isOnline}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.5,
                    fontWeight: 600,
                    textAlign: 'start',
                    '@media (pointer: coarse)': { minHeight: 44 },
                    ...linkFocus,
                    '& svg': { flexShrink: 0 },
                    '&:disabled': {
                      color: 'text.disabled',
                      pointerEvents: 'none'
                    }
                  }}>
                  <AddCircleIcon fontSize="small" aria-hidden="true" />
                  {formatMessage({ id: 'Comment and rate' })}
                </Link>
              </OfflineDisabled>
            )}
          </>
        ) : (
          <>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 0.75,
                minWidth: 0
              }}>
              <Rating
                readOnly
                precision={0.1}
                value={average}
                getLabelText={() =>
                  formatMessage(
                    { id: 'Average interest: {rating} out of 5' },
                    {
                      rating: formatNumber(average, {
                        maximumFractionDigits: 1
                      })
                    }
                  )
                }
              />
              <Typography
                component="span"
                sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                {formatMessage(
                  { id: '{rating} / 5' },
                  {
                    rating: formatNumber(average, { maximumFractionDigits: 1 })
                  }
                )}
              </Typography>
            </Box>
            <AppLink to={commentsUrl} sx={linkFocus}>
              {formatMessage(
                { id: '{count, plural, one {# rating} other {# ratings}}' },
                { count: ratingCount }
              )}
            </AppLink>
          </>
        )}
      </Box>
      {(approachTime || undergroundTime) && (
        <Box
          data-testid="entrance-visit-times"
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: 1.5,
            rowGap: 0.5,
            mt: 1,
            overflowWrap: 'anywhere',
            '& > *': {
              flexGrow: 1,
              minWidth: 0,
              maxWidth: '100%'
            }
          }}>
          {approachTime && (
            <Property
              flexBasis="auto"
              label={formatMessage({ id: 'Time to go' })}
              value={approachTime}
              icon={<CustomIcon type="time_to_go" alt="" />}
            />
          )}
          {undergroundTime && (
            <Property
              flexBasis="auto"
              label={formatMessage({ id: 'Underground time (short)' })}
              value={undergroundTime}
              icon={
                <CustomIcon
                  type="underground_time"
                  alt={formatMessage({ id: 'Underground time' })}
                />
              }
            />
          )}
        </Box>
      )}
    </Box>
  );
};

InterestSummary.propTypes = {
  entranceId: PropTypes.number.isRequired,
  comments: PropTypes.arrayOf(CommentPropTypes),
  onComment: PropTypes.func
};

export default InterestSummary;
