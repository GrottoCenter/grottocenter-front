import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Alert,
  Button,
  Divider,
  IconButton,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Tooltip,
  Typography
} from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Close from '@mui/icons-material/Close';
import Edit from '@mui/icons-material/Edit';
import Layers from '@mui/icons-material/Layers';
import LayersClear from '@mui/icons-material/LayersClear';
import OpenWith from '@mui/icons-material/OpenWith';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutlined';
import AppLink from '@/components/common/AppLink';
import ContributionMarkdown from '@/components/common/Contribution/ContributionMarkdown';
import CustomIcon from '@/components/common/CustomIcon';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import {
  PreviewControlButton,
  PreviewControlDivider
} from '@/components/common/MediaPreviewControls';
import { TitleIcon } from '@/components/common/Layouts/PageTitle';
import ResponsiveActions from '@/components/common/Layouts/ResponsiveActions';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { DRAWING_ACTION_BUTTON_SX } from '@/components/common/sectionActionButtonStyles';
import SearchInput from '@/components/common/SearchInput';
import SummaryPreview from '@/components/common/SummaryPreview';
import pointType from '@/types/point.type';
import DrawingPointDocuments from './DrawingPointDocuments';
import PointDocumentBadge from './PointDocumentBadge';
import {
  PLACEMENT_ACTIONS,
  placementIcon,
  placementLabel
} from './DrawingPlacementMenu';

const DrawingPointsPanel = ({
  panelRef,
  panelWidth,
  zoomControls,
  isDesktop,
  isPanelVisible,
  panel,
  onPanelChange,
  areLayersVisible,
  onToggleLayers,
  query,
  pointQuery,
  canEdit,
  canPlace,
  removePosition,
  isRemoveDialogOpen,
  onAction,
  onLocate
}) => {
  const panelId = useId();
  const { formatMessage: t, locale } = useIntl();
  const [search, setSearch] = useState('');
  const points = query.data?.points ?? [];
  const selectedId = panel?.pointId;
  const { data: point } = pointQuery;
  const failedQuery = query.isError ? query : pointQuery;
  const selected = points.find(item => item.pointId === selectedId);
  const isRemovingSelectedPosition =
    removePosition.isPending &&
    removePosition.variables?.pointId === selectedId;
  const toggle = () => onPanelChange(panel ? null : {});
  const term = search.trim().toLocaleLowerCase(locale);
  const filtered = term
    ? points.filter(item => item.label.toLocaleLowerCase(locale).includes(term))
    : points;
  const pointsLabel = `${t({ id: 'Points' })} (${points.length})`;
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
            {points.length > 0 && (
              <PreviewControlButton
                testId="topography-layers"
                label={
                  areLayersVisible
                    ? t({ id: 'topography.hideLayers' })
                    : t({ id: 'topography.showLayers' })
                }
                onClick={onToggleLayers}>
                {areLayersVisible ? <Layers /> : <LayersClear />}
              </PreviewControlButton>
            )}
          </>,
          zoomControls
        )}
      {panel && (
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
                  onClick={() => onPanelChange({})}>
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
                        onClick: () => onAction('edit')
                      },
                      {
                        key: 'move',
                        label: t({ id: 'drawing.move' }),
                        icon: <OpenWith fontSize="small" />,
                        disabled: isRemovingSelectedPosition,
                        onClick: () => onAction('move')
                      },
                      {
                        key: 'remove',
                        label: t({ id: 'Remove' }),
                        icon: <RemoveCircleOutline fontSize="small" />,
                        destructive: true,
                        disabled: removePosition.isPending,
                        onClick: () => onAction('remove')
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
                      tooltip={t({ id: placementLabel(mode) })}
                      icon={placementIcon(mode)}
                      sx={{
                        ...DRAWING_ACTION_BUTTON_SX,
                        '& .MuiButton-startIcon': { mr: 0.5 }
                      }}
                      onToggle={() => onAction(mode)}
                    />
                  ))}
              </>
            )}
            <IconButton aria-label={t({ id: 'Close' })} onClick={toggle}>
              <Close />
            </IconButton>
          </Stack>
          {failedQuery.isError && (
            <Alert
              severity="warning"
              action={
                <Button onClick={() => failedQuery.refetch()}>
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
              {canEdit && !canPlace && (
                <Alert severity="info">{t({ id: 'drawing.noCave' })}</Alert>
              )}
              {points.length > 0 && (
                <SearchInput clearable value={search} onChange={setSearch} />
              )}
              {!failedQuery.isError && filtered.length === 0 && (
                <Alert severity="info" role="status" sx={{ mt: 1 }}>
                  {points.length > 0
                    ? t({ id: 'No result.' })
                    : t({ id: 'drawing.noPoints' })}
                </Alert>
              )}
              {filtered.map(item => (
                <ListItemButton
                  key={item.pointId}
                  onClick={() => onLocate(item)}>
                  <ListItemText primary={item.label} />
                  <PointDocumentBadge count={item.documentCount} />
                </ListItemButton>
              ))}
            </>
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
              <DrawingPointDocuments key={selectedId} point={point} />
            </>
          )}
        </Paper>
      )}
    </>
  );
};
DrawingPointsPanel.propTypes = {
  panelRef: PropTypes.shape({ current: PropTypes.instanceOf(HTMLElement) })
    .isRequired,
  panelWidth: PropTypes.number.isRequired,
  zoomControls: PropTypes.instanceOf(HTMLElement),
  isDesktop: PropTypes.bool.isRequired,
  isPanelVisible: PropTypes.bool.isRequired,
  panel: PropTypes.shape({ pointId: PropTypes.number }),
  onPanelChange: PropTypes.func.isRequired,
  areLayersVisible: PropTypes.bool.isRequired,
  onToggleLayers: PropTypes.func.isRequired,
  query: PropTypes.shape({
    data: PropTypes.shape({
      points: PropTypes.arrayOf(
        PropTypes.shape({
          pointId: PropTypes.number.isRequired,
          label: PropTypes.string.isRequired,
          documentCount: PropTypes.number
        })
      )
    }),
    isError: PropTypes.bool,
    refetch: PropTypes.func.isRequired
  }).isRequired,
  pointQuery: PropTypes.shape({
    data: pointType,
    isError: PropTypes.bool,
    refetch: PropTypes.func.isRequired
  }).isRequired,
  canEdit: PropTypes.bool.isRequired,
  canPlace: PropTypes.bool.isRequired,
  removePosition: PropTypes.shape({
    isPending: PropTypes.bool,
    variables: PropTypes.shape({
      pointId: PropTypes.number,
      pointLabel: PropTypes.string
    }),
    error: FormSubmissionError.propTypes.error,
    reset: PropTypes.func.isRequired
  }).isRequired,
  isRemoveDialogOpen: PropTypes.bool.isRequired,
  onAction: PropTypes.func.isRequired,
  onLocate: PropTypes.func.isRequired
};
export default DrawingPointsPanel;
