import React from 'react';

import DocumentSvgViewer from '@/components/common/Maps/DocumentSvgViewer';
import { withBase } from '@/utils/publicUrl';

const SVG_URL = withBase('/la-grande-topo.svg');

// Minimal dedicated page for the SVG topo viewer (route /ui/topo).
const Topo = () => (
  <DocumentSvgViewer
    svgUrl={SVG_URL}
    height="100vh"
    // TODO: Restore authentication when point persistence is backed by the API.
    allowUnauthenticatedPointEditing
  />
);

export default Topo;
