import PropTypes from 'prop-types';
import { Controller } from 'react-hook-form';
import { useIntl } from 'react-intl';
import { Box, TextField } from '@mui/material';
import { isNearLengthLimit } from '@/utils/textLengthLimits';

const InputText = ({
  control,
  formKey,
  labelName,
  id,
  isLabelHidden = false,
  validatorFn,
  onChangeAdditionalFn,
  isError,
  type = 'text',
  variant,
  helperText,
  minRows,
  sx,
  testId,
  maxLength = undefined,
  characterLimit = undefined,
  characterLimitOverflow = 0,
  isRequired = false,
  autoFocus = false,
  isDisabled = false
}) => {
  const { formatMessage } = useIntl();
  const label = formatMessage({ id: labelName });
  return (
    <Controller
      name={formKey}
      control={control}
      rules={{
        required: isRequired && formatMessage({ id: 'Required' }),
        maxLength: characterLimit ?? maxLength,
        validate: value =>
          validatorFn ? validatorFn(value, formatMessage) : undefined
      }}
      render={({
        field: { ref, name, value, onChange, onBlur },
        fieldState
      }) => {
        const characterCount = String(value ?? '').length;
        const limit = characterLimit ?? maxLength;
        const isTooLong = limit !== undefined && characterCount > limit;
        const lengthError =
          isTooLong || fieldState.error?.type === 'maxLength'
            ? formatMessage(
                { id: 'form.maxLength' },
                {
                  limit: characterLimit ?? maxLength,
                  count: characterCount
                }
              )
            : null;
        const shouldShowCounter =
          characterLimit !== undefined ||
          isNearLengthLimit(characterCount, maxLength);
        const displayedHelperText = shouldShowCounter ? (
          <Box
            component="span"
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              width: '100%'
            }}>
            <span>
              {helperText && <span>{helperText}</span>}
              {helperText && lengthError && <br />}
              {lengthError && <span>{lengthError}</span>}
            </span>
            <Box
              component="span"
              sx={{ color: isTooLong ? 'error.main' : 'text.secondary' }}>
              {characterCount} / {limit}
            </Box>
          </Box>
        ) : (
          lengthError || fieldState.error?.message || helperText
        );

        return (
          <TextField
            id={id}
            autoFocus={autoFocus}
            name={name}
            data-testid={testId}
            fullWidth
            label={isLabelHidden ? undefined : label}
            type={type}
            variant={variant}
            error={isError || isTooLong}
            required={isRequired}
            helperText={displayedHelperText}
            disabled={isDisabled ? true : undefined}
            multiline={minRows ? true : undefined}
            minRows={minRows || undefined}
            sx={sx}
            slotProps={{
              htmlInput: {
                'aria-label': isLabelHidden ? label : undefined,
                maxLength: characterLimit
                  ? characterLimit + characterLimitOverflow
                  : maxLength
              }
            }}
            inputRef={ref}
            onBlur={onBlur}
            value={value}
            onChange={e => {
              onChange(e);
              if (onChangeAdditionalFn) onChangeAdditionalFn(e);
            }}
          />
        );
      }}
    />
  );
};

InputText.propTypes = {
  control: PropTypes.shape({}).isRequired,
  formKey: PropTypes.string.isRequired,
  labelName: PropTypes.string.isRequired,
  id: PropTypes.string,
  isLabelHidden: PropTypes.bool,
  isError: PropTypes.bool.isRequired,
  validatorFn: PropTypes.func,
  onChangeAdditionalFn: PropTypes.func,
  type: PropTypes.string,
  variant: PropTypes.oneOf(['filled', 'outlined', 'standard']),
  helperText: PropTypes.node,
  minRows: PropTypes.number,
  sx: PropTypes.shape({}),
  testId: PropTypes.string,
  maxLength: PropTypes.number,
  characterLimit: PropTypes.number,
  characterLimitOverflow: PropTypes.number,
  isRequired: PropTypes.bool,
  autoFocus: PropTypes.bool,
  isDisabled: PropTypes.bool
};

export default InputText;
