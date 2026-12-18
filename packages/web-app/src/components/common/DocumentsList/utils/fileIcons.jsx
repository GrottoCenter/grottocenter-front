import { Typography } from '@mui/material';
import {
  PictureAsPdf,
  Image,
  Article,
  TableChart,
  InsertDriveFile
} from '@mui/icons-material';
import ViewInArIcon from '@mui/icons-material/ViewInAr';
import { getFileExtension } from './imageUtils';

// glTF logo green, from the Khronos Logo Family Color Guide (also used for GLB).
const GLTF_COLOR = '#87c540';

const FILE_ICONS = {
  '.glb': <ViewInArIcon fontSize="small" sx={{ color: GLTF_COLOR }} />,
  '.gltf': <ViewInArIcon fontSize="small" sx={{ color: GLTF_COLOR }} />,
  '.pdf': <PictureAsPdf fontSize="small" sx={{ color: '#d32f2f' }} />,
  '.svg': <Image fontSize="small" sx={{ color: '#7b61ff' }} />,
  '.doc': <Article fontSize="small" sx={{ color: '#1976d2' }} />,
  '.docx': <Article fontSize="small" sx={{ color: '#1976d2' }} />,
  '.xls': <TableChart fontSize="small" sx={{ color: '#388e3c' }} />,
  '.xlsx': <TableChart fontSize="small" sx={{ color: '#388e3c' }} />
};

const genericIcon = <InsertDriveFile fontSize="small" color="action" />;

// Compact availability indicators have space for an icon only.
export const getFileIcon = fileName =>
  FILE_ICONS[getFileExtension(fileName)] ?? genericIcon;

// In a file row the filename already includes the extension for screen readers.
export const getFileMarker = fileName => {
  const extension = getFileExtension(fileName);
  if (FILE_ICONS[extension]) return FILE_ICONS[extension];
  if (!/^\.[a-z0-9]{1,8}$/.test(extension)) return genericIcon;
  return (
    <Typography
      component="span"
      variant="caption"
      aria-hidden="true"
      sx={{
        bgcolor: 'action.hover',
        flexShrink: 0,
        borderRadius: 0.75,
        px: 0.75,
        fontWeight: 600
      }}>
      {extension.slice(1).toUpperCase()}
    </Typography>
  );
};
