import { useLayoutEffect } from 'react';
import { useIntl } from 'react-intl';

const SITE_NAME = 'Grottocenter';

// Only the active page owns the browser title. An empty label leaves the
// title from index.html in place while loading or showing a preview.
export const usePageTitle = ({ messageId, title, isEditing = false }) => {
  const { formatMessage } = useIntl();
  let label = messageId ? formatMessage({ id: messageId }) : title?.trim();
  if (isEditing && label) {
    label = formatMessage({ id: 'Edit {name}' }, { name: label });
  }

  useLayoutEffect(() => {
    if (!label) return undefined;
    document.title = `${label} – ${SITE_NAME}`;
    return () => {
      document.title = SITE_NAME;
    };
  }, [label]);

  return label;
};
