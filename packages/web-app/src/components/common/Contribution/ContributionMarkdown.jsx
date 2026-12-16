import { useId, useMemo } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import { useInRouterContext } from 'react-router-dom';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Box, Link, Typography } from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { toJsxRuntime } from 'hast-util-to-jsx-runtime';
import { parseContributionMarkdown } from '@/utils/contributionMarkdown';
import { MARKDOWN_ENTITY_ICONS } from '@/utils/contributionMarkdownIcons';
import { resolveMarkdownLink } from '@/utils/contributionMarkdownLinks';
import { VISUALLY_HIDDEN } from '@/utils/visuallyHidden';
import AppLink from '../AppLink';

const MarkdownAnchor = ({
  href,
  title,
  id,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  children
}) => {
  const isInRouter = useInRouterContext();
  const destination = resolveMarkdownLink(href, globalThis.location?.href);
  if (!destination) return children;

  const source = MARKDOWN_ENTITY_ICONS[destination.icon];
  const route = isInRouter ? destination.to : null;
  const isFragment = href.startsWith('#');
  const to = isFragment ? null : route;
  const targetHref = isFragment ? href : destination.href;
  const hasExternalIcon =
    destination.isExternal && /^https?:/.test(destination.href);
  return (
    <Link
      component={isFragment ? 'a' : AppLink}
      href={to ? undefined : targetHref}
      to={to ?? undefined}
      isUserGenerated={destination.isExternal || undefined}
      title={title}
      id={id}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}>
      {source && (
        <Box
          component="span"
          aria-hidden="true"
          data-testid="markdown-entity-icon"
          sx={{
            paddingInlineStart: '0.875em',
            background: `center / 0.875em no-repeat url("${source}")`
          }}>
          {'\u00a0'}
        </Box>
      )}
      {children}
      {hasExternalIcon && (
        <OpenInNewIcon
          aria-hidden="true"
          data-testid="markdown-external-link-icon"
          sx={{
            fontSize: '0.75em',
            marginInlineStart: '0.2em',
            verticalAlign: '-0.1em'
          }}
        />
      )}
    </Link>
  );
};

MarkdownAnchor.propTypes = {
  href: PropTypes.string,
  title: PropTypes.string,
  id: PropTypes.string,
  'aria-label': PropTypes.string,
  'aria-describedby': PropTypes.string,
  children: PropTypes.node
};

const MarkdownTable = ({ children }) => (
  <Box sx={{ overflowX: 'auto', my: 1 }}>
    <table>{children}</table>
  </Box>
);

MarkdownTable.propTypes = { children: PropTypes.node };

const components = { a: MarkdownAnchor, table: MarkdownTable };

const ContributionMarkdown = ({
  body,
  headingLevel = 5,
  isDeleted = false,
  deletedLabel = null
}) => {
  const id = useId();
  const { formatMessage } = useIntl();
  const footnotesLabel = formatMessage({ id: 'markdown.footnotes' });
  const tree = useMemo(
    () =>
      parseContributionMarkdown(body, {
        headingLevel,
        footnoteId: `contribution-${id}`,
        footnotesLabel
      }),
    [body, headingLevel, id, footnotesLabel]
  );

  return (
    <Typography
      variant="body1"
      component="div"
      sx={{
        minWidth: 0,
        overflowWrap: 'anywhere',
        ...(isDeleted && { fontStyle: 'italic', opacity: 0.6 }),
        '& p, & pre, & blockquote, & ul, & ol': { my: 1 },
        '& > :last-child': { mb: 0 },
        '& ul, & ol': { paddingInlineStart: '1.5em' },
        '& :is(h3, h4, h5, h6)': { typography: 'h6', mt: 1.5, mb: 0.5 },
        [`& h${headingLevel}`]: { typography: 'h5' },
        '& blockquote': {
          marginInline: 0,
          paddingInlineStart: 1.5,
          borderInlineStart: '2px solid',
          borderColor: 'divider',
          color: 'text.secondary'
        },
        '& pre, & code': { bgcolor: 'action.hover', borderRadius: 1 },
        '& code': { px: 0.5 },
        '& pre': { p: 1, overflowX: 'auto' },
        '& pre code': { p: 0, bgcolor: 'transparent' },
        '& table': { borderCollapse: 'collapse', minWidth: '100%' },
        '& th, & td': { p: 1, border: '1px solid', borderColor: 'divider' },
        '& th': { bgcolor: 'action.hover' },
        '& input[type="checkbox"]': { verticalAlign: 'middle' },
        '& li.task-list-item': { listStyle: 'none' },
        '& [data-footnote-label]': VISUALLY_HIDDEN,
        '& [data-markdown-literal]': { whiteSpace: 'pre-wrap' },
        // Ignore injected style tags when locating the first Markdown block.
        '& > :not(style, :not(style) ~ *)': { mt: 0 }
      }}>
      {deletedLabel && (
        <Box
          component="span"
          sx={{ fontWeight: 'bold', textTransform: 'uppercase' }}>
          {deletedLabel}
        </Box>
      )}
      {toJsxRuntime(tree, { Fragment, jsx, jsxs, components })}
    </Typography>
  );
};

ContributionMarkdown.propTypes = {
  body: PropTypes.string.isRequired,
  headingLevel: PropTypes.oneOf([3, 4, 5]),
  isDeleted: PropTypes.bool,
  deletedLabel: PropTypes.string
};

export default ContributionMarkdown;
