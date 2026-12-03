import { useId, useRef, useState } from 'react';
import { defineMessages, useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Box,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Tooltip
} from '@mui/material';
import CodeIcon from '@mui/icons-material/Code';
import FormatBoldIcon from '@mui/icons-material/FormatBold';
import FormatItalicIcon from '@mui/icons-material/FormatItalic';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlined';
import LinkIcon from '@mui/icons-material/Link';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import TitleIcon from '@mui/icons-material/Title';
import '@github/markdown-toolbar-element';
import AppLink from '@/components/common/AppLink';

const MARKDOWN_HELP =
  'https://docs.github.com/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax';

const labels = defineMessages({
  heading: { id: 'markdown.heading' },
  bold: { id: 'markdown.bold' },
  italic: { id: 'markdown.italic' },
  quote: { id: 'markdown.quote' },
  code: { id: 'Code' },
  link: { id: 'Link' },
  bullets: { id: 'markdown.bullets' },
  numberedList: { id: 'markdown.numberedList' }
});

const commands = [
  { command: 'header-1', label: labels.heading, Icon: TitleIcon },
  {
    command: 'bold',
    label: labels.bold,
    Icon: FormatBoldIcon,
    compact: true
  },
  {
    command: 'italic',
    label: labels.italic,
    Icon: FormatItalicIcon
  },
  { command: 'quote', label: labels.quote, Icon: FormatQuoteIcon },
  { command: 'code', label: labels.code, Icon: CodeIcon },
  { command: 'link', label: labels.link, Icon: LinkIcon, compact: true },
  {
    command: 'unordered-list',
    label: labels.bullets,
    Icon: FormatListBulletedIcon
  },
  {
    command: 'ordered-list',
    label: labels.numberedList,
    Icon: FormatListNumberedIcon
  }
];

const buttonStyle = {
  p: 0.75,
  '@media (pointer: coarse)': { minWidth: 44, minHeight: 44 }
};

const MarkdownToolbar = ({ inputId, onAddLink }) => {
  const { formatMessage } = useIntl();
  const menuId = useId();
  const toolbar = useRef(null);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const help = formatMessage({ id: 'markdown.help' });
  const more = formatMessage({ id: 'markdown.more' });

  const closeMenu = () => {
    const trigger = menuAnchor;
    setMenuAnchor(null);
    requestAnimationFrame(() => trigger?.focus());
  };

  const applyFromMenu = command => {
    setMenuAnchor(null);
    requestAnimationFrame(() => {
      toolbar.current?.querySelector(`[data-md-button="${command}"]`)?.click();
    });
  };

  return (
    <>
      <Box
        component="markdown-toolbar"
        ref={toolbar}
        for={inputId}
        data-no-focus=""
        aria-label={formatMessage({ id: 'markdown.toolbar' })}
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0,
          '& [data-compact-only]': { display: 'none' },
          '@container (max-width: 35rem)': {
            '& [data-full-toolbar]': { display: 'none' },
            '& [data-compact-only]': { display: 'inline-flex' }
          }
        }}>
        {commands.map(({ command, label, Icon, compact }) => {
          const text = formatMessage(label);
          const isLink = command === 'link';
          return (
            <Tooltip key={command} title={text}>
              <IconButton
                type="button"
                aria-label={text}
                data-md-button={isLink ? undefined : command}
                data-full-toolbar={compact ? undefined : ''}
                onClick={isLink ? onAddLink : undefined}
                sx={buttonStyle}>
                <Icon fontSize="small" />
              </IconButton>
            </Tooltip>
          );
        })}
        <Tooltip title={help}>
          <IconButton
            component={AppLink}
            href={MARKDOWN_HELP}
            aria-label={help}
            data-full-toolbar=""
            sx={buttonStyle}>
            <HelpOutlineIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={more}>
          <IconButton
            type="button"
            data-compact-only=""
            aria-label={more}
            aria-haspopup="menu"
            aria-controls={menuAnchor ? menuId : undefined}
            aria-expanded={Boolean(menuAnchor)}
            onClick={event => setMenuAnchor(event.currentTarget)}
            sx={buttonStyle}>
            <MoreHorizIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={closeMenu}
        disableRestoreFocus
        slotProps={{ list: { id: menuId, 'aria-label': more } }}>
        {commands
          .filter(command => !command.compact)
          .map(({ command, label, Icon }) => (
            <MenuItem key={command} onClick={() => applyFromMenu(command)}>
              <ListItemIcon>
                <Icon fontSize="small" />
              </ListItemIcon>
              {formatMessage(label)}
            </MenuItem>
          ))}
        <MenuItem component={AppLink} href={MARKDOWN_HELP} onClick={closeMenu}>
          <ListItemIcon>
            <HelpOutlineIcon fontSize="small" />
          </ListItemIcon>
          {help}
        </MenuItem>
      </Menu>
    </>
  );
};

MarkdownToolbar.propTypes = {
  inputId: PropTypes.string.isRequired,
  onAddLink: PropTypes.func.isRequired
};

export default MarkdownToolbar;
