import { useState } from 'react';
import { isTopographyImage } from '@/utils/topography';
import TopographyViewer from './TopographyViewer';

export const useTopographyViewer = () => {
  const [views] = useState(() => new Map());
  const [session, setSession] = useState(null);

  const openTopography = (documents, selectedFile) => {
    const sheets = documents.flatMap(document =>
      document.files
        .filter(isTopographyImage)
        .map(file => ({ file, documentId: document.id, title: document.title }))
    );
    const initialIndex = sheets.findIndex(sheet => sheet.file === selectedFile);
    if (initialIndex < 0) return;
    setSession({ sheets, initialIndex });
  };

  const closeTopography = () => setSession(null);
  const topographyViewer = session && (
    <TopographyViewer
      sheets={session.sheets}
      initialIndex={session.initialIndex}
      views={views}
      onClose={closeTopography}
    />
  );

  return { openTopography, topographyViewer };
};
