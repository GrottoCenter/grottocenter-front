import PropTypes from 'prop-types';
import { Box, Paper } from '@mui/material';
import InfoSection from './InfoSection';

export const WIDE_INFO_OVERVIEW = '@container (min-width: 42rem)';

export const INFO_OVERVIEW_COLUMNS_SX = {
  gridTemplateColumns: 'minmax(0, 1.12fr) minmax(0, 1fr)',
  '@container (min-width: 64rem)': {
    gridTemplateColumns: 'minmax(0, 1.38fr) minmax(0, 1fr)'
  }
};

export const INFO_SECTION_DIVIDER_SX = {
  borderTop: 1,
  borderColor: 'divider',
  pt: 1.5
};

const InfoPanel = ({
  title,
  component = 'h2',
  icon,
  titleAction,
  titleColor,
  titleRowAlignItems,
  titleVariant,
  children,
  testId,
  framed = true,
  sx = []
}) => {
  const Surface = framed ? Paper : Box;

  return (
    <Surface
      variant={framed ? 'outlined' : undefined}
      data-testid={testId}
      sx={[
        framed && { p: 1, borderRadius: 2, bgcolor: 'grey.50' },
        ...(Array.isArray(sx) ? sx : [sx])
      ]}>
      {title ? (
        <InfoSection
          title={title}
          component={component}
          icon={icon}
          titleAction={titleAction}
          titleColor={titleColor}
          titleRowAlignItems={titleRowAlignItems}
          titleVariant={titleVariant}>
          {children}
        </InfoSection>
      ) : (
        children
      )}
    </Surface>
  );
};

InfoPanel.propTypes = {
  title: InfoSection.propTypes.title,
  component: InfoSection.propTypes.component,
  icon: PropTypes.node,
  titleAction: InfoSection.propTypes.titleAction,
  titleColor: InfoSection.propTypes.titleColor,
  titleRowAlignItems: InfoSection.propTypes.titleRowAlignItems,
  titleVariant: InfoSection.propTypes.titleVariant,
  children: PropTypes.node.isRequired,
  testId: PropTypes.string,
  framed: PropTypes.bool,
  sx: PropTypes.oneOfType([PropTypes.object, PropTypes.array, PropTypes.func])
};

export default InfoPanel;
