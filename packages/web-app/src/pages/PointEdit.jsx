import PropTypes from 'prop-types';
import { CircularProgress } from '@mui/material';
import { useIntl } from 'react-intl';
import {
  Navigate,
  useNavigate,
  useParams,
  useSearchParams
} from 'react-router-dom';

import PointForm from '@/components/appli/EntitiesForm/Point';
import {
  entranceTarget,
  caveTarget,
  getPointAssociationUrl
} from '@/components/appli/Point/association';
import CustomIcon from '@/components/common/CustomIcon';
import FetchErrorState from '@/components/common/FetchErrorState';
import Layout from '@/components/common/Layouts/Fixed/FixedContent';
import {
  useEntrance,
  useCave,
  usePoint,
  useCreatePoint,
  useUpdatePoint
} from '@/hooks';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';
import { hasPreviousAppPage } from '@/utils/installedApp';

const PointEdit = ({ isNew = false }) => {
  const { pointId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const hasEntrance = isNew && searchParams.has('entranceId');
  const hasNetwork = isNew && searchParams.has('networkId');
  const fromScience = hasEntrance || hasNetwork;
  const targetId = Number(
    searchParams.get(hasEntrance ? 'entranceId' : 'networkId')
  );
  const valid =
    hasEntrance !== hasNetwork &&
    Number.isSafeInteger(targetId) &&
    targetId > 0;
  const caveQuery = useCave(valid && hasNetwork ? targetId : null);
  const entranceQuery = useEntrance(valid && hasEntrance ? targetId : null);
  const pointQuery = usePoint(isNew ? null : pointId);
  const contextQuery = hasEntrance ? entranceQuery : caveQuery;
  const query = fromScience ? contextQuery : pointQuery;
  const createMutation = useCreatePoint();
  const updateMutation = useUpdatePoint();
  const mutation = isNew ? createMutation : updateMutation;
  const target = isNew ? '/ui/points' : `/ui/points/${pointId}`;

  const handleSubmit = async body => {
    const point = await mutation.mutateAsync(
      isNew ? body : { id: pointId, ...body }
    );
    navigate(`/ui/points/${isNew ? point.id : pointId}`, { replace: true });
  };

  if (!isNew && query.data?.isDeleted) {
    return <Navigate to={target} replace />;
  }

  const association = hasEntrance
    ? entranceTarget(entranceQuery.data)
    : caveTarget(caveQuery.data);
  const handleCancel = () => {
    // A network point may have been opened from any of its entrances.
    if (hasPreviousAppPage(window)) {
      navigate(-1);
      return;
    }
    const fallback = association
      ? `${getPointAssociationUrl(association)}?tab=science`
      : target;
    navigate(fallback, { replace: true });
  };
  const isUnavailable =
    fromScience &&
    (!valid ||
      (query.data &&
        (query.data.id !== targetId ||
          !association ||
          (hasNetwork && association.type !== 'network'))));
  const needsData = !isNew || fromScience;
  const hasFetchError =
    needsData && (query.error || query.isPaused || isUnavailable);
  const canShowForm = !needsData || (query.data && !isUnavailable);
  const content = (
    <>
      {hasFetchError && (
        <FetchErrorState
          error={isUnavailable ? 'Unavailable cave' : query.error}
          isPaused={query.isPaused}
          messageId={
            fromScience
              ? 'Error, the data you are looking for is not available.'
              : 'points.fetchError'
          }
          onRetry={isUnavailable ? null : query.refetch}
        />
      )}
      {canShowForm && (
        <PointForm
          key={isNew ? `new-${hasEntrance}-${targetId}` : pointId}
          isNew={isNew}
          lockedTarget={association}
          values={isNew ? undefined : query.data}
          error={mutation.error}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
        />
      )}
      {!canShowForm && !hasFetchError && <CircularProgress />}
    </>
  );

  return (
    <Layout
      title={isNew ? formatMessage({ id: 'points.create' }) : query.data?.label}
      icon={
        isNew ? <EntityIcon iconType="point" /> : <CustomIcon type="point" />
      }
      content={content}
    />
  );
};

PointEdit.propTypes = { isNew: PropTypes.bool };

export default PointEdit;
