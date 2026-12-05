import {
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined';
import {
  Alert,
  Button,
  FormControl,
  FormControlLabel,
  FormLabel,
  IconButton,
  MenuItem,
  Popover,
  Radio,
  RadioGroup,
  Skeleton,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import AppLink from '@/components/common/AppLink';
import ResponsiveActionRow from '@/components/common/ResponsiveActionRow';
import {
  DEFAULT_DOCUMENT_LICENSE,
  getLicenseName
} from '@/components/common/LicenseTag/helpers';
import { useLicenses, findLicenseByName } from '@/hooks';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import DocumentFieldError from '../DocumentFieldError';
import { DocumentFormContext } from '../Provider';
import AuthorizationGrantedLicense from './AuthorizationGrantedLicense';
import DocumentLicenseSelect from './DocumentLicenseSelect';
import PublicationAuthorization from './PublicationAuthorization';
import {
  AUTHORIZATION_FROM_AUTHOR,
  DOCUMENT_AUTHORIZE_TO_PUBLISH,
  LICENSE_IN_FILE,
  IS_NEW,
  isRetainedFile
} from './AddFileForm/FileHelpers';

const thirdPartyChoices = [
  [
    LICENSE_IN_FILE,
    'The license is written in the files',
    'publication-license-in-file'
  ],
  [
    DOCUMENT_AUTHORIZE_TO_PUBLISH,
    'documentForm.recordedPermission',
    'publication-authorization'
  ]
];

const editChoices = [
  [
    AUTHORIZATION_FROM_AUTHOR,
    'documentForm.publishedByAuthor',
    'publication-author-rights'
  ],
  ...thirdPartyChoices
];

const DocumentSharing = ({ ownWork = false, disabled = false }) => {
  const { formatMessage } = useIntl();
  const {
    document,
    isNewDocument,
    hasStoredAuthorization,
    isResolvingParentAuthorization,
    parentAuthorizationError,
    retryParentAuthorization,
    invalidField,
    updateAttribute
  } = useContext(DocumentFormContext);
  const [helpAnchor, setHelpAnchor] = useState(null);
  const sharingFields = useRef(null);
  const shouldFocusSharing = useRef(false);
  const groupId = useId();
  const helpId = useId();
  const helpLabel = formatMessage({ id: 'documentForm.sharingHelp' });
  const option = document.selectOptionAuthorizationDocument;
  const isRightsHolder = option === AUTHORIZATION_FROM_AUTHOR;
  const hasAuthorization = option === DOCUMENT_AUTHORIZE_TO_PUBLISH;
  const authorization = document.authorizationDocument;
  const { hasInheritedAuthorization } = document;
  const isArticle = document.type === DocumentTypes.ARTICLE;
  const fileCount = document.files.filter(isRetainedFile).length;
  const {
    data: licenses,
    isLoading,
    isError
  } = useLicenses({
    enabled: !hasAuthorization
  });
  const hasValidOption = editChoices.some(([value]) => value === option);
  const isOwnWork = isNewDocument && ownWork && !hasAuthorization;
  const showChoices = !ownWork && !hasStoredAuthorization;
  const licenseName = getLicenseName(document.license);
  const resolvedLicense = findLicenseByName(licenses, licenseName);
  const defaultLicense = isArticle
    ? null
    : findLicenseByName(licenses, DEFAULT_DOCUMENT_LICENSE);
  const unknownLicense = !!licenses && !!licenseName && !resolvedLicense;

  useEffect(() => {
    if (
      hasAuthorization ||
      document.isParentPending ||
      isResolvingParentAuthorization ||
      parentAuthorizationError
    )
      return;
    if (isNewDocument && !isOwnWork && isRightsHolder) {
      updateAttribute('selectOptionAuthorizationDocument', null, {
        isAutomatic: true
      });
      updateAttribute('license', null, { isAutomatic: true });
      return;
    }
    if (isOwnWork && !isRightsHolder) {
      updateAttribute(
        'selectOptionAuthorizationDocument',
        AUTHORIZATION_FROM_AUTHOR,
        { isAutomatic: true }
      );
    }
    const selected =
      resolvedLicense ?? (isOwnWork && !licenseName ? defaultLicense : null);
    if (selected && selected.id !== document.license?.id) {
      updateAttribute('license', selected, { isAutomatic: true });
    }
  }, [
    defaultLicense,
    document.isParentPending,
    document.license?.id,
    hasAuthorization,
    isNewDocument,
    isResolvingParentAuthorization,
    isOwnWork,
    isRightsHolder,
    licenseName,
    parentAuthorizationError,
    resolvedLicense,
    updateAttribute
  ]);

  useLayoutEffect(() => {
    if (
      hasInheritedAuthorization ||
      parentAuthorizationError ||
      !shouldFocusSharing.current
    )
      return;
    shouldFocusSharing.current = false;
    sharingFields.current
      ?.querySelector('input[type="radio"], [role="combobox"]')
      ?.focus();
  }, [hasInheritedAuthorization, parentAuthorizationError]);

  const selectOption = value => {
    updateAttribute('selectOptionAuthorizationDocument', value || null);
    updateAttribute('authorizationDocument', null);
    updateAttribute(
      'license',
      value === AUTHORIZATION_FROM_AUTHOR && !isArticle
        ? (defaultLicense ?? DEFAULT_DOCUMENT_LICENSE)
        : null
    );
  };

  const sharingHelp = (
    <IconButton
      type="button"
      aria-label={helpLabel}
      aria-haspopup="dialog"
      aria-expanded={Boolean(helpAnchor)}
      aria-controls={helpAnchor ? helpId : undefined}
      data-testid="document-sharing-help"
      sx={{
        flexShrink: 0,
        width: 44,
        height: 44,
        color: 'text.secondary',
        mt: isNewDocument ? 0 : 0.75
      }}
      onClick={event => setHelpAnchor(event.currentTarget)}>
      <HelpOutlineIcon fontSize="small" />
    </IconButton>
  );

  if (isResolvingParentAuthorization) return <Skeleton height={56} />;

  const chooseOtherSharing = (
    <Button
      type="button"
      size="small"
      variant="text"
      disabled={disabled}
      onClick={event => {
        shouldFocusSharing.current = fileCount > 0;
        if (!shouldFocusSharing.current) {
          event.currentTarget
            .closest('form')
            ?.querySelector('[data-document-field="authors"] [role="combobox"]')
            ?.focus();
        }
        updateAttribute('declinedParentAuthorization', {
          parentId: document.parent.id,
          hasFiles: fileCount > 0
        });
      }}
      sx={{
        alignSelf: 'flex-start',
        minHeight: { xs: 44, sm: 32 },
        textTransform: 'none'
      }}>
      {formatMessage({
        id:
          fileCount > 0
            ? 'documentForm.chooseOtherSharing'
            : 'documentForm.continueWithoutInheritedAuthorization'
      })}
    </Button>
  );

  if (parentAuthorizationError) {
    return (
      <Alert
        severity="warning"
        sx={{ '& .MuiAlert-message': { width: '100%' } }}>
        <Stack spacing={0.5}>
          <Typography variant="body2">
            {formatMessage({ id: parentAuthorizationError })}
          </Typography>
          <ResponsiveActionRow>
            {chooseOtherSharing}
            <Button
              type="button"
              size="small"
              disabled={disabled}
              onClick={() => retryParentAuthorization()}>
              {formatMessage({ id: 'Retry' })}
            </Button>
          </ResponsiveActionRow>
        </Stack>
      </Alert>
    );
  }

  if (hasInheritedAuthorization) {
    return (
      <Alert
        severity="info"
        data-testid="document-inherited-sharing"
        data-document-field="authorization">
        <Stack spacing={0.5}>
          <Typography variant="body2">
            {formatMessage(
              {
                id:
                  isArticle && fileCount > 0
                    ? 'documentForm.inheritedArticleAuthorization'
                    : 'documentForm.inheritedSharing'
              },
              { parent: document.parent?.title }
            )}
          </Typography>
          <AppLink
            to={`/ui/documents/${authorization.id}`}
            target="_blank"
            rel="noopener noreferrer"
            variant="body2"
            sx={{ alignSelf: 'flex-start', overflowWrap: 'anywhere' }}>
            {authorization.title ||
              formatMessage({ id: 'Authorization To Publish' })}
          </AppLink>
          <AuthorizationGrantedLicense />
          {fileCount > 0 && chooseOtherSharing}
        </Stack>
      </Alert>
    );
  }

  return (
    <Stack ref={sharingFields} spacing={1.25} data-document-field="sharing">
      {!isNewDocument &&
        hasValidOption &&
        document.license?.id &&
        document.files.some(file => file.state === IS_NEW) && (
          <Alert severity="info">
            {formatMessage({ id: 'documentForm.newFileSharing' })}
          </Alert>
        )}
      {showChoices && isNewDocument && (
        <FormControl
          required
          disabled={disabled}
          error={invalidField === 'sharing'}>
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <FormLabel
              component="span"
              id={groupId}
              sx={{ typography: 'body1', fontWeight: 'medium' }}>
              {formatMessage({ id: 'documentForm.sharingQuestion' })}
            </FormLabel>
            {sharingHelp}
          </Stack>
          <RadioGroup
            aria-labelledby={groupId}
            aria-invalid={invalidField === 'sharing' || undefined}
            aria-describedby={
              invalidField === 'sharing' ? `${groupId}-error` : undefined
            }
            aria-required="true"
            value={option ?? ''}
            sx={{ gap: 0.5 }}
            onChange={event => selectOption(event.target.value)}>
            {thirdPartyChoices.map(([value, label, testId]) => (
              <FormControlLabel
                key={value}
                value={value}
                control={
                  <Radio
                    size="small"
                    sx={{ minWidth: 44, minHeight: 44 }}
                    slotProps={{ input: { 'data-testid': testId } }}
                  />
                }
                sx={{
                  mx: 0,
                  pr: 1,
                  borderRadius: 1,
                  bgcolor: option === value ? 'action.selected' : undefined
                }}
                label={formatMessage({ id: label })}
              />
            ))}
          </RadioGroup>
          <DocumentFieldError
            field="sharing"
            id={`${groupId}-error`}
            message="documentForm.missingSharing"
          />
        </FormControl>
      )}
      {!isNewDocument && !hasStoredAuthorization && (
        <Stack
          direction="row"
          useFlexGap
          spacing={0.5}
          sx={{ alignItems: 'flex-start' }}>
          <TextField
            select
            fullWidth
            required
            error={invalidField === 'sharing'}
            data-testid="document-sharing-basis"
            disabled={disabled}
            label={formatMessage({ id: 'documentForm.sharingBasis' })}
            value={hasValidOption ? option : ''}
            onChange={event => selectOption(event.target.value)}
            helperText={
              !hasValidOption &&
              formatMessage({ id: 'documentForm.missingSharing' })
            }>
            {editChoices.map(([value, label, testId]) => (
              <MenuItem key={value} value={value} data-testid={testId}>
                {formatMessage({ id: label })}
              </MenuItem>
            ))}
          </TextField>
          {showChoices && sharingHelp}
        </Stack>
      )}
      <Popover
        open={Boolean(helpAnchor)}
        anchorEl={helpAnchor}
        onClose={() => setHelpAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{
          paper: {
            id: helpId,
            role: 'dialog',
            'aria-modal': true,
            'aria-label': helpLabel,
            'aria-describedby': `${helpId}-text`,
            sx: {
              maxWidth: theme => `min(36ch, calc(100vw - ${theme.spacing(4)}))`,
              p: 1.5
            }
          }
        }}>
        <Typography id={`${helpId}-text`} variant="body2">
          {formatMessage({ id: 'documentForm.unknownRights' })}
        </Typography>
      </Popover>
      {(hasAuthorization || hasStoredAuthorization) && (
        <PublicationAuthorization disabled={disabled} />
      )}
      {!hasAuthorization &&
        !hasStoredAuthorization &&
        (isOwnWork ||
          (hasValidOption && (!isNewDocument || !isRightsHolder))) && (
          <DocumentLicenseSelect
            value={document.license}
            onChange={value => updateAttribute('license', value)}
            licenses={licenses}
            isLoading={isLoading}
            hasUnknownLicense={
              unknownLicense || (!isNewDocument && !licenseName)
            }
            disabled={disabled}
          />
        )}
      {!ownWork && fileCount > 1 && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ maxWidth: '70ch' }}>
          {formatMessage({ id: 'documentForm.allFiles' })}
        </Typography>
      )}
      {isError && !hasAuthorization && (
        <Alert severity="error">
          {formatMessage({ id: 'entityCreation.searchFailed' })}
        </Alert>
      )}
    </Stack>
  );
};

DocumentSharing.propTypes = {
  ownWork: PropTypes.bool,
  disabled: PropTypes.bool
};

export default DocumentSharing;
