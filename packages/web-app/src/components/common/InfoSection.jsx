import PropTypes from 'prop-types';
import { styled } from '@mui/material/styles';
import { Box, Typography } from '@mui/material';

const SectionWrapper = styled(Box)`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(0.5)};
`;

const TitleRow = styled(Box)`
  display: flex;
  gap: ${({ theme }) => theme.spacing(0.5)};
`;

/**
 * Subsection heading inside a section card — the third and last heading role
 * (page title / section title / subsection title).
 *
 * Size and outline level are deliberately decoupled:
 * - `titleVariant` defaults to `h5` (16px), the same visual scale as
 *   `FormSection` in the entity forms, which labels the equivalent thing (a
 *   group of fields vs. a group of properties). Keep the two in step.
 * - `component` is the *outline* level, and defaults to `h3` — correct inside a
 *   titled <ScrollableContent> (an <h2>). Pass `component="h2"` when the parent
 *   card has no title of its own, otherwise the outline skips from h1 to h3.
 */
const InfoSection = ({
  title,
  icon = null,
  titleAction = null,
  titleColor = undefined,
  titleRowAlignItems = 'center',
  titleVariant = 'h5',
  component = 'h3',
  children
}) => (
  <SectionWrapper>
    {title && (
      <TitleRow sx={{ alignItems: titleRowAlignItems }}>
        {icon}
        <Typography
          variant={titleVariant}
          component={component}
          color={titleColor}>
          {title}
        </Typography>
        {titleAction}
      </TitleRow>
    )}
    {children}
  </SectionWrapper>
);

InfoSection.propTypes = {
  title: PropTypes.string,
  icon: PropTypes.node,
  titleAction: PropTypes.node,
  titleColor: PropTypes.string,
  titleRowAlignItems: PropTypes.oneOf(['center', 'flex-start']),
  titleVariant: PropTypes.oneOf(['h4', 'h5']),
  component: PropTypes.elementType,
  children: PropTypes.node.isRequired
};

export default InfoSection;
