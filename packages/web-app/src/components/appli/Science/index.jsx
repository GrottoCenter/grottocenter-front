import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Divider, Stack } from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import { useSearchParams } from 'react-router-dom';

import AppLink from '@/components/common/AppLink';
import NewEntityButton from '@/components/common/NewEntityButton';
import PointAssociationForm from '@/components/appli/Point/PointAssociationForm';
import PointsTable, {
  usePointsPagination
} from '@/components/appli/Point/PointsTable';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { useAssociatedPoints, useAssociatePointWithCave } from '@/hooks';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';
import ScrollableContent from '../../common/Layouts/Fixed/ScrollableContent';
import ScienceIntegrationNotice from './ScienceIntegrationNotice';

const ScienceSection = ({
  caveId,
  entranceId = null,
  networkId = null,
  targetName,
  canEdit = false,
  isNetworkEntrance = false
}) => {
  const { formatMessage } = useIntl();
  const [searchParams] = useSearchParams();
  const [isSearchVisible, setSearchVisible] = useState(false);
  const associate = useAssociatePointWithCave();
  const isAssociating = canEdit && isSearchVisible;
  const name = targetName || String(networkId ?? entranceId);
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

  const closeSearch = () => {
    setSearchVisible(false);
    associate.reset();
  };

  const renderPoints = () => {
    if (isAssociating) {
      return (
        <PointAssociationForm
          target={{
            type: networkId != null ? 'network' : 'entrance',
            id: Number(networkId ?? entranceId),
            name
          }}
          isPending={associate.isPending}
          error={associate.error}
          onDismiss={associate.reset}
          onSubmit={pointId =>
            associate.mutate(
              { pointId, caveId: Number(caveId) },
              { onSuccess: closeSearch }
            )
          }
        />
      );
    }
    return (
      <PointsTable
        isAssociated
        query={pointsQuery}
        pagination={pagination}
        onPageChange={onPageChange}
      />
    );
  };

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
          icon={
            canEdit && (
              <Stack direction="row" spacing={0.5}>
                <SectionCreateButton
                  isOpen={isAssociating}
                  onToggle={() =>
                    isAssociating ? closeSearch() : setSearchVisible(true)
                  }
                  label={formatMessage({ id: 'Associate' })}
                  tooltip={formatMessage({ id: 'Associate to a point' })}
                  openTooltip={formatMessage({ id: 'Cancel this search' })}
                  disabled={associate.isPending}
                  testId="associate-point-button"
                  icon={
                    <EntityIcon
                      iconType="point"
                      size={24}
                      BadgeIcon={LinkIcon}
                    />
                  }
                />
                <NewEntityButton
                  to={`/ui/entity/add/point?caveId=${caveId}`}
                  size="small"
                  tooltip={formatMessage({ id: 'points.create' })}
                  icon={<EntityIcon iconType="point" size={24} />}
                />
              </Stack>
            )
          }
          subheader={
            isNetworkEntrance ? (
              <AppLink to={`/ui/caves/${networkId}`}>{name}</AppLink>
            ) : undefined
          }
          content={renderPoints()}
        />
      </Box>
    </>
  );
};

ScienceSection.propTypes = {
  caveId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  entranceId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  networkId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  targetName: PropTypes.string,
  canEdit: PropTypes.bool,
  isNetworkEntrance: PropTypes.bool
};

export default ScienceSection;
