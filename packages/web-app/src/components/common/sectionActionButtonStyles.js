// A small outlined MUI button containing its standard 24px icon is 44px wide.
// Fixing icon-only section actions to that reference width prevents custom
// composite icons from changing the button footprint.
export const MOBILE_SECTION_ACTION_BUTTON_SX = {
  width: 44,
  minWidth: 44,
  px: 0.5
};

export const TOUCH_SECTION_ACTION_BUTTON_SX = {
  '@media (pointer: coarse)': { minHeight: 44 }
};

export const SECTION_TITLE_ACTION_BUTTON_SX = {
  // Matches the small outlined action buttons with a 24px icon.
  minHeight: 32,
  textTransform: 'none',
  '&.Mui-focusVisible': {
    outline: theme => `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2
  }
};

// Keep the outlined controls in the drawing panel compact. The extra hit
// area fits inside the header's vertical spacing on touch screens.
export const DRAWING_ACTION_BUTTON_SX = {
  ...SECTION_TITLE_ACTION_BUTTON_SX,
  '@media (pointer: coarse)': {
    minHeight: SECTION_TITLE_ACTION_BUTTON_SX.minHeight,
    '&::after': {
      content: '""',
      position: 'absolute',
      insetInline: 0,
      top: '50%',
      transform: 'translateY(-50%)',
      height: 44
    }
  }
};
