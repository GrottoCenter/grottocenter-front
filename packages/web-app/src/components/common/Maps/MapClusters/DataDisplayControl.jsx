import React, { useEffect, useCallback, useRef } from 'react';
import PropTypes from 'prop-types';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { useIntl } from 'react-intl';
import { useFullScreen } from 'react-browser-hooks';

import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { GoalIcon } from '@/components/appli/CavingPractice/PracticeIcons';
import { PersonPropTypes } from '@/types/person.type';
import { hasPracticeCoordinates } from '@/utils/entrancePractice';
import {
  GOAL_MARKER_COLOR,
  VISITED_MARKER_COLOR
} from '../common/mapMarkerColors';
import {
  entranceIcon,
  networkIcon,
  organizationIcon,
  massifIcon,
  pointIcon
} from '../../../../assets/icons';
import CustomControl, { customControlProps } from '../common/CustomControl';
import {
  ControlToggleButton,
  ControlSectionTitle,
  ControlOptionLabel
} from './controlStyles';

// Every dataset the user can toggle on the map. At low zoom each type shows as
// clusters; at high zoom entrances/networks/organizations/points switch to real
// markers and massifs to polygons — but a single toggle drives both modes.
export const layerTypes = {
  ENTRANCES: 'entrances',
  NETWORKS: 'networks',
  MASSIFS: 'massifs',
  ORGANIZATIONS: 'organizations',
  POINTS: 'points'
};

export const LAYER_TYPES_LIST = [
  layerTypes.ENTRANCES,
  layerTypes.NETWORKS,
  layerTypes.MASSIFS,
  layerTypes.ORGANIZATIONS,
  layerTypes.POINTS
];

const MARKER_ICON = {
  [layerTypes.ENTRANCES]: entranceIcon,
  [layerTypes.NETWORKS]: networkIcon,
  [layerTypes.MASSIFS]: massifIcon,
  [layerTypes.ORGANIZATIONS]: organizationIcon,
  [layerTypes.POINTS]: pointIcon
};

const MarkerIcon = ({ type }) => {
  const src = MARKER_ICON[type];
  if (src) {
    return (
      <img
        src={src}
        alt=""
        height="22"
        style={{ flexShrink: 0, marginRight: 4 }}
      />
    );
  }
  return null;
};

MarkerIcon.propTypes = {
  type: PropTypes.string.isRequired
};

const DataDisplayControl = ({
  selectedLayers,
  toggleLayer,
  isAuth,
  isPracticeMap = false,
  showVisited,
  setShowVisited,
  showGoals,
  setShowGoals,
  practice,
  ...props
}) => {
  const { fullScreen } = useFullScreen();
  const isDisabled = fullScreen && !isPracticeMap;
  const layerTypesToDisplay = isPracticeMap
    ? [layerTypes.ORGANIZATIONS]
    : LAYER_TYPES_LIST;
  const { formatMessage } = useIntl();
  const wrapperRef = useRef(null);

  const toggleExpanded = useCallback(expanded => {
    const container = wrapperRef.current?.closest('.leaflet-control-layers');
    if (container) {
      container.classList.toggle('leaflet-control-layers-expanded', expanded);
    }
  }, []);

  useEffect(() => () => toggleExpanded(false), [toggleExpanded]);

  useEffect(() => {
    const handleClickOutside = e => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        toggleExpanded(false);
      }
    };
    const handleEscape = event => {
      if (event.key !== 'Escape' || !wrapperRef.current?.contains(event.target))
        return;
      toggleExpanded(false);
      wrapperRef.current.querySelector('button')?.focus();
    };
    document.addEventListener('keydown', handleEscape);
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, [toggleExpanded]);

  return (
    <CustomControl
      {...props}
      containerClassName="leaflet-control-layers leaflet-control">
      <div
        ref={wrapperRef}
        onMouseEnter={() => !isDisabled && toggleExpanded(true)}
        onMouseLeave={() => toggleExpanded(false)}>
        <ControlToggleButton
          type="button"
          className="leaflet-control-layers-toggle"
          title={formatMessage({ id: 'data-control' })}
          aria-label={formatMessage({ id: 'data-control' })}
          disabled={isDisabled}
          data-tour="data-control-toggle"
          onClick={event => {
            toggleExpanded(true);
            if (event.detail === 0)
              wrapperRef.current?.querySelector('input')?.focus();
          }}>
          <VisibilityIcon
            sx={{ color: theme => theme.palette.mapControlIcon }}
          />
        </ControlToggleButton>

        <section className="leaflet-control-layers-list">
          <div className="leaflet-control-layers-overlays">
            <ControlSectionTitle>
              {formatMessage({ id: 'Data display' }).toUpperCase()}
            </ControlSectionTitle>
            {layerTypesToDisplay.map(type => (
              <ControlOptionLabel key={type} sx={{ whiteSpace: 'normal' }}>
                <input
                  type="checkbox"
                  name={type}
                  checked={!!selectedLayers[type]}
                  onChange={() => toggleLayer(type)}
                />
                <MarkerIcon type={type} />
                <span style={{ textTransform: 'capitalize' }}>
                  {formatMessage({
                    id: type === layerTypes.POINTS ? 'Points' : type
                  })}
                </span>
              </ControlOptionLabel>
            ))}

            {(isPracticeMap || isAuth) &&
              [
                {
                  name: 'goals',
                  checked: showGoals,
                  toggle: setShowGoals,
                  entrances: practice?.goalEntrances,
                  label: isPracticeMap ? 'practice.goals' : 'practice.myGoals',
                  empty: 'practice.emptyGoals',
                  icon: (
                    <GoalIcon
                      sx={{ color: GOAL_MARKER_COLOR }}
                      fontSize="small"
                    />
                  )
                },
                {
                  name: 'visitedEntrances',
                  checked: showVisited,
                  toggle: setShowVisited,
                  entrances: practice?.exploredEntrances,
                  label: isPracticeMap
                    ? 'Visited entrances'
                    : 'My visited entrances',
                  empty: 'No visited entrances yet',
                  icon: (
                    <CheckCircleIcon
                      sx={{ color: VISITED_MARKER_COLOR }}
                      fontSize="small"
                    />
                  )
                }
              ].map(
                ({ name, checked, toggle, entrances, label, empty, icon }) => (
                  <div key={name}>
                    <ControlOptionLabel sx={{ whiteSpace: 'normal' }}>
                      <input
                        type="checkbox"
                        name={name}
                        checked={checked}
                        onChange={() => toggle(prev => !prev)}
                      />
                      {icon}
                      <span>{formatMessage({ id: label })}</span>
                    </ControlOptionLabel>
                    {checked &&
                      entrances &&
                      !entrances.some(hasPracticeCoordinates) && (
                        <small role="status">
                          {formatMessage({
                            id: entrances.length
                              ? 'practice.noCoordinates'
                              : empty
                          })}
                        </small>
                      )}
                  </div>
                )
              )}
          </div>
        </section>
      </div>
    </CustomControl>
  );
};

const MemoizedDataDisplayControl = React.memo(DataDisplayControl);

DataDisplayControl.propTypes = {
  selectedLayers: PropTypes.objectOf(PropTypes.bool).isRequired,
  toggleLayer: PropTypes.func.isRequired,
  isAuth: PropTypes.bool,
  isPracticeMap: PropTypes.bool,
  showVisited: PropTypes.bool,
  setShowVisited: PropTypes.func,
  showGoals: PropTypes.bool,
  setShowGoals: PropTypes.func,
  practice: PersonPropTypes,
  ...customControlProps
};

MemoizedDataDisplayControl.propTypes = DataDisplayControl.propTypes;

export default MemoizedDataDisplayControl;
