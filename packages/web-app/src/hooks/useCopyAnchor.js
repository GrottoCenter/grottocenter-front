import { useIntl } from 'react-intl';
import copyToClipboard from '@/utils/clipboard';
import { useNotification } from './useNotification';

export const useCopyAnchor = anchorId => {
  const { formatMessage } = useIntl();
  const { onSuccess, onError } = useNotification();

  return async () => {
    const url = new URL(window.location.href);
    url.hash = anchorId;
    try {
      await copyToClipboard(url.href);
    } catch {
      onError(formatMessage({ id: 'An unexpected error occurred' }));
      return false;
    }
    window.history.replaceState(window.history.state, '', url);
    onSuccess(formatMessage({ id: 'Link copied!' }));
    return true;
  };
};
