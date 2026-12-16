import CloseIcon from '@mui/icons-material/Close';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import UpdateIcon from '@mui/icons-material/Update';

export const documentValidationIcons = {
  pending: (
    <HourglassEmptyIcon data-testid="document-validation-pending-icon" />
  ),
  modificationPending: (
    <UpdateIcon data-testid="document-validation-modification-pending-icon" />
  ),
  rejected: <CloseIcon data-testid="document-validation-rejected-icon" />
};
