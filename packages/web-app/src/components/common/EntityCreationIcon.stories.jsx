import LinkIcon from '@mui/icons-material/Link';
import EntityCreationIcon from './EntityCreationIcon';

const meta = {
  title: 'Common/EntityCreationIcon',
  component: EntityCreationIcon,
  args: { iconType: 'organization', size: 30 }
};
export default meta;

export const Organization = {};
export const Association = { args: { BadgeIcon: LinkIcon } };
export const Author = { args: { iconType: 'author' } };
