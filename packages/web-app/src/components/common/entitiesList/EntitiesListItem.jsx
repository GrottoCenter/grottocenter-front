import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
import { Box, Chip, Paper, Typography } from '@mui/material';
import EntityId from '@/components/common/EntityId';
import OrganizationIcon from '@/components/common/OrganizationIcon';
import { OrganizationSimplePropTypes } from '@/types/organization.type';
import { depthIcon, lengthIcon } from '../../../assets/icons';
import CustomIcon from '../CustomIcon';
import AppLink from '../AppLink';

const StatBadge = ({ src, alt, value }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
    <img src={src} alt={alt} style={{ height: 24, width: 24 }} />
    <Typography
      variant="body2"
      sx={{
        color: 'text.secondary'
      }}>
      {value}
    </Typography>
  </Box>
);

StatBadge.propTypes = {
  src: PropTypes.string.isRequired,
  alt: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired
};

export const CardLabel = ({ id, children, secondary, isDeleted = false }) => (
  <Box
    sx={{
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center'
    }}>
    <Typography
      variant="body1"
      noWrap
      sx={{
        fontWeight: 600,
        lineHeight: 1.2,
        ...(isDeleted && {
          color: 'text.disabled',
          textDecoration: 'line-through'
        })
      }}>
      {children}
    </Typography>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        flexWrap: 'wrap',
        columnGap: 1
      }}>
      <EntityId id={id} label={children} />
      {secondary}
    </Box>
  </Box>
);

CardLabel.propTypes = {
  id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  children: PropTypes.node,
  secondary: PropTypes.node,
  isDeleted: PropTypes.bool
};

// "item-action" coordinates the card hover state with its optional action.
const cardPaperSx = {
  borderRadius: 2,
  overflow: 'hidden',
  bgcolor: 'grey.50',
  transition: 'box-shadow 0.15s',
  '@media (hover: hover)': {
    '&:hover': { boxShadow: 3 },
    '&:hover .item-action': { opacity: 1 }
  },
  '& .item-action': { opacity: 0, transition: 'opacity 0.15s' },
  // A menu is the only way to discover the available actions on a card.
  '& .item-action:has([aria-haspopup="menu"])': { opacity: 1 },
  '&:focus-within .item-action': { opacity: 1 },
  '@media (hover: none)': { '& .item-action': { opacity: 1 } }
};

const cardLinkSx = {
  display: 'flex',
  alignItems: 'stretch',
  gap: '12px',
  px: 2,
  py: 1.5,
  flex: 1,
  minWidth: 0,
  textDecoration: 'none',
  color: 'inherit',
  userSelect: 'none',
  touchAction: 'manipulation',
  WebkitTapHighlightColor: 'transparent'
};

export const EntityCard = ({ to, icon, children, itemActionButton }) => (
  <Paper variant="outlined" sx={cardPaperSx}>
    <Box sx={{ display: 'flex', alignItems: 'stretch', minHeight: 72 }}>
      <Box component={AppLink} to={to} sx={cardLinkSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
          {icon}
        </Box>
        {children}
      </Box>
      {itemActionButton && (
        <Box
          className="item-action"
          sx={{ display: 'flex', alignItems: 'center', pr: 0.5 }}>
          {itemActionButton}
        </Box>
      )}
    </Box>
  </Paper>
);

EntityCard.propTypes = {
  to: PropTypes.string.isRequired,
  icon: PropTypes.node.isRequired,
  children: PropTypes.node.isRequired,
  itemActionButton: PropTypes.node
};

export const EntityCardsGrid = ({ children }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: {
        xs: '1fr',
        sm: 'repeat(2, 1fr)',
        md: 'repeat(3, 1fr)'
      },
      gap: { xs: 1, md: 2 }
    }}>
    {children}
  </Box>
);

EntityCardsGrid.propTypes = {
  children: PropTypes.node.isRequired
};

export const CaveCard = ({ cave, itemActionButton }) => {
  const locale = useSelector(state => state.intl.locale);

  return (
    <EntityCard
      to={`/ui/caves/${cave.id}`}
      icon={<CustomIcon type="network" size={32} />}
      itemActionButton={itemActionButton}>
      <CardLabel
        id={cave.id}
        secondary={
          <>
            {!!cave.depth && (
              <StatBadge
                src={depthIcon}
                alt="depth"
                value={`${cave.depth.toLocaleString(locale)} m`}
              />
            )}
            {!!cave.length && (
              <StatBadge
                src={lengthIcon}
                alt="length"
                value={`${cave.length.toLocaleString(locale)} m`}
              />
            )}
          </>
        }>
        {cave.name}
      </CardLabel>
    </EntityCard>
  );
};

CaveCard.propTypes = {
  cave: PropTypes.shape({
    id: PropTypes.number,
    name: PropTypes.string,
    depth: PropTypes.number,
    length: PropTypes.number
  }),
  itemActionButton: PropTypes.node
};

export const EntranceCard = ({ id, label, itemActionButton }) => (
  <EntityCard
    to={`/ui/entrances/${id}`}
    icon={<CustomIcon type="entrance" size={32} />}
    itemActionButton={itemActionButton}>
    <CardLabel id={id}>{label}</CardLabel>
  </EntityCard>
);

EntranceCard.propTypes = {
  id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  label: PropTypes.node.isRequired,
  itemActionButton: PropTypes.node
};

export const PersonCard = ({ person, itemActionButton }) => (
  <EntityCard
    to={`/ui/persons/${person.id}`}
    icon={<CustomIcon type="person" size={32} alt="" />}
    itemActionButton={itemActionButton}>
    <CardLabel id={person.id}>{person.nickname}</CardLabel>
  </EntityCard>
);

PersonCard.propTypes = {
  person: PropTypes.shape({
    id: PropTypes.number,
    nickname: PropTypes.string
  }),
  itemActionButton: PropTypes.node
};

export const OrganizationCard = ({ organization, itemActionButton }) => {
  const { formatMessage } = useIntl();

  // A deleted organization can link to its successor, but keeps its own ID.
  const targetId =
    organization.isDeleted && organization.redirectTo
      ? organization.redirectTo
      : organization.id;
  return (
    <EntityCard
      to={`/ui/organizations/${targetId}`}
      icon={<OrganizationIcon organizationType={organization.type} size={32} />}
      itemActionButton={itemActionButton}>
      <CardLabel
        id={organization.id}
        isDeleted={organization.isDeleted}
        secondary={
          organization.isDeleted && (
            <Chip
              size="small"
              color="warning"
              label={formatMessage({ id: 'Deleted' })}
            />
          )
        }>
        {organization.name}
      </CardLabel>
    </EntityCard>
  );
};

OrganizationCard.propTypes = {
  organization: OrganizationSimplePropTypes,
  itemActionButton: PropTypes.node
};
