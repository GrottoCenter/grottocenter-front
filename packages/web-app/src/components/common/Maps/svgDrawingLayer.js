import { DomUtil } from 'leaflet';

const REDRAW_DELAY = 150;

// Keep the full sheet as a backing image when panning beyond the last crop.
// Both canvases stay bounded by the viewport, even at very high zoom.
export const addSvgDrawing = (map, image, alt) => {
  const { naturalWidth: width, naturalHeight: height } = image;
  const pane = map.getPane('overlayPane');
  const preview = DomUtil.create('canvas', 'leaflet-image-layer', pane);
  const detail = DomUtil.create('canvas', 'topography-detail', pane);
  preview.setAttribute('role', 'img');
  preview.setAttribute('aria-label', alt);
  detail.setAttribute('aria-hidden', 'true');
  detail.hidden = true;

  const sheet = { left: 0, top: 0, right: width, bottom: height };
  let crop;
  let timer;
  const scale = () => map.getZoomScale(map.getZoom(), 0);

  // The canvas acts as a viewBox without inserting uploaded SVG into the DOM.
  // Limit the backing store on high-DPI screens.
  const draw = (context, area, zoomScale) => {
    const { canvas } = context;
    const { left, top, right, bottom } = area;
    const sourceWidth = right - left;
    const sourceHeight = bottom - top;
    const resolution = Math.min(
      zoomScale * window.devicePixelRatio,
      4096 / Math.max(sourceWidth, sourceHeight)
    );
    canvas.width = Math.max(1, Math.round(sourceWidth * resolution));
    canvas.height = Math.max(1, Math.round(sourceHeight * resolution));
    canvas.style.width = `${sourceWidth * zoomScale}px`;
    canvas.style.height = `${sourceHeight * zoomScale}px`;
    // Let the canvas clip the drawing. Chromium misinterprets drawImage's
    // source rectangle for SVGs that specify only a viewBox.
    context.scale(canvas.width / sourceWidth, canvas.height / sourceHeight);
    context.translate(-left, -top);
    context.drawImage(image, 0, 0, width, height);
    return { left, top, zoomScale };
  };

  const fullView = draw(
    preview.getContext('2d'),
    sheet,
    map.getZoomScale(map.getMinZoom(), 0)
  );
  const detailContext = detail.getContext('2d');
  const position = (canvas, area) => {
    const origin = map.latLngToLayerPoint([-area.top, area.left]);
    DomUtil.setTransform(canvas, origin, scale() / area.zoomScale);
  };
  const updatePosition = () => {
    position(preview, fullView);
    if (crop) position(detail, crop);
  };

  const renderView = () => {
    const visible = map.getBounds();
    const left = Math.max(0, visible.getWest());
    const right = Math.min(width, visible.getEast());
    const top = Math.max(0, -visible.getNorth());
    const bottom = Math.min(height, -visible.getSouth());
    if (left >= right || top >= bottom || scale() <= fullView.zoomScale) {
      detail.hidden = true;
      crop = null;
      return;
    }
    crop = draw(detailContext, { left, right, top, bottom }, scale());
    position(detail, crop);
    detail.hidden = false;
  };
  const cancel = () => clearTimeout(timer);
  const schedule = () => {
    cancel();
    timer = setTimeout(renderView, REDRAW_DELAY);
  };

  updatePosition();
  schedule();
  map.on('zoom viewreset', updatePosition);
  map.on('movestart', cancel);
  map.on('moveend', schedule);
  map.once('unload', cancel);
  return preview;
};
