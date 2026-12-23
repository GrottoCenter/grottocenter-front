import PropTypes from 'prop-types';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import InputText from '../utils/InputText';

const PointNameInput = ({
  control,
  isError,
  labelName = 'Name',
  autoFocus = false
}) => (
  <InputText
    control={control}
    formKey="label"
    labelName={labelName}
    testId="point-label"
    autoFocus={autoFocus}
    isRequired
    isError={isError}
    maxLength={TEXT_LENGTH_LIMITS.ENTITY_NAME}
    validatorFn={(value, formatMessage) =>
      Boolean(value?.trim()) || formatMessage({ id: 'Required' })
    }
  />
);

PointNameInput.propTypes = {
  control: PropTypes.shape({ register: PropTypes.func.isRequired }).isRequired,
  isError: PropTypes.bool.isRequired,
  labelName: PropTypes.string,
  autoFocus: PropTypes.bool
};
export default PointNameInput;
