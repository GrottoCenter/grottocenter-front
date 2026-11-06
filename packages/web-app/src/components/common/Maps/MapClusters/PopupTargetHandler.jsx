import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import * as L from 'leaflet';
import PropTypes from 'prop-types';
import { apiFetch } from '@/api/client';
import queryClient from '@/conf/queryClient';
import { entranceQueryOptions } from '@/api/entranceQueryOptions';
import { createMapPopup } from '@/utils/mapPopup';
import {
  pointUrl,
  getCaveUrl,
  getMassifUrl,
  getOrganizationUrl,
  getStatisticsMassifUrl
} from '@/conf/apiRoutes';
import { isSurfaceMapPoint } from '@/utils/points';
import { PointPopup } from '../common/Markers/Components/PointPopup';
import {
  EntrancePopup,
  MassifPopup,
  NetworkPopup,
  OrganizationPopup
} from '../common/Markers/Components';
import useRenderPopup from '../common/Markers/useRenderPopup';

const fetchPopupData = async (type, id, signal) => {
  switch (type) {
    case 'point': {
      const data = await apiFetch(pointUrl(id), { signal }).then(r => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
      if (!isSurfaceMapPoint(data)) return null;
      return {
        lat: data.latitude,
        lng: data.longitude,
        popup: <PointPopup point={data} />
      };
    }
    case 'entrance': {
      const data = await queryClient.fetchQuery({
        ...entranceQueryOptions(id),
        meta: { skipErrorNotification: true }
      });
      return {
        lat: data.latitude,
        lng: data.longitude,
        popup: (
          <EntrancePopup
            entrance={{
              ...data,
              depth: data.depth ?? data.cave?.depth,
              length: data.length ?? data.cave?.length,
              caveName: data.caveName ?? data.cave?.name,
              caveId: data.caveId ?? data.cave?.id
            }}
          />
        )
      };
    }
    case 'network': {
      const data = await apiFetch(`${getCaveUrl}${id}`, { signal }).then(r => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
      const entrance = data.entrances?.[0];
      if (!entrance) return null;
      return {
        lat: entrance.latitude,
        lng: entrance.longitude,
        popup: <NetworkPopup network={data} />
      };
    }
    case 'massif': {
      const [detail, stats] = await Promise.all([
        apiFetch(`${getMassifUrl}${id}`, { signal }).then(r => {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        }),
        apiFetch(getStatisticsMassifUrl(id), { signal })
          .then(r => {
            if (!r.ok) throw new Error(r.status);
            return r.json();
          })
          .catch(() => null)
      ]);
      const geoJson =
        typeof detail.geogPolygon === 'string'
          ? JSON.parse(detail.geogPolygon)
          : detail.geogPolygon;
      if (!geoJson) return null;
      const bounds = L.geoJSON(geoJson).getBounds();
      if (!bounds.isValid()) return null;
      const center = bounds.getCenter();
      return {
        lat: center.lat,
        lng: center.lng,
        popup: (
          <MassifPopup
            massif={{
              id: detail.id,
              name: detail.name,
              entranceCount: stats?.nb_entrances,
              networkCount: stats?.nb_networks
            }}
          />
        )
      };
    }
    case 'organization': {
      const data = await apiFetch(`${getOrganizationUrl}${id}`, {
        signal
      }).then(r => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
      return {
        lat: data.latitude,
        lng: data.longitude,
        popup: <OrganizationPopup organization={data} />
      };
    }
    default:
      return null;
  }
};

const PopupTargetHandler = ({ popupTarget }) => {
  const map = useMap();
  const renderPopup = useRenderPopup();

  useEffect(() => {
    if (!popupTarget) return undefined;

    const controller = new AbortController();

    fetchPopupData(popupTarget.type, popupTarget.id, controller.signal)
      .then(result => {
        if (controller.signal.aborted || !result) return;
        map.openPopup(
          createMapPopup(renderPopup(result.popup), map).setLatLng([
            result.lat,
            result.lng
          ])
        );
      })
      .catch(err => {
        if (err.name !== 'AbortError')
          console.error('PopupTargetHandler:', err);
      });

    return () => controller.abort();
  }, [popupTarget, map, renderPopup]);

  return null;
};

PopupTargetHandler.propTypes = {
  popupTarget: PropTypes.shape({
    type: PropTypes.string.isRequired,
    id: PropTypes.number.isRequired
  })
};

export default PopupTargetHandler;
