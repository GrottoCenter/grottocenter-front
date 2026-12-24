import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useIntl } from 'react-intl';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useNotification, usePermissions } from '@/hooks';
import { useDeletePersonalMarker } from '@/hooks/usePersonalMarkers';
import Layout from '../../components/common/Layouts/Fixed/FixedContent';
import { EntranceForm } from '../../components/appli/EntitiesForm';
import { EntityIcon } from './entityConfig';

const AddEntrance = () => {
  usePageTitle({ messageId: 'New entrance' });
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const [searchParams] = useSearchParams();
  const { isAuth } = usePermissions();
  const { onError } = useNotification();
  const userId = useSelector(state => state.login.authTokenDecoded?.id ?? null);
  const source = useLocation().state?.personalMarker;
  const { mutateAsync: removePersonalMarker } = useDeletePersonalMarker(
    source?.accountId
  );
  const lat = searchParams.get('lat');
  const lng = searchParams.get('lng');
  const handleCreated = useCallback(
    entrance => {
      if (!source || !isAuth || source.accountId !== userId) return;
      const reportCleanupError = () =>
        onError(formatMessage({ id: 'personalMarkers.cleanupError' }));
      if (!entrance?.id) {
        reportCleanupError();
        return;
      }
      // Entrance creation must not wait for this best-effort network cleanup.
      removePersonalMarker(source.id).catch(reportCleanupError);
    },
    [source, isAuth, userId, removePersonalMarker, onError, formatMessage]
  );

  const parsedLat = parseFloat(lat);
  const parsedLng = parseFloat(lng);
  const entranceValues =
    Number.isFinite(parsedLat) && Number.isFinite(parsedLng)
      ? { latitude: parsedLat, longitude: parsedLng }
      : null;

  return (
    <Layout
      icon={<EntityIcon iconType="entrance" />}
      title={formatMessage({ id: 'Add an entrance' })}
      content={
        <EntranceForm
          entranceValues={entranceValues}
          onCreated={handleCreated}
          onCancel={() => navigate(-1)}
        />
      }
    />
  );
};

export default AddEntrance;
