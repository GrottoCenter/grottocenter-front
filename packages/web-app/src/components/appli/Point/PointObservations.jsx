import PropTypes from 'prop-types';
import { List, ListItem, ListItemText, Typography } from '@mui/material';
import { useIntl } from 'react-intl';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import ScienceIntegrationNotice from '@/components/appli/Science/ScienceIntegrationNotice';

const OBSERVATION_TYPES = new Map([
  ['pollution', 'points.pollution'],
  ['physical_measurements', 'points.physicalMeasurements'],
  ['biospeleological_observation', 'points.biospeleologicalObservation'],
  ['human_activities', 'points.humanActivities']
]);

const PointObservations = ({
  observations = [],
  total = observations.length
}) => {
  const { formatMessage, formatDate } = useIntl();
  const title = formatMessage({ id: 'Observations' });
  return (
    <ScrollableContent
      dense
      collapsible={false}
      anchorId="observations"
      title={title}
      count={total}
      subheader={
        total > observations.length &&
        formatMessage(
          { id: 'points.latestObservations' },
          { count: observations.length, total }
        )
      }>
      <ScienceIntegrationNotice />
      {observations.length === 0 ? (
        <Typography color="text.secondary">
          {formatMessage({ id: 'points.noObservations' })}
        </Typography>
      ) : (
        <List disablePadding aria-label={title}>
          {observations.map(
            ({ id, observationTypeCode, observationDate }, index) => {
              const typeId = OBSERVATION_TYPES.get(observationTypeCode);
              const type = typeId
                ? formatMessage({ id: typeId })
                : observationTypeCode.replaceAll('_', ' ');
              return (
                <ListItem
                  key={id}
                  disableGutters
                  divider={index < observations.length - 1}>
                  <ListItemText
                    primary={`${type} (#${id})`}
                    secondary={
                      observationDate && (
                        <time dateTime={observationDate}>
                          {formatDate(observationDate, {
                            dateStyle: 'medium',
                            timeStyle: 'short'
                          })}
                        </time>
                      )
                    }
                  />
                </ListItem>
              );
            }
          )}
        </List>
      )}
    </ScrollableContent>
  );
};

PointObservations.propTypes = {
  observations: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number.isRequired,
      observationTypeCode: PropTypes.string.isRequired,
      observationDate: PropTypes.string
    })
  ),
  total: PropTypes.number
};

export default PointObservations;
