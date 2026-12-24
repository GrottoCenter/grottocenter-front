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
  getPointAssociation,
  getPointAssociationUrl
} from '@/components/appli/Point/association';
import CustomIcon from '@/components/common/CustomIcon';
import FetchErrorState from '@/components/common/FetchErrorState';
import Layout from '@/components/common/Layouts/Fixed/FixedContent';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useCave, usePoint, useCreatePoint, useUpdatePoint } from '@/hooks';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';
import { hasPreviousAppPage } from '@/utils/installedApp';

const PointEdit = ({ isNew = false }) => {
  const { pointId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const fromScience = isNew && searchParams.has('caveId');
  const caveId = fromScience ? Number(searchParams.get('caveId')) : null;
  const isValidCaveId = Number.isSafeInteger(caveId) && caveId > 0;
  const caveQuery = useCave(isValidCaveId ? caveId : null);
  const pointQuery = usePoint(isNew ? null : pointId);
  const query = fromScience ? caveQuery : pointQuery;
  const createMutation = useCreatePoint();
  const updateMutation = useUpdatePoint();
  const mutation = isNew ? createMutation : updateMutation;
  const target = isNew ? '/ui/points' : `/ui/points/${pointId}`;

  usePageTitle(
    isNew
      ? { messageId: 'points.create' }
      : {
          title: pointQuery.error ? null : pointQuery.data?.label,
          isEditing: true
        }
  );

  const handleSubmit = async body => {
    const point = await mutation.mutateAsync(
      isNew ? body : { id: pointId, ...body }
    );
    navigate(`/ui/points/${isNew ? point.id : pointId}`, { replace: true });
  };

  if (!isNew && query.data?.isDeleted) {
    return <Navigate to={target} replace />;
  }

  // Display the public entrance or network name, but keep the cave ID for POST.
  const cave = caveQuery.data;
  const association = fromScience && getPointAssociation({ caveId }, cave);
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
  const lockedCave = association
    ? { id: caveId, name: association.name || `#${association.id}` }
    : undefined;
  const isUnavailable =
    fromScience &&
    (!isValidCaveId ||
      (cave && (cave.isDeleted || cave.id !== caveId || !association)));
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
          key={isNew ? `new-${caveId}` : pointId}
          isNew={isNew}
          lockedCave={lockedCave}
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
