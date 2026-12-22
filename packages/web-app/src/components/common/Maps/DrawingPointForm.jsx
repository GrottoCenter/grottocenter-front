import { useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  ListItemButton,
  MenuItem,
  Pagination,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import StandardDialog from '@/components/common/StandardDialog';
import { EntityNameWithId } from '@/components/common/EntityId';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import {
  useCreatePoint,
  useUpdatePoint,
  useDebounce,
  usePointDocuments,
  usePoints,
  useFilePosition
} from '@/hooks';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import pointType from '@/types/point.type';
import PointDocumentBadge from './PointDocumentBadge';

// Search results may omit the total. Only request the smallest page for
// candidates whose count isn't already available from the drawing or search.
const CandidateDocumentBadge = ({ pointId }) => {
  const { data } = usePointDocuments(pointId, { size: 1 });
  return <PointDocumentBadge count={data?.total} />;
};

CandidateDocumentBadge.propTypes = {
  pointId: PropTypes.number.isRequired
};

const DrawingPointForm = ({
  fileId,
  point,
  position,
  associate,
  caves,
  placedPoints,
  onClose,
  onSaved
}) => {
  const { formatMessage: t } = useIntl();
  const [label, setLabel] = useState(point?.label ?? '');
  const [description, setDescription] = useState(point?.description ?? '');
  const [caveId, setCaveId] = useState(caves.length === 1 ? caves[0].id : '');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [choice, setChoice] = useState(null);
  const query = useDebounce(search);
  const results = usePoints({
    query,
    underground: true,
    caveId,
    page,
    size: 10,
    enabled: associate && Boolean(caveId) && query === search
  });
  const candidates =
    results.data?.points?.filter(
      item =>
        item.caveId === caveId && item.underground === true && !item.isDeleted
    ) ?? [];
  const create = useCreatePoint();
  const update = useUpdatePoint();
  const placement = useFilePosition();
  const busy = create.isPending || update.isPending || placement.isPending;
  const placedById = new Map(placedPoints.map(item => [item.pointId, item]));
  const valid = associate
    ? Boolean(
        choice &&
        candidates.some(item => item.id === choice) &&
        !placedById.has(choice)
      )
    : Boolean(label.trim() && (point || caveId));
  const save = () => {
    if (!valid || busy) return;
    if (associate) {
      placement.mutate(
        { pointId: choice, fileId, position },
        { onSuccess: () => onSaved(choice) }
      );
      return;
    }
    const fields = {
      label: label.trim(),
      description: description.trim() || null
    };
    if (point) {
      update.mutate(
        { id: point.id, ...fields },
        { onSuccess: () => onSaved(point.id) }
      );
    } else {
      create.mutate(
        {
          ...fields,
          caveId,
          underground: true,
          initialPosition: { fileId, pageNumber: 1, ...position }
        },
        { onSuccess: created => onSaved(created.id) }
      );
    }
  };
  let title = t({ id: 'drawing.newPoint' });
  if (associate) title = t({ id: 'drawing.associatePoint' });
  if (point) title = t({ id: 'Edit' });
  return (
    <StandardDialog
      open
      maxWidth="xs"
      title={title}
      onClose={onClose}
      isBusy={busy}
      actions={
        <>
          <Button variant="outlined" disabled={busy} onClick={onClose}>
            {t({ id: 'Cancel' })}
          </Button>
          <Button
            variant="contained"
            data-testid="save-drawing-point"
            disabled={!valid || busy}
            loading={busy}
            onClick={save}>
            {t({ id: associate ? 'Associate' : 'Save' })}
          </Button>
        </>
      }>
      <Stack spacing={2} sx={{ pt: 1 }}>
        {!point && caves.length === 1 && (
          <Typography color="text.secondary">{caves[0].name}</Typography>
        )}
        {!point && caves.length > 1 && (
          <TextField
            select
            required
            label={t({ id: 'Cave' })}
            value={caveId}
            onChange={event => {
              setCaveId(Number(event.target.value));
              setPage(1);
              setChoice(null);
            }}>
            {caves.map(cave => (
              <MenuItem key={cave.id} value={cave.id}>
                {cave.name}
              </MenuItem>
            ))}
          </TextField>
        )}
        {associate ? (
          <>
            <TextField
              autoFocus={Boolean(caveId)}
              disabled={!caveId}
              label={t({ id: 'Search' })}
              value={search}
              onChange={event => {
                setSearch(event.target.value);
                setChoice(null);
                setPage(1);
              }}
            />
            {caveId && results.isError && (
              <Alert severity="error">{t({ id: 'points.fetchError' })}</Alert>
            )}
            {caveId && results.isSuccess && query === search && (
              <div>
                {!candidates.length && t({ id: 'No results' })}
                {candidates.map(item => {
                  const placed = placedById.get(item.id);
                  const count = placed?.documentCount ?? item.documentCount;
                  return (
                    <ListItemButton
                      key={item.id}
                      disabled={Boolean(placed)}
                      selected={choice === item.id}
                      onClick={() => setChoice(item.id)}
                      sx={{ overflowWrap: 'anywhere' }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <EntityNameWithId name={item.label} id={item.id} />
                        {placed && (
                          <Typography
                            variant="caption"
                            component="span"
                            sx={{ ml: 1 }}>
                            {t({ id: 'points.alreadyLinked' })}
                          </Typography>
                        )}
                      </Box>
                      {count == null ? (
                        <CandidateDocumentBadge pointId={item.id} />
                      ) : (
                        <PointDocumentBadge count={count} />
                      )}
                    </ListItemButton>
                  );
                })}
                {results.data.total > 10 && (
                  <Pagination
                    size="small"
                    count={Math.ceil(results.data.total / 10)}
                    page={page}
                    onChange={(_, next) => {
                      setChoice(null);
                      setPage(next);
                    }}
                  />
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <TextField
              autoFocus
              required
              label={t({ id: 'Name' })}
              value={label}
              onChange={event => setLabel(event.target.value)}
              slotProps={{
                htmlInput: {
                  maxLength: TEXT_LENGTH_LIMITS.ENTITY_NAME,
                  'data-testid': 'drawing-point-label'
                }
              }}
            />
            <TextField
              fullWidth
              multiline
              minRows={3}
              label={t({ id: 'Description' })}
              value={description}
              onChange={event => setDescription(event.target.value)}
              slotProps={{
                htmlInput: { maxLength: TEXT_LENGTH_LIMITS.POINT_DESCRIPTION }
              }}
            />
          </>
        )}
        <FormSubmissionError
          error={placement.error || update.error || create.error}
        />
      </Stack>
    </StandardDialog>
  );
};
DrawingPointForm.propTypes = {
  fileId: PropTypes.number.isRequired,
  point: pointType,
  position: PropTypes.shape({
    u: PropTypes.number.isRequired,
    v: PropTypes.number.isRequired
  }),
  associate: PropTypes.bool.isRequired,
  caves: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number.isRequired,
      name: PropTypes.string.isRequired
    })
  ).isRequired,
  placedPoints: PropTypes.arrayOf(
    PropTypes.shape({
      pointId: PropTypes.number.isRequired,
      documentCount: PropTypes.number
    })
  ).isRequired,
  onSaved: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};
export default DrawingPointForm;
