import { useCallback, useState } from 'react';
import MediaLightbox from '@/components/common/DocumentsList/MediaLightbox';
import { useTopographyViewer } from '@/components/common/Maps/useTopographyViewer';

export const useDocumentViewers = () => {
  const [gallery, setGallery] = useState(null);
  const { openTopography, topographyViewer } = useTopographyViewer();
  const openGallery = useCallback((media, initialIndex) => {
    setGallery({ media, initialIndex });
  }, []);
  const viewers = (
    <>
      {gallery && (
        <MediaLightbox
          open
          media={gallery.media}
          initialIndex={gallery.initialIndex}
          onClose={() => setGallery(null)}
        />
      )}
      {topographyViewer}
    </>
  );
  return { openGallery, openTopography, viewers };
};
