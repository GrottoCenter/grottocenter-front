import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState
} from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Map as LeafletMap } from 'leaflet';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import {
  useFilePoints,
  useFilePosition,
  useIsDesktopLayout,
  useOnlineStatus,
  usePermissions,
  usePoint
} from '@/hooks';
import { toDrawingLatLng, toDrawingPosition } from '@/utils/topography';
import { useTopoPoc } from '@/pages/TopoPoc/context';

import DrawingPointsPanel from './DrawingPointsPanel';
import DrawingPlacementMenu, {
  PLACEMENT_ACTIONS,
  placementLabel
} from './DrawingPlacementMenu';
import DrawingPointAssociationForm from './DrawingPointAssociationForm';
import {
  drawingInteractionReducer,
  idle,
  isPositioning
} from './drawingInteraction';
import DrawingMove from './DrawingMove';
import DrawingPointForm from './DrawingPointForm';
import { panDrawingBy, useDrawingMarkers } from './useDrawingMarkers';
import { useDrawingMenu } from './useDrawingMenu';

const EMPTY = [];

const DrawingPoints = ({
  map,
  zoomControls,
  areLayersVisible,
  onLayersVisibilityChange,
  width,
  height,
  fileId,
  initialPointId
}) => {
  const { formatMessage: t } = useIntl();
  const isDesktop = useIsDesktopLayout();
  const permissions = usePermissions();
  const poc = useTopoPoc();
  const isAuth = permissions.isAuth || Boolean(poc);
  const panelWidth = isDesktop ? 416 : 360;
  const online = useOnlineStatus();
  const query = useFilePoints(fileId);
  const { points = EMPTY, associations = EMPTY } = query.data ?? {};
  const canEdit = isAuth && online && query.isSuccess;
  const canPlace = canEdit && associations.length > 0;

  const [panel, setPanel] = useState(null);
  const panelRef = useRef(null);
  const selectedId = panel?.pointId;
  const selected = points.find(item => item.pointId === selectedId);
  const pointQuery = usePoint(selectedId);
  const [interaction, dispatch] = useReducer(drawingInteractionReducer, idle);
  const { mode, position } = interaction;
  const positioning = isPositioning(interaction);
  const movePosition = useFilePosition();
  // A removal can still resolve after its dialog has closed or the selection changed.
  const removePosition = useFilePosition();
  const isRemoveDialogOpen = canEdit && mode === 'remove';
  const isMenuOpen = mode === 'menu' && canPlace;
  // The form owns the pending request, its inline error and the user's draft.
  // Keep them together until success or cancellation, even after a disconnect.
  const canShowForm = canEdit || (isAuth && Boolean(interaction.hasSubmitted));
  const isPlacementOpen =
    isMenuOpen || (canShowForm && PLACEMENT_ACTIONS.includes(mode));
  const isPanelVisible =
    Boolean(panel) && !positioning && (isDesktop || !isPlacementOpen);

  useEffect(() => {
    if (!canShowForm) dispatch({ type: 'interrupt' });
  }, [canShowForm]);
  const select = useCallback(
    pointId => {
      setPanel({ pointId });
      onLayersVisibilityChange(true);
    },
    [onLayersVisibilityChange]
  );
  const locate = useCallback(
    item => {
      select(item.pointId);
      const coords = toDrawingLatLng(item, width, height);
      // Leave the selected point in the uncovered part of the drawing.
      const size = map.getSize();
      const offset =
        size.x < 600 ? [0, size.y * 0.19] : [-(panelWidth / 2 + 10), 0];
      panDrawingBy(
        map,
        map
          .latLngToContainerPoint(coords)
          .subtract(size.divideBy(2))
          .add(offset)
      );
    },
    [map, width, height, panelWidth, select]
  );
  const initialized = useRef(false);
  useEffect(() => {
    if (!initialPointId || initialized.current) return;
    const item = points.find(p => p.pointId === initialPointId);
    if (item) {
      initialized.current = true;
      locate(item);
    }
  }, [initialPointId, points, locate]);

  const center = () => {
    const { lat, lng } = map.getCenter();
    return toDrawingPosition(
      {
        lat: Math.min(0, Math.max(-height, lat)),
        lng: Math.min(width, Math.max(0, lng))
      },
      width,
      height
    );
  };

  const start = action => {
    if (PLACEMENT_ACTIONS.includes(action)) {
      dispatch({ type: 'place', action, position: center() });
    } else if (action === 'move') {
      movePosition.reset();
      dispatch({
        type: 'move',
        pointId: selectedId,
        position: { u: selected.u, v: selected.v }
      });
    } else {
      if (action === 'remove') removePosition.reset();
      dispatch({ type: action, pointId: selectedId });
    }
  };
  const finish = () => dispatch({ type: 'cancel' });
  const handleSaveStart = () => dispatch({ type: 'submit' });
  const saved = id => {
    finish();
    select(id);
  };
  const confirmPosition = () => {
    if (mode === 'placing') {
      dispatch({ type: 'confirm' });
      return;
    }
    movePosition.mutate(
      { operation: 'move', pointId: interaction.pointId, fileId, position },
      { onSuccess: () => saved(interaction.pointId) }
    );
  };
  const openMenu = useCallback(
    anchor => dispatch({ type: 'menu', anchor }),
    []
  );
  const setPosition = useCallback(
    next => dispatch({ type: 'position', position: next }),
    []
  );
  useDrawingMenu(
    map,
    width,
    height,
    canPlace && mode === 'idle' ? openMenu : null
  );
  const draft = useMemo(() => {
    if (!position) return null;
    const label =
      mode === 'move'
        ? selected?.label
        : t({ id: placementLabel(interaction.action ?? mode) });
    return { ...position, pointId: interaction.pointId, label };
  }, [interaction, mode, position, selected?.label, t]);
  const movingMarker = useDrawingMarkers({
    map,
    width,
    height,
    points,
    selectedId,
    panelRef,
    isPanelVisible,
    onSelect: positioning ? null : select,
    hidden: !areLayersVisible,
    draft,
    onMove: positioning && !movePosition.isPending ? setPosition : null
  });

  if (!query.data && !query.isError) return null;
  if (!points.length && !isAuth && !query.isError) return null;
  return (
    <>
      <DrawingPointsPanel
        panelRef={panelRef}
        panelWidth={panelWidth}
        zoomControls={positioning ? null : zoomControls}
        isDesktop={isDesktop}
        isPanelVisible={isPanelVisible}
        panel={positioning ? null : panel}
        onPanelChange={setPanel}
        areLayersVisible={areLayersVisible}
        onToggleLayers={() => onLayersVisibilityChange(!areLayersVisible)}
        query={query}
        pointQuery={pointQuery}
        canEdit={canEdit}
        canPlace={canPlace}
        removePosition={removePosition}
        isRemoveDialogOpen={isRemoveDialogOpen}
        onAction={start}
        onLocate={locate}
      />
      {positioning && (
        <DrawingMove
          marker={movingMarker}
          map={map}
          busy={movePosition.isPending}
          error={movePosition.error}
          disabled={mode === 'placing' ? !canPlace : !canEdit || !selected}
          onCancel={() => {
            movePosition.reset();
            finish();
          }}
          onConfirm={confirmPosition}
        />
      )}
      {isMenuOpen && (
        <DrawingPlacementMenu
          menu={interaction.anchor}
          onClose={finish}
          onPlace={action => dispatch({ type: 'place', action })}
        />
      )}
      {canShowForm && mode === 'associate' && (
        <DrawingPointAssociationForm
          canSave={canEdit}
          onSaveStart={handleSaveStart}
          associations={associations}
          placedPointIds={new Set(points.map(item => item.pointId))}
          fileId={fileId}
          position={position}
          onClose={finish}
          onSaved={saved}
        />
      )}
      {canShowForm &&
        (mode === 'new' || (mode === 'edit' && pointQuery.data)) && (
          <DrawingPointForm
            canSave={canEdit}
            onSaveStart={handleSaveStart}
            point={mode === 'edit' ? pointQuery.data : null}
            associations={associations}
            fileId={fileId}
            position={position}
            onClose={finish}
            onSaved={saved}
          />
        )}
      {isRemoveDialogOpen && (
        <ConfirmationDialog
          open
          title={selected?.label}
          color="error"
          confirmLabel={t({ id: 'Remove' })}
          isBusy={removePosition.isPending}
          onClose={() => {
            removePosition.reset();
            finish();
          }}
          onConfirm={() =>
            removePosition.mutate(
              {
                operation: 'remove',
                pointId: interaction.pointId,
                fileId,
                pointLabel: selected?.label
              },
              {
                onSuccess: (_data, { pointId }) => {
                  dispatch({ type: 'removed', pointId });
                  setPanel(current =>
                    current?.pointId === pointId ? {} : current
                  );
                }
              }
            )
          }>
          {t({ id: 'drawing.removeHint' })}
          <FormSubmissionError error={removePosition.error} />
        </ConfirmationDialog>
      )}
    </>
  );
};
DrawingPoints.propTypes = {
  map: PropTypes.instanceOf(LeafletMap).isRequired,
  zoomControls: PropTypes.instanceOf(HTMLElement),
  areLayersVisible: PropTypes.bool.isRequired,
  onLayersVisibilityChange: PropTypes.func.isRequired,
  width: PropTypes.number.isRequired,
  height: PropTypes.number.isRequired,
  fileId: PropTypes.number.isRequired,
  initialPointId: PropTypes.number
};
export default DrawingPoints;
