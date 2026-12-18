import { lazy, Suspense, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { useIntl } from 'react-intl';
import StandardDialog from '@/components/common/StandardDialog';
import { isTopographyImage } from '@/utils/topography';

const TopographyViewer = lazy(() => import('./TopographyViewer'));

export const useTopographyViewer = () => {
  const { formatMessage } = useIntl();
  const [views] = useState(() => new Map());
  const [session, setSession] = useState(null);

  const openTopography = (title, files, file) => {
    const images = files.filter(isTopographyImage);
    const initialIndex = images.indexOf(file);
    if (initialIndex < 0) return;
    setSession({ title, files: images, initialIndex });
  };

  const closeTopography = () => setSession(null);
  const topographyViewer = session && (
    <Suspense
      fallback={
        <StandardDialog
          fullScreen
          open
          title={session.title}
          onClose={closeTopography}>
          <Box sx={{ display: 'grid', height: '100%', placeItems: 'center' }}>
            <CircularProgress
              aria-label={formatMessage({ id: 'Loading ...' })}
            />
          </Box>
        </StandardDialog>
      }>
      <TopographyViewer
        title={session.title}
        files={session.files}
        initialIndex={session.initialIndex}
        views={views}
        onClose={closeTopography}
      />
    </Suspense>
  );

  return { openTopography, topographyViewer };
};
