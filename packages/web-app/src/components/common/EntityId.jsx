import PropTypes from 'prop-types';
import { Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

const idType = PropTypes.oneOfType([PropTypes.number, PropTypes.string]);

// Account for numeric strings from search, never geographic codes or row keys.
const EntityId = ({
  id,
  label,
  variant = 'entityId',
  stacked = false,
  onDark = false
}) => {
  const theme = useTheme();
  if (!/^\d+$/.test(String(id)) || label === `#${id}`) return null;

  // Leaflet serializes popups to detached HTML. Keep the compact typography
  // inline so it survives there, and let MUI handle responsive page titles.
  const style = {
    color: onDark ? theme.palette.grey[300] : theme.palette.text.secondary,
    whiteSpace: 'nowrap',
    ...(variant === 'entityId' && theme.typography.entityId),
    // A block avoids the taller line box imposed by the surrounding body text.
    ...(stacked && { display: 'block' })
  };
  return (
    <Typography component="bdi" dir="ltr" variant={variant} style={style}>
      #{id}
    </Typography>
  );
};

EntityId.propTypes = {
  id: idType,
  label: PropTypes.node,
  variant: PropTypes.oneOf(['entityId', 'body2']),
  stacked: PropTypes.bool,
  onDark: PropTypes.bool
};

export const EntityNameWithId = ({ name, id }) => (
  <>
    {name} <EntityId id={id} label={name} />
  </>
);

EntityNameWithId.propTypes = {
  name: PropTypes.string,
  id: idType
};

export default EntityId;
