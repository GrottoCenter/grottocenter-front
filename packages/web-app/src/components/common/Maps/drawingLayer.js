import { DomUtil } from 'leaflet';

const REDRAW_DELAY = 150;

// Keep the full sheet as a backing image when panning beyond the last crop.
// Both canvases stay bounded by the viewport, even at very high zoom.
export const addDrawing = (
  map,
  { svgImage, pdfPage, width, height, alt, onReady, onError }
) => {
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
  let previewTask;
  let detailTask;
  let disposed = false;
  const scale = () => map.getZoomScale(map.getZoom(), 0);

  // The canvas acts as a viewBox without inserting uploaded SVG into the DOM.
  // Limit the backing store on high-DPI screens.
  const draw = (canvas, area, zoomScale, ready) => {
    const { left, top, right, bottom } = area;
    const sourceWidth = right - left;
    const sourceHeight = bottom - top;
    const resolution = Math.min(
      zoomScale * window.devicePixelRatio,
      4096 / Math.max(sourceWidth, sourceHeight)
    );
    Object.assign(canvas, {
      width: Math.max(1, Math.round(sourceWidth * resolution)),
      height: Math.max(1, Math.round(sourceHeight * resolution))
    });
    Object.assign(canvas.style, {
      width: `${sourceWidth * zoomScale}px`,
      height: `${sourceHeight * zoomScale}px`
    });
    const view = { left, top, zoomScale };
    if (pdfPage) {
      // Translate the page into the bounded canvas. Even at high zoom the
      // browser only allocates pixels for the visible part of the survey.
      canvas.toggleAttribute('hidden', true);
      let task;
      try {
        task = pdfPage.render({
          canvas,
          viewport: pdfPage.getViewport({ scale: resolution }),
          transform: [1, 0, 0, 1, -left * resolution, -top * resolution]
        });
      } catch {
        onError();
        return null;
      }
      task.promise
        .then(() => {
          if (disposed || (task !== previewTask && task !== detailTask)) return;
          canvas.removeAttribute('hidden');
          ready(view);
        })
        .catch(error => {
          if (!disposed && error.name !== 'RenderingCancelledException')
            onError();
        });
      return task;
    }
    const context = canvas.getContext('2d');
    // Let the canvas clip the drawing. Chromium misinterprets drawImage's
    // source rectangle for SVGs that specify only a viewBox.
    context.scale(canvas.width / sourceWidth, canvas.height / sourceHeight);
    context.translate(-left, -top);
    context.drawImage(svgImage, 0, 0, width, height);
    ready(view);
    return null;
  };

  const fullView = {
    left: 0,
    top: 0,
    zoomScale: map.getZoomScale(map.getMinZoom(), 0)
  };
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
    detailTask = draw(detail, { left, right, top, bottom }, scale(), view => {
      crop = view;
      position(detail, crop);
      detail.hidden = false;
      detailTask = null;
    });
  };
  const cancel = () => {
    clearTimeout(timer);
    detailTask?.cancel();
    detailTask = null;
  };
  const schedule = () => {
    cancel();
    if (!preview.hidden) timer = setTimeout(renderView, REDRAW_DELAY);
  };

  previewTask = draw(preview, sheet, fullView.zoomScale, () => {
    updatePosition();
    onReady(preview);
    schedule();
  });
  map.on('zoom viewreset', updatePosition);
  map.on('movestart', cancel);
  map.on('moveend', schedule);
  map.once('unload', () => {
    disposed = true;
    cancel();
    previewTask?.cancel();
  });
};
