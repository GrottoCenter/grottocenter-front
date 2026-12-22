import fc from 'fast-check';
import L from 'leaflet';
import {
  bindMapTooltip,
  makeIconTooltip,
  toTooltipHtml
} from './tooltipHelpers';

// Parses tooltip HTML the way Leaflet does (innerHTML on the tooltip node).
const parse = html => {
  const node = document.createElement('div');
  node.innerHTML = html;
  return node;
};

// Printable characters, weighted towards the ones that start markup or
// entities, plus a few non-ASCII letters found in cave names.
const markupUnit = fc.oneof(
  fc.constantFrom('<', '>', '&', '"', "'", '/', '=', ';', '#', 'é', 'ñ'),
  fc.string({ minLength: 1, maxLength: 1 })
);

describe('toTooltipHtml', () => {
  it('shows any plain string as exactly that text, without elements', () => {
    fc.assert(
      fc.property(fc.string({ unit: markupUnit }), text => {
        const node = parse(toTooltipHtml(text));
        expect(node.children).toHaveLength(0);
        expect(node.textContent).toBe(text);
      })
    );
  });

  it('shows markup characters in a name as text', () => {
    const node = parse(toTooltipHtml('<b>Gouffre</b> & "co"'));
    expect(node.querySelector('b')).toBeNull();
    expect(node.textContent).toBe('<b>Gouffre</b> & "co"');
  });

  it('treats a string copy of an icon tooltip as text', () => {
    const copy = `${makeIconTooltip('/icons/entrance.svg', 'Gouffre')}`;
    const node = parse(toTooltipHtml(copy));
    expect(node.querySelector('img')).toBeNull();
    expect(node.textContent).toBe(copy);
  });

  it.each([
    [42, '42'],
    [null, ''],
    [undefined, '']
  ])('shows %s as %j', (content, expected) => {
    expect(toTooltipHtml(content)).toBe(expected);
  });
});

describe('makeIconTooltip', () => {
  it('renders the icon and shows the name as text', () => {
    const node = parse(
      toTooltipHtml(makeIconTooltip('/icons/a.svg?x="1"', '<i>Aven</i> & co'))
    );
    const icons = node.querySelectorAll('img');
    expect(icons).toHaveLength(1);
    expect(icons[0]).toHaveAttribute('src', '/icons/a.svg?x="1"');
    expect(node.querySelector('i')).toBeNull();
    expect(node.textContent).toBe('<i>Aven</i> & co');
  });

  it('shows a dash when the name is missing', () => {
    const node = parse(toTooltipHtml(makeIconTooltip('/icons/a.svg', null)));
    expect(node.textContent).toBe('—');
  });
});

describe('bindMapTooltip', () => {
  it('binds text-safe content and forwards the options', () => {
    const layer = L.circleMarker([45, 6]);
    bindMapTooltip(layer, '<b>Gouffre</b>', { sticky: true });
    expect(layer.getTooltip().getContent()).toBe('&lt;b&gt;Gouffre&lt;/b&gt;');
    expect(layer.getTooltip().options.sticky).toBe(true);
  });

  it.each([null, undefined, ''])(
    'binds no tooltip when the content is %j',
    content => {
      const layer = L.circleMarker([45, 6]);
      expect(bindMapTooltip(layer, content)).toBe(layer);
      expect(layer.getTooltip()).toBeUndefined();
    }
  );
});
