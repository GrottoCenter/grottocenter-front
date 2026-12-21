import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { IconButton, Tooltip } from '@mui/material';
import { styled } from '@mui/material/styles';
import CheckIcon from '@mui/icons-material/Check';
import LinkIcon from '@mui/icons-material/Link';
import { useCopyAnchor } from '@/hooks/useCopyAnchor';
import { useLongPress } from '@/hooks/useLongPress';
import { VISUALLY_HIDDEN } from '@/utils/visuallyHidden';

const AnchorHeadingWrapper = styled('span')`
  & .anchor-link {
    opacity: 0;
    margin-left: 2px;
    padding: 2px;
    color: inherit;
    transition: opacity 0.15s;
    vertical-align: middle;
    /* The icon is fontSize="inherit", so without this it scales with the
       heading it sits in (24px in an h2) and the button grows taller than the
       text line, stretching the whole card header. */
    font-size: 1rem;
    line-height: 1;
  }

  &:hover .anchor-link,
  & .anchor-link:focus-visible {
    opacity: 1;
  }

  & .anchor-link:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 2px;
  }

  @media (hover: none) {
    -webkit-touch-callout: none;
    user-select: none;

    /* Keep a keyboard and screen reader alternative to the touch gesture. */
    & .anchor-link:not(:focus-visible) {
      ${VISUALLY_HIDDEN}
    }
  }
`;

const AnchorHeading = ({ anchorId, children }) => {
  const { formatMessage } = useIntl();
  const copyAnchor = useCopyAnchor(anchorId);
  const [copied, setCopied] = useState(false);
  const press = useLongPress(copyAnchor, { triggerOnRelease: true });

  useEffect(() => {
    if (copied) {
      const timeout = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [copied]);

  if (!anchorId) return children;

  const label = formatMessage({ id: 'Copy link' });
  const Icon = copied ? CheckIcon : LinkIcon;

  return (
    <AnchorHeadingWrapper>
      <span
        data-testid={`anchor-title-${anchorId}`}
        onTouchStart={press.onTouchStart}
        onTouchMove={press.onTouchMove}
        onTouchCancel={press.onTouchCancel}
        onTouchEnd={press.onTouchEnd}
        onContextMenu={event => {
          if (event.nativeEvent.pointerType === 'touch') event.preventDefault();
        }}>
        {children}
      </span>
      <Tooltip title={copied ? formatMessage({ id: 'Link copied!' }) : label}>
        <IconButton
          className="anchor-link"
          size="small"
          aria-label={label}
          onClick={async event => {
            event.stopPropagation();
            setCopied(await copyAnchor());
          }}>
          <Icon fontSize="inherit" />
        </IconButton>
      </Tooltip>
    </AnchorHeadingWrapper>
  );
};

AnchorHeading.propTypes = {
  children: PropTypes.node.isRequired,
  anchorId: PropTypes.string
};

export default AnchorHeading;
