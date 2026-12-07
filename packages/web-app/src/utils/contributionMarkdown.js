import { find } from 'linkifyjs';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

const preserveLiteralHtml = () => tree => {
  visit(tree, 'html', (node, index, parent) => {
    const siblings = parent.children;
    const text = {
      type: 'text',
      value: node.value,
      data: { hName: 'span', hProperties: { dataMarkdownLiteral: true } }
    };
    if (['root', 'blockquote', 'listItem'].includes(parent.type)) {
      siblings[index] = { type: 'paragraph', children: [text] };
    } else {
      siblings[index] = text;
    }
  });
};

const linkifyText = node => {
  const links = find(node.value).filter(link => link.isLink);
  if (!links.length) return [node];

  const children = [];
  let start = 0;
  for (const link of links) {
    if (link.start > start) {
      children.push({
        type: 'text',
        value: node.value.slice(start, link.start)
      });
    }
    children.push({
      type: 'element',
      tagName: 'a',
      properties: { href: link.href },
      children: [{ type: 'text', value: link.value }]
    });
    start = link.end;
  }
  if (start < node.value.length) {
    children.push({ type: 'text', value: node.value.slice(start) });
  }
  return children;
};

const prepareElements = (node, insideLink = false) => {
  if (node.type === 'text') return insideLink ? [node] : linkifyText(node);
  if (!node.children || ['pre', 'code'].includes(node.tagName)) return [node];
  if (node.tagName === 'img') {
    const { src, alt, title } = node.properties;
    const label = { type: 'text', value: alt || src };
    return insideLink
      ? [label]
      : [
          {
            type: 'element',
            tagName: 'a',
            properties: { href: src, title },
            children: [label]
          }
        ];
  }
  if (node.properties?.dataMarkdownLiteral) return [node];
  return [
    {
      ...node,
      children: node.children.flatMap(child =>
        prepareElements(child, insideLink || node.tagName === 'a')
      )
    }
  ];
};

const parser = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkBreaks)
  .use(preserveLiteralHtml)
  .freeze();

export const parseContributionMarkdown = (
  source,
  {
    headingLevel = 1,
    footnoteId = 'markdown',
    footnotesLabel = 'Footnotes'
  } = {}
) => {
  const markdown = parser.parse(source);
  let shallowest = 6;
  visit(markdown, 'heading', node => {
    shallowest = Math.min(shallowest, node.depth);
  });
  visit(markdown, 'heading', (node, index, parent) => {
    const siblings = parent.children;
    siblings[index] = {
      ...node,
      depth: Math.min(6, headingLevel + node.depth - shallowest)
    };
  });

  const labelId = `${footnoteId}-footnote-label`;
  const renderer = parser().use(remarkRehype, {
    clobberPrefix: `${footnoteId}-`,
    footnoteLabel: footnotesLabel,
    footnoteLabelTagName: 'p',
    footnoteLabelProperties: { dataFootnoteLabel: true }
  });
  const tree = renderer.runSync(markdown);
  visit(tree, 'element', node => {
    const { properties } = node;
    if (properties.id === 'footnote-label') {
      properties.id = labelId;
    }
    if (properties.dataFootnoteRef) {
      properties.ariaDescribedBy = [labelId];
    }
  });
  return prepareElements(tree)[0];
};
