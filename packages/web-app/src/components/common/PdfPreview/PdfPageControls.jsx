import PropTypes from 'prop-types';
import { IconButton, Typography } from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { useIntl } from 'react-intl';

const PdfPageControls = ({ pageNumber, pageCount, goToPage }) => {
  const { formatMessage } = useIntl();
  return (
    <>
      <IconButton
        size="small"
        color="inherit"
        disabled={pageNumber <= 1}
        onClick={() => goToPage(-1)}
        aria-label={formatMessage({ id: 'Previous page' })}>
        <ChevronLeft />
      </IconButton>
      <Typography
        variant="body2"
        aria-live="polite"
        sx={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
        {formatMessage(
          { id: 'Page {current} of {total}' },
          { current: pageNumber, total: pageCount }
        )}
      </Typography>
      <IconButton
        size="small"
        color="inherit"
        disabled={pageNumber >= pageCount}
        onClick={() => goToPage(1)}
        aria-label={formatMessage({ id: 'Next page' })}>
        <ChevronRight />
      </IconButton>
    </>
  );
};

PdfPageControls.propTypes = {
  pageNumber: PropTypes.number.isRequired,
  pageCount: PropTypes.number.isRequired,
  goToPage: PropTypes.func.isRequired
};

export default PdfPageControls;
