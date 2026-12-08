import { ORGANIZATION_TYPE_VALUES } from '@/utils/organizationTypes';
import { OrganizationMarkerIcon } from './OrganizationMarker';

const meta = {
  title: 'Maps/Organization marker',
  component: OrganizationMarkerIcon,
  argTypes: {
    type: {
      control: 'select',
      options: [null, ...ORGANIZATION_TYPE_VALUES]
    }
  }
};

export default meta;

export const Generic = {};

export const Speleology = { args: { type: 'SPELEOLOGY' } };
