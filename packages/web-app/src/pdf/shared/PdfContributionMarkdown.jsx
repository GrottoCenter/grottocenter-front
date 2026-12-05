import { Fragment } from 'react';
import { Image, Link, Text, View } from '@react-pdf/renderer';
import PropTypes from 'prop-types';
import { resolveMarkdownLink } from '@/utils/contributionMarkdownLinks';
import { usePdfStyles } from './styles';

const headings = /^h[1-6]$/;
const blockTags = new Set([
  'p',
  'pre',
  'blockquote',
  'hr',
  'ol',
  'ul',
  'table',
  'section'
]);
const isBlock = node =>
  blockTags.has(node.tagName) || headings.test(node.tagName);
const cellElements = node =>
  node.children.filter(child => child.type === 'element');

const nodeKey = (node, index) =>
  `${node.tagName ?? node.type}-${node.position?.start.offset ?? `generated-${index}`}`;

const withKeys = (nodes, render) =>
  nodes.map((node, index) => (
    <Fragment key={nodeKey(node, index)}>{render(node, index)}</Fragment>
  ));

const renderInline = (nodes, context) =>
  withKeys(nodes, (node, index) => {
    if (node.type === 'text') {
      if (node.value === '\n' && nodes[index - 1]?.tagName === 'br')
        return null;
      return node.value.replace(/\r?\n/g, ' ');
    }

    const { children, properties, tagName } = node;
    const { styles, pageUrl, icons } = context;
    if (properties.dataMarkdownLiteral) return children[0]?.value;
    if (tagName === 'br') return '\n';
    if (tagName === 'input') return properties.checked ? '[x] ' : '[ ] ';
    if (tagName === 'a') {
      if (properties.dataFootnoteBackref !== undefined) return null;
      if (properties.dataFootnoteRef) return renderInline(children, context);

      const link = resolveMarkdownLink(properties.href, pageUrl);
      if (!link) return renderInline(children, context);
      const image = icons?.[link.icon];
      const displayUrl =
        children.length === 1 && /^https?:\/\//i.test(children[0].value ?? '');
      return (
        <Link src={link.href} style={styles.markdownLink}>
          {image && <Image src={image} style={styles.markdownLinkIcon} />}
          {image && '\u00a0'}
          {displayUrl
            ? children[0].value.replace(/([/?&=])/g, '$1\u200b')
            : renderInline(children, context)}
        </Link>
      );
    }

    const style = {
      strong: styles.markdownStrong,
      em: styles.markdownEmphasis,
      del: styles.markdownStrike,
      code: styles.markdownCode,
      sup: styles.markdownSuperscript
    }[tagName];
    return style ? (
      <Text style={style}>{renderInline(children, context)}</Text>
    ) : (
      renderInline(children, context)
    );
  });

const groupBlocks = nodes => {
  const grouped = [];
  for (const node of nodes) {
    if (isBlock(node)) {
      grouped.push(node);
      continue;
    }
    const previous = grouped.at(-1);
    if (previous?.tagName === 'inline') {
      previous.children.push(node);
    } else if (node.type !== 'text' || node.value.trim()) {
      grouped.push({ tagName: 'inline', children: [node] });
    }
  }
  return grouped;
};

const renderTable = (node, context) => {
  const { styles } = context;
  return withKeys(cellElements(node).flatMap(cellElements), row => (
    <View style={styles.markdownTableRow} wrap={false}>
      {withKeys(cellElements(row), cell => (
        <Text
          style={[
            styles.markdownTableCell,
            cell.tagName === 'th' && styles.markdownTableHeader,
            { textAlign: cell.properties.align ?? 'left' }
          ]}>
          {renderInline(cell.children, context)}
        </Text>
      ))}
    </View>
  ));
};

const renderBlocks = (nodes, context) =>
  withKeys(groupBlocks(nodes), node => {
    const { styles } = context;
    const { tagName, children, properties } = node;
    if (headings.test(tagName)) {
      return (
        <Text
          style={[
            styles.markdownHeading,
            tagName !== 'h1' && styles.markdownSubheading
          ]}
          minPresenceAhead={18}
          wrap={false}>
          {renderInline(children, context)}
        </Text>
      );
    }
    switch (tagName) {
      case 'blockquote':
        return (
          <View style={styles.markdownQuote}>
            {renderBlocks(children, context)}
          </View>
        );
      case 'ol':
      case 'ul':
        return (
          <View style={styles.markdownList}>
            {withKeys(cellElements(node), (item, index) => (
              <View style={styles.markdownListItem}>
                <Text style={styles.markdownMarker}>
                  {tagName === 'ol'
                    ? `${(properties.start ?? 1) + index}.`
                    : '•'}
                </Text>
                <View style={styles.markdownListBody}>
                  {renderBlocks(item.children, context)}
                </View>
              </View>
            ))}
          </View>
        );
      case 'table':
        return (
          <View style={styles.markdownTable}>{renderTable(node, context)}</View>
        );
      case 'pre':
        return (
          <Text style={styles.markdownCodeBlock}>
            {children[0]?.children[0]?.value}
          </Text>
        );
      case 'hr':
        return <View style={styles.markdownRule} />;
      case 'section':
        return (
          <View style={styles.markdownFootnotes}>
            {renderBlocks(
              children.filter(child => !child.properties?.dataFootnoteLabel),
              context
            )}
          </View>
        );
      default:
        return (
          <Text style={tagName === 'p' ? styles.markdownParagraph : undefined}>
            {renderInline(children, context)}
          </Text>
        );
    }
  });

export const PdfContributionMarkdown = ({ tree, pageUrl, icons }) => {
  const styles = usePdfStyles();
  return <View>{renderBlocks(tree.children, { styles, pageUrl, icons })}</View>;
};

PdfContributionMarkdown.propTypes = {
  tree: PropTypes.shape({
    children: PropTypes.arrayOf(PropTypes.shape({})).isRequired
  }).isRequired,
  pageUrl: PropTypes.string.isRequired,
  icons: PropTypes.objectOf(PropTypes.string)
};
