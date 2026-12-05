import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Breadcrumbs, breadcrumbsClasses } from '@mui/material';
import NavigateNext from '@mui/icons-material/NavigateNext';

const BREADCRUMB_GAP = 0.5;

export const BREADCRUMB_ROW_SX = {
  display: 'flex',
  alignItems: 'center',
  gap: BREADCRUMB_GAP
};

const PageBreadcrumbs = ({ children }) => {
  const { formatMessage } = useIntl();

  return (
    <Breadcrumbs
      aria-label={formatMessage({ id: 'Navigation' })}
      sx={{
        overflowWrap: 'anywhere',
        [`& .${breadcrumbsClasses.separator}`]: { mx: BREADCRUMB_GAP },
        // The link's gap accounts for all spacing after a CustomIcon.
        '& a > span:first-child': { m: 0 }
      }}
      separator={
        <NavigateNext
          fontSize="inherit"
          sx={{ '[dir="rtl"] &': { transform: 'scaleX(-1)' } }}
        />
      }>
      {children}
    </Breadcrumbs>
  );
};

PageBreadcrumbs.propTypes = {
  children: PropTypes.node.isRequired
};

export default PageBreadcrumbs;
