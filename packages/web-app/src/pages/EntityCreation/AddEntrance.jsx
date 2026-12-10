import { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useIntl } from 'react-intl';
import { useNotification, usePermissions } from '@/hooks';
import {
  getPersonalMarkersSnapshot,
  parsePersonalMarkers,
  personalMarkersStorageKey,
  removePersonalMarker
} from '@/utils/personalMarkers';
import Layout from '../../components/common/Layouts/Fixed/FixedContent';
import { EntranceForm } from '../../components/appli/EntitiesForm';
import { EntityIcon } from './entityConfig';

const AddEntrance = () => {
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const [searchParams] = useSearchParams();
  const { isAuth } = usePermissions();
  const { onError } = useNotification();
  const userId = useSelector(state => state.login.authTokenDecoded?.id ?? null);
  const lat = searchParams.get('lat');
  const lng = searchParams.get('lng');
  // Freeze the source account for this form, including if it unmounts while
  // the request is pending. Never clean up another account's points.
  const [markerSource] = useState(() => {
    const id = searchParams.get('personalMarkerId');
    const key = personalMarkersStorageKey(isAuth ? userId : null);
    if (!id || !key) return null;
    try {
      return parsePersonalMarkers(getPersonalMarkersSnapshot(key)).some(
        marker => marker.id === id
      )
        ? { id, key }
        : null;
    } catch {
      return null;
    }
  });

  const handleCreated = useCallback(
    async entrance => {
      if (!markerSource) return;
      try {
        if (entrance?.id) {
          await removePersonalMarker(markerSource.key, markerSource.id);
          return;
        }
      } catch {
        // The entrance was created, so only report the local cleanup failure.
      }
      onError(formatMessage({ id: 'personalMarkers.cleanupError' }));
    },
    [markerSource, onError, formatMessage]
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
