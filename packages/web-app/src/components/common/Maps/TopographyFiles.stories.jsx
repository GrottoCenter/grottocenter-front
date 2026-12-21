import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import surveyPdf from '@/../cypress/fixtures/article-pages.pdf?url';
import { FilePropTypes } from '@/types/document.type';
import TopographyFiles from './TopographyFiles';
import { useTopographyViewer } from './useTopographyViewer';

const src = '/images/caves/topo.jpg';
const drawings = [
  {
    id: 1,
    fileName: 'Survey sheet.jpg',
    completePath: src,
    thumbnails: { medium: src }
  }
];

const SurveyStory = ({ files }) => {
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

SurveyStory.propTypes = {
  files: PropTypes.arrayOf(FilePropTypes).isRequired
};

export default {
  title: 'Common/TopographyFiles',
  component: TopographyFiles
};

export const SingleSheet = { render: SurveyStory, args: { files: drawings } };

export const WithPdf = {
  render: SurveyStory,
  args: {
    files: [
      ...drawings,
      { id: 2, fileName: 'Survey profile.pdf', completePath: surveyPdf }
    ]
  }
};
