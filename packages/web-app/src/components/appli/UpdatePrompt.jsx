import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Button, CircularProgress, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SystemUpdateAltIcon from '@mui/icons-material/SystemUpdateAlt';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useNotification } from '@/hooks/useNotification';

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;
const UPDATE_TIMEOUT_MS = 15_000;
const UPDATE_SNACKBAR_KEY = 'sw-update';
const UpdatePromptContext = createContext(null);

const useUpdatePrompt = () => {
  const prompt = useContext(UpdatePromptContext);
  if (!prompt) {
    throw new Error(
      'UpdatePrompt must be rendered inside UpdatePromptProvider'
    );
  }
  return prompt;
};

const updateFailedMessage = <FormattedMessage id="Update failed" />;
const messagesByPhase = {
  available: <FormattedMessage id="A new version is available" />,
  updating: <FormattedMessage id="Updating…" />,
  slow: <FormattedMessage id="Update delayed" />,
  failed: updateFailedMessage,
  unavailable: updateFailedMessage,
  reload: <FormattedMessage id="New version ready" />
};

const actionsByPhase = {
  available: <FormattedMessage id="Update" />,
  slow: <FormattedMessage id="Try again" />,
  failed: <FormattedMessage id="Try again" />,
  reload: <FormattedMessage id="Reload" />
};

const reloadCurrentPage = () => window.location.reload();

// Keep the state above SnackbarProvider so the queued message and actions
// receive updates through context without replacing the snackbar.
export const UpdatePromptProvider = ({
  children,
  reloadPage = reloadCurrentPage
}) => {
  const [registration, setRegistration] = useState(null);
  const [phase, setPhase] = useState('available');
  const [isDismissing, setIsDismissing] = useState(false);
  const updateTimer = useRef(null);
  const isReloading = useRef(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh]
  } = useRegisterSW({
    immediate: true,
    // Workbox can emit `controlling` for another tab's update. Own the
    // reload here so it requires this tab's consent and happens once.
    onNeedReload: () => {},
    onNeedRefresh: () =>
      setPhase(current => (current === 'unavailable' ? 'available' : current)),
    onRegisteredSW: (_swUrl, swRegistration) =>
      setRegistration(swRegistration ?? null),
    onRegisterError: err =>
      console.warn('[UpdatePrompt] SW registration failed', err)
  });

  const clearUpdateTimer = useCallback(() => {
    clearTimeout(updateTimer.current);
    updateTimer.current = null;
  }, []);

  // Keep the activation timer running if the listener is replaced.
  useEffect(() => clearUpdateTimer, [clearUpdateTimer]);

  const reload = useCallback(() => {
    if (isReloading.current) return;
    isReloading.current = true;
    setPhase('updating');
    reloadPage();
  }, [reloadPage]);

  useEffect(() => {
    const { serviceWorker } = navigator;
    if (!serviceWorker) return undefined;
    let { controller } = serviceWorker;

    const handleControllerChange = () => {
      const { controller: nextController } = serviceWorker;
      if (!nextController || nextController === controller) return;
      const hadController = Boolean(controller);
      controller = nextController;

      if (updateTimer.current !== null) {
        clearUpdateTimer();
        reload();
      } else if (hadController && !isReloading.current) {
        setPhase('reload');
      }
    };

    serviceWorker.addEventListener('controllerchange', handleControllerChange);
    return () => {
      serviceWorker.removeEventListener(
        'controllerchange',
        handleControllerChange
      );
    };
  }, [clearUpdateTimer, reload]);

  const handleUpdate = useCallback(() => {
    if (updateTimer.current !== null || isReloading.current) return;
    if (phase === 'reload') {
      reload();
      return;
    }

    // Read the live worker on each attempt. A check for updates can replace
    // the worker that was waiting when Workbox raised the prompt.
    const waitingWorker = registration?.waiting;
    if (!waitingWorker && registration?.active?.state !== 'activating') {
      setPhase(registration ? 'unavailable' : 'failed');
      return;
    }

    setPhase('updating');
    updateTimer.current = setTimeout(() => {
      clearUpdateTimer();
      setPhase('slow');
    }, UPDATE_TIMEOUT_MS);

    try {
      waitingWorker?.postMessage({ type: 'SKIP_WAITING' });
    } catch (error) {
      clearUpdateTimer();
      setPhase('failed');
      console.warn('[UpdatePrompt] Could not activate the update', error);
    }
  }, [clearUpdateTimer, phase, registration, reload]);

  const handleDismiss = useCallback(() => {
    if (updateTimer.current !== null || isReloading.current) return false;
    setIsDismissing(true);
    setNeedRefresh(false);
    setPhase('available');
    return true;
  }, [setNeedRefresh]);

  const handleExited = useCallback(() => setIsDismissing(false), []);
  const shouldShow = !isDismissing && (needRefresh || phase !== 'available');
  const prompt = useMemo(
    () => ({ phase, shouldShow, handleUpdate, handleDismiss, handleExited }),
    [phase, shouldShow, handleUpdate, handleDismiss, handleExited]
  );

  useEffect(() => {
    if (!registration) return undefined;

    // The SPA can stay open for days without navigating. Check hourly and
    // when it returns to the foreground. Network failures can wait for the
    // next check.
    const checkForUpdate = () => {
      if (!navigator.onLine) return;
      registration.update().catch(() => {});
    };
    const intervalId = setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkForUpdate();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [registration]);

  return (
    <UpdatePromptContext.Provider value={prompt}>
      {children}
    </UpdatePromptContext.Provider>
  );
};

UpdatePromptProvider.propTypes = {
  children: PropTypes.node,
  reloadPage: PropTypes.func
};

const UpdateSnackbarMessage = () => {
  const { phase } = useUpdatePrompt();
  return messagesByPhase[phase];
};

const UpdateSnackbarActions = () => {
  const { phase, handleUpdate, handleDismiss } = useUpdatePrompt();
  const { onClose } = useNotification();
  const { formatMessage } = useIntl();
  const isUpdating = phase === 'updating';
  const action = actionsByPhase[phase];

  return (
    <>
      {(action || isUpdating) && (
        // Override the theme's contained button and keep long labels on one line.
        <Button
          color="inherit"
          size="small"
          variant="text"
          data-testid="update-app-btn"
          loading={isUpdating}
          aria-label={
            isUpdating ? formatMessage({ id: 'Updating…' }) : undefined
          }
          sx={
            isUpdating
              ? theme => ({
                  minWidth: theme.spacing(4),
                  height: theme.spacing(4)
                })
              : { flexShrink: 0, whiteSpace: 'nowrap' }
          }
          loadingIndicator={
            <CircularProgress
              aria-hidden
              color="info"
              size={18}
              disableShrink
            />
          }
          onClick={handleUpdate}>
          {action}
        </Button>
      )}
      {!isUpdating && (
        <IconButton
          color="inherit"
          size="small"
          aria-label={formatMessage({ id: 'Later' })}
          onClick={() => {
            if (handleDismiss()) onClose(UPDATE_SNACKBAR_KEY);
          }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      )}
    </>
  );
};

const UpdatePrompt = () => {
  const { shouldShow, handleExited } = useUpdatePrompt();
  const { onInfo } = useNotification();

  useEffect(() => {
    if (!shouldShow) return;
    onInfo(<UpdateSnackbarMessage />, {
      key: UPDATE_SNACKBAR_KEY,
      persist: true,
      preventDuplicate: true,
      role: 'status',
      icon: <SystemUpdateAltIcon fontSize="inherit" />,
      action: <UpdateSnackbarActions />,
      onExited: handleExited
    });
  }, [shouldShow, onInfo, handleExited]);

  return null;
};

export default UpdatePrompt;
