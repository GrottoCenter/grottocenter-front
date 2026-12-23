import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Map as LeafletMap } from 'leaflet';
import {
  Alert,
  Box,
  Button,
  Divider,
  IconButton,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tooltip,
  Typography
} from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Close from '@mui/icons-material/Close';
import Edit from '@mui/icons-material/Edit';
import LinkIcon from '@mui/icons-material/Link';
import OpenWith from '@mui/icons-material/OpenWith';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutlined';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import AppLink from '@/components/common/AppLink';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import ContributionMarkdown from '@/components/common/Contribution/ContributionMarkdown';
import CustomIcon from '@/components/common/CustomIcon';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import { PreviewControlDivider } from '@/components/common/MediaPreviewControls';
import EntityIcon from '@/components/common/EntityCreationIcon';
import { TitleIcon } from '@/components/common/Layouts/PageTitle';
import ResponsiveActions from '@/components/common/Layouts/ResponsiveActions';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { DRAWING_ACTION_BUTTON_SX } from '@/components/common/sectionActionButtonStyles';
import SearchInput from '@/components/common/SearchInput';
import SummaryPreview from '@/components/common/SummaryPreview';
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
import DrawingPointDocuments from './DrawingPointDocuments';
import DrawingMove from './DrawingMove';
import DrawingPointForm from './DrawingPointForm';
import PointDocumentBadge from './PointDocumentBadge';
import {
  panDrawingBy,
  useDrawingMarkers,
  useDrawingMenu
} from './useDrawingMarkers';

const EMPTY = [];
const PLACEMENT_ACTIONS = ['associate', 'new'];
const CROSSHAIR_PATH = 'M10 2V7 M10 13V18 M2 10H7 M13 10H18';
const MENU_OFFSET = 12; // Clear the 10px radius of the crosshair.
const placementIcon = mode => (
  <EntityIcon
    iconType="point"
    size={20}
    BadgeIcon={mode === 'associate' ? LinkIcon : undefined}
  />
);
const DrawingPoints = ({
  map,
  zoomControls,
  width,
  height,
  fileId,
  initialPointId
}) => {
  const { formatMessage: t, locale } = useIntl();
  const isDesktop = useIsDesktopLayout();
  const panelId = useId();
  const permissions = usePermissions();
  const poc = useTopoPoc();
  const isAuth = permissions.isAuth || Boolean(poc);
  const panelWidth = isDesktop ? 416 : 360;
  const online = useOnlineStatus();
  const query = useFilePoints(fileId);
  const { points = EMPTY, associations = EMPTY } = query.data ?? {};
  const canEdit = isAuth && online && query.isSuccess;
  const canPlace = canEdit && associations.length > 0;
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelected] = useState(null);
  const panelRef = useRef(null);
  const [menu, setMenu] = useState(null);
  const [action, setAction] = useState(null);
  const [isPlacing, setPlacing] = useState(false);
  const [target, setTarget] = useState(null);
  const { data: point, isError } = usePoint(selectedId);
  const movePosition = useFilePosition();
  const removePosition = useFilePosition();
  const selected = points.find(p => p.pointId === selectedId);
  const positioning = action === 'move' || isPlacing;
  const isRemovingSelectedPosition =
    removePosition.isPending &&
    removePosition.variables?.pointId === selectedId;
  const isRemoveDialogOpen = canEdit && action === 'remove';
  const isMenuOpen = Boolean(menu && canPlace);
  const isPlacementFormOpen = canEdit && PLACEMENT_ACTIONS.includes(action);
  const isInterrupted = !canEdit && !positioning && Boolean(action || menu);
  const isPanelVisible =
    open &&
    !positioning &&
    (isDesktop || (!isMenuOpen && !isPlacementFormOpen));
  useEffect(() => {
    if (!isInterrupted) return;
    setAction(null);
    setTarget(null);
    setMenu(null);
  }, [isInterrupted]);
  const select = useCallback(id => {
    setSelected(id);
    setOpen(true);
    setHidden(false);
  }, []);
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
  const start = (mode, position) => {
    movePosition.reset();
    setAction(mode);
    setMenu(null);
    setTarget(position);
  };
  const finish = () => {
    movePosition.reset();
    setAction(null);
    setTarget(null);
    setPlacing(false);
  };
  const confirmPosition = () => {
    if (isPlacing) {
      // Only the form submission creates a point or associates it with the file.
      setPlacing(false);
      return;
    }
    movePosition.mutate(
      { pointId: selectedId, fileId, position: target },
      { onSuccess: finish }
    );
  };
  const saved = id => {
    finish();
    select(id);
  };
  useDrawingMenu(map, width, height, canPlace && !action ? setMenu : null);
  const choices = mode =>
    mode === 'associate'
      ? t({ id: 'drawing.associatePoint' })
      : t({ id: 'drawing.newPoint' });
  const draftLabel = action === 'move' ? selected?.label : choices(action);
  const draft = useMemo(
    () =>
      target
        ? {
            ...target,
            pointId: action === 'move' ? selectedId : undefined,
            label: draftLabel
          }
        : null,
    [target, action, selectedId, draftLabel]
  );
  const movingMarker = useDrawingMarkers({
    map,
    width,
    height,
    points,
    selectedId,
    panelRef,
    isPanelVisible,
    onSelect: positioning ? null : select,
    hidden,
    draft,
    onMove: positioning && !movePosition.isPending ? setTarget : null
  });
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
  const toggle = () => {
    setOpen(!open);
    setSelected(null);
  };
  const filtered = points.filter(item =>
    item.label
      .toLocaleLowerCase(locale)
      .includes(search.trim().toLocaleLowerCase(locale))
  );
  if (!query.data && !query.isError) return null;
  if (!points.length && !isAuth && !query.isError) return null;
  if (positioning)
    return (
      <DrawingMove
        marker={movingMarker}
        map={map}
        busy={movePosition.isPending}>
        <Stack
          direction="row"
          sx={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1, mt: 1 }}>
          <Button
            variant="text"
            size="small"
            disabled={movePosition.isPending}
            onClick={finish}>
            {t({ id: 'Cancel' })}
          </Button>
          <Button
            variant="contained"
            size="small"
            loading={movePosition.isPending}
            disabled={isPlacing ? !canPlace : !canEdit || !selected}
            onClick={confirmPosition}>
            {t({ id: 'Confirm' })}
          </Button>
        </Stack>
        <FormSubmissionError error={movePosition.error} />
      </DrawingMove>
    );
  const pointsLabel = `${t({ id: 'Points' })} (${points.length})`;
  const opensLeft = menu?.left > window.innerWidth / 2;
  const opensUp = menu?.top > window.innerHeight / 2;
  return (
    <>
      {zoomControls &&
        createPortal(
          <>
            <PreviewControlDivider />
            <Tooltip title={isDesktop ? '' : pointsLabel} placement="top">
              <Button
                variant="text"
                data-testid="drawing-points"
                aria-label={pointsLabel}
                aria-expanded={isPanelVisible}
                aria-controls={isPanelVisible ? panelId : undefined}
                onClick={toggle}
                sx={theme => ({
                  minWidth: 44,
                  minHeight: 44,
                  px: 1,
                  gap: 0.5,
                  whiteSpace: 'nowrap',
                  textTransform: 'none',
                  borderRadius: theme.spacing(3),
                  color: isPanelVisible ? 'common.black' : 'inherit',
                  bgcolor: isPanelVisible ? 'common.white' : 'transparent',
                  fontVariantNumeric: 'tabular-nums',
                  '&:focus-visible': { outline: '2px solid white' },
                  '&:hover': {
                    bgcolor: isPanelVisible ? 'grey.200' : 'grey.800'
                  }
                })}>
                <PlaceOutlined fontSize="small" />
                {isDesktop ? pointsLabel : points.length}
              </Button>
            </Tooltip>
          </>,
          zoomControls
        )}
      {open && (
        <Paper
          id={panelId}
          key={selectedId ?? 'list'}
          ref={panelRef}
          data-testid="drawing-point-panel"
          elevation={5}
          sx={{
            // Keep the scroll position and panel geometry intact on dismissal.
            visibility: isPanelVisible ? 'visible' : 'hidden',
            position: 'absolute',
            zIndex: 1,
            left: theme => theme.spacing(1.5),
            top: { sm: 8 },
            bottom: theme => ({
              xs: `calc(var(--controls-bottom) + ${theme.spacing(7.5)})`,
              sm: 'auto'
            }),
            width: theme => ({
              xs: `calc(100% - ${theme.spacing(3)})`,
              sm: panelWidth
            }),
            maxHeight: theme => ({
              xs: '48%',
              sm: `calc(100% - var(--controls-bottom) - ${theme.spacing(9)})`
            }),
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            borderRadius: 2,
            px: 1.5,
            pb: 1.5,
            overflowWrap: 'anywhere'
          }}>
          <Stack
            direction="row"
            sx={{
              position: 'sticky',
              top: 0,
              zIndex: 1,
              bgcolor: 'background.paper',
              alignItems: 'center',
              gap: 0.5,
              ...(selectedId
                ? {
                    py: 0.5,
                    mx: -1,
                    '& > button': { minWidth: 44, minHeight: 44 }
                  }
                : { py: 1, mb: 1, borderBottom: 1, borderColor: 'divider' })
            }}>
            {selectedId ? (
              <>
                <IconButton
                  color="primary"
                  aria-label={t({ id: 'Points' })}
                  onClick={() => setSelected(null)}>
                  <ArrowBack fontSize="small" />
                </IconButton>
                <Typography
                  variant="h4"
                  component="h2"
                  sx={{ flex: 1, minWidth: 0 }}>
                  <TitleIcon>
                    <CustomIcon type="point" size={22} alt="" />
                  </TitleIcon>
                  <AppLink
                    to={`/ui/points/${selectedId}`}
                    target="_blank"
                    aria-description={t({ id: 'Opens in a new tab' })}
                    underline="always">
                    {point?.label || selected?.label}
                  </AppLink>
                </Typography>
                {canEdit && selected && point && (
                  <ResponsiveActions
                    menuOnly
                    items={[
                      {
                        key: 'edit',
                        label: t({ id: 'Edit' }),
                        icon: <Edit fontSize="small" />,
                        disabled: isRemovingSelectedPosition,
                        onClick: () => start('edit')
                      },
                      {
                        key: 'move',
                        label: t({ id: 'drawing.move' }),
                        icon: <OpenWith fontSize="small" />,
                        disabled: isRemovingSelectedPosition,
                        onClick: () =>
                          start('move', { u: selected.u, v: selected.v })
                      },
                      {
                        key: 'remove',
                        label: t({ id: 'Remove' }),
                        icon: <RemoveCircleOutline fontSize="small" />,
                        destructive: true,
                        disabled: removePosition.isPending,
                        onClick: () => {
                          removePosition.reset();
                          start('remove');
                        }
                      }
                    ]}
                  />
                )}
              </>
            ) : (
              <>
                <Typography variant="h4" component="h2" sx={{ flex: 1 }}>
                  {pointsLabel}
                </Typography>
                {canPlace &&
                  PLACEMENT_ACTIONS.map(mode => (
                    <SectionCreateButton
                      key={mode}
                      testId={`drawing-place-${mode}`}
                      label={t({ id: mode === 'new' ? 'New' : 'Associate' })}
                      tooltip={choices(mode)}
                      icon={placementIcon(mode)}
                      sx={{
                        ...DRAWING_ACTION_BUTTON_SX,
                        '& .MuiButton-startIcon': { mr: 0.5 }
                      }}
                      onToggle={() => {
                        start(mode, center());
                        setPlacing(true);
                      }}
                    />
                  ))}
                <Tooltip title={t({ id: 'drawing.visibility' })}>
                  <IconButton
                    aria-label={t({ id: 'drawing.visibility' })}
                    aria-pressed={!hidden}
                    onClick={() => setHidden(!hidden)}>
                    {hidden ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </Tooltip>
              </>
            )}
            <IconButton aria-label={t({ id: 'Close' })} onClick={toggle}>
              <Close />
            </IconButton>
          </Stack>
          {query.isError && (
            <Alert
              severity="warning"
              action={
                <Button onClick={() => query.refetch()}>
                  {t({ id: 'Retry' })}
                </Button>
              }>
              {t({ id: 'points.fetchError' })}
            </Alert>
          )}
          {!isRemoveDialogOpen && (
            <FormSubmissionError
              error={removePosition.error}
              title={removePosition.variables?.pointLabel}
              onClose={() => removePosition.reset()}
            />
          )}
          {!selectedId && (
            <>
              {canPlace && (
                <Typography variant="body2" sx={{ my: 1, color: 'grey.700' }}>
                  {t({ id: 'drawing.placeHint' })}
                </Typography>
              )}
              {canEdit && !associations.length && (
                <Alert severity="info">{t({ id: 'drawing.noCave' })}</Alert>
              )}
              {points.length > 0 && (
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder={t({ id: 'Search' })}
                />
              )}
              {filtered.map(item => (
                <ListItemButton key={item.pointId} onClick={() => locate(item)}>
                  <ListItemText primary={item.label} />
                  <PointDocumentBadge count={item.documentCount} />
                </ListItemButton>
              ))}
            </>
          )}
          {selectedId && isError && (
            <Alert severity="warning">{t({ id: 'points.fetchError' })}</Alert>
          )}
          {selectedId && point && (
            <>
              {point.description?.trim() && (
                <SummaryPreview lines={2}>
                  <ContributionMarkdown
                    body={point.description}
                    headingLevel={3}
                  />
                </SummaryPreview>
              )}
              <Divider sx={{ my: 1 }} />
              <DrawingPointDocuments
                key={selectedId}
                pointId={selectedId}
                isDeleted={Boolean(point.isDeleted)}
              />
            </>
          )}
        </Paper>
      )}
      {isMenuOpen && (
        <>
          <Box
            component="svg"
            aria-hidden="true"
            data-testid="drawing-crosshair"
            width={20}
            height={20}
            strokeLinecap="square"
            style={{ top: menu.top, left: menu.left }}
            sx={{
              position: 'fixed',
              transform: 'translate(-50%, -50%)',
              color: 'secondary.main',
              zIndex: 2,
              '&&': { pointerEvents: 'none' }
            }}>
            <path d={CROSSHAIR_PATH} stroke="white" strokeWidth={4} />
            <path d={CROSSHAIR_PATH} stroke="currentColor" strokeWidth={2} />
          </Box>
          <Menu
            open
            anchorReference="anchorPosition"
            anchorPosition={{
              top: menu.top + (opensUp ? -MENU_OFFSET : MENU_OFFSET),
              left: menu.left + (opensLeft ? -MENU_OFFSET : MENU_OFFSET)
            }}
            transformOrigin={{
              vertical: opensUp ? 'bottom' : 'top',
              horizontal: opensLeft ? 'right' : 'left'
            }}
            onClose={() => setMenu(null)}>
            {PLACEMENT_ACTIONS.map(mode => (
              <MenuItem
                key={mode}
                data-testid={`drawing-${mode}`}
                onClick={() => start(mode, menu.position)}>
                <ListItemIcon>{placementIcon(mode)}</ListItemIcon>
                {choices(mode)}
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
      {canEdit && (isPlacementFormOpen || (action === 'edit' && point)) && (
        <DrawingPointForm
          point={action === 'edit' ? point : null}
          associate={action === 'associate'}
          associations={associations}
          placedPoints={points}
          fileId={fileId}
          position={target}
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
              { pointId: selectedId, fileId, pointLabel: selected?.label },
              {
                onSuccess: (_data, { pointId }) => {
                  setAction(current => (current === 'remove' ? null : current));
                  setSelected(current =>
                    current === pointId ? null : current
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
  width: PropTypes.number.isRequired,
  height: PropTypes.number.isRequired,
  fileId: PropTypes.number.isRequired,
  initialPointId: PropTypes.number
};
export default DrawingPoints;
