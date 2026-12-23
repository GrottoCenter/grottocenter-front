import { useCallback, useState } from 'react';
import { isTopographySheet } from '@/utils/topography';
import TopographyViewer from './TopographyViewer';

export const useTopographyViewer = () => {
  const [views] = useState(() => new Map());
  const [session, setSession] = useState(null);

  const openTopography = useCallback((documents, selectedFile, pointId) => {
    const sheets = documents.flatMap(document =>
      document.files
        .filter(isTopographySheet)
        .map(file => ({ file, documentId: document.id, title: document.title }))
    );
    const initialIndex = sheets.findIndex(sheet => sheet.file === selectedFile);
    if (initialIndex < 0) return;
    setSession({ sheets, initialIndex, pointId });
  }, []);

  const closeTopography = () => setSession(null);
  const topographyViewer = session && (
    <TopographyViewer
      sheets={session.sheets}
      initialIndex={session.initialIndex}
      initialPointId={session.pointId}
      views={views}
      onClose={closeTopography}
    />
  );

  return { openTopography, topographyViewer };
};
