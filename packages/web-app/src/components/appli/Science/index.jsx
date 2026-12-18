import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Divider } from '@mui/material';
import { useSearchParams } from 'react-router-dom';

import AppLink from '@/components/common/AppLink';
import PointsTable, {
  usePointsPagination
} from '@/components/appli/Point/PointsTable';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { useAssociatedPoints } from '@/hooks';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';
import ScrollableContent from '../../common/Layouts/Fixed/ScrollableContent';
import ScienceIntegrationNotice from './ScienceIntegrationNotice';

const ScienceSection = ({
  caveId,
  entranceId = null,
  networkId = null,
  networkName = null,
  isNetworkEntrance = false
}) => {
  const { formatMessage } = useIntl();
  const [searchParams] = useSearchParams();
  const { pagination, onPageChange } = usePointsPagination();
  const pointsQuery = useAssociatedPoints({
    entranceId,
    networkId,
    // #1696 / grottocenter-api#1978: remove this line at cutover. Keep
    // entranceId/networkId above and caveId for the observation import URL.
    legacyCaveId: caveId,
    ...pagination,
    enabled: searchParams.get('tab') === 'science'
  });

  return (
    <>
      <ScrollableContent
        dense
        anchorId="science"
        defaultExpanded
        title={formatMessage({ id: 'Science' })}
        icon={
          <SectionCreateButton
            to={`/ui/observations/import?caveId=${caveId}&locked=true`}
            label={formatMessage({ id: 'New' })}
            tooltip={formatMessage({ id: 'Import observations' })}
            icon={<EntityIcon iconType="scientific_observation" size={20} />}
          />
        }
        content={
          <>
            <Divider aria-hidden sx={{ mb: 1 }} />
            <ScienceIntegrationNotice />
          </>
        }
      />
      <Box data-testid="science-points">
        <ScrollableContent
          dense
          collapsible={false}
          anchorId="points"
          title={formatMessage({
            id: isNetworkEntrance ? 'points.networkPoints' : 'Points'
          })}
          count={pointsQuery.data?.total}
          subheader={
            isNetworkEntrance ? (
              <AppLink to={`/ui/caves/${networkId}`}>
                {networkName ?? String(networkId)}
              </AppLink>
            ) : undefined
          }
          content={
            <PointsTable
              isAssociated
              query={pointsQuery}
              pagination={pagination}
              onPageChange={onPageChange}
            />
          }
        />
      </Box>
    </>
  );
};

ScienceSection.propTypes = {
  caveId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  entranceId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  networkId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  networkName: PropTypes.string,
  isNetworkEntrance: PropTypes.bool
};

export default ScienceSection;
