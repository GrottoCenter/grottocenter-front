import PropTypes from 'prop-types';
import { Box, Skeleton, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import EntityId from '@/components/common/EntityId';

const Row = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'flex-start',
  gap: theme.spacing(0.5)
}));

export const PAGE_TITLE_STACK_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: 0.5
};

const TitleHeading = styled(Typography)({
  display: 'inline',
  wordBreak: 'break-word',
  // Collapse h1's typographic leading so the inline icon centers on the em-box
  // (≈ the visible letters) instead of on the taller line-height box.
  lineHeight: 1
});

// Inline (not a flex child) so the icon only occupies space on the first line:
// when the title wraps, subsequent lines flow full-width beneath the icon
// instead of being vertically centered against it.
export const TitleIcon = styled('span')({
  display: 'inline-flex',
  alignItems: 'center',
  // `vertical-align: middle` centers on the font's x-height, but the title is
  // capitalized text whose optical center is the (taller) cap-height. Nudge up
  // ~half the cap/x-height gap so the icon lines up with the caps. em-relative
  // so it tracks the responsive h1 size; `top` avoids disturbing the line box.
  verticalAlign: 'middle',
  position: 'relative',
  top: '-0.1em',
  flexShrink: 0
});

const Actions = styled('div')({
  flexShrink: 0
});

const PageTitle = ({
  title,
  entityId,
  icon,
  titleAdornment,
  subheader,
  actions
}) => {
  const hasTitle = title !== undefined && title !== null;
  return (
    <Row>
      <Box sx={{ ...PAGE_TITLE_STACK_SX, flex: 1, minWidth: 0 }}>
        <div>
          {hasTitle ? (
            <TitleHeading variant="h1" color="secondary">
              {icon && <TitleIcon>{icon}</TitleIcon>}
              {title}
            </TitleHeading>
          ) : (
            <TitleHeading variant="h1" sx={{ display: 'block' }}>
              <Skeleton variant="text" width="100%" />
            </TitleHeading>
          )}
          {hasTitle && (entityId != null || titleAdornment) && (
            <>
              {' '}
              <Box
                component="span"
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.5,
                  verticalAlign: entityId == null ? 'middle' : 'baseline'
                }}>
                <EntityId id={entityId} label={title} variant="body2" />
                {titleAdornment}
              </Box>
            </>
          )}
        </div>
        {subheader}
      </Box>
      {actions && <Actions>{actions}</Actions>}
    </Row>
  );
};

PageTitle.propTypes = {
  entityId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  title: PropTypes.oneOfType([PropTypes.string, PropTypes.node]),
  icon: PropTypes.node,
  titleAdornment: PropTypes.node,
  subheader: PropTypes.node,
  actions: PropTypes.node
};

export default PageTitle;
