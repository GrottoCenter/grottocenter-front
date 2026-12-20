import { useEffect, useId, useRef, useState } from 'react';
import { get, useFormState, useWatch } from 'react-hook-form';
import { useIntl } from 'react-intl';
import { find } from 'linkifyjs';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import ContributionMarkdown from '@/components/common/Contribution/ContributionMarkdown';
import StandardDialog from '@/components/common/StandardDialog';
import { resolveMarkdownLink } from '@/utils/contributionMarkdownLinks';
import InputText from './InputText';
import MarkdownToolbar from './MarkdownToolbar';

const normalizeLinkDestination = source => {
  if (/^(?:https?:|mailto:|[/?#]|\.\.?\/)/i.test(source)) return source;

  const [link] = find(source, null, { defaultProtocol: 'https' });
  return link?.value === source ? link.href : null;
};

const MarkdownInput = ({
  control,
  setValue,
  formKey = 'body',
  isRequired = true,
  maxLength,
  characterLimit,
  minRows = 4,
  labelName = 'Text',
  testId,
  hasTitle = true
}) => {
  const { formatMessage } = useIntl();
  const id = useId();
  const inputId = `${id}-body`;
  const getInput = () => document.getElementById(inputId);
  const { errors, submitCount } = useFormState({ control });
  const body = useWatch({ control, name: formKey }) ?? '';
  const hasError = Boolean(get(errors, formKey));
  const title = useWatch({ control, name: 'title', disabled: !hasTitle });
  const [previewAt, setPreviewAt] = useState(null);
  const addressInput = useRef(null);
  const [linkDraft, setLinkDraft] = useState(null);
  const revealBody =
    previewAt !== null && previewAt !== submitCount && hasError;
  const isPreview = previewAt !== null && !revealBody;

  useEffect(() => {
    if (!revealBody) return;
    setPreviewAt(null);
    if (!errors.title && !errors.language) {
      document.getElementById(inputId)?.focus();
    }
  }, [errors.language, errors.title, inputId, revealBody]);

  const openLink = () => {
    const input = getInput();
    const { selectionStart: start, selectionEnd: end, value } = input;
    setLinkDraft({
      start,
      end,
      source: value,
      label: value.slice(start, end).replace(/\n+/g, ' '),
      url: '',
      isInvalid: false
    });
  };

  const closeLink = caret => {
    setLinkDraft(null);
    requestAnimationFrame(() => {
      const input = getInput();
      input?.focus();
      if (caret !== undefined) input?.setSelectionRange(caret, caret);
    });
  };

  const insertLink = event => {
    event.preventDefault();
    event.stopPropagation();
    const { label, url, start, end, source } = linkDraft;
    const enteredAddress = url.trim();
    const destination = normalizeLinkDestination(enteredAddress);
    if (!resolveMarkdownLink(destination, globalThis.location?.href)) {
      setLinkDraft(previous => ({ ...previous, isInvalid: true }));
      addressInput.current?.focus();
      return;
    }
    const text = (label.trim() || enteredAddress).replace(/[\\[\]]/g, '\\$&');
    const address = destination
      .replaceAll(' ', '%20')
      .replace(/[\\()]/g, '\\$&');
    const markdown = `[${text}](${address})`;
    setValue(formKey, source.slice(0, start) + markdown + source.slice(end), {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: hasError
    });
    closeLink(start + markdown.length);
  };

  return (
    <Box
      sx={{
        width: '100%',
        minWidth: 0,
        containerType: 'inline-size',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.paper'
      }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTopLeftRadius: theme => theme.shape.borderRadius,
          borderTopRightRadius: theme => theme.shape.borderRadius,
          bgcolor: 'action.hover',
          boxShadow: theme => `inset 0 -1px 0 ${theme.palette.divider}`,
          pr: { xs: 0, sm: 0.5 }
        }}>
        <Tabs
          value={isPreview ? 'preview' : 'write'}
          onChange={(_, next) =>
            setPreviewAt(next === 'preview' ? submitCount : null)
          }
          aria-label={formatMessage({ id: labelName })}
          sx={{
            minHeight: 44,
            '& .MuiTabs-indicator': { display: 'none' },
            '& .MuiTab-root': {
              minWidth: 0,
              minHeight: 44,
              px: 1.5,
              textTransform: 'none',
              borderInline: '1px solid transparent',
              '&:first-of-type': { borderInlineStart: 0 },
              '&.Mui-selected': {
                bgcolor: 'background.paper',
                color: 'text.primary',
                borderColor: 'divider'
              },
              '&.Mui-focusVisible': {
                outline: '2px solid',
                outlineColor: 'text.secondary',
                outlineOffset: '-3px'
              }
            }
          }}>
          <Tab
            id={`${id}-write-tab`}
            aria-controls={`${id}-write`}
            value="write"
            label={formatMessage({ id: 'markdown.write' })}
          />
          <Tab
            id={`${id}-preview-tab`}
            aria-controls={`${id}-preview`}
            value="preview"
            label={formatMessage({ id: 'Preview' })}
          />
        </Tabs>
        {!isPreview && (
          <MarkdownToolbar inputId={inputId} onAddLink={openLink} />
        )}
      </Box>
      <Box
        role="tabpanel"
        id={`${id}-write`}
        aria-labelledby={`${id}-write-tab`}
        hidden={isPreview}
        sx={{ p: 1 }}>
        <InputText
          id={inputId}
          formKey={formKey}
          labelName={labelName}
          isLabelHidden
          variant="outlined"
          minRows={minRows}
          maxLength={maxLength}
          characterLimit={characterLimit}
          testId={testId}
          control={control}
          isError={hasError}
          isRequired={isRequired}
          sx={{
            '& .MuiOutlinedInput-root': {
              p: 1.25,
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
              '&:hover .MuiOutlinedInput-notchedOutline': {
                borderColor: 'text.disabled'
              },
              '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                borderWidth: 1,
                borderColor: 'text.secondary'
              },
              '&.Mui-error .MuiOutlinedInput-notchedOutline': {
                borderColor: 'error.main'
              }
            }
          }}
        />
      </Box>
      <Box
        role="tabpanel"
        id={`${id}-preview`}
        aria-labelledby={`${id}-preview-tab`}
        hidden={!isPreview}
        tabIndex={0}
        sx={{
          minHeight: '8rem',
          p: 1.75
        }}>
        {isPreview && (
          <>
            {hasTitle && title && (
              <Typography variant="h4" sx={{ mb: 1 }}>
                {title}
              </Typography>
            )}
            {body.trim() ? (
              <ContributionMarkdown
                body={body}
                headingLevel={hasTitle && title ? 5 : 3}
              />
            ) : (
              <Typography color="text.secondary">
                {formatMessage({ id: 'markdown.emptyPreview' })}
              </Typography>
            )}
          </>
        )}
      </Box>
      {linkDraft && (
        <StandardDialog
          open
          onClose={() => closeLink()}
          disableRestoreFocus
          maxWidth="xs"
          title={formatMessage({ id: 'markdown.insertLink' })}
          actions={[
            <Button key="cancel" variant="outlined" onClick={() => closeLink()}>
              {formatMessage({ id: 'Cancel' })}
            </Button>,
            <Button
              key="insert"
              variant="contained"
              type="submit"
              form={`${id}-link`}>
              {formatMessage({ id: 'markdown.insertLink' })}
            </Button>
          ]}>
          <Stack
            component="form"
            id={`${id}-link`}
            onSubmit={insertLink}
            noValidate
            spacing={2}
            sx={{ pt: 1 }}>
            <TextField
              label={formatMessage({ id: 'Text' })}
              value={linkDraft.label}
              onChange={event => {
                const label = event.target.value;
                setLinkDraft(previous => ({ ...previous, label }));
              }}
              fullWidth
            />
            <TextField
              label={formatMessage({ id: 'Address' })}
              inputRef={addressInput}
              autoFocus
              slotProps={{ htmlInput: { inputMode: 'url' } }}
              value={linkDraft.url}
              onChange={event => {
                const url = event.target.value;
                setLinkDraft(previous => ({
                  ...previous,
                  url,
                  isInvalid: false
                }));
              }}
              error={linkDraft.isInvalid}
              helperText={
                linkDraft.isInvalid
                  ? formatMessage({ id: 'The URL must be valid.' })
                  : undefined
              }
              required
              fullWidth
            />
          </Stack>
        </StandardDialog>
      )}
    </Box>
  );
};

MarkdownInput.propTypes = {
  control: PropTypes.shape({}).isRequired,
  setValue: PropTypes.func.isRequired,
  formKey: PropTypes.string,
  isRequired: PropTypes.bool,
  maxLength: PropTypes.number,
  characterLimit: PropTypes.number,
  minRows: PropTypes.number,
  labelName: PropTypes.string,
  testId: PropTypes.string,
  hasTitle: PropTypes.bool
};

export default MarkdownInput;
