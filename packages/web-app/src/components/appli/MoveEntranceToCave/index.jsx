import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import Skeleton from '@mui/material/Skeleton';

import { useParams } from 'react-router-dom';
import { isEmpty } from 'ramda';
import { Box, Divider } from '@mui/material';
import NetworkDefinition from '@/components/common/NetworkDefinition';
import Layout from '../../common/Layouts/Fixed/FixedContent';
import { useEntrance } from '../../../hooks';
import MoveEntranceToCaveForm from './MoveEntranceToCaveForm';
import Alert from '../../common/Alert';
import AuthChecker from '../AuthChecker';

const MoveEntranceToCave = ({ title, isDetach }) => {
  const { formatMessage } = useIntl();
  const { id: entranceId } = useParams();
  const {
    isPending: fetchLoading,
    data: entrance,
    error: fetchError
  } = useEntrance(entranceId);

  return (
    <Layout
      title={title}
      content={
        <AuthChecker
          componentToDisplay={
            fetchLoading || fetchError ? (
              <>
                {fetchLoading && (
                  <>
                    <Skeleton height={100} />
                    <Divider />
                    <Skeleton height={200} />
                  </>
                )}
                {fetchError && (
                  <Alert
                    severity="error"
                    content={formatMessage(
                      { id: 'entrance.load.error' },
                      { entranceId }
                    )}
                  />
                )}
              </>
            ) : (
              !isEmpty(entrance) && (
                <>
                  {!isDetach && (
                    <Box sx={{ mb: 2 }}>
                      <NetworkDefinition />
                    </Box>
                  )}
                  <MoveEntranceToCaveForm entrance={entrance} />
                </>
              )
            )
          }
        />
      }
    />
  );
};

MoveEntranceToCave.propTypes = {
  title: PropTypes.string.isRequired,
  isDetach: PropTypes.bool.isRequired
};

export default MoveEntranceToCave;
