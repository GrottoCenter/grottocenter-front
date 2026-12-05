import { useState } from 'react';
import { useIntl } from 'react-intl';
import { Box, Divider, IconButton, Popover, Typography } from '@mui/material';
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined';
import DataQualityComputeDetails from './DataQualityComputeDetails';

const DataQualityHelpButton = () => {
  const [anchor, setAnchor] = useState(null);
  const { formatMessage } = useIntl();
  const title = formatMessage({ id: 'Data quality computation' });

  return (
    <>
      <IconButton
        size="small"
        aria-label={title}
        sx={{ color: 'text.secondary' }}
        onClick={e => setAnchor(e.currentTarget)}>
        <HelpOutlineOutlinedIcon fontSize="small" />
      </IconButton>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { maxWidth: 700, width: '90vw' } } }}>
        <Box
          sx={{
            px: 1,
            pt: 1
          }}>
          <Typography variant="h4" component="h2">
            {title}
          </Typography>
        </Box>
        <Divider />
        <DataQualityComputeDetails />
      </Popover>
    </>
  );
};

export default DataQualityHelpButton;
