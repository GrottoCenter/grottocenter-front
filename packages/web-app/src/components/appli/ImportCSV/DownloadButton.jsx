import Papa from 'papaparse';
import PropTypes from 'prop-types';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import { IconButton, Tooltip } from '@mui/material';
import { downloadBlob } from '@/utils/download';

const DownloadButton = ({ data, filename, label }) => {
  const handleDownload = () => {
    const csv = Papa.unparse(data, { escapeFormulae: true });
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `${filename}.csv`);
  };

  return (
    <Tooltip title={label}>
      <IconButton
        aria-label={label}
        color="primary"
        size="small"
        sx={{ width: 44, height: 44 }}
        onClick={handleDownload}>
        <CloudDownloadIcon />
      </IconButton>
    </Tooltip>
  );
};

DownloadButton.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.objectOf(
      PropTypes.oneOfType([PropTypes.string, PropTypes.number])
    )
  ).isRequired,
  filename: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired
};

export default DownloadButton;
