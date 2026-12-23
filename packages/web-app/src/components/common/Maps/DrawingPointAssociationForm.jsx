import { useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  ListItemButton,
  Pagination,
  TextField,
  Typography
} from '@mui/material';
import { EntityNameWithId } from '@/components/common/EntityId';
import { useDebounce, usePoints, useFilePosition } from '@/hooks';
import { sameTarget, targetParams } from '@/components/appli/Point/association';
import DrawingPointDialog, {
  drawingFormProps,
  useDrawingTarget
} from './DrawingPointDialog';
import PointDocumentBadge from './PointDocumentBadge';

const PAGE_SIZE = 10;

const DrawingPointAssociationForm = ({
  fileId,
  position,
  associations,
  placedPointIds,
  canSave,
  onSaveStart,
  onClose,
  onSaved
}) => {
  const { formatMessage: t } = useIntl();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [choice, setChoice] = useState(null);

  const resetChoice = (nextPage = 1) => {
    setChoice(null);
    setPage(nextPage);
  };
  const { target, selector } = useDrawingTarget(associations, resetChoice);
  const query = useDebounce(search);
  const results = usePoints({
    query,
    underground: true,
    ...targetParams(target),
    page,
    size: PAGE_SIZE,
    enabled: canSave && Boolean(target) && query === search
  });
  const candidates =
    results.data?.points?.filter(
      item =>
        sameTarget(item.association, target) &&
        item.underground === true &&
        !item.isDeleted
    ) ?? [];

  const placement = useFilePosition();
  const valid = Boolean(
    canSave &&
    target &&
    query === search &&
    !results.isError &&
    choice &&
    candidates.some(item => item.id === choice) &&
    !placedPointIds.has(choice)
  );
  const save = event => {
    event.preventDefault();
    if (!valid || placement.isPending) return;
    onSaveStart();
    placement.mutate(
      { operation: 'place', pointId: choice, fileId, position },
      { onSuccess: () => onSaved(choice) }
    );
  };
  return (
    <DrawingPointDialog
      associate
      title={t({ id: 'drawing.associatePoint' })}
      onClose={onClose}
      busy={placement.isPending}
      disabled={!valid}
      onSubmit={save}
      error={placement.error}>
      {selector}
      <TextField
        autoFocus={Boolean(target)}
        disabled={!target}
        label={t({ id: 'Search' })}
        value={search}
        onChange={event => {
          setSearch(event.target.value);
          resetChoice();
        }}
      />
      {target && results.isError && (
        <Alert severity="error">{t({ id: 'points.fetchError' })}</Alert>
      )}
      {target && results.isSuccess && query === search && (
        <div>
          {!candidates.length && t({ id: 'No results' })}
          {candidates.map(item => {
            const isPlaced = placedPointIds.has(item.id);
            return (
              <ListItemButton
                key={item.id}
                disabled={isPlaced}
                selected={choice === item.id}
                onClick={() => setChoice(item.id)}
                sx={{ overflowWrap: 'anywhere' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <EntityNameWithId name={item.label} id={item.id} />
                  {isPlaced && (
                    <Typography
                      variant="caption"
                      component="span"
                      sx={{ ml: 1 }}>
                      {t({ id: 'points.alreadyLinked' })}
                    </Typography>
                  )}
                </Box>
                <PointDocumentBadge count={item.documentCount} />
              </ListItemButton>
            );
          })}
          {results.data.total > PAGE_SIZE && (
            <Pagination
              size="small"
              count={Math.ceil(results.data.total / PAGE_SIZE)}
              page={page}
              onChange={(_, next) => resetChoice(next)}
            />
          )}
        </div>
      )}
    </DrawingPointDialog>
  );
};
DrawingPointAssociationForm.propTypes = {
  ...drawingFormProps,
  placedPointIds: PropTypes.instanceOf(Set).isRequired
};
export default DrawingPointAssociationForm;
