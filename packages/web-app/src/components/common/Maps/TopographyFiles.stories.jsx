import { Box } from '@mui/material';
import TopographyFiles from './TopographyFiles';
import { useTopographyViewer } from './useTopographyViewer';

const src = '/images/caves/topo.jpg';
const files = [
  {
    id: 1,
    fileName: 'Survey sheet.jpg',
    completePath: src,
    thumbnails: { medium: src }
  }
];

const SurveyStory = () => {
  const { openTopography, topographyViewer } = useTopographyViewer();
  return (
    <Box sx={{ maxWidth: 680 }}>
      <TopographyFiles
        files={files}
        onExplore={file =>
          openTopography([{ title: 'Cave survey', files }], file)
        }
      />
      {topographyViewer}
    </Box>
  );
};

export default {
  title: 'Common/TopographyFiles',
  component: TopographyFiles
};

export const SingleSheet = { render: SurveyStory };
