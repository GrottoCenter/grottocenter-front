import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import CustomIcon from '../../../../CustomIcon';
import DataQualityBadge from '../../../../DataQualityBadge';
import InterestStars from '../../../../InterestStars';
import {
  getDataQualityValue,
  getDataQualityLabelKey
} from '../../../../../../utils/dataQuality';
import {
  getInterestLabelKeys,
  getInterestLevel
} from '../../../../../../utils/interest';
import { Information } from './utils';

export const EntrancePopup = ({ entrance }) => {
  const { formatMessage } = useIntl();
  const dataQualityValue = getDataQualityValue(entrance.dataQuality);
  const interestLevel = getInterestLevel(entrance.aestheticism);

  return (
    <div className="map-popup-entrance" data-testid="entrance-popup">
      <div data-entrance-popup-image={entrance.id} />
      <div className="map-popup-details">
        <Information
          isTitle
          entityId={entrance.id}
          value={entrance.name}
          url={`/ui/entrances/${entrance.id}`}
        />
        {entrance.caveName && entrance.caveName !== entrance.name && (
          <Information
            value={`${entrance.caveName}`}
            icon={<CustomIcon size={25} type="network" />}
            url={`/ui/caves/${entrance.caveId}`}
          />
        )}
        {(entrance.city || entrance.region) && (
          <Information
            value={[entrance.city, entrance.region].filter(Boolean).join(', ')}
            icon={<CustomIcon size={25} type="location" />}
          />
        )}
        {entrance.depth > 0 && (
          <Information
            value={`${entrance.depth} m`}
            icon={<CustomIcon size={25} type="depth" />}
          />
        )}
        {entrance.length > 0 && (
          <Information
            value={`${entrance.length} m`}
            icon={<CustomIcon size={25} type="length" />}
          />
        )}
        {dataQualityValue != null && (
          <Information
            icon={<DataQualityBadge value={dataQualityValue} size={25} />}
            value={formatMessage({
              id: getDataQualityLabelKey(dataQualityValue)
            })}
          />
        )}
        {interestLevel != null && (
          <Information
            icon={<InterestStars value={entrance.aestheticism} size={20} />}
            value={getInterestLabelKeys(entrance.aestheticism)
              .map(id => formatMessage({ id }))
              .join(' – ')}
          />
        )}
      </div>
    </div>
  );
};

EntrancePopup.propTypes = {
  entrance: PropTypes.shape({
    id: PropTypes.number.isRequired,
    name: PropTypes.string,
    region: PropTypes.string,
    city: PropTypes.string,
    caveName: PropTypes.string,
    caveId: PropTypes.number,
    depth: PropTypes.number,
    length: PropTypes.number,
    dataQuality: PropTypes.oneOfType([
      PropTypes.number,
      PropTypes.shape({ total: PropTypes.number })
    ]),
    aestheticism: PropTypes.number
  }).isRequired
};

export default EntrancePopup;
