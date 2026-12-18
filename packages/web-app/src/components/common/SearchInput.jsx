import { useRef } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { TextField, InputAdornment, IconButton } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { sxPropType } from '@/types/mui.type';

const SearchInput = ({
  value,
  onChange,
  placeholder,
  sx,
  clearable = false
}) => {
  const { formatMessage } = useIntl();

  const inputRef = useRef(null);
  return (
    <TextField
      inputRef={inputRef}
      size="small"
      fullWidth
      variant="outlined"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder ?? formatMessage({ id: 'Search' })}
      sx={{
        '& .MuiOutlinedInput-root': {
          borderRadius: 6,
          backgroundColor: 'action.hover',
          '& fieldset': { border: 'none' },
          '&:hover': { backgroundColor: 'action.selected' },
          '&.Mui-focused': {
            backgroundColor: 'background.paper',
            boxShadow: theme => `0 0 0 2px ${theme.palette.primary.main}`
          }
        },
        ...sx
      }}
      slotProps={{
        htmlInput: {
          'aria-label': placeholder ?? formatMessage({ id: 'Search' })
        },
        input: {
          endAdornment:
            clearable && value ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  aria-label={formatMessage({ id: 'Clear' })}
                  onClick={() => {
                    onChange('');
                    inputRef.current?.focus();
                  }}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : undefined,
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" color="action" />
            </InputAdornment>
          )
        }
      }}
    />
  );
};

SearchInput.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  clearable: PropTypes.bool,
  sx: sxPropType
};

export default SearchInput;
