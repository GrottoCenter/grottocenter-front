import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import CoordinateDisplay from '@/components/common/CoordinateDisplay';
import CustomIcon from '@/components/common/CustomIcon';
import { useCoordinatePreference, getCRSLabel } from '@/hooks';
import Property from './Property';

const CoordinatesProperty = ({
  country,
  latitude,
  longitude,
  precision,
  loading = false
}) => {
  const { formatMessage } = useIntl();
  const [preferredCRS] = useCoordinatePreference();

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  return (
    <Property
      loading={loading}
      label={`${formatMessage({ id: 'Coordinates' })} (${getCRSLabel(preferredCRS)})`}
      value={
        <CoordinateDisplay
          country={country}
          latitude={latitude}
          longitude={longitude}
          precision={precision}
          showMapLinks
        />
      }
      icon={<CustomIcon type="coordinates" />}
    />
  );
};

CoordinatesProperty.propTypes = {
  country: PropTypes.string,
  latitude: PropTypes.number,
  longitude: PropTypes.number,
  precision: PropTypes.number,
  loading: PropTypes.bool
};

export default CoordinatesProperty;
