const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};
const escapeHtml = str => str.replace(/[&<>"']/g, c => HTML_ESCAPES[c]);

// Leaflet renders string tooltip content as HTML. Map tooltips therefore take
// either plain text, which is escaped before Leaflet sees it, or markup built
// here from escaped parts. Only this module creates TooltipHtml values, so a
// caller cannot hand raw record data to Leaflet as markup by mistake.
class TooltipHtml {
  constructor(html) {
    this.html = html;
    Object.freeze(this);
  }

  toString() {
    return this.html;
  }
}

export const makeIconTooltip = (iconSrc, name) =>
  new TooltipHtml(
    `<span style="display:flex;align-items:center;gap:6px"><img src="${escapeHtml(iconSrc ?? '')}" width="16" height="16">${escapeHtml(name ?? '—')}</span>`
  );

/**
 * Converts tooltip content to the HTML string Leaflet renders: markup from
 * makeIconTooltip is kept, anything else is shown as text.
 */
export const toTooltipHtml = content =>
  content instanceof TooltipHtml
    ? content.html
    : escapeHtml(String(content ?? ''));

/**
 * Binds the content as the layer's tooltip. Nothing is bound when there is
 * nothing to show (no name), as Leaflet would otherwise open an empty box.
 */
export const bindMapTooltip = (layer, content, options) => {
  const html = toTooltipHtml(content);
  return html ? layer.bindTooltip(html, options) : layer;
};
