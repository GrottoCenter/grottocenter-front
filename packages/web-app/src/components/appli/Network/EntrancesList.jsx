import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import {
  Box,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  ListItemIcon,
  Tooltip
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import Skeleton from '@mui/material/Skeleton';
import EntityId from '@/components/common/EntityId';
import AppLink from '@/components/common/AppLink';
import InfoPanel from '@/components/common/InfoPanel';
import ScrollableContent from '../../common/Layouts/Fixed/ScrollableContent';
import CustomIcon from '../../common/CustomIcon';
import Alert from '../../common/Alert';
import idNameType from '../../../types/idName.type';

const LoadingList = () => (
  <>
    <Skeleton />
    <Skeleton />
    <Skeleton />
  </>
);

const EntrancesList = ({
  isLoading,
  entrances,
  selectedEntrancesId = [],
  onToggleSelection,
  inline = false
}) => {
  const { formatMessage } = useIntl();
  const listContent = (
    <List
      dense
      disablePadding
      sx={{
        mt: inline ? 1 : undefined,
        '& .MuiListItemButton-root': { py: 0.25, pl: 0.25, minHeight: 0 },
        '& .MuiListItemIcon-root': { minWidth: 32 }
      }}>
      {isLoading && <LoadingList />}
      {entrances && entrances.length > 0 ? (
        entrances
          .sort((e1, e2) => (e1.name ?? '').localeCompare(e2.name ?? ''))
          .map(entrance => {
            const isSelected = selectedEntrancesId.includes(entrance.id);
            const isVisible = selectedEntrancesId.length === 0 || isSelected;
            // Clicking the only selected entrance clears the filter rather
            // than hiding the last one on the map.
            let toggleLabelId = 'Show on map';
            if (isSelected) {
              toggleLabelId =
                selectedEntrancesId.length === 1
                  ? 'Show all on map'
                  : 'Hide from map';
            }
            return (
              <ListItem
                key={entrance.id}
                disablePadding
                secondaryAction={
                  onToggleSelection && (
                    <Tooltip
                      placement="left"
                      title={formatMessage({ id: toggleLabelId })}>
                      <IconButton
                        edge="end"
                        size="small"
                        color={isVisible ? 'primary' : 'default'}
                        onClick={() => onToggleSelection(entrance.id)}>
                        {isVisible ? (
                          <VisibilityIcon fontSize="small" />
                        ) : (
                          <VisibilityOffIcon fontSize="small" />
                        )}
                      </IconButton>
                    </Tooltip>
                  )
                }>
                <ListItemButton
                  component={AppLink}
                  nativeButton={false}
                  color="inherit"
                  underline="none"
                  to={`/ui/entrances/${entrance.id}`}
                  selected={selectedEntrancesId.includes(entrance.id)}>
                  <ListItemIcon>
                    <CustomIcon type="entrance" />
                  </ListItemIcon>
                  <ListItemText
                    primary={entrance.name}
                    slotProps={{ primary: { sx: { lineHeight: 1.2 } } }}
                    secondary={
                      <EntityId
                        id={entrance.id}
                        label={entrance.name}
                        stacked
                      />
                    }
                  />
                </ListItemButton>
              </ListItem>
            );
          })
      ) : (
        <Alert
          severity="info"
          content={formatMessage({
            id: 'There is currently no entrance for this network.'
          })}
        />
      )}
    </List>
  );

  if (inline) {
    return (
      <Box sx={{ height: '100%', overflow: 'auto' }}>
        <InfoPanel
          framed={false}
          title={formatMessage({ id: 'Entrances' })}
          titleVariant="h4">
          {listContent}
        </InfoPanel>
      </Box>
    );
  }

  return (
    <ScrollableContent
      anchorId="entrances"
      title={formatMessage({ id: 'Entrances' })}
      content={listContent}
    />
  );
};

EntrancesList.propTypes = {
  isLoading: PropTypes.bool.isRequired,
  entrances: PropTypes.arrayOf(idNameType).isRequired,
  selectedEntrancesId: PropTypes.arrayOf(PropTypes.number),
  onToggleSelection: PropTypes.func,
  inline: PropTypes.bool
};

export default EntrancesList;
