import { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import PdfPageControls from '@/components/common/PdfPreview/PdfPageControls';
import { usePdfDocument } from '@/components/common/PdfPreview/usePdfDocument';
import TopographyMap from './TopographyMap';

const TopographyPdf = ({ src, name, views, viewKey, onError, loading }) => {
  const { formatMessage } = useIntl();
  const pageKey = `page:${viewKey}`;
  const [savedPage] = useState(() => views.get(pageKey));
  const { pdf, pageNumber, pageCount, goToPage, hasError } = usePdfDocument(
    src,
    savedPage
  );
  const [page, setPage] = useState(null);

  useEffect(() => {
    if (hasError) onError();
    if (!pdf) return undefined;
    let cancelled = false;
    let currentPage;
    const loadPage = async () => {
      try {
        const next = await pdf.getPage(pageNumber);
        if (cancelled) {
          next.cleanup();
          return;
        }
        currentPage = next;
        views.set(pageKey, pageNumber);
        setPage(next);
      } catch {
        if (!cancelled) onError();
      }
    };
    loadPage();
    return () => {
      cancelled = true;
      currentPage?.cleanup();
    };
  }, [pdf, pageNumber, hasError, onError, views, pageKey]);

  if (!page) return loading;
  const { width, height } = page.getViewport({ scale: 1 });
  const pageLabel = formatMessage(
    { id: 'Page {current} of {total}' },
    { current: page.pageNumber, total: pageCount }
  );
  return (
    <TopographyMap
      src={src}
      alt={pageCount > 1 ? `${name} · ${pageLabel}` : name}
      width={width}
      height={height}
      pdfPage={page}
      onError={onError}
      views={views}
      viewKey={`${viewKey}:${page.pageNumber}`}
      pageControls={
        pageCount > 1 && (
          <PdfPageControls
            pageNumber={page.pageNumber}
            pageCount={pageCount}
            goToPage={goToPage}
          />
        )
      }
    />
  );
};

TopographyPdf.propTypes = {
  src: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  views: PropTypes.instanceOf(Map).isRequired,
  viewKey: PropTypes.string.isRequired,
  onError: PropTypes.func.isRequired,
  loading: PropTypes.node.isRequired
};

export default TopographyPdf;
