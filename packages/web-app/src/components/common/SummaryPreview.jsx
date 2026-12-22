import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Button, Typography } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Linkify from 'linkify-react';
import linkifyOptions from '@/helpers/linkifyOptions';

const SummaryPreview = ({ children, lines = 3 }) => {
  const isPlainText = typeof children === 'string';
  const { formatMessage } = useIntl();
  const id = useId();
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  useLayoutEffect(() => {
    const node = ref.current;
    const measure = () => {
      const lineHeight = Number.parseFloat(getComputedStyle(node).lineHeight);
      setHasMore(node.scrollHeight > lines * lineHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [children, lines]);

  return (
    <>
      <Typography
        ref={ref}
        id={id}
        variant="body2"
        component={isPlainText ? 'p' : 'div'}
        inert={!isPlainText && hasMore && !expanded}
        sx={{
          mt: 0.5,
          maxWidth: '115ch',
          whiteSpace: isPlainText ? 'pre-wrap' : undefined,
          '& > .MuiTypography-root': { typography: 'body2' },
          overflowWrap: 'anywhere',
          ...(!expanded && {
            '@media screen': {
              display: '-webkit-box',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: lines,
              maxHeight: isPlainText ? undefined : `${lines}lh`,
              overflow: 'hidden'
            }
          })
        }}>
        {/* Clipped links must not receive keyboard focus. */}
        {isPlainText && (!hasMore || expanded) ? (
          <Linkify options={linkifyOptions}>{children}</Linkify>
        ) : (
          children
        )}
      </Typography>
      {hasMore && (
        <Button
          variant="text"
          size="small"
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded(open => !open)}
          endIcon={
            <ExpandMore
              sx={{ transform: expanded ? 'rotate(180deg)' : undefined }}
            />
          }
          sx={{
            px: 0,
            textTransform: 'none',
            '@media print': { display: 'none' }
          }}>
          {formatMessage({ id: expanded ? 'Show less' : 'Read more' })}
        </Button>
      )}
    </>
  );
};

SummaryPreview.propTypes = {
  children: PropTypes.node.isRequired,
  lines: PropTypes.number
};

export default SummaryPreview;
