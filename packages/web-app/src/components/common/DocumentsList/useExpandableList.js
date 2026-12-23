import { useId, useLayoutEffect, useRef, useState } from 'react';

// Each list item contains its primary link or button first. Capture the
// boundary before expansion, including lists collapsed by container queries.
export const useExpandableList = limit => {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const listRef = useRef(null);
  const pendingFocus = useRef(null);

  const handleToggle = event => {
    if (!expanded && event.detail === 0) {
      const index =
        limit ??
        Array.from(listRef.current.children).findIndex(
          item => getComputedStyle(item).display === 'none'
        );
      pendingFocus.current = { index, button: event.currentTarget };
    } else if (expanded) {
      pendingFocus.current = { button: event.currentTarget };
    }
    setExpanded(open => !open);
  };

  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    const { index, button } = pendingFocus.current;
    pendingFocus.current = null;
    const item = expanded ? listRef.current?.children[index] : null;
    const target =
      item?.querySelector('a[href], button:not(:disabled)') ?? button;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [expanded]);

  return { expanded, listId, listRef, handleToggle };
};
